# Implementation evidence and limitations

## Source, CI, and acceptance matrix

The latest verified application revision is `2cfdf6c232185eaf58af2d282cb56e284ec2a852` on `work`, repository [`ometere123/berth`](https://github.com/ometere123/berth). Exact GitHub Actions run [#20](https://github.com/ometere123/berth/actions/runs/49763472499) passed on that commit. The workflow ran 43 core/control tests, 29 runner tests, audits, TypeScript checks, Wrangler dry-run, Next.js build, and browser E2E.

The original matrix has 88 rows: 9 PASS, 32 IN_PROGRESS, 46 NOT_RUN, and 1 BLOCKED. The unknown-outcome recovery row moved from NOT_RUN to IN_PROGRESS after linking current fault tests and hosted timeout evidence; recovery remains incomplete. Every incomplete row remains active work; see [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv). The single blocked model test is Gemma4 coordination.

The current local worktree adds a regression that simulates the longest owner-observed successful latency (81.8 seconds), asserts the pinned adapter receives the 120-second timeout, and verifies success settlement. The runner suite now passes 30 tests locally. This fixture uses a virtual clock and fixture usage only; no provider request was made. Evidence: [`../evidence/local/timeout-latency-fixture-20261216.json`](../evidence/local/timeout-latency-fixture-20261216.json). Exact-head CI for this test addition remains pending.

At that revision, local Playwright results were 4 passed and 2 skipped by configuration. The browser-driven local vertical fixture completed workload persistence, CP-SAT planning and independent verification, seeded simulation, scheduling, a fixture job, and Ed25519 receipt verification. It recorded zero inference requests and is synthetic evidence. Artifacts: [`../evidence/local/browser-local-worker-fixture-20261216.json`](../evidence/local/browser-local-worker-fixture-20261216.json) and [`../evidence/local/browser-local-worker-fixture-receipt.json`](../evidence/local/browser-local-worker-fixture-receipt.json).

## Hosted deployment verification

- Vercel project `berth-console` is READY at [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app), deployment `dpl_CSpksGRmvohrDEmDoygT7pe6Zm5C`, source revision `2cfdf6c`. Public `GET /` returned 200.
- Cloudflare Worker `berth-control` is live at [`https://berth-control.delealufejoel.workers.dev`](https://berth-control.delealufejoel.workers.dev), deployment `3a68c5bd-6d32-473d-bd68-d28d3fff736b`, version `7c9c901b-c022-402d-b1ee-85d9d0c801ba`. Its D1 binding, execution Queue and `* * * * *` Cron schedule are present. `/healthz` returns 200 and D1 recorded a `cron_tick` at 09:49:05 UTC. Migration 0014 added provider request ID, actual model, latency, and settlement-source fields without changing historical attempt rows.
- Render free service `berth-runner` is live at [`https://berth-runner.onrender.com`](https://berth-runner.onrender.com), deploy `dep-dch5m8cs728c73c0ch70`, source revision `2cfdf6c`. `/healthz` returns 200 with OpenMinion SDK 0.1.27. Render logs show Uvicorn startup and successful health probes.
- Anonymous `POST /api/v1/workflows/docs-assistance` returned 401 `authentication required`; it did not enqueue inference.
- Combined deployment evidence is [`../evidence/hosted/async-timeout-deployment-20261216.json`](../evidence/hosted/async-timeout-deployment-20261216.json). Availability checks do not prove an authenticated job was run.

## Cortensor entitlement, request log, and accounting

The owner-observed Portal snapshot from 2026-12-16 around 09:32 WAT showed Free Plan; session tokens 0/200,000; weekly tokens 7,360/2,000,000; recorded request counters 0/100 (two-hour) and 4/1,000 (seven-day); zero quota-limited attempts; and last counted request at 04:16 GMT+1. Request counters are recorded rollout telemetry, not confirmed provider-enforced request limits. Evidence: [`../evidence/hosted/portal-snapshot-and-cron-20261216.json`](../evidence/hosted/portal-snapshot-and-cron-20261216.json).

The owner-provided Portal request log records four successful `oss-20b` requests totaling 7,360 tokens at 17.1s, 34.2s, 72.4s and 81.8s, plus one failed request. This is genuine provider feedback. It supports the timeout-mismatch finding below but does not match those requests to individual D1 attempts or demonstrate a successful OpenMinion workflow. Evidence: [`../evidence/hosted/cortensor-portal-log-observation-20261216.json`](../evidence/hosted/cortensor-portal-log-observation-20261216.json).

The immutable effective grant remains 30 requests / 100,000 conservative tokens. Latest production D1 read: five attempts, 42,142 conservatively accounted tokens, four `UNKNOWN` attempts holding 42,026 tokens, and zero active reservations. Nominal remaining grant is 25 attempts / 57,858 conservative tokens. No unknown hold was released. The Portal aggregate of 7,360 weekly tokens does not reconcile individual D1 rows. Evidence: [`../evidence/hosted/grant-extension-20261216.json`](../evidence/hosted/grant-extension-20261216.json), [`../evidence/hosted/d1-migration-0014-20261216.json`](../evidence/hosted/d1-migration-0014-20261216.json), and historical [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) / [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).

## Timeout investigation and controls

Earlier BERTH requests used a 45-second provider timeout. The owner-observed successful request latencies of 72.4s and 81.8s exceeded that bound, which supports a client/provider timeout mismatch. It does not explain the separate failed Portal request. The two historical OpenMinion jobs still have no typed result or provider request IDs; their D1 attempt rows remain unknown.

The deployed path now uses a 120-second provider request cap, 300-second OpenMinion turn limit, 420-second Worker-to-runner deadline, and eight-minute fenced D1 lease. Workflow submission returns 202 with a durable job ID; the owner console polls job state. A normal typed tool workflow has two provider completions under the fixture. Redirect following is disabled, LLMCTL automatic retries are set to zero, and every SDK-generated completion is intercepted by the same reservation boundary. Known acknowledged upstream failures can only be retried through a new reservation; timeouts, cancellation, missing usage, and uncertain settlement halt execution and retain the unknown hold.

The pinned OpenMinion 0.1.27 path exercised in controlled fixtures includes a typed `Agent`, Pydantic result schemas, one local read-only `@tool`, per-job session ID, provider adapter, transport guard, per-attempt settlement, and two-completion tool turn. Tests cover concurrent reservation, timeout/cancellation, missing usage, lost settlement, redirect denial, authorized models, and known-failure follow-up through a fresh reservation. These are fixture results, not live Cortensor results. Native Cortensor function calling, durable OpenMinion memory, delegation, and all other optional SDK features are not claimed as production-tested.

The Portal-compatible endpoint is `https://api.cortensor.app/v1/chat/completions` with Bearer authentication; BERTH does not duplicate `/v1`. `oss-20b` is primary and `qwen` is an eligible alternative. Gemma4 remains conditional. Paid OpenAI fallback is disabled.

## Limits and reproduction

No successful authenticated production OpenMinion job, measured production workload profile, evidence-backed production forecast, approved recurring production job, or signed live run receipt has been independently verified. The private console requires owner authentication, which was not available to this execution environment. The public UI is accessible and protected workflow submission correctly denies anonymous requests.

For fixture-only OpenMinion tests, run `python -m unittest discover -s apps/runner/tests -v`. For the synthetic browser-to-Next.js-to-Worker/D1 vertical workflow and independently verifiable synthetic receipt, run `python scripts/run_local_vertical_e2e.py`. Neither command sends provider inference.
