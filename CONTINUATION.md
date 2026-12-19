# BERTH continuation handover

## Hackathon package and film checkpoint (2026-12-19 05:02 UTC)

The source branch is `work`; origin was last verified at `cfb4dc2c72808327972dd4c1451b81a3ae98723e`. The current worktree changes are not committed yet. User authorization to push `work` and update the existing Vercel showcase remains active. Once committed, push and verify exact-commit GitHub Actions and the resulting Vercel deployment before reporting a release SHA.

- **UI regression:** the previous CI failed in `showcase-capacity.spec.ts` and `workspace.spec.ts` because assertions still expected the former page headings. The showcase has a compact mobile `Create workspace` action in the hero so registration remains reachable without overflowing navigation. The product/demo revision `18fe9ef4db09b93c54770611f1b14b7782332783` passed exact-commit GitHub Actions [run #81](https://github.com/ometere123/berth/actions/runs/50445002651). The full targeted local browser suite passed 18/18 across Chromium and Firefox; local verification also passed web production build, 103 core tests, 69 runner tests, control-plane TypeScript, video TypeScript, evidence-manifest check (219 artifacts), 273 relative Markdown links across 52 files, and `git diff --check`. Vercel production deployment `dpl_E4qFZycWdXoQPwHC57TfAK8Ga2Fg` is READY on `18fe9ef`; the public alias returns HTTP 200 and includes the mobile registration action. The first automatic Vercel deployment was canceled by the configured ignore-build step; a single forced Git deployment completed successfully using a per-deployment override, without changing persistent project settings.
- **New demo:** a continuous ElevenLabs Daniel narration take and character timing were saved before the temporary key expired. Current film source is `apps/berth/video/`; a fresh Playwright capture of `/showcase` was recorded at 1920×1080. The final render is `apps/berth/video/out/berth-hackathon5-demo.mp4`, SHA-256 `1aef76beaed4b6559adcce50c508d762c4f1566389eec5be0b94ca4cb726462e`. It is H.264/AAC, 1920×1080, 30 fps, 148.416 seconds, with SubRip/WebVTT captions and a thumbnail. `npm run render`, representative-scene stills, `npm run audio`, repeatable audio/caption hashes, and TypeScript compilation passed. The rendered audio peaks at -7.6 dBFS. A timestamped [`film claim map`](apps/berth/video/EVIDENCE.md) links every factual claim to its source. The film distinctly labels fresh UI footage, saved historical model evidence, and synthetic replay. It reports that the comparison does **not** run three independent implementations and the simple queue ties BERTH on modeled outcomes.
- **Public cleanup:** submission and judge materials now describe the exact SDK boundary (`APIRuntime`, registered local read-only tool, `APIRuntime.llm.client.complete`), point to the new demo, and preserve the synthetic-evaluation limitation. Historical UI captures were renamed generically. The previous demo remains under dated evidence but is marked superseded for submission. No external project names remain in the public BERTH copy; no credential pattern was found in the working tree. Evidence manifest check verified 219 artifacts; release link check passed 273 relative links across 52 Markdown files.
- **Community submission:** `/workspace/work/community-projects` is checked out on local branch `dev-ometere123`, based on current `cortensor/community-projects:main` (`819739cd17d1327923fa60219367d040f89d831d`). Prepared branch tip is `f16ca02`; it contains `apps/berth/` (`README.md`, `STATUS.md`, `RELEASE.md`, MIT license) plus root `PROJECTS.yml`. PR description draft: `/workspace/work/berth-community-projects-PR.md`. All project README links were checked; the DoraHacks URL responds to a method/WAF challenge and requires a normal browser. No fork push or PR publication occurred. The locally inspected upstream repository's contribution guide requires an `apps/` project, root project index, and README/STATUS/RELEASE under the shared MIT license. Public examples #279, #271 and #270 were checked for format and evidence conventions.
- **Experiment boundary:** the published frozen matrix remains deterministic synthetic policy replay, not execution of competing independent implementations. It reports a tie between the modeled static queue and BERTH; planner gain remains unproven. Do not call it an execution benchmark. A new three-implementation fault-injection benchmark was not built in this checkpoint.
- **Event submission:** the last checked DoraHacks listing names December 18, 2026 Pacific Time. A fresh page request now hits its AWS human-verification challenge; exact cutoff time and current BUIDL acceptance could not be independently verified. The user will submit the DoraHacks entry. Do not claim it is submitted. An upstream PR still requires user authorization and a fork/push route; the owner's fork was not found at the last read-only check.

**Next executable steps:** commit this final handover update on `work`, push under the existing authorization, verify the exact-commit CI (Vercel should correctly skip this docs-only commit while the production deployment remains on the verified UI/demo revision), and refresh the branch SHA. Then request authorization plus a fork/push route to publish `dev-ometere123` as a PR to `cortensor/community-projects:main`. No paid OpenAI or Cortensor inference was used for the video.

## Hackathon scope and visual-system checkpoint (2026-12-19 03:02 UTC)

Current checkout is `/workspace/berth`, branch `work`; published checkpoint is `c88a6042b7041870adb3dc4ef79695001eddec7f` (product/UI commit `4abc6453b4b173bc61c47108632f71c1af5d3662`). Read-only `ls-remote` and Vercel deployment checks confirm the branch and production showcase are updated. Deployment `dpl_5L7YExnrRsomxZDTGa4EAmhCaGLv` is READY and serves `https://berth-console-eight.vercel.app`. The project ignore-build command was corrected so missing previous Git objects trigger a build; other commits continue to be skipped when `apps/web` is unchanged. No provider inference, production database mutation, external hackathon submission, upstream issue, or PR was made during this milestone.

- **Narrow product claim:** BERTH makes OpenMinion execution results and provider-usage uncertainty visible, then gates later work against an internal bound. The captured live task used OpenMinion 0.1.27, Cortensor `oss-20b`, the registered read-only tool and four deterministic checks; the saved receipt independently verifies 1,070 provider-reported tokens / 184.781 seconds. The profile remains three observations and provisional.
- **OpenMinion high-level Agent feasibility:** the recorded high-level route returned HTTP 502 twice (`Model returned a function that was not advertised in this request`) and preserved both as unknown outcomes with 20,012 held tokens. No additional inference was spent. The usable path keeps OpenMinion's registered tool execution and uses its public `APIRuntime.llm.client.complete` adapter for a single schema-guided completion under BERTH's reservation/validation boundary. This is a pinned integration compatibility result, not an upstream defect claim.
- **Defining comparison:** [frozen protocol](docs/benchmark-protocol-2026-12-19.md), deterministic offline script `scripts/replay_hackathon_failure_matrix.py`, committed output `evidence/local/hackathon-failure-matrix-20261219.json`. Synthetic policy replay: direct calls 6/7 valid responses but 0 durable completions, 2 duplicate submissions, 9,000 token budget overrun, 40 normalized capacity units over budget, and 21,055 known-use accounting error tokens; static queue and BERTH each 3/7 durable completions, two unknown holds totaling 32,000 tokens, no modeled budget violation, duplicate, or unnecessary capacity refusal. Static queue ties BERTH; extra planner value is unproven. This does not execute a second queue implementation or predict provider reliability.
- **Upstream status, checked 2026-12-19:** OpenMinion #888, #990, #943 remain open; related proposed PRs #1001, #945 and #953 remain open. No novel upstream defect/fix was established; see [`docs/what-we-learned.md`](docs/what-we-learned.md). Feedback remains an unpublished draft.
- **Visual system:** the public pages and private workspace now use a consistent ink/indigo/ivory/bronze palette, Geist typography, capsule navigation, radial hero treatment, and responsive workspace surfaces while preserving BERTH identity. Historical captures: [`docs/screenshots/berth-ui-review-20261219/`](docs/screenshots/berth-ui-review-20261219/). Chromium route review passed six public routes at 1920/1440/1024/768/390 px with no horizontal overflow and no axe findings at 1440/390. UI screenshot fixtures for the signed-in workspace are synthetic.
- **Verified locally:** `npm run build --prefix apps/web` passed; `.venv/bin/python -m unittest discover -s tests -q` 103/103 passed after updating the palette assertion to the requested design system and keeping its green-hue prohibition intact; runner tests 69/69 passed; `npm run check --prefix apps/control-plane` passed; receipt authenticity/integrity and plan constraints verified; saved-trace replay reproduced; evidence manifest verifies 219 artifacts; `scripts/check_release_links.py` passed 244 relative links across 49 files. A manual Chromium route/axe check covered public landing/showcase/sign-in/register/recover/invitation; existing control-plane baseline security tests were not changed.
- **Official submission gate:** DoraHacks event `https://dorahacks.io/hackathon/2418/detail` and linked Cortensor docs confirm a public source/README, meaningful OpenMinion 0.1 SDK workflow, working example, 1–5 minute model-backed demo, Building Blocks Tested, What We Learned, BUIDL entry, and a PR to a dedicated Hackathon #5 repo. Deadline is listed as Dec 18, 2026 Pacific Time; page directs entrants to check exact cutoff on DoraHacks. At 2026-12-19 03:30 UTC (Dec 18, 19:30 PT), the exact cutoff was not displayed in the public page text. The PR repo URL remains unconfirmed (event text says it would be announced before kickoff), and fork/star/follow actions are unverified. User said they will submit the BUIDL and PR; none has been submitted by this work. Source, setup and evidence are now on public branch `work`.
- **Next executable step:** user handles DoraHacks submission and any account-specific participation steps. Do not create a BUIDL or PR in this thread. If later asked to diagnose deployment failures, the permanent Vercel ignore-step setting now handles a missing prior commit and skips only when `apps/web` has not changed. No Cloudflare or Render changes were made.

Updated: 2026-12-18 17:24 UTC. Repository: `ometere123/berth`. Working branch: `work`.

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
