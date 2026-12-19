# Cortensor Hackathon #5 submission materials

## Project

**BERTH — make execution outcomes and uncertain usage visible.** BERTH demonstrates one OpenMinion-powered workflow that records provider outcomes, preserves unresolved usage as a hold, and gates later work against an internal budget.

- **Source:** [ometere123/berth](https://github.com/ometere123/berth), branch `work`.
- **Public app:** [credential-free BERTH showcase](https://berth-console-eight.vercel.app/showcase). The interactive scenarios are synthetic and make no provider request.
- **Setup and example:** [quickstart](QUICKSTART.md), [receipt verification](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json), and [evidence manifest](../evidence/evidence-manifest.json).
- **SDK workflow:** OpenMinion 0.1.27 `APIRuntime`, one registered read-only local tool, and `APIRuntime.llm.client.complete` for a bounded schema-guided completion; BERTH applies the provider reservation, typed validation, deterministic workload checks, usage settlement, and signed receipt boundary. It does not claim that the demonstrated path uses the high-level `Agent` API or native Cortensor function calling. See [Building Blocks Tested](building-blocks-tested.md).
- **Demo:** [148-second narrated film](../apps/berth/video/out/berth-hackathon5-demo.mp4), [SubRip captions](../apps/berth/video/out/berth-demo.srt), [WebVTT captions](../apps/berth/video/out/berth-demo.vtt), [thumbnail](../apps/berth/video/out/berth-demo-thumbnail.png), [script](../apps/berth/video/VO_SCRIPT.md), [claim evidence map](../apps/berth/video/EVIDENCE.md), and [reproducible production source](../apps/berth/video/README.md). The fresh UI footage contains a labeled synthetic scenario. The real model run is saved historical evidence, not fresh inference.
- **Building Blocks Tested / What We Learned:** [technical findings and improvement feedback](building-blocks-tested.md) and [outcomes, tradeoffs, and limits](what-we-learned.md).
- **Evaluation:** [frozen protocol](benchmark-protocol-2026-12-19.md), [synthetic failure matrix](../evidence/local/hackathon-failure-matrix-20261219.json), and [reproduction commands](JUDGE_GUIDE.md).

## Verified result and limits

The saved OpenMinion 0.1.27 / Cortensor `oss-20b` run invoked one registered read-only tool, produced typed output that passed four deterministic criteria, and settled 1,070 provider-reported tokens in 184.781 seconds. Its signed receipt verifies offline. This is one recorded production execution and does not establish reliability or current provider quota. The profile has only three complete observations and is provisional.

The failure matrix is a deterministic synthetic policy replay. It does not execute three independent implementations. A simple static queue tied BERTH on modeled safety/admission outcomes, and the extra planner's value remains unproven. The internal 16,000-token bound exceeded the saved model run's usage; it is uncalibrated and does not represent Cortensor capacity.

## Submission state

The community-projects contribution is prepared locally on branch `dev-ometere123`; it has not been pushed and no PR has been opened. The project owner will create the DoraHacks entry. This repository does not claim an external submission is complete.

The verified product and demo source revision is `18fe9ef4db09b93c54770611f1b14b7782332783` on `work`. GitHub Actions run [#81](https://github.com/ometere123/berth/actions/runs/50445002651) passed for that exact revision. Vercel production deployment `dpl_E4qFZycWdXoQPwHC57TfAK8Ga2Fg` is READY from the same source revision and serves the public showcase at the link above.

The last independently verified event listing names December 18, 2026 Pacific Time. A fresh request to the DoraHacks page was intercepted by its AWS human-verification challenge, so the precise cutoff time and whether BUIDL submission remains open could not be independently checked from the page in this environment. Check the visible DoraHacks event page before submitting. Qualification, account-follow actions, and external submission status are not asserted here.
