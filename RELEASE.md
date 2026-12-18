# BERTH release record

## Current verification checkpoint — 2026-12-18

**Release is incomplete.** Source `6e5164c6815748620dc4604dd4bead663cb892fe` has green exact-commit CI run [#49](https://github.com/ometere123/berth/actions/runs/50253491911). Vercel is READY for this source. Cloudflare Worker version35 remains deployed with D1/Queue/DLQ/Cron. Render is still on source `3ddcc2c2e5a4675ec78046f3b3a6df91457d3e3b`; the source-selection correction is not hosted-verified.

One authenticated production OpenMinion 0.1.27 workflow succeeded with a registered read-only reference tool, typed output, four passing predicates, a provisional profile, verified exact plan and signed receipt. One provider request settled at 970 tokens / 56.730 seconds. A later revision-3 request returned HTTP 200 and settled at 1,033 tokens / 61.742 seconds but failed the required execution-reference citation predicate. Commit `6e5164c` fixes the tested source-selection rule; no new live result has verified it. The previous plan-bound schedule was consumed and auto-disabled after its 1,052-token response was truncated under the former 512-token output cap; no successful scheduled workload is claimed.

Read-only D1 at 2026-12-18T08:07:47Z records 12 attempts, 3,861 confirmed tokens and 70,628 tokens held across seven unresolved attempts (74,489 conservative total). Nominal remaining project-grant headroom is 18 attempts / 25,511 tokens from the owner-authorized 30-attempt / 100,000-token cap. The old plan is expired; no job or schedule is active. Current Cortensor rolling quota is unknown. The original 690-token HTTP 200 followed by `ValueError` has no retained body or exact failing substep; offline diagnostics classify fixtures, not that historical response.

The 88-row acceptance matrix currently has 24 PASS, 28 IN_PROGRESS, 35 NOT_RUN and 1 BLOCKED. The silent 88-second public showcase walkthrough is supplemental and does not show private inference. No official Hackathon #5 submission has been made. See [status](STATUS.md), [implementation evidence](docs/implementation-evidence.md), [limitations](docs/LIMITATIONS.md), [submission package](docs/SUBMISSION.md), and [matrix](ACCEPTANCE_MATRIX.csv).

## Historical checkpoint — 2026-12-17

At this earlier checkpoint, BERTH had a direct Cortensor smoke request, guarded OpenMinion fixtures, a deterministic planner, a synthetic benchmark, local signed fixture receipts, and an isolated synthetic plan → approval → Queue schedule test. No successful typed model-backed OpenMinion workflow or scheduled production execution had been verified. This historical note is superseded by the current D1 and source state above.

A future release entry must name its exact commit, successful CI run, deployed revisions, live SDK receipt, and individually verified acceptance criteria. A test or implementation claim alone does not establish a production release.
