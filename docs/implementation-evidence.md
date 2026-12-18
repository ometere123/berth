# Implementation evidence and limitations

## Current verified state — 2026-12-18 16:10 UTC

The executable source checkpoint is `39f18211361be741527675c9bbd3ae5427cbe61e`; the latest acceptance/evidence checkpoint is `843203f3c1b4d4b62fdbd2fca30333be940041c6`, both on branch `work`. Exact GitHub Actions [run #64](https://github.com/ometere123/berth/actions/runs/50326592846) completed successfully against checkpoint 843203f. It passed 99 core tests, 69 runner tests, the control-plane contract suite, strict dependency audits, TypeScript checks, Wrangler dry-run, production web build, local vertical E2E, workspace isolation, and 32 browser E2E tests. Vercel production deployment `dpl_GsfMWmT4G3JtK9cYySUsWSU7P2Dv` is READY from 843203f; root, registration, recovery, invitation, showcase and anonymous-session routes were rechecked in [hosted route evidence](../evidence/hosted/vercel-843-public-paths-20261218.json). Cloudflare Worker code remains at source `25c001e` and Render remains at runner source `d64c91a`; neither runtime source changed in the 39f/915a/527515a/843203f evidence and documentation releases. The [Worker deployment evidence](../evidence/hosted/cancellation-and-accounting-deploy-25c001e-20261218.json) remains the source-matched record for those services; the latest read-only D1 ledger is separately recorded [here](../evidence/hosted/owner-ledger-refresh-20261218T1515Z.json).

Production revisions: Vercel deployment `dpl_GsfMWmT4G3JtK9cYySUsWSU7P2Dv` is READY from source 843203f at the production alias. Cloudflare Worker deployment `56461f40-0fa7-47f8-a945-15240c00f5e0`, version `eb531260-a469-416c-9b36-28861b79189f`, serves 100% from source 25c. D1/Queue bindings, dead-letter queue, `* * * * *` Cron, observability settings, and the names of the four existing secret bindings were rechecked at that Worker release; secret values were never read or changed. No D1 migration was needed for the 39f/915a/527515a/843203f documentation/evidence releases. Render remains on deployment `dep-dciilvcs728c738a33b0` (runner source d64), which has no source changes in those releases. The 25c deployment check had an initial 503 followed by successful public route and anonymous-session checks; the source-843203f routes were also rechecked after deployment. No verification-only release created a job, schedule or inference attempt.

The one-use production schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c` completed job `5740470a-687d-41fd-9d9e-42e2119f45e8` through the authenticated BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion 0.1.27 → Cortensor `oss-20b` path. The registered read-only `lookup_berth_reference` tool ran; typed output passed four submitted predicates. Its provider attempt returned HTTP 200 and settled 1,070 tokens in 184.781 seconds; end-to-end execution took 188.338 seconds. The 3,098-token reservation settled to 1,070, with no retry. Its Ed25519 receipt verifies; the schedule automatically disabled after the single run. This is previously recorded production evidence, not a fresh run performed during this release.

The resulting profile `c3814908-0636-488a-bbbc-d82ea3080550` has three complete observations: two accepted applications and one failed application. Mean/p95 usage is 1,033/1,070 tokens; latency p50/p95 is 47.079/188.338 seconds. These small-sample estimates are provisional. The exact approved plan uses an earlier profile revision; its 16,000-token envelope is an internal conservative bound, not provider capacity. Reproduction is in [QUICKSTART](QUICKSTART.md).

Production self-service registration at `/register` was tested through Vercel BFF → Worker → D1. The test confirmed registration without invitation or platform-owner approval, one-time credentials, CSRF confirmation, logout/re-login, own-workspace scope, zero budget, execution disabled, provider quota `UNKNOWN`, no provider credential, cross-workspace budget denial, export and disablement. The owner grant did not change. A separate developer's real Cortensor credential and inference are not verified; see [onboarding evidence](../evidence/hosted/self-service-onboarding-20261218.json).

Session lifecycle work extends signed sessions with an additive D1 registry, an eight-hour idle expiry, a 24-hour absolute cap, browser refresh before idle expiry, CSRF-protected logout, and server-side family revocation. Legacy stateless cookies remain backward-compatible until expiry; refresh and logout persist a digest-only revocation marker. Disposable Worker/D1 tests cover owner and tenant scope, membership revocation, refresh, expiry, and logout; 40 focused Worker tests, 12 migration tests, control-plane type checking, the production web build, Chromium/Firefox UI tests, and local workspace isolation passed. The migration has **not** yet been applied in production, and the current production Worker still serves its prior revision; see the [read-only pre-migration quiescence check](../evidence/hosted/pre-migration-quiescence-0023-20261218.json) and [local session evidence](../evidence/local/session-lifecycle-0023-20261218.json). These tests are local evidence, not hosted verification. The historical successful OpenMinion receipt and schedule remain unchanged, and no inference or new schedule was started for this work.

The release adds owner-only job cancellation and credential/workspace revocation that stop future dispatch, fence late callbacks and retain uncertain token reservations. Local control-plane cancellation/accounting tests, type checks, and focused Chromium/Firefox cancellation UI tests passed before release; exact CI run #58 passed after the final accounting correction. A read-only post-deployment D1 snapshot found zero dispatchable jobs and enabled schedules; five historical `UNKNOWN_OUTCOME` jobs remain. The owner ledger has 14 attempts, 5,746 provider-reported tokens, seven attempts with unknown usage retaining 70,628 reserved tokens, and 76,374 conservatively accounted against the cumulative 30-attempt / 100,000-token authorization. Nominal internal headroom is 16 attempts / 23,626 tokens; current provider rolling quota is `UNKNOWN`. No holds were released, no inference ran, and no schedule was created. Cancellation has not been exercised on a live authenticated job; provider-side cancellation is not claimed.

The 88-row matrix now reads **40 PASS, 30 IN_PROGRESS, 17 NOT_RUN, 1 BLOCKED**. The reviewed additions are M1.02 (three typed workload packs and acceptance predicates; fixture tests and one genuine live docs pack), M4.08 (contract withdrawal removes consented demand from the aggregate, with hosted data export and retention behavior), M5.07 (interactive synthetic scenario and parity checks against the deterministic CP-SAT planner), and M7.06 (cross-mode bundle rejection and signed/sanitized live bundle checks). Focused local checks passed 41 runner acceptance/transport tests and 20 Worker/D1 tenancy/contract lifecycle tests. The exact CI for checkpoint `843203f` is run #64; the current follow-up changes only acceptance/evidence/documentation files, and its exact workflow is attached to the pushed branch revision. M3.09 is in progress after local tests and deployment. M3.12 passes deterministic paid-provider fallback denial, model/endpoint allowlisting, bounded output, response identity, and no-retry fixtures; see [fallback policy evidence](../evidence/local/openai-fallback-hard-deny-20261218.json). M3.03 remains partial without a post-release production heartbeat; M3.05 lacks hosted queue-redelivery and provider-idempotency evidence; M5.10 has local exchange/signature/consent/privacy tests but no hosted contract or independent cohort; M6.02 lacks a post-migration scheduled dispatch; M6.08 lacks a Cloudflare D1 restore; broader security and the remaining workload/planner requirements remain open. M7.03 and M8.06 are partial. No matrix status was raised solely on implementation claims.

The existing 2:18 captioned browser recording shows the public app, saved live evidence and separately labeled synthetic scenarios. It uses locally synthesized narration and did not trigger inference; it does not show a private session or fresh execution. No new model request was required for this release, so the existing video and receipt remain clearly labeled as historical evidence. The official submission destination remains unverified and no submission has been made. Gemma4 remains conditional; qwen has not been compared live; paid OpenAI is disabled.

> **Archive notice:** every section below is a historical development snapshot. Its uses of “current”, “latest”, “pending”, and “not yet deployed” refer to the date in that subsection and are superseded by the verified state above.

## Historical continuation snapshot before the latest live attempt — superseded

The following checkpoint notes are retained for history; current deployment,
grant, test, and workflow state is recorded above.

This section supersedes historical counts and deployment notes below. The
current pushed checkpoint is `ac291e7e98c893bf8fcb4e1c0606f45e34032052` on
`work`; its Vercel production deployment is READY, GitHub Actions run #38
passed on that exact commit, the Cloudflare Worker and additive D1 migration
0020 are deployed, and the graphite/violet redesign is published. The latest
local changes add runner timeout metadata, a dynamic Operations health view,
and documentation corrections; all code and browser checks have passed
locally but they are not yet committed or deployed. No live inference or active
schedule was started during these changes.

The last production D1 refresh found 6 attempts, 50,732 conservatively
accounted tokens, and 5 unknown-outcome attempts retaining 50,616 tokens.
Three docs-assistance jobs remain `UNKNOWN_OUTCOME`; there are no completed
measured profiles, verified production plans, schedules, or successful live
run receipts. One partial profile with zero measured tokens and an unknown
run remains explicitly incomplete; one signed receipt records an unknown
outcome. The cumulative authorized project ceiling remains 30 attempts and
100,000 accounted tokens; at that ledger snapshot, nominal remaining grant
headroom was 24 attempts and 49,268 tokens. Unknown holds have not been
released. There are no active owner jobs or schedules. Portal usage remains
the dated owner-provided observation below, not current telemetry.

The hosted Vercel BFF → Cloudflare Worker → D1 workspace smoke created two
zero-budget workspaces, accepted a one-time developer invitation, changed a
member role, revoked membership, rejected cross-tenant reads, denied enabling
execution without a verified workspace credential, logged out, and confirmed
the post-logout session was absent. Both workspaces were disabled after the
run. It sent zero provider requests and consumed zero owner grant attempts.
Credential ciphertext revocation and post-revoke reservation denial are
verified by the disposable local D1 fixture; no separate eligible workspace
provider credential was submitted in production. See
[`../evidence/hosted/workspace-isolation-20261218.json`](../evidence/hosted/workspace-isolation-20261218.json).

The anonymous production showcase passed Chromium review at 390, 768, 1024,
1440 and 1920px, with zero horizontal overflow, zero Axe violations, no
page errors, deterministic infeasible-case behavior, and a working JSON
download. It made no provider request. Sanitized public captures and the
machine-readable report are [`../docs/screenshots/production-showcase-mobile-20261218.png`](../docs/screenshots/production-showcase-mobile-20261218.png), [`../docs/screenshots/production-showcase-desktop-20261218.png`](../docs/screenshots/production-showcase-desktop-20261218.png), and [`../evidence/hosted/showcase-browser-review-20261218.json`](../evidence/hosted/showcase-browser-review-20261218.json).

At the latest production check the Vercel alias served commit `ac291e7` from
deployment `dpl_6ePmDmVbDC91CmHvDdghPxCsDkcc`; Worker `berth-control` version
26 served source `98d6925` with Queue, D1 and the existing Cron. Render remains
on `bed13fb`, whose runner source used a 120-second provider timeout. Current
source raises the bound to 240 seconds and reports its policy from `/healthz`;
that change has not yet been confirmed on the hosted runner. The successful
workspace smoke does not establish live OpenMinion execution.

At the ac291e7 historical checkpoint, local checks included 72 core tests and
40 runner tests, seven control-plane tests, a production Next build,
TypeScript, Wrangler dry run, pip-audit, npm audits, and the dual-browser suite.
Current test results are recorded in the status block above and
[`STATUS.md`](../STATUS.md).

The original matrix currently stands at 9 PASS, 40 IN_PROGRESS, 38 NOT_RUN,
and 1 BLOCKED; status is tracked row-by-row in
[`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv). M5.01 remains
`IN_PROGRESS`: hosted invitation, role, logout, tenant isolation and zero-
budget behavior passed, while session-renewal cases and hosted provider-key
ciphertext revocation have not been verified. Gemma4 remains conditional and
is not a required live test.

## Historical checkpoints and evidence

The last owner-identified completed CI checkpoint was `076fa015b2bd34bdc77c59b6f485c3fb42d54661` on `work`; exact GitHub Actions run [#35](https://github.com/ometere123/berth/actions/runs/50010202033) passed. It included 59 core tests, 35 runner tests, 3 profile regression tests, and 7 browser/vertical E2E tests. This is historical evidence, not CI for the current worktree.

The last owner-identified completed CI checkpoint was `076fa015b2bd34bdc77c59b6f485c3fb42d54661` on `work`; exact GitHub Actions run [#35](https://github.com/ometere123/berth/actions/runs/50010202033) passed. It included 59 core tests, 35 runner tests, 3 profile regression tests, and 7 browser/vertical E2E tests. The resumed local branch is `3658fe36b531bb801a0721efececb695da9d696d`, with additional runner and deployment-observability changes under verification. `origin/work` was an ancestor of this local revision at resume; no newer remote changes were discarded.

At that historical checkpoint, the matrix had 88 rows: 9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, and 1 BLOCKED. Owner login was verified through the normal route; workspace roles and tenant isolation still required adversarial checks. See the current matrix for updated local tests and production verification gaps.

Commit `e6066f8` adds an exact-request-ID Portal reconciliation migration and owner-only API. Its SQL, immutability, effective grant accounting, eligibility, and workflow-outcome behavior are covered by controlled tests. The D1 migration and Worker endpoint are deployed; the private UI is live on Vercel. The route rejects anonymous requests and is disabled in fixture mode. It signs an explicit `OWNER_PORTAL_DETAIL_ATTESTATION` envelope; this is BERTH's signed record of an owner attestation, not a provider-signed record. It never marks the OpenMinion workflow successful or releases an attempt count. Numeric token usage only replaces that specific D1 attempt's token hold when provider request ID and model exactly match. Missing numeric usage retains the entire hold. The four historical unknown attempts have no captured request IDs in D1, so none is eligible; the aggregate Portal figure is not used to settle them. Controlled test evidence: [`../evidence/local/portal-attempt-reconciliation-20261216.json`](../evidence/local/portal-attempt-reconciliation-20261216.json); hosted deployment and D1 evidence: [`../evidence/hosted/portal-attempt-reconciliation-deployment-20261216.json`](../evidence/hosted/portal-attempt-reconciliation-deployment-20261216.json).

The 81.8-second regression simulates the longest owner-observed successful latency, asserts the pinned adapter receives the 120-second timeout, and verifies success settlement. The resumed local suites passed 64 core/control tests and 36 runner tests, including no-retry unknown outcomes, cancellation, lost-settlement, bounded request-count, OpenMinion tool invocation under controlled fixtures, and known-5xx reservation tests. A virtual clock and fixtures were used; no new inference has yet been sent. Exact prior CI evidence is run #35 on the checkpoint above. Evidence: [`../evidence/local/timeout-latency-fixture-20261216.json`](../evidence/local/timeout-latency-fixture-20261216.json), [`../evidence/local/portal-attempt-reconciliation-20261216.json`](../evidence/local/portal-attempt-reconciliation-20261216.json), and [`../evidence/hosted/latency-timeout-release-verification-20261216.json`](../evidence/hosted/latency-timeout-release-verification-20261216.json).

Checkpoint CI run #35 reported browser/vertical E2E passed (7 tests). The current full local Playwright suite passes 16 tests with 2 configured local-vertical skips across Chromium and Firefox. The separate isolated local vertical run passes browser → Next BFF → Worker/D1 → fixture runner → signed receipt, performs no provider request, and confirms a verified synthetic plan and plan-bound queue schedule. The schedule is only created in disposable D1; no occurrence is executed. It also verifies workload persistence, acceptance predicates, exploratory CP-SAT planning, independent verification, seeded simulation, and receipt verification. This remains synthetic evidence, not proof of a live scheduled workflow. The dated latest run is [`../evidence/local/browser-local-worker-fixture-20261218.json`](../evidence/local/browser-local-worker-fixture-20261218.json), with its [`receipt`](../evidence/local/browser-local-worker-fixture-20261218-receipt.json), [verified schedule artifact](../evidence/local/plan-bound-schedule-fixture-20261218.json), and [desktop/mobile captures](screenshots/local-worker-fixture-20261218/). The 2026-12-16 fixture artifacts remain preserved as historical evidence.

## Hosted deployment verification at older checkpoints (historical)

- Vercel project `berth-console` is READY at [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app), deployment `dpl_GU3cMYc86eeRmeTWzbFgdMmLLmZz`, source revision `076fa01` at the time of owner-auth verification. Public root and showcase return 200. Normal owner login through the existing BFF succeeded; protected session and usage endpoints returned 200. This deployment predates the local workspace management and visual redesign changes; see [`../evidence/hosted/owner-auth-and-migration-20261217.json`](../evidence/hosted/owner-auth-and-migration-20261217.json).
- Cloudflare Worker `berth-control` is deployed as `berth-control`, version `2d7af929-8cb3-47fb-930b-541e518afe30`, with the existing D1, execution and dead-letter queues, and `* * * * *` Cron. Observability logs/traces are enabled with query strings redacted. Migration `0019_workspace_memberships.sql` was applied historically; migration `0020_workspace_execution_isolation.sql` is a local additive change and remains undeployed. The owner grant history remains unchanged. Evidence: [`../evidence/hosted/owner-auth-and-migration-20261217.json`](../evidence/hosted/owner-auth-and-migration-20261217.json).
- Render free service `berth-runner` is at [`https://berth-runner.onrender.com`](https://berth-runner.onrender.com). At resume it was serving an earlier source revision; the modified SDK runner still requires deployment and a hosted workflow check.
- Anonymous `POST /api/v1/workflows/docs-assistance` returned 401 `authentication required`; it did not enqueue inference.
- Combined deployment evidence is [`../evidence/hosted/async-timeout-deployment-20261216.json`](../evidence/hosted/async-timeout-deployment-20261216.json). Availability checks do not prove an authenticated job was run.

## Cortensor entitlement, request log, and accounting

The owner-observed Portal snapshot from 2026-12-16 around 09:32 WAT showed Free Plan; session tokens 0/200,000; weekly tokens 7,360/2,000,000; recorded request counters 0/100 (two-hour) and 4/1,000 (seven-day); zero quota-limited attempts; and last counted request at 04:16 GMT+1. Request counters are recorded rollout telemetry, not confirmed provider-enforced request limits. Evidence: [`../evidence/hosted/portal-snapshot-and-cron-20261216.json`](../evidence/hosted/portal-snapshot-and-cron-20261216.json).

The owner-provided Portal request log records four successful `oss-20b` requests totaling 7,360 tokens at 17.1s, 34.2s, 72.4s and 81.8s, plus one failed request. This is genuine provider feedback. It supports the timeout-mismatch finding below but does not match those requests to individual D1 attempts or demonstrate a successful OpenMinion workflow. Evidence: [`../evidence/hosted/cortensor-portal-log-observation-20261216.json`](../evidence/hosted/cortensor-portal-log-observation-20261216.json).

The immutable effective grant remains 30 attempts / 100,000 conservative tokens. The older D1 read recorded five attempts, 42,142 accounted tokens, and four unknown attempts holding 42,026 tokens; its nominal headroom was 25 attempts / 57,858 tokens. The later D1 refresh in the current snapshot records six attempts, 50,732 accounted tokens, and five unknown attempts holding 50,616 tokens. No unknown hold was released. The Portal aggregate of 7,360 weekly tokens does not reconcile individual D1 rows. Historical source evidence: [`../evidence/hosted/grant-extension-20261216.json`](../evidence/hosted/grant-extension-20261216.json), [`../evidence/hosted/d1-migration-0014-20261216.json`](../evidence/hosted/d1-migration-0014-20261216.json), and [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) / [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).

## Timeout investigation and controls

Earlier BERTH requests used a 45-second provider timeout. The owner-observed successful request latencies of 72.4s and 81.8s exceeded that bound, which supports a client/provider timeout mismatch. It does not explain the separate failed Portal request. The two historical OpenMinion jobs still have no typed result or provider request IDs; their D1 attempt rows remain unknown.

The queue consumer uses a 420-second Worker-to-runner deadline and an eight-minute fenced D1 lease. The local runner source now uses a 240-second provider request cap and a 390-second OpenMinion turn limit; the deployed runner has not yet been confirmed to use this updated cap. The latest hosted attempt ended after 120.414 seconds with HTTP 502 and no provider status, request ID, model, or usage, so provider outcome and latency root cause remain unknown. Workflow submission returns 202 with a durable job ID; browser disconnection does not cancel queued work. The corrected fixture requires the reviewed OpenMinion tool callback as well as typed output. Hosted live execution is still required to verify this timeout hierarchy. Redirect following is disabled, LLMCTL automatic retries are set to zero, and every SDK-generated completion is intercepted by the same reservation boundary. Known acknowledged upstream failures can only be retried through a new reservation; timeouts, cancellation, missing usage, and uncertain settlement halt execution and retain the unknown hold.

An additive reconciliation route is deployed for future attempts that capture an exact provider request ID. The owner must confirm the request detail in the authenticated Portal, including model, outcome, latency, and numeric total-token usage if shown. Dated aggregate usage and truncated request IDs are insufficient. Reconciliation is append-only, exact-ID/model checked, separately labeled in the UI, and signed by BERTH as an owner-attested record.

The pinned OpenMinion 0.1.27 path exercised in controlled fixtures includes a typed `Agent`, Pydantic result schemas, one local read-only `@tool`, per-job session ID, provider adapter, transport guard, per-attempt settlement, and multi-completion tool turn requiring recorded local tool invocation. Tests cover concurrent reservation, timeout/cancellation, missing usage, lost settlement, redirect denial, authorized models, and known-failure follow-up through a fresh reservation. These are fixture results, not live Cortensor results. Native Cortensor function calling, durable OpenMinion memory, delegation, and all other optional SDK features are not claimed as production-tested.

User-authored acceptance criteria are bounded deterministic predicates rather than arbitrary prompt text. The Worker rejects unsupported predicates before saving or queueing inference; the runner validates them before creating an OpenMinion runtime and evaluates each against typed output; the Worker marks a job successful only when every submitted criterion has a matching `PASS`. Predicate checks are included with receipt quality evidence, and failed output is excluded from successful profile samples. The synthetic local browser workflow verified a 422 rejection for unsupported prose before provider dispatch, then executed a fixture workload with each supported criterion checked. Latest dated evidence: [`../evidence/local/browser-local-worker-fixture-20261218.json`](../evidence/local/browser-local-worker-fixture-20261218.json). The previously recorded live production workload also used this path and passed four submitted predicates; these predicates verify fields, citations, text, arrays, uncertainty and the incident tool boundary, but do not establish semantic truth.

The Portal-compatible endpoint is `https://api.cortensor.app/v1/chat/completions` with Bearer authentication; BERTH does not duplicate `/v1`. `oss-20b` is primary and `qwen` is an eligible alternative. Gemma4 remains conditional. Paid OpenAI fallback is disabled.

## Limits and reproduction

This paragraph records a superseded 2026-12-16 checkpoint, before the successful production OpenMinion workflow described at the top of this document. At that earlier point, no successful authenticated production OpenMinion job, complete measured profile, evidence-backed forecast, approved recurring production job, or successful signed live receipt had been verified; the only production receipt represented an unknown outcome. The subsequently verified live workflow, measured provisional profile, plan-bound one-use schedule and signed receipt are linked above and in [STATUS.md](../STATUS.md). Historical statements about migration 0020, runner deployment and the timeout hierarchy below apply only to that earlier checkpoint.

For fixture-only OpenMinion tests, run `python -m unittest discover -s apps/runner/tests -v`. For the synthetic browser-to-Next.js-to-Worker/D1 vertical workflow and independently verifiable synthetic receipt, run `python scripts/run_local_vertical_e2e.py`. Neither command sends provider inference.
