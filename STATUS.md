# BERTH status

**Release state: incomplete. Do not submit as complete.** The 45-second/provider-latency mismatch has been addressed with a bounded asynchronous execution path and a 120-second provider timeout. Portal evidence does not establish that an OpenMinion workflow completed; no authenticated production typed workflow has yet been verified.

## Current verification

- Acceptance matrix: **9 PASS, 32 IN_PROGRESS, 46 NOT_RUN, 1 BLOCKED** across all 88 criteria. The unknown-outcome recovery gate moved from NOT_RUN to IN_PROGRESS after hosted timeout/lease evidence and runner fault tests were linked; recovery is still incomplete. See [ACCEPTANCE_MATRIX.csv](ACCEPTANCE_MATRIX.csv).
- At pushed source revision `e6066f8588365464294dce293ee41b4bac26b55b`, exact GitHub Actions run #23 (`49777373132`) completed successfully. It ran core/control and runner tests, audits, TypeScript checks, Wrangler dry run, Next.js build, local vertical E2E and Playwright browser E2E.
- Local verification passed 49 core/control tests, 30 runner tests, the Worker TypeScript check and Next.js production build. A focused rerun passed 23/23 transport-guard tests and 5/5 Portal reconciliation tests. The 81.8-second fixture is virtual and sends no inference. Evidence is in [the reconciliation test record](evidence/local/portal-attempt-reconciliation-20261216.json) and [timeout regression](evidence/local/timeout-latency-fixture-20261216.json).
- Cloudflare Worker `berth-control` and D1 migration 0015 are deployed; anonymous reconciliation returns 401. Vercel sign-in is READY on `e6066f8`. Read-only Render checks reconfirmed `berth-runner` is live on the free plan at the earlier runner source commit `2cfdf6c`; runner source did not change in later commits. Deployment/ledger evidence is in [portal-attempt-reconciliation-deployment-20261216.json](evidence/hosted/portal-attempt-reconciliation-deployment-20261216.json).
- Production `/healthz` checks returned 200. D1 recorded a real scheduler `cron_tick`; this confirms Cron invocation only, not execution of an approved recurring workload. The production sign-in view was checked at 1440px and 390px; authenticated private screens were not available for browser verification. Screenshots and details are in [the production sign-in evidence](evidence/hosted/production-signin-verification-20261216.json).
- Anonymous `POST /api/v1/workflows/docs-assistance` returns 401 before queueing, so public visitors cannot use the private inference grant.

## Cortensor and timeout evidence

The owner-observed Portal snapshot on 2026-12-16 around 09:32 WAT showed Free Plan, session tokens 0/200,000, weekly tokens 7,360/2,000,000, recorded request counters 0/100 and 4/1,000, zero quota-limited attempts, and last counted request at 04:16 GMT+1. Request counters are recorded rollout telemetry, not verified provider-enforced request limits.

The owner-observed Portal request log records four successful `oss-20b` provider requests totaling 7,360 tokens at 17.1s, 34.2s, 72.4s, and 81.8s, plus one failed request. Two successes exceeded BERTH's earlier 45-second transport cap. BERTH now uses a 120-second provider call bound, a 300-second OpenMinion turn bound, a 420-second Worker-to-runner bound and an eight-minute fenced lease. The bounded async workflow returns a durable job ID for polling; uncertain attempts are held and not blindly replayed. These Portal records support a timeout mismatch but do not identify the failed request cause, reconcile individual D1 attempts, or prove a completed SDK workflow.

The deployed chain bounds each provider call at 120 seconds, the OpenMinion turn at 300 seconds, the Worker-to-runner request at 420 seconds, and the D1 execution lease at eight minutes. Workflow submission returns 202 and a durable job identifier; the authenticated UI polls job state. Each SDK-generated completion passes through the D1 reservation boundary. Timeouts, cancellation, missing usage, and unacknowledged settlement retain an unknown reservation.

The exact-ID reconciliation path is deployed. It records immutable owner-attested Portal detail and signs the BERTH receipt. Numeric usage affects only the matching attempt when its full provider ID and model are verified. It does not change workflow outcome or request count. Historical D1 rows without request IDs remain held; the Portal aggregate is not apportioned. No reconciliation was submitted during this verification.

The cumulative owner grant remains **30 attempts / 100,000 conservative tokens**, for free Cortensor inference using `oss-20b` or `qwen`; `oss-20b` is primary. The latest D1 read showed five historical attempts, 42,142 conservatively accounted tokens, four unknown attempts holding 42,026 tokens, and no active reservations. Nominal grant headroom is 25 attempts / 57,858 tokens. The Portal's aggregate weekly usage does not settle individual attempts. No unknown hold was released.

## Production evidence still missing

- No successful authenticated production OpenMinion workflow, measured production profile, evidence-backed production forecast, bounded recurring production execution, or signed live receipt is verified.
- The public interface and protected API are deployed, but production owner authentication was unavailable in this execution environment. No private workload action was attempted.
- Demand contract and cross-workspace aggregation, tenant RBAC, comprehensive recovery/security behavior, full OpenMinion building-block coverage, and official hackathon submission are not complete.
- Gemma4 remains blocked on coordination. Paid OpenAI inference and paid infrastructure remain disabled. Vercel free-tier eligibility and official submission permissions remain unverified.

See [blockers](BLOCKERS.md), [implementation evidence](docs/implementation-evidence.md), and the [next executable task](docs/next-executable-task.md). The public Cortensor request log must not be treated as evidence that an OpenMinion workflow completed.
