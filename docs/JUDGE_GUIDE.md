# Judge guide

**Question:** after an OpenMinion workload times out or fails validation, what can a developer safely run next, and how much usage can they account for? BERTH demonstrates one bounded workflow and exposes where its conservative budget control may be excessive.

## Try the product

1. Open the [public BERTH showcase](https://berth-console-eight.vercel.app/showcase). It requires no sign-in and uses synthetic inputs only. Change the budget until the example is refused, then inspect why. The public page cannot launch model work.
2. Watch the [2:18 captioned demonstration](../evidence/hosted/berth-hackathon5-demo-20261218.mp4). It shows the public application and saved production evidence; the recording made no inference request and is not a fresh run.
3. Inspect the saved [scheduled execution observation](../evidence/live/openminion-scheduled-occurrence-5740470a-observation.json) and verify its [signed receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json):

   ```bash
   python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
   ```

   This recorded OpenMinion 0.1.27 workflow used Cortensor `oss-20b`, called a registered read-only tool, passed four deterministic workload checks, and settled 1,070 provider-reported tokens over 184.781 seconds. It is one real sample, not a reliability estimate.

4. Reproduce the saved trace and synthetic comparison offline:

   ```bash
   python scripts/replay_corrected_live_trace.py
   python scripts/replay_hackathon_failure_matrix.py
   ```

   The first command replays one saved live trace. The second uses a fixed synthetic event matrix; neither command calls Cortensor or writes to a database. The matrix shows the static queue matching BERTH on the cases tested, so BERTH's additional planner is not justified by this experiment alone.

5. Follow [keyless setup and verification](QUICKSTART.md). No private credentials are required for the offline reproduction.

## Boundaries

- BERTH's public playground is synthetic. Historical execution evidence is clearly identified as recorded evidence.
- The profile has three observations (two application successes, one application failure) and remains provisional. BERTH's 16,000-token admission envelope substantially exceeded measured use in the saved traces.
- The run was previously executed through the authenticated BERTH control plane. The public showcase does not reproduce a private model run.
- The replay is a policy model, not execution of two separately implemented queues. It does not measure reliability, latency, model quality, customer demand, or current provider quota.
- Unknown provider outcomes retain conservative holds. Provider rolling headroom is not established by the available saved data.

For implementation boundaries and upstream feedback, see [Building Blocks Tested](building-blocks-tested.md) and [What We Learned](what-we-learned.md). The broader platform acceptance matrix is retained for ongoing development, not used to define this hackathon demonstration.
