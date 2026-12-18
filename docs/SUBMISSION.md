# Hackathon #5 submission package

## Project information

- **Project:** BERTH — evidence-backed capacity planning for Cortensor-backed OpenMinion workloads.
- **Source:** [ometere123/berth](https://github.com/ometere123/berth), branch `work`.
- **Application:** [BERTH console](https://berth-console-eight.vercel.app); [keyless public showcase](https://berth-console-eight.vercel.app/showcase).
- **Judge route:** [judge guide](JUDGE_GUIDE.md), [keyless quickstart](QUICKSTART.md), [limitations](LIMITATIONS.md).
- **Latest real workflow:** authenticated OpenMinion 0.1.27 execution through Vercel BFF → Cloudflare Worker/D1/Queue → Render → Cortensor `oss-20b`; registered `lookup_berth_reference` tool, typed output, four accepted user predicates, one settled 1,070-token request at 184.781 seconds, durable scheduled job and an independently verified Ed25519 receipt. The one-run schedule automatically disabled after its single occurrence.
- **Evidence:** [scheduled receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json), [sanitized execution observation](../evidence/live/openminion-scheduled-occurrence-5740470a-observation.json), [verified plan export](../evidence/live/production-capacity-plan-rev3-20261218.json), [exact plan/schedule binding](../evidence/live/production-plan-and-schedule-rev3-20261218.json), [latest code deployment and D1 snapshot](../evidence/hosted/cancellation-and-accounting-deploy-25c001e-20261218.json), [lease migration/runner deployment](../evidence/hosted/lease-renewal-deployment-d64c91a-20261218.json), and [evidence checksums](../evidence/evidence-manifest.json).
- **Reproduction:** `python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json`; `python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json`; `python scripts/replay_corrected_live_trace.py` (saved-trace replay, no inference).
- **Evaluation:** [frozen synthetic protocol](benchmark-protocol-2026-12-16.md), [synthetic benchmark results](../evidence/local/benchmark-20261216.json), [benchmarks](BENCHMARKS.md), [Building Blocks Tested](building-blocks-tested.md), and [What We Learned](what-we-learned.md).
- **Demonstration:** [2:18.640 captioned public browser recording](../evidence/hosted/berth-hackathon5-demo-20261218.mp4), with [VTT captions](../evidence/hosted/berth-hackathon5-demo-20261218.vtt), [thumbnail](../evidence/hosted/berth-hackathon5-demo-thumbnail-20261218.png), and [capture provenance](../evidence/hosted/berth-hackathon5-demo-20261218.json). It shows public routes, saved live evidence and separately labeled synthetic scenarios; its narration is locally synthesized and capture made no inference request. It is historical footage, not a fresh execution; no fresh inference was required for this release verification. It does not show a private authenticated session. The prior [88-second walkthrough](../evidence/hosted/berth-public-judge-walkthrough-20261218-captioned.mp4) is supplemental.

- **Self-service verification:** [hosted registration and isolation record](../evidence/hosted/self-service-onboarding-20261218.json), [migration/Worker deployment evidence](../evidence/hosted/d1-migration-0021-self-service-20261218.json), [responsive production screenshots](screenshots/berth-self-service-production-20261218/README.md). No external tenant credential or inference was used.
- **Current deployment and CI:** [source-matched release verification](../evidence/hosted/cancellation-and-accounting-deploy-25c001e-20261218.json); exact-source GitHub Actions [run #58](https://github.com/ometere123/berth/actions/runs/50314868356) passed for `25c001e9825342d5b3cbeb2a2e571d6c25a09ece`.

## Draft PR title

BERTH: Evidence-backed capacity decisions for Cortensor OpenMinion workloads

## Draft PR body

BERTH measures OpenMinion workloads through a per-request reservation boundary, records provider observations in D1, preserves unresolved consumption, and uses observed profiles to plan constrained workloads. CP-SAT proposals are independently checked and bound to an exact approval before a bounded schedule can dispatch.

The production demonstration completed an authenticated OpenMinion 0.1.27 workload with a registered read-only tool. Typed output and all four workload predicates passed. The same approved plan was dispatched once by the durable schedule; the schedule disabled automatically after completion. Cortensor reported 1,070 tokens and 184.781 seconds for the scheduled request. A signed receipt verifies integrity and authenticity using the published trust-store key. The measured workload profile has three complete runs, two successful application runs and one failed application run; its estimates are provisional. The approved plan used an earlier profile version, a limitation disclosed in the evidence.

The public showcase is credential-free, synthetic and cannot invoke private inference. A separate real-trace replay compares naive, historical-success-average and conservative BERTH planning on the same recorded workload. All admit the observed workload; BERTH's 16,000-token internal envelope exceeds the 1,070-token scheduled observation, illustrating the cost of conservative admission rather than a performance win. The frozen five-scenario synthetic benchmark remains separately labeled.

The latest verified read-only D1 observation at 14:33 UTC records 14 cumulative owner-grant attempts, 5,746 provider-reported tokens, 70,628 tokens held for unknown token usage and 76,374 conservatively accounted tokens. Nominal internal grant headroom is 16 attempts / 23,626 tokens. No holds are released or assigned from aggregate Portal counters. Current provider rolling quota is unknown; the owner-observed Free Plan snapshot is historical and request counters are not represented as enforced provider limits. The Worker and frontend code are deployed from `25c001e`; exact CI run #58 passed. The D1/Queue/Cron and secret binding names were preserved, and no inference or schedule was created by this code-only release.

The 046 release also makes reserve and settlement acknowledgments idempotent at the Worker boundary. Deterministic Worker/D1 fixtures cover exact callback replay, conflicting payload denial, concurrent duplicate reservations and preservation of unknown holds. This code is now deployed; production queue redelivery, hosted callback replay and upstream provider idempotency have not been tested. The release verification created no jobs, schedules or inference attempts.

Hosted self-service registration is verified through the production BFF/Worker/D1 path with a zero-budget workspace, no provider credential, cross-workspace denial and no owner-grant change. Local isolated fixtures test BYOK cryptography and budget separation. A separate tenant's provider credential and live inference have not been tested. BERTH remains incomplete while applicable acceptance rows are open and official submission-route verification is outstanding. Gemma4 remains conditional on team authorization; paid OpenAI fallback is disabled.

## Submission state

This is a prepared draft, **not a published PR or official submission**. Verify the organizer's current destination, eligibility, fields, deadline and authorization before submitting. Earlier discovery was inconclusive; no external issue, security report, upstream fix PR, or hackathon submission has been published. See [current release status](../STATUS.md) and [remaining external conditions](../BLOCKERS.md).
