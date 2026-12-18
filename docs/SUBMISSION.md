# Hackathon #5 submission package

## Project information

- **Project:** BERTH — evidence-backed capacity planning for Cortensor-backed OpenMinion workloads.
- **Source:** [ometere123/berth](https://github.com/ometere123/berth), branch `work`.
- **Application:** [BERTH console](https://berth-console-eight.vercel.app); [keyless public showcase](https://berth-console-eight.vercel.app/showcase).
- **Judge route:** [judge guide](JUDGE_GUIDE.md), [keyless quickstart](QUICKSTART.md), [limitations](LIMITATIONS.md).
- **Latest real workflow:** authenticated OpenMinion 0.1.27 execution through Vercel BFF → Cloudflare Worker/D1/Queue → Render → Cortensor `oss-20b`; registered `lookup_berth_reference` tool, typed output, four accepted user predicates, one settled 1,070-token request at 184.781 seconds, durable scheduled job and an independently verified Ed25519 receipt. The one-run schedule automatically disabled after its single occurrence.
- **Evidence:** [scheduled receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json), [sanitized execution observation](../evidence/live/openminion-scheduled-occurrence-5740470a-observation.json), [verified plan export](../evidence/live/production-capacity-plan-rev3-20261218.json), [exact plan/schedule binding](../evidence/live/production-plan-and-schedule-rev3-20261218.json), [latest D1 snapshot](../evidence/hosted/production-ledger-observation-20261218T0955Z.json), and [evidence checksums](../evidence/evidence-manifest.json).
- **Reproduction:** `python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json`; `python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json`; `python scripts/replay_corrected_live_trace.py` (saved-trace replay, no inference).
- **Evaluation:** [frozen synthetic protocol](benchmark-protocol-2026-12-16.md), [synthetic benchmark results](../evidence/local/benchmark-20261216.json), [benchmarks](BENCHMARKS.md), [Building Blocks Tested](building-blocks-tested.md), and [What We Learned](what-we-learned.md).
- **Demonstration:** [88-second captioned public walkthrough](../evidence/hosted/berth-public-judge-walkthrough-20261218-captioned.mp4) covers only the public synthetic experience. It is not a recording of private live inference. The [recording script](demo-script.md) is ready for a full capture; no narrated live-workflow MP4 is claimed.

## Draft PR title

BERTH: Evidence-backed capacity decisions for Cortensor OpenMinion workloads

## Draft PR body

BERTH measures OpenMinion workloads through a per-request reservation boundary, records provider observations in D1, preserves unresolved consumption, and uses observed profiles to plan constrained workloads. CP-SAT proposals are independently checked and bound to an exact approval before a bounded schedule can dispatch.

The production demonstration completed an authenticated OpenMinion 0.1.27 workload with a registered read-only tool. Typed output and all four workload predicates passed. The same approved plan was dispatched once by the durable schedule; the schedule disabled automatically after completion. Cortensor reported 1,070 tokens and 184.781 seconds for the scheduled request. A signed receipt verifies integrity and authenticity using the published trust-store key. The measured workload profile has three complete runs, two successful application runs and one failed application run; its estimates are provisional. The approved plan used an earlier profile version, a limitation disclosed in the evidence.

The public showcase is credential-free, synthetic and cannot invoke private inference. A separate real-trace replay compares naive, historical-success-average and conservative BERTH planning on the same recorded workload. All admit the observed workload; BERTH's 16,000-token internal envelope exceeds the 1,070-token scheduled observation, illustrating the cost of conservative admission rather than a performance win. The frozen five-scenario synthetic benchmark remains separately labeled.

The latest D1 observation records 14 cumulative owner-grant attempts, 5,746 confirmed provider tokens, 70,628 tokens of unsettled reserved exposure across seven attempts and 76,374 conservatively accounted tokens. Nominal grant headroom is 16 attempts / 23,626 tokens. Five historical jobs remain `UNKNOWN_OUTCOME`. No holds are released or attributed using aggregate Portal counters. Current provider rolling quota remains unknown; the owner-observed Free Plan snapshot is dated and request counters are not represented as enforced provider limits.

Self-service registration and BYOK workspace isolation pass local Worker/D1 fixture tests with zero provider inference calls, but onboarding is not yet deployed or hosted verified. The release is incomplete until exact-commit CI and deployment are verified, acceptance rows are reconciled, and the official submission route is confirmed. Gemma4 remains conditional on team authorization; paid OpenAI fallback is disabled.

## Submission state

This is a prepared draft, **not a published PR or official submission**. Verify the organizer's current destination, eligibility, fields, deadline and authorization before submitting. Earlier discovery was inconclusive; no external issue, security report, upstream fix PR, or hackathon submission has been published. See [current release status](../STATUS.md) and [remaining external conditions](../BLOCKERS.md).
