# Hackathon #5 submission package

## Prepared project information

- **Project:** BERTH — evidence-backed capacity planning for Cortensor-backed OpenMinion workloads.
- **Repository:** [ometere123/berth](https://github.com/ometere123/berth).
- **Application:** [BERTH console](https://berth-console-eight.vercel.app).
- **Keyless judge path:** [interactive synthetic showcase](https://berth-console-eight.vercel.app/showcase) and [judge guide](JUDGE_GUIDE.md).
- **Live evidence:** [verified OpenMinion receipt](../evidence/live/openminion-run-4e3be0b2-receipt.json), [sanitized approved capacity plan](../evidence/live/production-capacity-plan-20261218.json), [single-trace replay](../evidence/live/real-trace-replay-20261218.json), [evidence checksums](../evidence/evidence-manifest.json).
- **Evaluation:** [frozen synthetic protocol and results](benchmark-protocol-2026-12-16.md), [live-trace trade-off](BENCHMARKS.md), [Building Blocks Tested](building-blocks-tested.md), and [What We Learned](what-we-learned.md).
- **Demonstration:** the existing [63.76-second public showcase recording](../evidence/hosted/public-showcase-walkthrough-20261217.mp4) is silent supplemental footage of a synthetic scenario. A narrated recording of the full live and scheduled workflow is not complete while the scheduled occurrence remains pending.

## Draft PR title

BERTH: Evidence-backed capacity decisions for Cortensor OpenMinion workloads

## Draft PR body

BERTH records OpenMinion inference attempts through a D1-backed reservation ledger, preserves uncertain usage, measures typed workload results, and uses deterministic CP-SAT planning with an independent constraint verifier before scheduling. The live evidence contains one successful production `oss-20b` OpenMinion workflow with a registered read-only tool, four passed user predicates, a provisional measured profile, an approved plan and a signed receipt. One plan-bound single-run production schedule remains subject to post-dispatch verification.

The public showcase is keyless and synthetic. The committed live receipt and plan are sanitized and independently inspectable. The one-trace comparison shows a real trade-off: all strategies admit the observed run, while BERTH reserves 3,006 tokens against 970 observed. Prior unresolved attempts remain held and current provider rolling quota is unknown.

Source and reproduction: https://github.com/ometere123/berth · https://berth-console-eight.vercel.app/showcase · [`QUICKSTART.md`](QUICKSTART.md).

The owner-observed Portal snapshot is historical, and its request counters are recorded rollout telemetry rather than confirmed provider-enforced limits. The original 690-token HTTP 200 followed by application `ValueError` has no retained response body; no upstream root cause is claimed. Gemma4 remains conditional on coordination, paid OpenAI is disabled, and no provider capacity is represented as reserved.

## Submission state and remaining checks

This is a prepared draft, not an opened or accepted PR. No official submission has been made. The Hackathon #5 submission form/rules URL returned HTTP 403 in the earlier inspection; the `cortensor/community-projects` README and repository tree disagreed about `PROJECTS.yml`. Recheck the organizer's current official submission instructions before choosing an external destination or submitting. Do not infer a deadline, eligibility rule, score or award from this draft.

Before describing the release as complete, refresh D1 after the one-run scheduled occurrence, verify its terminal job and signed receipt, update the 88-row acceptance matrix and evidence manifest, deploy the final public evidence desk, and wait for green CI on the exact final commit. Report the schedule as pending or failed if that evidence does not exist; never replay an unknown provider outcome.
