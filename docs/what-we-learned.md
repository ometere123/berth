# What We Learned

## Product-selection and evidence practices applied

Reviewing the public READMEs for [ELSEWHERE](https://github.com/Jennycruzy/elsewhere), [WITNESS](https://github.com/Jennycruzy/witness), [Trueup](https://github.com/Jennycruzy/trueup), [Tick](https://github.com/Jennycruzy/tick), and [Exnight](https://github.com/Jennycruzy/exnight) surfaced a useful pattern: each starts from one concrete user consequence, tests it against a real or replayable case, and makes the evidence path part of the product explanation.

- ELSEWHERE anchors its promise in past cross-chain drains, then replays the attackers' transactions and checks outcomes against chain data. BERTH follows the same evidence discipline with saved execution/receipt traces, but has only three workload observations and no validated loss-prevention claim.
- WITNESS compares the same recorded test on a failing build and a reference build, separates application defects from test and environment problems, and requires the unchanged recording to pass after a fix. BERTH likewise separates a model response from validated task success and reports unknown provider outcomes as unknown.
- Trueup starts from a specific telemetry mismatch, checks real calls before and after instrumentation fixes, and reports false alarms. BERTH treats missing usage/identity as an observable product gap, keeps its failure evidence auditable, and does not claim an OpenMinion defect where an existing issue/fix already covers it.
- Tick puts the developer's actual email workflow in the demo and calls out its honest-deadline constraint. BERTH's judge path stays on the actual decision developers face after a workload: inspect the saved result, see its accounting, and test a budget scenario. It labels the public scenario synthetic.
- Exnight makes the obvious trade hypothesis falsifiable and publishes the result when it fails after costs and out-of-sample testing. BERTH applies that lesson directly: the static queue ties the planner in the synthetic matrix, so planner advantage remains unproven.

This review changed the submission emphasis from broad planning features to the recorded integration boundary, uncertainty accounting, and the simple-queue comparison. The findings above support a focused experiment; they do not imply adoption or validation of BERTH by those projects.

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

## Hackathon comparison: simpler queue ties on the tested cases

The frozen [failure matrix](benchmark-protocol-2026-12-19.md) compares direct OpenMinion calls, a static persistent FIFO queue, and BERTH under the same synthetic events. Reproduce it with `python scripts/replay_hackathon_failure_matrix.py`; inspect every scenario in [the committed JSON](../evidence/local/hackathon-failure-matrix-20261219.json). It sends zero provider requests and performs zero database writes.

Under this policy fixture, direct calls produced six valid response returns across seven logical tasks but none had a durable terminal record; they also produced two duplicate submissions, a 9,000-token combined per-task budget overrun, a 40-unit capacity overrun in the normalized synthetic window, and a 21,055-token known-use accounting error after manually repeating ambiguous work and losing invalid-output usage. Both persistent policies durably completed three of seven tasks, preserved 32,000 tokens of unresolved holds, had zero modeled budget overruns and duplicate submissions, and made no unnecessary capacity refusal. The static policy and BERTH tie on all measured safety and capacity metrics. The six direct valid returns and three persistent durable completions are not interchangeable outcomes; ambiguous work remains unavailable under the safer policy.

This is a synthetic policy replay, not an execution benchmark. The static queue is modeled, not a second deployed implementation; the counts do not predict provider behavior or establish that a 16,000-token hold is calibrated. The experiment supports durable accounting and explicit uncertainty as a useful safety boundary, but does not demonstrate that BERTH's planner adds value over a simpler queue under these conditions. The saved live trace reinforces the limitation: all baselines admit one recorded run, while BERTH's 16,000-token bound is 15,185 tokens above its 815-token observed use. Do not loosen the bound based on three observations alone; collect representative workload data and test a static queue before asserting planner value.

**Product recommendation:** make the durable ledger, idempotent queue and conservative unknown-outcome handling the hackathon core. Keep batch optimization outside the critical workflow until an independently implemented static queue and representative workloads show that planning improves admission or reduces unnecessary refusals enough to justify its complexity.

## OpenMinion issue status and contribution scope

The OpenMinion issue and pull request status was checked against the public repository on 2026-12-19. [#888](https://github.com/openminion/openminion/issues/888) remains an opt-in retry request, not a blanket retry bug: maintainers explain that retries are disabled by default because requests may not be idempotent. BERTH's own policy also disables provider retries after unknown outcomes, so it has no new defect report to file. [#990](https://github.com/openminion/openminion/issues/990) reports validation exceptions dropping turn facts; proposed fix [#1001](https://github.com/openminion/openminion/pull/1001) is already open. [#943](https://github.com/openminion/openminion/issues/943) reports timeout results losing admitted session/thread identifiers; proposed work [#945](https://github.com/openminion/openminion/pull/945) is already open (with dependency [#953](https://github.com/openminion/openminion/pull/953)). BERTH confirms the practical importance of preserving usage, identity and unknown outcomes, but should not duplicate those contributions. No upstream SDK defect or novel standalone fix was independently established, and no issue or PR was published.

Actionable maintainer feedback is to expose provider request IDs and usage on validation exceptions and timeouts, preserve safe admitted turn/session identifiers through timeout results, and make retry behavior explicit per provider operation with idempotency guidance. Those points overlap existing OpenMinion work and should be offered as evidence/context on the existing threads only if maintainers invite it. Cortensor Portal would additionally benefit from read-only request-level status/usage and a clear distinction between enforced quota and informational request counters. Draft feedback remains unpublished in [`maintainer-feedback-drafts.md`](maintainer-feedback-drafts.md).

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
