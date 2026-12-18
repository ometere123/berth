# Implementation evidence and limitations

## Current verified state — 2026-12-18

The current source checkpoint before the new diagnostics edits is
`5dcbd90e50d4d19109e6155be3a2e54e0b0f67ca` on `work`; exact GitHub Actions run
[#41](https://github.com/ometere123/berth/actions/runs/50219637680) passed on
that commit. The present worktree adds safe SDK completion diagnostics,
response-contract regression tests, and updated evidence. Those changes have
passed local tests but require a new exact-commit Actions run and deployment.

The production UI and control plane are deployed. The latest observed source
revision for the frontend and runner predates this diagnostics change; the
Cloudflare Worker, D1, Queue and one-minute Cron are present. Exact production
service revisions must be refreshed from their platform records after the new
runner revision is pushed.

Production job `d8593e06-e19e-439b-9979-739d3aacc641` had an `oss-20b`
provider attempt return HTTP 200, 690 tokens and 33,645ms latency. Render
reported an application `ValueError`, and the Worker persisted
`UNKNOWN_OUTCOME`; no typed output or accepted predicates were retained. The
original response body and failing substep were absent from the authorized
D1/evidence stores. This cannot be replayed or attributed to a specific SDK
normalization bug. Earlier job `6a8f01e2-b5ab-45ee-865f-e8c67f64b6a2` received
two HTTP 502 responses with the unadvertised-function message. Details are in
the [hosted response/application mismatch record](../evidence/hosted/openminion-provider-response-application-unknown-20261218.json).

The read-only D1 snapshot at `2026-12-18T04:17:56.678Z` records 9 cumulative
attempts, 806 provider-reported tokens, 71,434 conservative project tokens,
and 70,628 held across 7 attempts with unknown token usage. The nominal grant
headroom is 21 attempts / 28,566 conservative tokens. There are no active jobs;
three partial-telemetry profiles and three non-success receipts remain; no
complete profile, verified plan, enabled schedule or active demand contract is
present. No historical holds were released. See the
[latest D1 evidence](../evidence/hosted/d1-ledger-read-20261218-response-diagnostics.json).
Owner-provided Free Plan details remain historical (2026-12-16), not live
quota telemetry.

The new source preserves one OpenMinion SDK completion after the registered
read-only tool executes and keeps the provider request inside the D1
reservation/settlement guard. It sets automatic retries to zero, caps each
workload at one outbound request, and records safe validation stage, response
shape, presence/length metadata, finish reason, token usage, and exception
class/message length. It does not persist prompts, response bodies, reasoning
or unrestricted exception strings. A 512-token output cap is covered by
fixtures; the prior 690-token usage does not prove truncation was the historical
cause.

Local verification on the current source: 72 core tests, 61 runner tests,
control-plane TypeScript and 16 Node tests, Wrangler dry run, Next.js production
build, local vertical browser fixture, isolated two-workspace Worker/D1 test,
and 16 Chromium/Firefox browser cases passed (2 configured local-vertical
skips). npm audits found zero vulnerabilities; `pip-audit --strict` passed in a
fresh temporary environment built with the repository's pinned patched
OpenMinion wheel and runner lock. The task-specific test and limitation record
is [here](../evidence/local/openminion-completion-contract-20261218.json).
Fixtures and screenshots are not live provider evidence.

The 88-row matrix currently records 9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, and 1
BLOCKED. These counts do not treat fixtures as hosted or live evidence.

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

User-authored acceptance criteria are bounded deterministic predicates rather than arbitrary prompt text. The Worker rejects unsupported predicates before saving or queueing inference; the runner validates them before creating an OpenMinion runtime and evaluates each against typed output; the Worker marks a job successful only when every submitted criterion has a matching `PASS`. Predicate checks are included with receipt quality evidence, and failed output is excluded from successful profile samples. The synthetic local browser workflow verified a 422 rejection for unsupported prose before provider dispatch, then executed a fixture workload with each supported criterion checked. Latest dated evidence: [`../evidence/local/browser-local-worker-fixture-20261218.json`](../evidence/local/browser-local-worker-fixture-20261218.json). These predicates verify fields, citations, text, arrays, uncertainty and the incident tool boundary; they do not establish semantic truth. No live production workload has used this new path.

The Portal-compatible endpoint is `https://api.cortensor.app/v1/chat/completions` with Bearer authentication; BERTH does not duplicate `/v1`. `oss-20b` is primary and `qwen` is an eligible alternative. Gemma4 remains conditional. Paid OpenAI fallback is disabled.

## Limits and reproduction

No successful authenticated production OpenMinion job, complete measured production workload profile, evidence-backed production forecast, approved recurring production job, or successful signed live run receipt has yet been independently verified. The only production receipt represents an unknown outcome. Owner authentication was established through the normal `/api/v1/auth/login` path. Only the authorized `ADMIN_PASSWORD` was rotated; `SESSION_SECRET`, runner and signing secrets were preserved. An encrypted development-only Vercel environment secret stores the recovery copy; the app and client do not reference it. Anonymous protected routes continue to deny access. Migration `0020` and the workspace UI are deployed at the current checkpoint; Render still needs the current timeout source and workspace credential scope deployed.

For fixture-only OpenMinion tests, run `python -m unittest discover -s apps/runner/tests -v`. For the synthetic browser-to-Next.js-to-Worker/D1 vertical workflow and independently verifiable synthetic receipt, run `python scripts/run_local_vertical_e2e.py`. Neither command sends provider inference.
