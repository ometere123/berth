# Judge guide

BERTH addresses one specific failure mode: a developer can lose the result of an OpenMinion task after provider work has started, while provider usage may still be chargeable. BERTH records each attempt, reserves an internal budget before dispatch, settles provider-reported usage, keeps unknown usage held, and exposes evidence for the next admission decision.

## Explore and verify

1. Open the [public showcase](https://berth-console-eight.vercel.app/showcase). It is credential-free. Its interactive scenarios are synthetic and do not send provider requests.
2. Watch the [148-second narrated submission film](../apps/berth/video/out/berth-hackathon5-demo.mp4), then review its [narration](../apps/berth/video/VO_SCRIPT.md), [captions](../apps/berth/video/out/berth-demo.srt), and [claim evidence map](../apps/berth/video/EVIDENCE.md). The film uses fresh browser footage of the current public UI, a saved historical execution, and a synthetic replay; these are labeled separately.
3. Inspect the saved [OpenMinion execution observation](../evidence/live/openminion-scheduled-occurrence-5740470a-observation.json) and verify the [signed receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json):

   ```bash
   python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
   ```

   The recorded OpenMinion 0.1.27 workflow used Cortensor `oss-20b`, invoked one registered read-only tool, passed four deterministic workload checks, and settled 1,070 provider-reported tokens over 184.781 seconds. It is one historical run, not a reliability estimate or fresh inference.

4. Reproduce the saved trace and synthetic failure matrix offline:

   ```bash
   python scripts/replay_corrected_live_trace.py
   python scripts/replay_hackathon_failure_matrix.py
   ```

   Neither command calls a provider or writes to production. The failure matrix is a deterministic policy replay, not three independently executed implementations. A simple queue ties BERTH on the modeled safety and admission outcomes; incremental planner value is unproven.

5. Follow the [keyless setup guide](QUICKSTART.md). No private credentials are needed to inspect and verify the committed evidence.

## Boundaries

- The production workflow is verified within the runner's pinned OpenMinion 0.1.27 configuration. It uses `APIRuntime`, a registered local read-only tool, and `APIRuntime.llm.client.complete` for the bounded completion. BERTH does not claim that the verified workflow uses OpenMinion's high-level `Agent` API or native Cortensor function calling.
- The high-level Agent compatibility attempt returned a function-contract error twice in the pinned SDK/provider configuration. That observation is not a confirmed upstream defect; related maintainer work already exists.
- The provider-backed sample and profile are small. The internal 16,000-token admission envelope is conservative and uncalibrated; it is neither provider capacity nor expected consumption.
- The replay does not establish provider reliability, model quality, customer demand, or current quota.
- An unknown provider outcome retains its reservation until authoritative usage evidence is available.

For exact integration boundaries and actionable ecosystem findings, see [Building Blocks Tested](building-blocks-tested.md) and [What We Learned](what-we-learned.md).
