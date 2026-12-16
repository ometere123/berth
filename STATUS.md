# BERTH status

**Release state: incomplete. Do not submit as complete.** The latency mismatch has been addressed in the deployed timeout policy and durable asynchronous execution path, but no authenticated production OpenMinion workflow has yet completed.

## Current verification

- Acceptance matrix: **9 PASS, 32 IN_PROGRESS, 46 NOT_RUN, 1 BLOCKED** across all 88 criteria. The unknown-outcome recovery gate moved from NOT_RUN to IN_PROGRESS after hosted timeout/lease evidence and runner fault tests were linked; recovery is still incomplete. See [ACCEPTANCE_MATRIX.csv](ACCEPTANCE_MATRIX.csv).
- At pushed source revision `b9702b4823421a88ab5379bae538cdb2400c69b0`, exact GitHub Actions run #21 (`49772096334`) completed successfully, including tests, audits, Wrangler dry run, Next.js build and browser E2E.
- This worktree passes 49 core/control tests, 30 runner tests, the Worker TypeScript check and Next.js production build. The 81.8-second fixture is virtual and sends no inference. These local results are recorded in [the reconciliation test evidence](evidence/local/portal-attempt-reconciliation-20261216.json); exact-head CI for the current reconciliation code remains pending.
- Worker, D1, Queue, Cron, Render runner, and Vercel remain deployed; the current additive reconciliation migration and Worker/UI code have not yet been deployed. Existing deployment evidence is in [async-timeout-deployment-20261216.json](evidence/hosted/async-timeout-deployment-20261216.json). D1 migration 0015 will be applied only after a successful dry run and exact-head CI.
- Production Worker, D1, Queue, Cron, Render runner, and Vercel console are live on the same source revision. Current health checks return 200. D1 records a `cron_tick` at 2026-12-16 09:49:05 UTC. Deployment evidence is in [async-timeout-deployment-20261216.json](evidence/hosted/async-timeout-deployment-20261216.json).
- Anonymous `POST /api/v1/workflows/docs-assistance` returns 401 before queueing, so public visitors cannot use the private inference grant.

## Cortensor and timeout evidence

The owner-observed Portal snapshot on 2026-12-16 around 09:32 WAT showed Free Plan, session tokens 0/200,000, weekly tokens 7,360/2,000,000, recorded request counters 0/100 and 4/1,000, zero quota-limited attempts, and last counted request at 04:16 GMT+1. Request counters are recorded rollout telemetry, not verified provider-enforced request limits.

The owner also observed four successful `oss-20b` provider requests totaling 7,360 tokens at 17.1s, 34.2s, 72.4s, and 81.8s, plus one failed request. Two successes exceeded BERTH's earlier 45-second transport cap. This supports a client/provider timeout mismatch but does not identify the failed request cause, reconcile individual D1 attempts, or prove a completed SDK workflow.

The deployed chain bounds each provider call at 120 seconds, the OpenMinion turn at 300 seconds, the Worker-to-runner request at 420 seconds, and the D1 execution lease at eight minutes. Workflow submission returns 202 and a durable job identifier; the authenticated UI polls job state. Each SDK-generated completion passes through the D1 reservation boundary. Timeouts, cancellation, missing usage, and unacknowledged settlement retain an unknown reservation.

An exact-ID reconciliation path is implemented in the current worktree. It records immutable owner-attested Portal detail, signs the BERTH receipt, and only changes effective token accounting when a numeric total is verified against that exact request ID and model. It does not change the workflow outcome or request count. Historical D1 rows without request IDs remain held; the aggregate Portal total is not apportioned. This feature has controlled local evidence but is not yet deployed.

The cumulative owner grant remains **30 attempts / 100,000 conservative tokens**, for free Cortensor inference using `oss-20b` or `qwen`; `oss-20b` is primary. The latest D1 read showed five historical attempts, 42,142 conservatively accounted tokens, four unknown attempts holding 42,026 tokens, and no active reservations. Nominal grant headroom is 25 attempts / 57,858 tokens. The Portal's aggregate weekly usage does not settle individual attempts. No unknown hold was released.

## Production evidence still missing

- No successful authenticated production OpenMinion workflow, measured production profile, evidence-backed production forecast, bounded recurring production execution, or signed live receipt is verified.
- The public interface and protected API are deployed, but production owner authentication was unavailable in this execution environment. No private workload action was attempted.
- Demand contract and cross-workspace aggregation, tenant RBAC, comprehensive recovery/security behavior, full OpenMinion building-block coverage, and official hackathon submission are not complete.
- Gemma4 remains blocked on coordination. Paid OpenAI inference and paid infrastructure remain disabled. Vercel free-tier eligibility and official submission permissions remain unverified.

See [blockers](BLOCKERS.md), [implementation evidence](docs/implementation-evidence.md), and the [next executable task](docs/next-executable-task.md). The public Cortensor request log must not be treated as evidence that an OpenMinion workflow completed.
