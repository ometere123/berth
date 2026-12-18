# Independent judge guide

**Current state:** BERTH has a verified real OpenMinion 0.1.27 → Cortensor `oss-20b` workload, one bounded plan-bound scheduled occurrence, a provisional measured profile, and a signed receipt. Public registration now works without an invitation or platform-owner provisioning and starts with zero allowance. The public showcase is synthetic. Judges need no provider key.

## 5-minute independent path

1. Open the [public showcase](https://berth-console-eight.vercel.app/showcase). Change workload quantity, token/request limits and unsettled exposure. Reduce the synthetic token budget to trigger a deterministic rejection and inspect its binding reason. Export the explicitly labeled `SYNTHETIC` scenario; this route cannot access private inference.
2. Open [`/register`](https://berth-console-eight.vercel.app/register) or inspect the [responsive production screenshots](screenshots/berth-self-service-production-20261218/README.md). New workspaces require no invitation and start with zero budget, execution disabled and quota `UNKNOWN`. See [hosted onboarding evidence](../evidence/hosted/self-service-onboarding-20261218.json). No independent tenant credential or inference is claimed.
3. Verify the [latest signed scheduled receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json):

   ```bash
   python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
   ```

   The saved workflow used OpenMinion 0.1.27 and Cortensor `oss-20b`; the registered read-only lookup tool ran, typed output validated, and four submitted predicates passed. It settled 1,070 provider tokens in 184.781 seconds. The schedule ran once and auto-disabled. Do not trigger Run while recording.

4. Check the sanitized [verified plan](../evidence/live/production-capacity-plan-rev3-20261218.json):

   ```bash
   python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json
   ```

   The independent finite-constraint check passes. Sanitization omits private context, so this CLI does not recompute the backend canonical hash; the exact approved binding is in [plan/schedule evidence](../evidence/live/production-plan-and-schedule-rev3-20261218.json).

5. Reproduce the saved [real-trace replay](../evidence/live/real-trace-replay-revision3-20261218.json) with `python scripts/replay_corrected_live_trace.py`. It makes no provider request. Naive predicts 1,000 tokens, the earlier successful history predicts 815, and BERTH uses a 16,000-token internal envelope. All admit this one trace; BERTH overestimates by 15,185 tokens. This is a visible conservative tradeoff, not an improvement claim. The frozen five-case synthetic comparison remains separate in [BENCHMARKS.md](BENCHMARKS.md).

6. Inspect the [latest D1 owner ledger](../evidence/hosted/owner-grant-observation-20261218T1202Z.json): 14 attempts, 5,746 provider-confirmed tokens and 70,628 tokens retained across seven unsettled outcomes; conservative accounting is 76,374. Holds remain. Current provider quota is unknown, and the owner's Portal report is historical.

Use [QUICKSTART](QUICKSTART.md) for keyless reproduction, and [deployment/CI evidence](../evidence/hosted/deployment-verification-b103d9e-20261218.json) for current service revisions. The exact criteria still open are in the [88-row acceptance matrix](../ACCEPTANCE_MATRIX.csv). Public fixtures and private production evidence are kept separate.

## Honest boundaries

- The profile has three complete outcomes (two application successes and one failure) and is provisional.
- The schedule used an earlier profile revision. It has terminated and was not recreated during the onboarding rollout.
- BYOK setup has local fixture coverage; a separate tenant's real provider credential and inference were not tested.
- Full production fault/recovery, complete RBAC/IDOR, restore procedures, and live qwen comparison remain open.
- The [2:18.640 captioned browser recording](../evidence/hosted/berth-hackathon5-demo-20261218.mp4) shows actual public routes and saved live evidence with separately labeled synthetic scenarios. The voiceover is locally synthesized; no inference occurred during capture. It does not show a private authenticated session or a fresh execution.
