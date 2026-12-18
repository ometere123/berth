# Final verification checkpoint — 2026-12-18 08:10 UTC

This file records the current state and does not claim release completion.

- Source: branch `work`, commit `6e5164c6815748620dc4604dd4bead663cb892fe`.
- Exact GitHub Actions run [#49](https://github.com/ometere123/berth/actions/runs/50253491911) completed successfully: 82 core tests, 63 runner tests, 18 control-plane tests, dependency audits, type/build/Wrangler checks, local vertical and isolation workflows, and 16 browser cases (2 configured skips).
- Vercel is READY for this source. Cloudflare `berth-control` Worker version35 and D1/Queue/DLQ/Cron bindings remain deployed; no Worker source changed in this checkpoint.
- Render is healthy on source `3ddcc2c2e5a4675ec78046f3b3a6df91457d3e3b`, but has not deployed `6e5164c`. Its policy is OpenMinion 0.1.27, timeout240s, output768, one request/workload, no retries and paid fallback disabled.
- Latest D1 read: 12 owner-grant attempts, 3,861 confirmed tokens, 70,628 unresolved token exposure across seven holds, and 74,489 conservatively accounted. Grant remains 30 attempts/100,000 tokens; nominal headroom is 18 attempts/25,511 tokens. No job or schedule is active.
- Live job `4e3be0b2-6db0-44d3-8d5b-fb1803c692b6` succeeded with a registered tool, typed output, four passing predicates, 970 settled tokens, one provisional profile sample and a signed receipt.
- Live job `aebc48f1-03d7-4b3d-9032-f74a13faafa4` received a settled 1,033-token provider HTTP 200 but failed the required execution-source citation predicate. The exact question now passes the deterministic source-selection fixture in `6e5164c`; the private output was not retained and no model answer is inferred.
- The plan-bound single schedule was consumed and disabled; its provider request settled at 1,052 tokens but failed application validation due to the former 512-token output cap. No successful scheduled workload is claimed.
- The original 690-token `ValueError` response was not retained. Offline tests verify safe SDK normalization diagnostics and settled provider accounting after application rejection, but cannot identify that historical substep.
- Acceptance matrix: 88 rows — 24 PASS, 28 IN_PROGRESS, 35 NOT_RUN, 1 BLOCKED. The owner-observed Free Plan snapshot is historical; current provider rolling quota is unknown.

Release requires the tested source to reach Render, one corrected bounded production OpenMinion run to produce accepted output and a signed receipt, a fresh measured-profile plan to be independently verified and approved, one bounded schedule to succeed and auto-terminate, and final evidence/docs/deployment/CI reconciliation. Preserve all seven unknown holds, do not reuse the expired plan, and do not replay an unknown provider outcome.
