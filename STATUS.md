# BERTH status — 2026-12-18 06:00 UTC

**Release verdict: incomplete.** BERTH has completed its first verified, authenticated production OpenMinion workflow and an exact-profile capacity plan. One plan-bound, one-run schedule is waiting for its queued occurrence. Release still depends on that occurrence, final evidence/CI after the current documentation changes, and row-by-row closure of the applicable acceptance matrix.

## Source and deployed services

- Repository: [ometere123/berth](https://github.com/ometere123/berth), branch work.
- Source checkpoint: 0803b1689b344464a29694683fc678e9d1ba3134.
- Exact commit GitHub Actions run [#44](https://github.com/ometere123/berth/actions/runs/50233148882) completed successfully. Its job passed runtime installs, Python/Node tests, dependency audits, TypeScript, Wrangler dry run, production frontend build, local vertical workflow, workspace-isolation fixture, and Chromium/Firefox browser suite.
- Vercel production deployment dpl_DyHGUeCfbGVymRnPygk8jLyuVWnb is READY for 0803b168; [console](https://berth-console-eight.vercel.app), [showcase](https://berth-console-eight.vercel.app/showcase).
- Cloudflare berth-control version 30 (d985306e-4fd9-4407-a55d-b969b0b46183) is serving 0803b168. Health returned 200. Existing D1, execution Queue, dead-letter Queue, secrets, observability and * * * * * Cron remain attached.
- Render free service berth-runner is live at deployment dep-dcibsnrl550s738djpc0, source d23f139435da316b5d88be19cc62ac9f37a1eda7. No runner files changed between that source and 0803b168. /healthz reports OpenMinion 0.1.27, 240-second SDK/provider caps, one provider attempt per workload, 512 output tokens, zero retries and fallback, and eligible oss-20b/qwen.

## Verified production workload

The normal owner login route was used; no authentication bypass was added.

- Job: 4e3be0b2-6db0-44d3-8d5b-fb1803c692b6, state SUCCEEDED.
- Workload revision: c327eae7-e386-4f01-bbc1-e669b45d3b2c, revision 2.
- Actual path: Vercel BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion 0.1.27 → Cortensor oss-20b.
- Registered read-only OpenMinion tool lookup_berth_reference executed. Typed output, citation checks and all four submitted acceptance predicates passed.
- One provider request was separately reserved and settled: HTTP 200, 970 tokens, provider latency 56,730 ms, safe request ID gw-5df74dc9-9aaf-4970-82e3-c132581d4ad2.
- Production profile 06888bdd-7ff2-4d0b-8d2d-6aebf6ae0b3c: one complete successful sample, 970 measured tokens, p50/p95 runner elapsed 62,123 ms. It is explicitly provisional; one observation is not a stable percentile.
- Signed production receipt 1b7593e6-cb3c-41a6-b5d2-d50ab3a42cc1, SHA-256 2d7efb44594568e9fbcfb592312370b7a001e7c9489f082b804f6ba0fdd71599, independently verified with the pinned Ed25519 trust store. The sanitized receipt contains neither prompt nor model output.
- Evidence: [sanitized production receipt](evidence/live/openminion-run-4e3be0b2-receipt.json).

The earlier 690-token HTTP 200 followed by ValueError has no retained response body or exact failing substep. Offline fixtures verify safe response-classification and settlement behavior; they do not establish the historical cause. The later successful workflow proves the revised path can complete, not that the old response can be reconstructed.

## Plan and bounded schedule

- Verified plan cb8eb5b8-cbd5-477d-8fc2-4547527f1c98, hash 872e41faa0e769f0ee2d0fdb99867a23d9c0d7ea2fd54ba637f26394dd525c72, state APPROVED.
- The plan selects the measured revision/model/profile, uses a 3,006-token and one-request admission envelope, and was independently verified by CP-SAT plus the separate constraint verifier. Its one admitted job fits the modeled 100,000-token / 30-attempt project grant with 72,404 tokens and 10 attempts already accounted.
- The 3,006-token envelope is the greater of the 970-token measured p95 and the matching successful attempt's conservative reservation. Forecast demand remains separately reported as 970 tokens for one declared run/day.
- Provider capacity and current Portal quota remain UNKNOWN_NOT_RESERVED. The Dec 16 Portal Free Plan snapshot is historical only. BERTH's project grant is not a provider reservation.
- Schedule 0e56252e-d3ae-4a1b-92d5-ef8ecf8542ec is bound to the exact approved plan hash; one run, interval 60 minutes, due 2026-12-18T06:42:37.923Z; D1 queue event is SENT. It must automatically disable after this occurrence. At this status timestamp the occurrence is pending.
- Sanitized plan and replay evidence: [production plan](evidence/live/production-capacity-plan-20261218.json), [one-trace replay](evidence/live/real-trace-replay-20261218.json). Reproduce with python -m berth verify-plan evidence/live/production-capacity-plan-20261218.json and python scripts/replay_live_trace.py.

## Budget and unresolved provider accounting

The authoritative D1 ledger was refreshed before planning and confirmed again after approval:

- Cumulative grant: **30 attempts / 100,000 conservative tokens** (50,000 base plus the owner-authorized 50,000 extension).
- Before the scheduled run: **10 attempts, 1,776 provider-reported tokens, 70,628 tokens retained as unresolved exposure, 72,404 total conservatively accounted**.
- Remaining nominal project-grant headroom: **20 attempts / 27,596 conservative tokens**.
- Seven null-token attempts remain unsettled: five UNKNOWN outcomes and two provider HTTP 502 failures with unknown consumption. No holds were released or attributed using the aggregate Portal snapshot.
- The scheduled occurrence is the only pending live inference. Automatic retries and paid OpenAI fallback remain disabled. Gemma4 remains conditional on documented team coordination.

## Verification and acceptance

Exact run #44 passed all configured CI steps on 0803b168. Current local recheck: 82 core tests, 62 runner tests, 16 control-plane Node tests, TypeScript checks and the Next.js production build passed. The 10 plan-evidence and live-replay regression cases are included in the 82 core tests. Run #44 had also passed the local Worker/D1 vertical workflow, workspace-isolation fixture, and 16 Playwright cases with 2 configured local-vertical skips. A final exact-commit CI run is required after the current source and evidence changes are pushed.

The [88-row acceptance matrix](ACCEPTANCE_MATRIX.csv) now records **24 PASS, 27 IN_PROGRESS, 36 NOT_RUN, and 1 BLOCKED**. It distinguishes tested source, local fixtures, hosted workflow evidence and live provider evidence; rows were not passed solely because code exists. Conditional Gemma4 and paid OpenAI comparisons remain unavailable/unauthorized. The matrix and status must be refreshed again after the pending schedule occurrence.

## Remaining release gates

- Let the single D1-authorized delayed Queue/Cron occurrence run; independently check the resulting job, per-attempt settlement, measured profile and signed receipt, and verify the schedule is disabled with zero remaining runs. Do not replay it if its provider outcome is unknown.
- Update the final evidence manifest, acceptance matrix, judge-facing showcase and demo materials from the actual scheduled result.
- Run and pass exact-final-commit CI, verify the final Vercel/Worker/Render revisions, and perform a final public/private browser check.
- Prepare but do not claim an official hackathon submission until the organizer's current submission path and requirements are verified and the submission is actually accepted.

See [release record](RELEASE.md), [limitations](docs/LIMITATIONS.md), [Cortensor observations](docs/cortensor-observations.md), and [the complete evidence manifest](evidence/evidence-manifest.json).
