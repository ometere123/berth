# BERTH architecture

## Trust boundaries

1. **Browser.** Holds only an HTTP-only session cookie and a same-site CSRF cookie. Provider and signing secrets never reach JavaScript.
2. **Next.js BFF.** Accepts same-origin requests, caps payloads, forwards only the BERTH API paths, preserves session/CSRF/idempotency headers, and returns no-store responses.
3. **Cloudflare Worker.** Owns authentication, workspace access, D1 state, the cumulative verification grant, reservation/settlement endpoints, schedules, queue claims, evidence, contracts, and API validation.
4. **D1.** Authoritative for owner workspace records and inference reservations. Unknown provider outcomes retain the maximum reserved amount.
5. **Cloudflare Queue and Cron.** Queue deliveries are claimed with leases and fencing tokens. Cron discovers due schedules and requeues expired claims. Queue messages are not evidence of provider capacity.
6. **Render runner.** Native Python FastAPI service. Its internal endpoints require a shared secret and are not called directly from the browser. Filesystem/session state is ephemeral under `/tmp`; D1 remains authoritative.
7. **OpenMinion and Cortensor.** OpenMinion 0.1.27 runs typed agents. Its OpenAI-compatible adapter is intercepted at the SDK HTTP helper. Every completion, retry, typed-output repair, and tool-turn inference request must reserve D1 capacity before the Cortensor request is sent.

## Execution path

The authenticated user creates a versioned workload and explicitly starts it. The Worker creates a D1 job, enqueues it in Cloudflare Queues, and returns `202` with a durable job identifier. The queue consumer claims a fenced lease and sends bounded input to the Render runner. The runner invokes one of three typed OpenMinion workload packs. The adapter guard validates the HTTPS host, exact chat completions route, eligible model, output ceiling, and conservative serialized request bound. It reserves a unique attempt in D1 before every SDK-generated completion. Timeouts are bounded at 120 seconds per provider call, 300 seconds per OpenMinion turn, 420 seconds for the Worker-to-runner request, and eight minutes for the durable lease. Every response or exception is settled once; if settlement is uncertain, the grant reservation remains held. The Worker stores the result and signs a receipt when the Ed25519 secret is present.

The evidence-backed planning path reads the saved workload revision, a complete matching model-specific measured profile, the cumulative D1 grant and all unresolved holds. It uses the workload's declared maximum resource envelope for hard admission, with the profile percentile shown as demand context. A one-day provisional forecast multiplies that observed percentile and observed requests per run by owner-declared recurrence; it is never substituted for the hard envelope or described as a provider guarantee. The Runner's CP-SAT result is independently verified, then the Worker persists its inputs, result, scope and canonical SHA-256 hash in `verified_plans`. A separate owner action approves that exact hash. A schedule may bind only to an admitted workload/revision/model, and only one active schedule occupies the current owner execution slot. At dispatch, the Worker rechecks approval expiry, revision hash, current profile version and grant ledger. A changed input pauses dispatch. One completed occurrence consumes the schedule's run allowance and pauses it. This is a BERTH policy commitment; it is not a Cortensor network reservation. The positive production path is still unverified because no complete production measured profile exists.

Recurring schedules store their explicitly approved prompt and workload revision in D1, create idempotent queue jobs, and preserve schedule state across runner cold starts. Unknown outcomes are not automatically sent again. A queue retry only reclaims a job whose durable lease expires; the monotonically increasing fence prevents a stale completion from overwriting a newer claim.

## Planner and simulation

The Python planning endpoint uses OR-Tools CP-SAT with an integer finite horizon, explicit eligibility, deadlines, concurrency, and resource windows. A separate deterministic verifier recomputes the modeled constraints. A solver timeout or missing bound is not a feasible answer. Plans are conditional on their supplied limits and do not reserve provider capacity. SimPy discrete-event simulation uses a fixed seed and explicitly simulated failure, outage, retry, and demand inputs; it never sends provider traffic.

## State and provenance

Workloads, revisions, profiles, jobs, schedules, reservation attempts, capacity contracts, receipts, and event records are held in D1. Receipts include a canonical body hash, signing algorithm, provider/configured model information, workload revision, request attempt IDs, actual versus reserved accounting, and telemetry coverage. A signature proves integrity and issuer control; it does not prove that a model response is true. `LIVE`, `SYNTHETIC`, `SIMULATION`, and `UNKNOWN` data must stay distinct.

The Portal usage snapshot is dated owner-observed account information. It is not refreshed telemetry. Provider-reported token usage on successful responses is not treated as a complete account quota ledger; failed calls and unknown outcomes remain separate.

### Provider latency and reconciliation

The owner-observed Cortensor log showed four successful `oss-20b` completions at 17.1s, 34.2s, 72.4s, and 81.8s, plus one failed request. The earlier 45-second BERTH cap was shorter than two observed successful completions. The current bounded hierarchy allows 120 seconds for one provider call, 300 seconds for an OpenMinion turn, 420 seconds for Worker-to-runner execution, and eight minutes for the fenced D1 lease. Workflow creation is asynchronous: the browser receives a durable job ID and polls its D1 state while the Queue consumer performs bounded work. Timeouts are not retried as they may follow provider acceptance.

If a D1 attempt captured a provider request ID, an authenticated owner can record a matching Portal detail. A D1 trigger requires exact attempt ID, request ID, and model. The signed BERTH receipt labels the source as owner attestation, appends immutable detail, leaves the attempt and workflow outcome unchanged, and only substitutes a numeric token total for that attempt's conservative token hold. Missing usage keeps the full hold. Attempts with no request ID cannot be reconciled; aggregate Portal usage never settles individual D1 rows.

## Free-tier operating model

The frontend is static/serverless on Vercel, the control plane uses Workers/D1/Queues and an active `* * * * *` Cron trigger, and the runner uses Render's native Python free tier. A production Cron tick was recorded in D1 at 2026-12-16 09:49:05 UTC. The runner has no persistent disk or keep-alive traffic. Render cold starts are expected; request timeouts create unknown outcomes and do not silently repeat a user action.
