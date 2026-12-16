# BERTH status

**Release state: incomplete. Do not submit as complete.** The latency mismatch has been addressed in the deployed timeout policy and durable asynchronous execution path, but no authenticated production OpenMinion workflow has yet completed.

## Current verification

- Acceptance matrix: **9 PASS, 32 IN_PROGRESS, 46 NOT_RUN, 1 BLOCKED** across all 88 criteria. The unknown-outcome recovery gate moved from NOT_RUN to IN_PROGRESS after hosted timeout/lease evidence and runner fault tests were linked; recovery is still incomplete. See [ACCEPTANCE_MATRIX.csv](ACCEPTANCE_MATRIX.csv).
- At source revision `2cfdf6c232185eaf58af2d282cb56e284ec2a852`, the exact GitHub Actions run #20 (`49763472499`) completed successfully. It ran the core and runner suites, audits, TypeScript checks, Wrangler dry run, Next.js build, and browser E2E.
- Local verified results at that revision: 43 core/control tests, 29 runner tests, Playwright 4 passed and 2 skipped, plus one browser-driven synthetic vertical E2E with a verified synthetic Ed25519 receipt. The fixture E2E used zero provider requests.
- The current worktree adds a controlled regression for the owner-observed 81.8-second completion. All 30 runner tests pass; the new exact-head GitHub Actions run is still needed. The test simulates elapsed time and provider usage; it sends no inference. See [timeout fixture evidence](evidence/local/timeout-latency-fixture-20261216.json).
- Production Worker, D1, Queue, Cron, Render runner, and Vercel console are live on the same source revision. Current health checks return 200. D1 records a `cron_tick` at 2026-12-16 09:49:05 UTC. Deployment evidence is in [async-timeout-deployment-20261216.json](evidence/hosted/async-timeout-deployment-20261216.json).
- Anonymous `POST /api/v1/workflows/docs-assistance` returns 401 before queueing, so public visitors cannot use the private inference grant.

## Cortensor and timeout evidence

The owner-observed Portal snapshot on 2026-12-16 around 09:32 WAT showed Free Plan, session tokens 0/200,000, weekly tokens 7,360/2,000,000, recorded request counters 0/100 and 4/1,000, zero quota-limited attempts, and last counted request at 04:16 GMT+1. Request counters are recorded rollout telemetry, not verified provider-enforced request limits.

The owner also observed four successful `oss-20b` provider requests totaling 7,360 tokens at 17.1s, 34.2s, 72.4s, and 81.8s, plus one failed request. Two successes exceeded BERTH's earlier 45-second transport cap. This supports a client/provider timeout mismatch but does not identify the failed request cause, reconcile individual D1 attempts, or prove a completed SDK workflow.

The deployed chain bounds each provider call at 120 seconds, the OpenMinion turn at 300 seconds, the Worker-to-runner request at 420 seconds, and the D1 execution lease at eight minutes. Workflow submission returns 202 and a durable job identifier; the authenticated UI polls job state. Each SDK-generated completion passes through the D1 reservation boundary. Timeouts, cancellation, missing usage, and unacknowledged settlement retain an unknown reservation.

The cumulative owner grant remains **30 attempts / 100,000 conservative tokens**, for free Cortensor inference using `oss-20b` or `qwen`; `oss-20b` is primary. The latest D1 read showed five historical attempts, 42,142 conservatively accounted tokens, four unknown attempts holding 42,026 tokens, and no active reservations. Nominal grant headroom is 25 attempts / 57,858 tokens. The Portal's aggregate weekly usage does not settle individual attempts. No unknown hold was released.

## Production evidence still missing

- No successful authenticated production OpenMinion workflow, measured production profile, evidence-backed production forecast, bounded recurring production execution, or signed live receipt is verified.
- The public interface and protected API are deployed, but production owner authentication was unavailable in this execution environment. No private workload action was attempted.
- Demand contract and cross-workspace aggregation, tenant RBAC, comprehensive recovery/security behavior, full OpenMinion building-block coverage, and official hackathon submission are not complete.
- Gemma4 remains blocked on coordination. Paid OpenAI inference and paid infrastructure remain disabled. Vercel free-tier eligibility and official submission permissions remain unverified.

See [blockers](BLOCKERS.md), [implementation evidence](docs/implementation-evidence.md), and the [next executable task](docs/next-executable-task.md). The public Cortensor request log must not be treated as evidence that an OpenMinion workflow completed.
