# Hackathon #5 submission package

## Prepared project information

- **Project:** BERTH — evidence-backed capacity planning for Cortensor-backed OpenMinion workloads.
- **Repository:** [ometere123/berth](https://github.com/ometere123/berth).
- **Application:** [BERTH console](https://berth-console-eight.vercel.app).
- **Keyless judge path:** [interactive synthetic showcase](https://berth-console-eight.vercel.app/showcase) and [judge guide](JUDGE_GUIDE.md).
- **Live evidence:** [successful OpenMinion receipt](../evidence/live/openminion-run-4e3be0b2-receipt.json), [later settled-but-rejected run](../evidence/live/openminion-run-aebc48f1-receipt.json), [prior expired capacity plan](../evidence/live/production-capacity-plan-20261218.json), [single-trace replay](../evidence/live/real-trace-replay-20261218.json), [evidence checksums](../evidence/evidence-manifest.json).
- **Evaluation:** [frozen synthetic protocol and results](benchmark-protocol-2026-12-16.md), [live-trace trade-off](BENCHMARKS.md), [Building Blocks Tested](building-blocks-tested.md), and [What We Learned](what-we-learned.md).
- **Demonstration:** the [88-second captioned public walkthrough](../evidence/hosted/berth-public-judge-walkthrough-20261218-captioned.mp4) shows the deployed keyless showcase and sanitized live evidence. It is silent and does not record a private model call. The one-run scheduled execution completed but its application rejected truncated output; a later revision-3 run also failed a required citation predicate despite a settled provider response. The source-selection correction is tested in commit `6e5164c` but is not yet Render-verified. A successful scheduled workload has not been demonstrated.

## Draft PR title

BERTH: Evidence-backed capacity decisions for Cortensor OpenMinion workloads

## Draft PR body

BERTH records OpenMinion inference attempts through a D1-backed reservation ledger, preserves uncertain usage, measures typed workload results, and uses deterministic CP-SAT planning with an independent constraint verifier before scheduling. Live evidence contains one successful production `oss-20b` OpenMinion workflow with a registered read-only tool, four passed user predicates, a provisional measured profile, an independently verified plan and a signed success receipt. A later plan-bound single-run schedule reached Cortensor but its output was truncated; BERTH rejected the application result, recorded the settled tokens, signed a failure receipt, and disabled the schedule.

The public showcase is keyless and synthetic. The committed live receipts and plan are sanitized and independently inspectable. The one-trace comparison shows a real trade-off: all strategies admit the observed successful run, while the original BERTH plan reserved 3,006 tokens against 970 observed. The latest D1 snapshot at 2026-12-18 08:07:47 UTC records 12 attempts, 3,861 settled provider tokens, and 70,628 tokens held across seven unresolved attempts (74,489 conservatively accounted); current provider rolling quota is unknown. The corrected source uses a guarded 16,000-token maximum per attempt and a 768-token output bound. Commit `6e5164c` has green CI; Render still reports source `3ddcc2c`, so a corrected live result, fresh plan, and one successful bounded schedule remain unverified.

Source and reproduction: https://github.com/ometere123/berth · https://berth-console-eight.vercel.app/showcase · [`QUICKSTART.md`](QUICKSTART.md).

The owner-observed Portal snapshot is historical, and its request counters are recorded rollout telemetry rather than confirmed provider-enforced limits. The original 690-token HTTP 200 followed by `ValueError` has no retained response body or exact failing substep; offline fixtures cover safe SDK normalization diagnostics but cannot reconstruct it. No upstream root cause is claimed. A later 1,033-token run passed provider transport and typed parsing but failed `citation:berth:execution:v1`; a deterministic regression test covers the corrected source selection. Gemma4 remains conditional on coordination, paid OpenAI is disabled, and no provider capacity is represented as reserved.

## Submission state and remaining checks

This is a prepared draft, not an opened or accepted PR. No official submission has been made. The Hackathon #5 submission form/rules URL returned HTTP 403 in the earlier inspection; the `cortensor/community-projects` README and repository tree disagreed about `PROJECTS.yml`. Recheck the organizer's current official submission instructions before choosing an external destination or submitting. Do not infer a deadline, eligibility rule, score or award from this draft.

Before describing the release as complete, the corrected runner and planner must be deployed and independently checked, then a fresh exact plan must be verified before any further bounded schedule. Refresh D1 afterward, update the 88-row matrix and evidence manifest, deploy the final public evidence desk, and wait for green CI on the exact final commit. The prior schedule is consumed and disabled; never replay it or release an unknown provider hold without request-specific evidence.
