# BERTH status

**Release state: incomplete; do not submit as complete.** The current worktree implements an asynchronous, D1-backed execution boundary with transport telemetry, but production deployment and a successful model-backed OpenMinion workflow have not yet been verified against this revision.

## Current verification

- Acceptance matrix: **9 PASS, 31 IN_PROGRESS, 47 NOT_RUN, 1 BLOCKED** across all 88 criteria. The blocked criterion is Gemma4 coordination; all other incomplete items remain active engineering work.
- Python core/control suite: **43 passed**. Runner suite: **29 passed** (including transport guard, runtime API, and SDK compatibility tests).
- Control-plane TypeScript check and Next.js production build: **passed**.
- Playwright: **4 passed, 2 skipped** across Chromium and Firefox. A separate local browser-to-Next.js-to-Worker/D1 fixture workflow passed and verified its Ed25519 receipt. These fixture results are synthetic, not live provider evidence.
- No inference request was sent while implementing the asynchronous path. GitHub Actions and deployments for the current worktree are still pending.

## Cortensor observation and authorization

The owner-reported Portal snapshot from 2026-12-16 around 09:32 WAT showed Free Plan, 0/200,000 session tokens, 7,360/2,000,000 weekly tokens, recorded request counters 0/100 and 4/1,000, no quota-limited attempts, and last counted request at 04:16 GMT+1. Those request counters are recorded telemetry, not verified provider-enforced request limits. The separate request-log observation showed four successful `oss-20b` requests totaling 7,360 tokens, with latencies 17.1s, 34.2s, 72.4s, and 81.8s, plus one failed request. It does not prove an OpenMinion workflow completed or map those requests to individual D1 attempts.

The authorized cumulative grant remains **30 requests / 100,000 conservatively accounted tokens**, free Cortensor only, models `oss-20b` or `qwen`; `oss-20b` is primary. OpenAI paid inference remains disabled. Gemma4 is not used. The last verified D1 ledger retained five historical attempts: one successful 116-token smoke and four `UNKNOWN` attempts holding 42,026 tokens, for 42,142 conservatively accounted tokens and nominal capacity of 25 attempts / 57,858 tokens. Aggregate Portal usage does not settle individual unknown attempts; retain those holds.

## Latency and execution policy

The prior 45-second transport cap was below two owner-observed successful Portal latencies. Source changes now bound each provider call at 120 seconds, the OpenMinion turn at 300 seconds, the Worker-to-runner request at 420 seconds, and the D1 execution lease at eight minutes. A workload is capped at two outbound requests; OpenMinion transport retries are disabled and every allowed follow-up must enter the same D1 reservation boundary. Workflow requests now return 202 with a durable job ID; the authenticated UI polls D1-backed status and renders the terminal outcome. Provider request ID, model identity, latency, and settlement source are stored per attempt when the pinned SDK exposes them. Timeout, cancellation, missing usage, or uncertain settlement remains `UNKNOWN` with its reservation retained.

These changes have passed controlled transport tests and local asynchronous browser fixtures. They are not yet deployed or exercised against Cortensor. The screenshot and aggregate Portal log do not identify the failed request's cause. See [Cortensor observations](docs/cortensor-observations.md) and [implementation evidence](docs/implementation-evidence.md).

## Production and next execution

- Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`; last committed SHA before this worktree is `51ffbd4841201ef9eaa4cbbcc67911e20ddd5df9`.
- Vercel, Worker, D1, Queue, Cron, and Render resources already exist. Exact deployments for this uncommitted change set remain to be performed and independently checked.
- D1 migration `0013` and the Portal snapshot row are already present in production. Migration `0014_attempt_transport_telemetry.sql` is additive and still must be applied before deploying the changed Worker.
- One prior BERTH Cron tick was observed in D1. It confirms the scheduled trigger writes a durable event, not recurring workload execution.
- Four historical unknown reservations remain untouched. Do not infer settlement from weekly aggregate usage.
- The full product is not complete: successful live OpenMinion execution, production profile and forecast, recurring run, multi-workspace RBAC, cross-workspace demand aggregation, complete security/recovery evidence, and submission artifacts remain open. See [the acceptance matrix](ACCEPTANCE_MATRIX.csv), [blockers](BLOCKERS.md), and [next executable work](docs/next-executable-task.md).
