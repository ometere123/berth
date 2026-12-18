# What We Learned

## Latest successful production workflow

On 2026-12-18 the authenticated production workload `af26ef07-9bf7-4770-b490-4f55104aef33` completed through Vercel BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion 0.1.27 → Cortensor `oss-20b`. The registered read-only `lookup_berth_reference` tool ran against `berth:execution:v1`; typed output and all four user-defined acceptance predicates passed. One provider attempt settled at 815 tokens in 43.656 seconds. Receipt `5703879a-10b4-4bd3-b770-1efb5fc9cced` verifies against the pinned Ed25519 trust store. The private prompt and response body are not published.

The successful run initially created a provisional profile. The subsequent bounded scheduled execution updated it to three complete observations, two successful application runs and one failed application run. The current profile reports 1,033 mean measured tokens, 1,070 token p95, and 47.079/188.338-second latency p50/p95. The failed-application-but-settled provider run remains represented in reliability and all-run statistics; successful-only usage is separate. The sample remains too small to estimate steady demand, reliability, or model quality.

The exact one-run schedule later completed through the durable queue as job `5740470a-687d-41fd-9d9e-42e2119f45e8`. The SDK invoked the registered lookup tool, its typed result passed all four user criteria, and one `oss-20b` call settled at 1,070 tokens. Provider latency was **184.781 seconds** and application execution took 188.338 seconds. The receipt verifies offline, and D1 confirms the schedule disabled itself with zero occurrences remaining. This request is much slower than the earlier live sample; a single run is evidence to budget latency conservatively, not a stable estimate.

## The plan is useful, with a visible conservative cost

The CP-SAT plan `a26d4387-6369-43d9-8145-ca0d6986d8e4` was independently verified and approved by exact hash. It admitted one job under a 16,000-token conservative internal envelope and preserved the seven unknown holds. That envelope is not the observed 815-token earlier consumption and not a provider reservation. Its plan-bound schedule has now completed exactly once and auto-disabled. The run updated the profile to three complete observations (two successful, one failed), so the prior plan is historical and must not be reused as a current plan.

A new deterministic replay of the signed revision-3 run shows the tradeoff plainly: naive predicts 1,000 tokens, successful historical average predicts 815, and BERTH uses 16,000. All admit the one observed workload, while BERTH overestimates by 15,185. That is a meaningful safety margin on an uncertain profile, but a costly and potentially restrictive bound. One observation cannot tell us whether the bound should be relaxed.

## Provider latency, accounting and diagnostic lessons

The owner-observed Portal log from 2026-12-16 recorded four successful `oss-20b` calls at 17.1, 34.2, 72.4 and 81.8 seconds, plus one failed call; the four successes totaled 7,360 tokens. BERTH's historical 45-second timeout was too short for two of those observed successes. The current runner's 240-second bound completed a later live request at 184.781 seconds. That is a large latency tail relative to the dated owner observation and justifies durable async execution and honest cold-start/timeout states. It is one sample, not a provider SLA. Portal observations remain historical and do not reconcile individual D1 records.

A provider HTTP 200 is not a successful workload. One revision-3 completion settled 1,033 tokens but BERTH rejected a required source citation; that exposed a BERTH source-selection defect later corrected and verified in the successful runs. A separate earlier 512-token output allowance truncated a scheduled response; BERTH correctly recorded application failure after provider settlement and disabled that schedule. The historical 690-token HTTP 200 followed by `ValueError` has no retained response, so its exact cause remains unknown. No upstream defect is established.

BERTH now publishes only safe failure metadata: validation stage, response shape/presence/length, finish reason when available, and token usage. Prompts, model text, reasoning content, and unrestricted exception bodies remain excluded. If provider usage is settled while the application rejects output, accounting records the tokens but does not mark the workload successful. Unknown outcomes retain reservations.

## BERTH control-plane idempotency defect

**Classification: BERTH implementation defect; not an established OpenMinion or Cortensor defect.** Before the current local fix, a second `/internal/reserve` request using the exact attempt ID after D1 had committed the first reservation returned a denial, and an identical `/internal/settle` callback after a lost success response returned a conflict. A retry of the control-plane acknowledgment could therefore lose a successful settlement response or remain uncertain even though the underlying row was already durable. The provider request itself must never be blindly repeated to solve that problem.

The Worker now replays success only when the persisted attempt identity and reservation scope match exactly and the reservation is still active. Terminal settlement retries replay only when every persisted outcome field matches; conflicting callbacks fail closed, and an `UNKNOWN` hold cannot be cleared by a late success. Local SQLite/Worker fixtures cover concurrent duplicate reservations and settlements, changed fields, tenant credential revocation, and unknown-hold preservation (11 Worker tests; 30 across the complete control-plane Node suite). These tests make no provider call. Exact-commit CI and hosted duplicate-delivery behavior remain separate verification gates; no upstream issue is claimed or filed.

## Cortensor and OpenMinion integration feedback

Cortensor Portal documentation provides the OpenAI-compatible text route and Bearer auth, and lists `oss-20b` and `qwen` as eligible in the historical account view. Native function calling is not established by this route. BERTH uses OpenMinion 0.1.27 with a registered local lookup tool executed through the SDK, then one guarded SDK completion; it does not claim Cortensor-native tool execution.

Portal's token windows and request telemetry have different provenance. The 200,000 rolling two-hour and 2,000,000 rolling seven-day token ceilings were shown as enforced in the owner snapshot. Request counters were described as being recorded during rollout, not confirmed provider-enforced request limits. Current per-account rolling headroom and request-specific outcomes are not available via the documented read-only interface. We preserve that uncertainty rather than allocate aggregate usage by guesswork.

A practical provider improvement would be an authenticated read-only per-request usage endpoint with stable request IDs, final status and usage even on failed requests, plus explicit enforced-vs-recorded quota fields and recovery metadata. Feedback drafts are in [maintainer-feedback-drafts.md](maintainer-feedback-drafts.md); none has been published.

## OpenMinion boundaries

The successful flow demonstrates one useful registered tool, typed output, session isolation, acceptance predicates and one provider completion. The model is not authoritative for budget, optimization, approval or dispatch: CP-SAT plus an independent verifier makes the capacity decision. Durable memory, full native skills, delegation and every task/session lifecycle feature have not all been demonstrated in production and are not claimed based on fixtures.

## Self-service onboarding finding

The production registration route now creates a private workspace through the normal Vercel BFF → Worker → D1 path without an owner-issued invite. The hosted test confirmed a zero-request/zero-token budget, execution disabled, provider quota `UNKNOWN`, no credential, denied cross-tenant budget read, own-data export, and workspace disablement. It sent no provider request and left the owner ledger unchanged. This proves the no-provider onboarding boundary, not external tenant adoption, separate Cortensor organization identity, BYOK credential validity, or a tenant model workflow. The UI and screenshots make that distinction explicit at first use.

## Reproduction

Verify the latest signed run and plan, then replay offline:

```bash
python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json
python scripts/replay_corrected_live_trace.py
python scripts/build_evidence_manifest.py --check
```

The frozen five-case synthetic comparison is preserved separately in [BENCHMARKS.md](BENCHMARKS.md). The revision-3 replay uses saved evidence only, makes no model call, and is not statistically meaningful.
