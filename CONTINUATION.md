# BERTH continuation handover

Updated: 2026-12-18 19:15 UTC. Repository: `ometere123/berth`. Working branch: `work`.

## Demand exchange and planner unavailability (2026-12-18 19:26 UTC)

- Signed demand-contract exchange now supports consented import and portable download in the workspace, without displaying aggregate cohort information. Imported copies and non-declared inputs do not count toward the existing five-workspace and five-principal privacy floors. Withdrawal is local and cannot recall previously downloaded files. [Fixture evidence](evidence/local/consented-contract-transfer-20261218.json). M5.10 stays IN_PROGRESS; browser specs require hosted CI.
- Deterministic planner and simulator calls now normalize a boot page, unexpected response, timeout or upstream failure into a typed retryable 503 without forwarding response bodies or retrying on their own. Genuine structured input rejection remains distinct. The evidence-plan route does not persist a failed decision. Retry by requesting planning again; no keep-alives, provider calls, scheduled work or automatic execution retry. The pre-existing Render routing problem is separate.
- The owner authorized one same-commit restart of the free runner. Immediately before opening the dashboard, D1 showed no pending or active jobs, schedules or reservations. The connector does not expose restart, and the browser arrived at a signed-out Render dashboard. No restart as of this checkpoint. Before resuming from sign-in, verify the same service and workspace and recheck for active work.
- Changed tests: `apps/control-plane/tests/auth_session.test.mjs`, `tests/test_workspace_tenancy.py`, `apps/web/e2e/runner-health.spec.ts` and `apps/web/e2e/contract-transfer.spec.ts`. Run TypeScript, the bundled Worker fixtures, the Next build, and exact browser CI. Matrix remains 41 PASS, 33 IN_PROGRESS, 13 NOT_RUN, and 1 BLOCKED.

## Operations diagnosis checkpoint (2026-12-18 19:24 UTC)

- The first readiness-branch checkpoint (`c77598b`) passed its [exact CI run](https://github.com/ometere123/berth/actions/runs/50369577237). Queue, ledger and counterfactual follow-up `136f0a5232e169cc6e6d2ce85a5c6eb32260903f` is pushed; [exact CI run](https://github.com/ometere123/berth/actions/runs/50370382787) passed, including the local Worker, workspace-isolation and browser job steps. That follow-up had 115 non-browser core tests, 70 runner tests, and 48 Node Worker tests pass locally. The local Miniflare lifecycle suite could not start; CI, not those local subsets, must prove browser/Worker integration. The stored OpenMinion receipt passed integrity/authenticity verification; the sanitized stored plan passed constraint verification without claiming provider capacity or recomputing the omitted backend hash.
- Render workspace access was confirmed and used only for read-only inspection: the free service is not suspended, maintenance is off, branch `work` auto-deploys, and Render's control plane calls existing deploy `dep-dciilvcs728c738a33b0` / source `d64c91a548a17210b22f0ef7b69db414ec5f9e8e` live. Independent public checks at the configured host still returned Render 502 / `no-deploy`. The exact platform cause remains unproven. No restart or settings changes were made. Preserve original service, configuration and D1; do not substitute “Deploy latest commit” for a same-commit restart.
- The operator health check now detects a 2xx HTML/wrong-service response rather than marking it ready, distinguishes an upstream HTTP failure from an unconfirmed network/timeout result, and displays a verified runner response's reported revision without exposing internals or the execution token. Unit checks and the Next.js production build passed; browser coverage is included for exact CI. This is source work on a checkpoint branch, not a production recovery. Matrix remains 41 PASS / 33 IN_PROGRESS / 13 NOT_RUN / 1 BLOCKED.

## Queue and CI checkpoint (2026-12-18 19:17 UTC)

- Checkpoint branch: `checkpoint/berth-readiness`, based on `c77598bb289dfed44f4ef282ce51a42d7b52a7e6`. Production-linked `work` remains at `8cadc2e`. The branch-scoped Vercel config suppresses readiness deployments; it does not change the production branch. An earlier production-target Vercel attempt for `8cadc2e` failed in the ignore step because the prior deployment SHA was not present in the shallow clone; the actual production alias remained unchanged.
- Fixed the isolated workspace fixture's CI failure path: retry only an explicit local SQLite prepare-lock error with bounded delay, and don't treat unrelated SQL errors as the expected uniqueness denial. Mocked regressions passed; the full local Wrangler fixture did not run because the environment denied network interface enumeration. Exact checkpoint GitHub Actions is required.
- Queue authorization now checks the same workspace's exact unexpired approval at dispatch and before any new provider reservation. Delayed delivery after expiry/revocation cancels the undispatched job; a valid last occurrence still works after the schedule disables itself. Existing provider settlement is unchanged. Local Worker/SQLite fixtures test missed Cron catch-up, duplicate delivery, expiry, withdrawal and valid reservation. [Evidence](evidence/local/scheduled-approval-recovery-20261218.json). The quota-window checkpoint counts were 41 PASS / 32 IN_PROGRESS / 14 NOT_RUN / 1 BLOCKED.
- Expired running-job recovery now commits the job's unknown outcome and the pending attempt's unknown usage in one atomic D1 batch. Failure injection verifies both writes roll back and the next tick can recover the same lease. It does not redispatch or release tokens. See [atomic-recovery evidence](evidence/local/expired-run-atomic-recovery-20261218.json).
- Added offline counterfactual analysis of one quota dimension for a fixed job set, with integer bounds and a checked schedule. Independent enumeration, unknown-incumbent and CLI tests passed. The optimizer does not confer approval or provider reservations. M2.07 is IN_PROGRESS until integrated and verified in the operator flow. **Current matrix: 41 PASS / 33 IN_PROGRESS / 13 NOT_RUN / 1 BLOCKED.**
- Next work: recover the Render runner only after verifying the service/logs in the approved workspace, finish safe queue and ledger recovery, and verify the source checkpoint in exact CI. Keep submission paused. Reproduce local queue tests with `npm ci --prefix apps/control-plane` then `node --experimental-strip-types --test apps/control-plane/tests/lease_renewal.test.mjs`. Do not trigger production schedules or release reservations while testing.

## Product-readiness checkpoint (2026-12-18 19:15 UTC)

- Recovered the only original remote branch, `work`, at `8cadc2e965b3a830d9b93495830f1541cd09e8ad` (the base for this update). Its [exact GitHub Actions run #75](https://github.com/ometere123/berth/actions/runs/50366881550) failed in the isolated workspace fixture while preparing a local Wrangler SQLite statement (`SQLITE_BUSY`). The [previous engineering commit's run](https://github.com/ometere123/berth/actions/runs/50362668955) passed. Do not confuse the two.
- M2.02: added the declared UTC calendar/rolling quota compiler, authenticated deterministic runner entry point, and independent time-window tests. Matrix: **41 PASS, 32 IN_PROGRESS, 14 NOT_RUN, 1 BLOCKED**. The approval path and hosted deployment do not yet use this feature; no new provider telemetry or reservation is claimed. See [quota window setup and limits](docs/quota-window-planning.md).
- Verification: 6 targeted quota tests passed, 70 runner tests passed, and the core suite ran 107 tests (1 skipped). Evidence manifest verified 213 artifacts; 274 repository links passed before adding this checkpoint. No hosted resource was written, no deploy was started, and no inference was sent.
- Hosted read-only refresh: Vercel production is READY at `dpl_Fze4LtbwuQbxqhYtC4HAfKNqQY1L` from `a9437e1d5383313050190f59e50825929dbdf99c`; app, showcase, and registration responded 200 anonymously. Cloudflare `berth-control` serves secret-only deployment `5d28817f-b27c-4506-a710-9c984391cd82` at 100%, above code release `00119408-9591-422e-be7a-e93e68f6f6d0` from `a9437e1`; the one-minute Cron and queue are configured.
- Production D1 schema contains the migration 0023 session table and both indexes; no migration-history table was present. Zero active jobs/schedules; five jobs have unknown outcomes. The grant ledger shows 14 attempts, 5,746 confirmed tokens and 70,628 held across seven unresolved usage records. Preserve all holds. Headroom under the cumulative grant is 16 attempts and 23,626 tokens (76,374 accounted; provider rolling quota still unknown).
- Live Cloudflare configuration points to the Render runner. Its public `/healthz` returned HTTP 502 with `x-render-routing: no-deploy`; the old Render deployment record is historical. Next hosted step: confirm the correct Render workspace, inspect the current service and build/deploy logs, and recover plan/execution health without resetting D1 or sending inference merely to test.
- **No submission or sign-in attempted on behalf of the owner.** Submission is paused; focus on finishing and verifying the product. Earlier submission work and historic state below are context, not current instructions.
- Current files: `berth/quota_windows.py`, `apps/runner/berth_runner/main.py`, targeted planner/runner tests, `ACCEPTANCE_MATRIX.csv`, and the quota planning docs. Next code verification: use `bash apps/runner/install_runtime.sh` in the project venv, then `python -m unittest tests.test_quota_windows -v`, `python -m unittest discover -s apps/runner/tests -q`, and the manifest/link commands below. Check Render and Vercel Git integration before updating production-linked refs.

## Latest takeover checkpoint

- Fetched all remote refs and fast-forwarded clean `work` to `812547b766963d0603b553919c941d326d823138`; no other remote branches were advertised. This paragraph records the parent of the handover-only commit containing it.
- Exact GitHub Actions [run 50362668955](https://github.com/ometere123/berth/actions/runs/50362668955) succeeded for that commit. Existing counts remain 41 PASS, 31 IN_PROGRESS, 15 NOT_RUN, 1 BLOCKED; no criteria were reclassified.
- The earlier queue-recovery instructions below are historical and already completed. Next: independently verify the official submission route and current provider deployments, then address outstanding acceptance criteria with deterministic tests. The submission remains unconfirmed. No inference or database changes were made during this checkpoint.
- Vercel ignore behavior and hosted D1 ledger were last verified in the earlier records below; refresh before relying on them. No current provider status is asserted by this update.

## Takeover update (2026-12-18)

- Remote `work` and the clean checkout were verified at `84ce2e25cf2888684adf733cf4c82762eb4fea5d`. The queue-recovery work described below as uncommitted was committed in that revision; those older statements are historical and superseded here.
- GitHub Actions run [50349775730](https://github.com/ometere123/berth/actions/runs/50349775730) succeeded for that checkpoint. Evidence manifest check verified 213 artifacts; release link check passed 274 links. No inference or database writes were performed during this takeover.
- Next: inspect the latest deployment and D1 state read-only, then independently verify the official submission destination and remaining criteria. The recorded D1 ledger and deployment revisions below are historical until refreshed. This environment reports restricted outbound networking and no configured secrets; availability of provider access remains to be established.

- CI for `cebe925e4cfd593de6947c93ff99d33cc2c6885f` passed: [run 50360511810](https://github.com/ometere123/berth/actions/runs/50360511810). Corrected outdated deployment/CI claims in the draft submission body; deployment values remain historical, not freshly verified. Named hackathon specialist skills are not installed. A third-party project links DoraHacks event 2418 and Cortensor GitBook, but neither establishes current official submission requirements; verify against the organizer before submission.

## Hosted read-only refresh (2026-12-18 18:35 UTC)

- At takeover, remote `work` was `94d0fc1c289cc15decb164dd129bf8da2ecef3c5`; exact CI run [50361679428](https://github.com/ometere123/berth/actions/runs/50361679428) was still in progress. The four requested specialist skills were installed and read. No inference, deployment, or database writes occurred.
- Cloudflare D1 Studio read-only aggregate of `verification_attempts`: 14 attempts, 5,746 actual tokens, 7 null-usage attempts holding 70,628 tokens, 76,374 conservatively accounted. This confirms the previous cumulative accounting; internal grant headroom is nominally 16 attempts and 23,626 tokens against the prior 30/100,000 authorization. Provider rolling quota remains unknown. Preserve every unresolved hold.
- Cloudflare deployment list confirms Worker `berth-control` deployment `5d28817f-b27c-4506-a710-9c984391cd82`, version `8af7aa2f-9ff1-4005-94cc-9b23cfb8b8de`, 100%; its annotation identifies a secret-triggered release, following code version `00119408-9591-422e-be7a-e93e68f6f6d0` annotated source `a9437e1`.
- Render API confirms `berth-runner` live deployment `dep-dciilvcs728c738a33b0`, commit `d64c91a548a17210b22f0ef7b69db414ec5f9e8e`. Vercel access has not been established in this session; the earlier ignored-build configuration and READY revision remain historical observations.
- Next: verify official organizer rules and submission destination, inspect Vercel integration, and continue open execution/security/planning criteria with deterministic tests. Current prepared draft is not an official submission.

## Planner verification checkpoint

- Added `tests/test_planner_exhaustive.py`: 100 reproducible synthetic four-job problems (18 infeasible, 53 zero-optimum, 29 positive-optimum) compared CP-SAT objective/status to an independently implemented exhaustive enumeration, including overlapping windows, already-used capacity, ineligible jobs, varied priority and concurrency. ` .venv/bin/python -m unittest tests.test_planner_exhaustive -v` passed. This finite local test does not establish rolling-window generation, hosted correctness, or complete M2.02/M7.01; matrix statuses remain unchanged.
- The local core suite before that addition passed 102 tests (`.venv/bin/python -m unittest discover -s tests -q`). The system Python lacked pytest; the project uses unittest and the existing virtual environment.
- A read-only D1 schema query confirmed `auth_sessions` and both migration 0023 indexes exist; it returned no `d1_migrations` table. The official DoraHacks candidate URL returned an outbound proxy 403; authoritative submission requirements remain unverified.

## Submission route lead

- GitHub search found multiple open Hackathon #5 entries in [cortensor/community-projects](https://github.com/cortensor/community-projects/pulls), for example [PR #272](https://github.com/cortensor/community-projects/pull/272). The repository's README describes a general contribution workflow, an `apps/` entry, `PROJECTS.yml`, README, STATUS, RELEASE, and shared MIT license. PR #272 itself claims a separate DoraHacks BUIDL entry. These are useful leads, not authoritative confirmation of event-specific current requirements, eligibility, cutoff or that a PR alone constitutes submission. A GitHub PR search for BERTH in that repository returned no results; this is not proof of absence from DoraHacks.
- Do not submit until event-specific rules and destination are verified; direct access to the candidate event URL returned an outbound-policy 403. Prepare any required project contribution without exposing secrets or claiming submission.

## Exact revision and checkpoint status

- Latest pushed checkpoint: `e3377071f6051b7d0169698350ef0fe8d4d70f99`; GitHub confirms `refs/heads/work` points to this SHA. The working tree currently contains uncommitted queue-recovery tests/evidence and handover refreshes; `HEAD` remains e337707 until the next checkpoint is pushed.
- `git fetch origin work` updated only `FETCH_HEAD` in this checkout and left the tracking ref stale; `git ls-remote origin refs/heads/work` confirmed the pushed SHA. Before another push, compare the exact remote ref or update the tracking ref explicitly. Preserve history; do not reset or force-push.
- Product verdict: **incomplete**. Preserve the original 9 milestones and 88 acceptance criteria. Current matrix: **41 PASS, 31 IN_PROGRESS, 15 NOT_RUN, 1 BLOCKED**.

## Current objective

Urgently preserve resumable, pushed work while continuing final release and submission verification. Do not send another Cortensor request for a recording or routine proof. No production job or enabled owner schedule is active now. Existing completed live proof is historical and remains the sole successful scheduled OpenMinion run documented below.

## Completed and newly checkpointed work

- Existing production path: Vercel BFF → Cloudflare Worker/D1/Queue → Render FastAPI → OpenMinion 0.1.27 → Cortensor `oss-20b`; typed output, registered tool call, four acceptance predicates, settled accounting, signed receipt, measured provisional profile, exact verified plan and one-use schedule are preserved.
- Additive D1 migration `0023_revocable_sessions.sql` is applied and directly verified. Do not claim a D1 migration-history table; none exists.
- Hosted owner login/session/CSRF refresh/logout worked through normal endpoints. The two D1 session rows are revoked; no active owner session remains.
- Local privacy canary regression: 5 control-plane export/session tests, 17 runner API tests, and 3 public evidence-bundle tests passed. Canaries were synthetic, absent from exported/logged outputs, and no provider request was sent. Evidence: `evidence/local/privacy-redaction-canary-20261218.json`. M1.11 was updated to PASS only for those tested paths, with limits stated.
- Vercel project is Git-linked to `work` (production). Its ignore command skips `work` only when no `apps/web` paths differ from Vercel's previous successful source; frontend changes and other branches still build. For commits `1c4d9d5` and `e337707`, Vercel returned exit 0 and recorded both deployments as CANCELED/ignored. The prior READY deployment stays `a9437e1`; the first skip was followed by an HTTP 200 `/showcase` check. See `evidence/hosted/vercel-ignored-checkpoint-1c4d9d5-20261218.json` and `evidence/hosted/vercel-ignored-checkpoint-e337707-20261218.json`.

## In-progress files / current checkpoint contents

- `ACCEPTANCE_MATRIX.csv`, `STATUS.md`, `RELEASE.md`, `docs/implementation-evidence.md`, `docs/security-and-privacy.md`, `docs/SUBMISSION.md`, `CONTINUATION.md` — refreshed checkpoint/evidence record.
- `apps/control-plane/tests/auth_session.test.mjs` — added export redaction canaries.
- `apps/runner/tests/test_runtime_api.py` — asserts private canaries do not appear in error logs or responses.
- `evidence/local/privacy-redaction-canary-20261218.json` — no raw canary values.
- `evidence/hosted/vercel-ignored-checkpoint-1c4d9d5-20261218.json` and `evidence/hosted/vercel-ignored-checkpoint-e337707-20261218.json` — ignored build records; only the first includes the later public-route check.
- `evidence/local/checkpoint-ci-fix-1c4d9d5-20261218.json` — CI failure diagnosis and local repair verification. `evidence/local/queue-recovery-fixtures-e337707-20261218.json` — deterministic duplicate delivery and restart-state tests.
- Previously pending production evidence: `evidence/hosted/session-lifecycle-0023-20261218.json`; `evidence/hosted/d1-migration-0023-worker-deployment-20261218.json`.
- `evidence/evidence-manifest.json` was rebuilt for 213 artifacts after adding the second ignored-build and queue-recovery records; run the manifest check before push. Preserve all existing work and the user’s other changes.

## Uncommitted queue-recovery checkpoint (local only)

- Current working tree adds duplicate-delivery, expired-LEASED reclaim, and expired-RUNNING unknown-outcome regression coverage in `apps/control-plane/tests/lease_renewal.test.mjs`. Local Worker/D1 fixture suite passed 19/19; evidence is `evidence/local/queue-recovery-fixtures-e337707-20261218.json`.
- `ACCEPTANCE_MATRIX.csv` records M3.02 as IN_PROGRESS with additional local evidence and M3.10 as IN_PROGRESS (was NOT_RUN). The count is 41 PASS, 31 IN_PROGRESS, 15 NOT_RUN, 1 BLOCKED. Hosted queue restart/dispatch remains unverified.
- These changes are not yet committed or pushed at this handover update. Re-run the commands below, rebuild and check the evidence manifest, then commit/push and verify the remote ref and exact CI. Do not create schedules or inference for this test.

## Exact next implementation step

The immediate next executable step is to complete this focused queue-recovery checkpoint: run `python scripts/build_evidence_manifest.py --check`, `python scripts/check_release_links.py`, `git diff --check`, then commit and push the existing test/evidence/docs changes on `work`. Verify `git ls-remote origin refs/heads/work` equals the pushed commit and wait for its exact CI run. The current local suite is 19/19 queue/lease tests and 3/3 matrix/evidence tests. Do not trigger a production schedule or fresh inference. After the CI result, continue with the remaining open matrix requirements; do not treat local restart fixtures as hosted recovery proof.

## Verification already executed

- `node --experimental-strip-types --test apps/control-plane/tests/auth_session.test.mjs` — 5 passed, 0 failed.
- `PYTHONPATH=apps/runner python -m unittest discover -s apps/runner/tests -p test_runtime_api.py -v` — 17 passed, 0 failed.
- `python -m unittest discover -s tests -p test_public_evidence_bundle.py -v` — 3 passed, 0 failed.
- Exact GitHub Actions [run #67](https://github.com/ometere123/berth/actions/runs/50347583324) on `e337707` completed successfully; all workflow steps reported success. The earlier full-suite count from run #65 is retained in `STATUS.md` as historical baseline, not attributed to run #67.
- Exact-checkpoint run [#66](https://github.com/ometere123/berth/actions/runs/50345959471), ID `50345959471`, completed with failure at `tests/test_evidence_manifest.py::test_pass_rows_resolve_to_existing_artifacts_and_manifested_evidence`. Cause: explanatory prose was appended to a semicolon-delimited evidence path. The CSV was corrected to path-only references; the full local core suite then passed 102 tests. The correction was pushed as `e3377071f6051b7d0169698350ef0fe8d4d70f99`; exact run #67 passed on that commit. See `evidence/local/checkpoint-ci-fix-1c4d9d5-20261218.json`.

## Production deployments and database

- Vercel: project `berth-console`; app `https://berth-console-eight.vercel.app`; showcase `https://berth-console-eight.vercel.app/showcase`. Latest READY production deployment `dpl_Fze4LtbwuQbxqhYtC4HAfKNqQY1L`, source `a9437e1d5383313050190f59e50825929dbdf99c`; checkpoints `1c4d9d5` and `e337707` were intentionally ignored, not built.
- Cloudflare Worker `berth-control`: code version `00119408-9591-422e-be7a-e93e68f6f6d0` from `a9437e1`. Owner-authorized secret-only release `5d28817f-b27c-4506-a710-9c984391cd82`, version `8af7aa2f-9ff1-4005-94cc-9b23cfb8b8de`, serving 100%.
- D1: migration 0023 applied additively, schema verified; existing D1, Queue, DLQ and one-minute `* * * * *` Cron remain. No active owner schedule. No job is currently running; five historical jobs remain `UNKNOWN_OUTCOME`.
- Render: service deployment `dep-dciilvcs728c738a33b0`, runner source `d64c91a`.
- Do not deploy just to checkpoint docs or tests. Deploy the frontend only for a genuine frontend change/hosted verification, and the Worker/runner only for relevant production code changes after tests.

## Cortensor authorization and ledger

- Authorized cumulative owner grant: max 30 attempts and 100,000 conservative accounted tokens, free-plan only; eligible model `oss-20b`, `qwen` only when useful/eligible. Gemma4 conditional on documented team coordination. Paid OpenAI disabled.
- Last read-only production D1 ledger: 14 cumulative attempts, 5,746 provider-confirmed tokens, 70,628 tokens held for unresolved attempts; 76,374 conservatively accounted. Nominal internal grant headroom: 16 attempts / 23,626 tokens.
- Five owner jobs remain `UNKNOWN_OUTCOME`. Preserve all holds. Current provider rolling quota is `UNKNOWN`; the Free Plan/Portal snapshot is historical owner-reported evidence, not a live telemetry feed. Do not apportion aggregate Portal usage to specific requests.
- The prior inference grant remains valid, but no fresh inference is needed for this checkpoint or for the next deterministic queue/recovery tests. Never retry unknown attempts blindly.

## Authentication and secret binding names (values intentionally omitted)

- Worker owner binding: `ADMIN_PASSWORD`.
- Vercel encrypted development-only recovery escrow: `BERTH_OWNER_RECOVERY_PASSWORD` (not consumed by application code).
- Runner/provider binding names include `RUNNER_TOKEN`, `CORTENSOR_API_KEY`, `CORTENSOR_BASE_URL`, and `CORTENSOR_MODEL`; `OPENAI_API_KEY` exists but paid fallback remains disabled. Never print, export, commit, or put values in evidence.
- Normal production owner login, refresh, session lookup and logout were verified. Earlier malformed login probes must not be interpreted as proof the former password was invalid. Do not rotate or reset credentials again without a specific reason.

## Live execution, profile, plan, schedule, and receipt evidence

- Historical live job `5740470a-687d-41fd-9d9e-42e2119f45e8`, one-use schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c`.
- OpenMinion 0.1.27 on Cortensor `oss-20b`; registered read-only tool `lookup_berth_reference`; typed output passed four workload acceptance predicates.
- One provider attempt settled at 1,070 tokens; latency 184.781 seconds; end-to-end 188.338 seconds.
- Signed receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` independently verifies. The one-use schedule is disabled after completion.
- Provisional profile `c3814908-0636-488a-bbbc-d82ea3080550`: 3 complete observations (2 accepted, 1 failed). Do not describe it as a high-confidence estimate.
- Live artifacts: `evidence/live/openminion-run-af26ef07-observation.json`, `evidence/live/openminion-run-af26ef07-receipt.json`, plus evidence linked from `STATUS.md` and `docs/SUBMISSION.md`.

## Demo / submission

- Existing actual MP4: `evidence/hosted/berth-hackathon5-demo-20261218.mp4` (2:18.640), with `.vtt` captions and thumbnail/provenance. It is historical footage of public app/saved live evidence plus clearly labeled synthetic examples, not a fresh private run. No new inference was needed to record it.
- `README.md`, `docs/QUICKSTART.md`, `docs/ARCHITECTURE.md`, `docs/JUDGE_GUIDE.md`, `docs/BUILDING_BLOCKS_TESTED.md`, `docs/WHAT_WE_LEARNED.md`, `docs/BENCHMARKS.md`, `docs/LIMITATIONS.md`, `docs/REPRODUCIBILITY.md`, `docs/SECURITY.md`, `docs/DEMO_SCRIPT.md`, and `docs/SUBMISSION.md` are present; verify current links and consistency.
- Official Hackathon #5 submission destination/PR is unverified; no submission is claimed. `M8.07` remains NOT_RUN. Do not publish or claim an official submission without the actual authorized destination and successful confirmation.

## Resume commands

```sh
git fetch origin work
git status --short --branch
git rev-parse HEAD origin/work
python scripts/build_evidence_manifest.py --check
python scripts/check_release_links.py
node --experimental-strip-types --test apps/control-plane/tests/auth_session.test.mjs
PYTHONPATH=apps/runner python -m unittest discover -s apps/runner/tests -p test_runtime_api.py -v
python -m unittest discover -s tests -p test_public_evidence_bundle.py -v
```

Before each push, inspect `git diff --check`, run relevant tests, commit coherent work, push `work` without force, verify the remote SHA, then wait for GitHub Actions on that exact SHA. For frontend changes, run the frontend build and browser checks before production verification.

## Known failure modes and actions not to repeat

- A direct HTTP 200 from Cortensor is not a successful OpenMinion workload. Application output, predicates, settlement, durable job state, profile, plan, schedule and signed receipt must all be checked independently.
- Five old owner jobs and their 70,628 unresolved tokens are not to be retried, released or reclassified without request-specific authoritative evidence.
- Provider aggregate token/request counters cannot settle individual unknown attempts.
- Never use a public auth/debug bypass, inherited owner key, paid fallback, or a new grant.
- Do not classify all current provider quota as available; current rolling quota is `UNKNOWN`.
- Do not mark `M3.02`, `M3.10`, `M5.01`, `M6.02`, `M8.07` or any other row PASS based only on source inspection or tests unrelated to its evidence requirement.
- D1 has no `d1_migrations` ledger; do not claim that it does. Migration evidence is direct schema verification.
- No enabled owner schedule exists; do not create a recurring one or call one-use historical schedule “active.”
- Avoid Vercel production builds on documentation/test-only commits. The supported ignore step skips `work` only when `apps/web` is unchanged relative to the last successful deployment. Check the actual deployment list after push.
- Do not use skip-CI markers, reset the repository, force-push, remove existing evidence, or expose secret values.

## Full 88-criterion state

The complete matrix below is generated from `ACCEPTANCE_MATRIX.csv` at handover time. Evidence references remain in that CSV.

| ID | Requirement | Status | External/conditional |
|---|---|---:|---|
| M0.01 | Dedicated repository, architecture, threat model and baseline | **IN_PROGRESS** | no |
| M0.02 | Pinned OpenMinion and compatible Python, native dependency lock | **PASS** | no |
| M0.03 | Actual SDK agent with typed tools and capabilities; verified API | **PASS** | no |
| M0.04 | Cortensor Portal discovery and base URL/auth mapping | **PASS** | Portal key/access |
| M0.05 | Real authorized model-backed reference pack through SDK | **PASS** | authorized model credentials |
| M0.06 | Gemma4 model testing | **BLOCKED** | Gemma4 team authorization/capacity |
| M0.07 | Developer workflow runnable keyless from clean clone | **PASS** | no |
| M1.01 | Versioned manifests, plans, receipts, capacity schemas | **IN_PROGRESS** | no |
| M1.02 | Three real-purpose workload adapters with acceptance predicates | **PASS** | no |
| M1.03 | Natural language to validated workload via SDK | **NOT_RUN** | no |
| M1.04 | SDK tools/skills and genuine task/delegation/session/memory use where supported | **IN_PROGRESS** | no |
| M1.05 | Typed permissions/grants and revoke path | **IN_PROGRESS** | no |
| M1.06 | Model capability gating and configured vs actual identity | **IN_PROGRESS** | no |
| M1.07 | Per-run and per-attempt stage timing, attribution and safe identifiers | **PASS** | no |
| M1.08 | Token/usage capture, null and reason for unobservable counts | **PASS** | no |
| M1.09 | Latency quantiles, success/quality, sample size and uncertainty | **PASS** | no |
| M1.10 | Profile segmentation and staleness/invalidation | **IN_PROGRESS** | no |
| M1.11 | Privacy redaction for telemetry/exports | **PASS** | no |
| M1.12 | Real Portal usage/limit discovery where API grants it | **PASS** | Portal capability/access |
| M2.01 | Forecast recurring demand with explicit horizon and source distinctions | **PASS** | no |
| M2.02 | Calendar and rolling windows, UTC timezone/DST handling | **NOT_RUN** | no |
| M2.03 | CP-SAT planner for requests, tokens, concurrency and budget | **PASS** | no |
| M2.04 | Eligibility/hard-vs-flex deadlines, priority, availability and quality | **IN_PROGRESS** | no |
| M2.05 | Independent deterministic verifier of every hard constraint | **PASS** | no |
| M2.06 | Unknown capacity and UNKNOWN solver result never treated feasible/infeasible | **PASS** | no |
| M2.07 | Counterfactual minimum-change proof/bounds | **NOT_RUN** | no |
| M2.08 | Stable plan input hashes, revision invalidation and receipts | **IN_PROGRESS** | no |
| M2.09 | Seeded event simulation for bursts, outage, degradation/retries | **IN_PROGRESS** | no |
| M2.10 | Baseline vs scenario comparisons, backlog and missed deadlines | **PASS** | no |
| M3.01 | Durable D1 source of truth and constraints | **PASS** | no |
| M3.02 | Queue dispatch and bounded Cron recovery for actual due jobs | **IN_PROGRESS** | no |
| M3.03 | Atomic claims, lease expiry, heartbeat and monotonically increasing fence | **IN_PROGRESS** | no |
| M3.04 | Unknown remote outcomes held/reconciled, never blind retry | **IN_PROGRESS** | no |
| M3.05 | Idempotent occurrence, attempt, callback and event identifiers | **IN_PROGRESS** | no |
| M3.06 | Enforce usage reservations under concurrent jobs | **IN_PROGRESS** | no |
| M3.07 | Quota and spend hard stops with bounded per-call worst case | **IN_PROGRESS** | no |
| M3.08 | Retries with jitter/backoff for known retryable errors only | **IN_PROGRESS** | no |
| M3.09 | Pause/revoke/cancel and reconcile actual remote state | **IN_PROGRESS** | no |
| M3.10 | Cold start/restart safe runner dispatch | **IN_PROGRESS** | no |
| M3.11 | Real recurrence from approved grant to live useful output | **PASS** | host deployment and model access |
| M3.12 | OpenAI fallback policy with hard default zero-cost | **PASS** | no |
| M3.13 | Actual paid OpenAI comparison/fallback | **NOT_RUN** | owner authorizes affordable cap and key |
| M4.01 | Capacity contract creation with expiry, consent, revision | **PASS** | no |
| M4.02 | Cross-runtime canonical hashes and Ed25519 signatures | **PASS** | no |
| M4.03 | Evidence manifest links and provenance by mode | **PASS** | no |
| M4.04 | Contract import dedupe and supersession | **PASS** | no |
| M4.05 | Opt-in aggregation with minimum workspace count/suppression | **PASS** | no |
| M4.06 | Operator views observed vs declared vs estimated vs simulated | **NOT_RUN** | no |
| M4.07 | Explain minimum change and no actual capacity reservation | **NOT_RUN** | no |
| M4.08 | User consent withdrawal/data retention/export | **PASS** | no |
| M5.01 | Secure authentication and workspace RBAC | **IN_PROGRESS** | no |
| M5.02 | Professional responsive design system and full nav | **PASS** | no |
| M5.03 | Overview and provider connections screens | **PASS** | no |
| M5.04 | Workload studio and approval summary | **IN_PROGRESS** | no |
| M5.05 | Profiling lab with real observations/coverage | **IN_PROGRESS** | no |
| M5.06 | Capacity plan, constraints, detailed reasons and alternatives | **IN_PROGRESS** | no |
| M5.07 | Scenario explorer with interactive controls | **PASS** | no |
| M5.08 | Job/schedule operations and event timeline | **IN_PROGRESS** | no |
| M5.09 | Evidence ledger, receipt inspection and verify/download | **PASS** | no |
| M5.10 | Capacity contract exchange and operator aggregate | **IN_PROGRESS** | no |
| M5.11 | Settings, alerts, health and effective budget details | **NOT_RUN** | no |
| M5.12 | Public no-key read-only judge showcase with interactive fixture mode | **PASS** | no |
| M5.13 | Keyboard, focus, contrast, form/accessibility feedback | **PASS** | no |
| M5.14 | Loading, empty, offline/error, stale, skeleton and unknown states | **IN_PROGRESS** | no |
| M6.01 | One frontend and dedicated Cloudflare control plane free-tier config | **IN_PROGRESS** | no |
| M6.02 | Hosted Worker/D1/Queue/Cron deployment and migration | **IN_PROGRESS** | no |
| M6.03 | Native Python FastAPI Render deployment with SDK and OR-Tools | **PASS** | no |
| M6.04 | Public frontend URL connects to production API | **PASS** | authorized frontend deployment |
| M6.05 | No owner Docker, no paid resources, no artificial wake-ups | **NOT_RUN** | no |
| M6.06 | Secrets separated by runtime/deployment, HMAC and nonce | **NOT_RUN** | no |
| M6.07 | Resource bounds and operational runbooks | **NOT_RUN** | no |
| M6.08 | Migration/rollback and backups verified | **IN_PROGRESS** | no |
| M7.01 | Unit/property/contract/integration and static-analysis suites | **IN_PROGRESS** | no |
| M7.02 | Browser E2E Chromium and Firefox desktop/mobile | **PASS** | no |
| M7.03 | Negative security tests and dependency/license review | **IN_PROGRESS** | no |
| M7.04 | Actual Cortensor provider profile and evidence | **PASS** | Portal access |
| M7.05 | Second eligible model comparison | **NOT_RUN** | second model authorized/available |
| M7.06 | Real/fake separation across storage and reports | **PASS** | no |
| M7.07 | Independent single-command plan/receipt verification | **PASS** | no |
| M7.08 | Hosted fault/recovery test with no unsolicited public stress testing | **NOT_RUN** | authorized staging service |
| M8.01 | README and CLI setup with exact SDK workflow | **PASS** | no |
| M8.02 | Building Blocks Tested and What We Learned | **PASS** | no |
| M8.03 | Original bug report/fix if applicable | **NOT_RUN** | authorized, confirmed original issue and team scope |
| M8.04 | Evidence manifest/checksums, CI exact source and actual links | **PASS** | no |
| M8.05 | Video 1–5 min, honest real and synthetic sections | **PASS** | recording/upload permissions |
| M8.06 | Final public source and submission materials | **IN_PROGRESS** | authorized public repo access |
| M8.07 | Hackathon submission PR | **NOT_RUN** | submission authorization |
| M8.08 | Final status full matrix, actual commits, blockers, no overclaim | **NOT_RUN** | no |
