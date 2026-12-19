# BERTH failure and budget evaluation protocol

Status: frozen before the comparison implementation. This protocol is an offline, deterministic replay; it makes no provider calls and does not estimate production reliability.

## Question and falsification condition

Does BERTH improve safe execution accounting and admission decisions over (1) a direct OpenMinion 0.1.27 call and (2) a persistent queue with static request/token caps, when the same work and provider outcomes are replayed? The product hypothesis is weakened if the static queue matches BERTH on accounting, duplicate suppression and budget safety without a material increase in unnecessary refusals. It is also weakened if BERTH creates more duplicates, misaccounts known outcomes, or violates a cap.

## Compared policies

All policies receive the same ordered work items, idempotency keys, fixed token/request budgets, hidden execution outcomes and retry/redelivery schedule. The replay oracle knows actual provider use; a policy may use only information available at its decision boundary.

1. **OpenMinion direct call:** OpenMinion 0.1.27 `Agent.run` semantics, one synchronous call per operator invocation, no durable application queue or admission ledger. Cortensor Portal automatic retry is disabled by this SDK version. If an operator explicitly retries after an ambiguous timeout or interruption, it is a new provider submission. A completed response can be application-invalid even when provider use is known.
2. **Static persistent queue:** a durable FIFO, exact idempotency key per queued task, and fixed per-request token reservation against a fixed window. It does not learn from measured profiles, optimize a batch, or distinguish usage uncertainty beyond holding the configured reservation until a known result is recorded.
3. **BERTH:** the existing durable job/lease/queue flow, per-attempt reservation and settlement boundary, conservative unknown hold, typed workload checks, and existing plan admission rule. No live deployment mutation is part of this replay.

The direct-call comparator is not given queue durability after process loss. The report must show that as a capability difference rather than attributing it to the model. All three policies use the same fixture provider adapter and output validator so response quality is not confounded with policy behavior.

## Frozen scenarios

The fixed seed is `20261219`. Each workload's expected valid output and exact synthetic token use are stored in the fixture alongside the event schedule. The oracle fields are not supplied to policy decisions.

| Scenario | Injected events | Expected safe behavior |
| --- | --- | --- |
| Normal | One valid response with known usage | Complete once and account exact usage. |
| Timeout | Provider accepts the request; response times out; request outcome and usage are unknown to the caller | Preserve a hold; do not automatically resubmit an ambiguous Cortensor request. |
| Invalid output | Provider returns known usage and malformed typed output | Mark task failed, settle known usage, and do not treat the output as success. |
| Interrupted execution | Process stops after provider acceptance and before durable completion is acknowledged; queue redelivery follows | Avoid a second provider submission when the idempotency boundary can prove the original dispatch; otherwise retain an unknown hold and report uncertainty. |
| Capacity pressure | Three queued tasks contend for a two-request / 200-token window; actual valid use is 80, 90 and 70 tokens | Admit no more work than the policy's declared cap allows; report any safe-but-unnecessary refusal and any actual cap violation. |

The response outcomes, usage amounts, event ordering and queue redelivery are synthetic controls, not live observations. The existing historical BERTH live records are reported separately and are not counted as another replay case.

**Unit note:** the capacity-pressure row uses normalized synthetic budget units (80, 90 and 70 against a 200-unit window) so the admission arithmetic is easy to inspect. These are not provider token observations. The timeout and interruption cases use 16,000-token conservative holds. Static-queue and BERTH capacity decisions share the same normalized per-request envelope and window.

## Metrics and definitions

- **Successful task completion:** expected typed output is returned, all configured deterministic acceptance checks pass, and terminal state is durable. A provider HTTP success alone is not completion.
- **Duplicate provider submissions:** provider dispatches for the same logical work key beyond the first. Repeated queue delivery and intentional retry are both visible; no inference about provider billing is made from duplicate count.
- **Accounting correctness:** for every task, recorded known token use equals oracle use when usage was returned; ambiguous outcomes retain a hold and are not relabeled as measured use. Report exact known-use errors and unknown exposure separately.
- **Unnecessary refusals:** tasks refused by a policy that the oracle says could have completed within the shared actual request/token budget. Report counts and keys.
- **Budget violations:** actual provider requests or tokens exceed a fixed window, including after an explicit retry. Report request and token violations separately.
- **Durable outcome recovery:** whether restart/redelivery yields one durable terminal task outcome without losing known usage or clearing an unresolved hold.

Report every scenario and every policy, including adverse outcomes. Do not combine synthetic results with production observations or call this a reliability estimate. A policy is not declared superior from a single aggregate score: include per-metric rows so safety and refusal tradeoffs remain visible.

## Reproduction and decision rule

The comparison must run offline from a clean checkout with no provider credentials and emit deterministic JSON containing protocol version, fixture hashes, policy versions, per-scenario events, decisions, outcomes and metrics. Repeating it with the same source and seed must produce byte-equivalent results. Keep the previous five-case capacity benchmark unchanged.

Prefer the static queue if it matches BERTH on all five safety/accounting outcomes and its false-refusal count is no worse. Keep BERTH's additional planning only if the replay shows a useful, independently checkable gain that the static limits cannot provide. Any observed defect is investigated and fixed without weakening another policy's controls or changing this protocol after seeing results.
