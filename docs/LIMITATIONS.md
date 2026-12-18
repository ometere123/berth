# Current limitations — 2026-12-18

BERTH is not release complete. The latest live scheduled OpenMinion run succeeded, but self-service onboarding has not yet been migrated/deployed to production, and final exact-commit CI is pending.

## Production evidence and accounting

- The signed scheduled occurrence is a real OpenMinion 0.1.27 / Cortensor `oss-20b` execution. It invoked the registered `lookup_berth_reference` tool, passed typed-output validation and four workload predicates, settled one request at 1,070 provider tokens, and completed in 188.338 seconds. The schedule ran once and disabled itself. See the [receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json) and [sanitized observation](../evidence/live/openminion-scheduled-occurrence-5740470a-observation.json).
- The measured profile has three complete outcomes, two successful application runs, and one failed application run. Its 1,033 mean-token and 1,070 p95 figures, plus 47.079/188.338-second latency p50/p95, are provisional sample statistics, not a stable forecast.
- D1's latest captured production ledger (2026-12-18 09:55 UTC) records 14 attempts, 5,746 confirmed provider tokens, and 70,628 tokens held across seven unsettled attempts (76,374 conservatively accounted). Nominal grant headroom is 16 requests / 23,626 tokens. Holds remain request-specific and are not reconciled from aggregate Portal usage.
- Current provider rolling quota cannot be read through an authorized endpoint. The Free Plan screenshot is an owner-observed historical snapshot dated 2026-12-16. Provider request counters are recorded telemetry, not provider-enforced limits. A BERTH plan is an internal resource commitment, not a Cortensor reservation.
- One successful scheduled run does not establish sustained reliability. The approved plan references an earlier profile version than the final measured profile and would need re-planning before another occurrence.

## Onboarding and tenant execution

- Self-service registration, recovery, independent zero-budget workspaces, workspace-scoped BYOK encryption, explicit budget and provider consent, revocation, and rate limits are locally verified against isolated Worker/D1 fixtures. No live tenant credential or external tenant inference was used. The production D1 migration is pending; production registration and tenant isolation have not been hosted-verified.
- A developer's model-list response cannot prove the provider plan, account identity, or remaining quota. BERTH reports entitlement/quota as unknown or user-attested and enforces per-workspace caps. The account owner’s Cortensor key and cumulative test grant are not inherited by new workspaces.
- Demand-contract create/import/dedupe/revision/withdrawal paths and aggregation thresholds are fixture-tested. No production contract was created. Contract imports accept only pre-registered trust keys; the source has no automatic revocation feed, so later signed revisions or an externally supplied revocation record are required.

## Models, SDK, and media

- The live request used the text-compatible OpenMinion adapter. Native Cortensor function calling is unverified and not claimed; BERTH's useful tool invocation is an SDK registered tool executed under the application's permission boundary.
- `oss-20b` is the only model with this live BERTH workflow evidence. `qwen` is eligible but not compared live. Gemma4 testing remains conditional on team coordination and is not treated as a mandatory release gate.
- Paid OpenAI fallback is disabled. The local 88-second captioned MP4 shows the synthetic public scenario and saved sanitized evidence. It is not a recording of live inference. The narrated 1–5 minute judge video remains outstanding; use `docs/demo-script.md` and do not portray saved evidence as a fresh run.
- Contract and evidence flows have local reproducibility tests, but hosted fault injection/recovery, sustained multi-workspace demand and an external independent source-revocation feed remain unverified.

The matrix retains 88 criteria and currently distinguishes 30 PASS, 26 IN_PROGRESS, 31 NOT_RUN, and one conditional BLOCKED gate. Read [`STATUS.md`](../STATUS.md) and [`ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv) for the release checkpoint and evidence.
