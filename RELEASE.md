# BERTH release record — 2026-12-18 17:24 UTC

**Release verdict: incomplete.** Existing live OpenMinion execution and scheduled evidence remain valid; the latest release adds revocable session storage, hosted migration/deployment verification, and an authenticated session lifecycle check. The 88 acceptance criteria are not all met.

## Revisions and production state

- Git: `ometere123/berth`, `work`, latest pushed checkpoint `e3377071f6051b7d0169698350ef0fe8d4d70f99`; the remote branch tip was independently confirmed with `git ls-remote`.
- CI: exact checkpoint [run #67](https://github.com/ometere123/berth/actions/runs/50347583324) passed on `e337707` after correcting the M1.11 evidence_ref to file-only paths. Earlier run #66 failed on that evidence-reference parser issue.
- Frontend: Vercel deployment `dpl_Fze4LtbwuQbxqhYtC4HAfKNqQY1L`, READY from `a9437e1`; production app is [berth-console-eight.vercel.app](https://berth-console-eight.vercel.app), public showcase `/showcase`.
- Vercel Git is linked to the `work` production branch. An ignored-build command skips that branch when only non-`apps/web` paths changed; commits that change the frontend continue to build. Vercel records for `1c4d9d5` and `e337707` are `CANCELED` because the ignore command returned exit code 0; this is the configured skip, not a failed build. The previous READY production deployment remains `a9437e1`, and `/showcase` returned HTTP 200 after the skip. Evidence: [ignored checkpoint 1c4d9d5](evidence/hosted/vercel-ignored-checkpoint-1c4d9d5-20261218.json), [ignored checkpoint e337707](evidence/hosted/vercel-ignored-checkpoint-e337707-20261218.json).
- Control plane: Worker code version `00119408-9591-422e-be7a-e93e68f6f6d0` from `a9437e1`; migration 0023 applied additively. The explicit owner-authorized secret rotation created secret-only deployment `5d28817f-b27c-4506-a710-9c984391cd82`, version `8af7aa2f-9ff1-4005-94cc-9b23cfb8b8de`, serving 100%. D1 and Queue bindings, DLQ and the existing one-minute Cron remain. D1 has no migration-history table; schema verification is direct, not a migration-ledger claim.
- Runner: Render deployment `dep-dciilvcs728c738a33b0`, source `d64c91a`; no runner source changed here.
- Evidence: [hosted session lifecycle](evidence/hosted/session-lifecycle-0023-20261218.json), [D1 migration and Worker deployment](evidence/hosted/d1-migration-0023-worker-deployment-20261218.json), [local session tests](evidence/local/session-lifecycle-0023-20261218.json), and [pre-migration quiescence](evidence/hosted/pre-migration-quiescence-0023-20261218.json).

## Production execution proof

The previously completed scheduled workload (`5740470a-687d-41fd-9d9e-42e2119f45e8`) used OpenMinion 0.1.27 and Cortensor `oss-20b`, invoked the registered `lookup_berth_reference` tool, validated typed output, and passed four acceptance predicates. Its sole provider request settled at 1,070 tokens and 184.781 seconds. Signed receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` passes independent verification. The one-run schedule is disabled. This is historical live evidence; no new inference was necessary for this release.

Production profile `c3814908-0636-488a-bbbc-d82ea3080550` has three complete observations, two accepted app runs, and one failed app run; it is explicitly provisional. The verified plan, job observation, receipt and plan/schedule binding are linked in [`STATUS.md`](STATUS.md) and [`docs/SUBMISSION.md`](docs/SUBMISSION.md).

## Owner authentication and accounting

The normal same-origin BFF login, session, refresh, renewed session, and logout endpoints returned success; logout left two revoked D1 session rows and no active session. The anonymous session endpoint returns HTTP 200 with `data: null`. The owner-authorized replacement for Worker secret `ADMIN_PASSWORD` is stored in Vercel as encrypted development-only `BERTH_OWNER_RECOVERY_PASSWORD`; it is not wired into app code. The earlier scripted failure was caused by a test harness line-ending/input issue and did not prove the previous password invalid; rotation still occurred under the user's explicit authorization. The task runtime's injected `ADMIN_PASSWORD` was not updated. Future sessions should retrieve the encrypted Vercel value through the connected Vercel secret API. No value is published. See [session evidence](evidence/hosted/session-lifecycle-0023-20261218.json).

Read-only D1 still reports 14 cumulative attempts, 5,746 confirmed tokens, and 70,628 tokens held for unresolved attempts: 76,374 conservatively accounted against the 30-attempt / 100,000-token authorization. Nominal internal headroom is 16 attempts / 23,626 tokens; current provider rolling quota is `UNKNOWN`. Five owner jobs remain `UNKNOWN_OUTCOME`; no owner schedule is enabled. No reservation was released or new inference attempt created.

## Acceptance and demo state

The original matrix now records **41 PASS, 31 IN_PROGRESS, 15 NOT_RUN, 1 BLOCKED**. M1.11 is supported by local synthetic canary tests across workspace export, runner failure logs/responses, and public evidence bundle checks; no inference was sent. Broader role-administration attacks and post-migration scheduled dispatch remain open. Local queue fixtures now cover duplicate queue delivery, expired LEASED recovery with a new fence, and expired RUNNING unknown-outcome preservation (19/19 tests); M3.02/M3.10 remain IN_PROGRESS pending hosted verification. See the [privacy regression evidence](evidence/local/privacy-redaction-canary-20261218.json).

The [2:18.640 MP4](evidence/hosted/berth-hackathon5-demo-20261218.mp4) and [captions](evidence/hosted/berth-hackathon5-demo-20261218.vtt) show the public app and saved live evidence with separately labeled synthetic scenarios. They do not depict a fresh private execution. No fresh inference was required; the walkthrough remains historical. The official submission destination is unverified and no submission has been made. Gemma4 remains conditional; qwen has not been used in a live BERTH comparison; paid OpenAI stays disabled.

See [`STATUS.md`](STATUS.md) for the full current accounting and blockers, [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv) for individual criteria, and [`evidence/evidence-manifest.json`](evidence/evidence-manifest.json) for checksums.
