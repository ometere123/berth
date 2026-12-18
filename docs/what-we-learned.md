# What We Learned

## What the live workflow establishes

On 2026-12-18 BERTH completed one authenticated production workload through the deployed Vercel BFF, Cloudflare Worker/D1/Queue, Render and OpenMinion 0.1.27 with Cortensor oss-20b.

The registered read-only lookup_berth_reference tool executed. A typed result passed citation validation and all four user-defined deterministic predicates. One provider request returned HTTP 200 and 970 tokens in 56.730 seconds. The durable application job succeeded and its Ed25519 receipt verifies against the pinned public trust key.

The completed job produced a revision-scoped measured profile with one successful sample: token p95 970, runner elapsed 62.123 seconds and one request. This profile is provisional. It is too small to characterize a stable percentile, workload reliability or model quality.

The signed receipt's outer run interval is 74.808 seconds because its start is recorded before the Worker sends the runner request. The provider-attempt interval is 56.730 seconds. The runner's elapsed measurement is 62.123 seconds. These are distinct scopes; the outer value includes Worker-to-runner setup and response handling.

## Latest production attempt: provider success is not workload success

A newer revision-3 run returned Cortensor HTTP 200 with 1,033 provider tokens, 61.742 seconds latency and `finish_reason=stop`. The registered tool executed, but BERTH rejected the output because the required `citation:berth:execution:v1` acceptance predicate failed. This shows why request-level success cannot be reported as accepted workload success. The response text was not retained; the failure is preserved in a sanitized receipt and observation.

Offline replay of the exact submitted question found a BERTH source-selection defect: “reservation” wording did not select the execution reference. Commit `6e5164c` corrects the routing; the exact question and four predicates pass the fixture. GitHub Actions #49 passed on this commit, but Render still reports source `3ddcc2c`, so the fix is not hosted-verified. The earlier 690-token HTTP 200 followed by `ValueError` remains a separate unresolved historical failure because its response body was not retained. A pinned-SDK fixture exercises the same handling class without claiming to reproduce that lost response.

The previously approved one-run schedule executed, but its older 512-token output limit truncated the response. Its 1,052 provider tokens were settled, the app failed, and the schedule disabled automatically. It is durable scheduled-failure evidence, not a successful scheduled workload.

## Actionable Cortensor observations

Portal documentation identifies base gateway https://api.cortensor.app, OpenAI-compatible POST /v1/chat/completions, Anthropic-compatible POST /v1/messages and Bearer or x-api-key authentication. The OpenMinion SDK base URL is https://api.cortensor.app/v1; its adapter appends the route once. Portal documents text and SSE. Native function calling and multimodal inputs are not assumed.

The owner-observed Free Plan dashboard snapshot from 2026-12-16 at about 09:32 WAT displayed 0/200,000 session tokens, 7,360/2,000,000 weekly tokens, recorded request counters 0/100 and 4/1,000, zero quota-limited attempts and last-counted request 04:16 GMT+1. This is dated, owner-provided evidence, not live telemetry. Portal distinguishes enforced rolling token limits from request counters that were still being recorded during rollout. BERTH does not treat the request thresholds as provider-enforced caps.

The accompanying Portal request log showed four completed oss-20b requests totaling 7,360 tokens with latencies 17.1s, 34.2s, 72.4s and 81.8s, plus one failed request. The earlier 45-second BERTH cap was shorter than two successful Portal latencies, so a timeout mismatch was a reasonable hypothesis for earlier timeouts. It does not explain the separate HTTP 502 or the later application ValueError.

BERTH's successful production attempt took 56.730 seconds. It completed under the deployed 240-second SDK/provider timeout, 420-second Worker-to-runner deadline and eight-minute fenced lease. One sample demonstrates the current bound can contain this execution; it does not imply a model latency distribution or provider guarantee.

Portal describes rolling two-hour and seven-day token windows, gradual recovery as older usage ages out, and 429 responses with active-window/recovery information. BERTH has no read-only account usage endpoint or current observation of those recovery fields. It therefore reports current provider headroom as unknown and keeps provider limits separate from its own cumulative grant.

## Failure investigation and classification

Several earlier live attempts exposed distinct application states:

- Four requests from earlier workflows timed out without provider response or usage and remain UNKNOWN in D1.
- Two later requests returned HTTP 502 in 48.447s and 54.485s with “Model returned a function that was not advertised in this request.” This is established as a BERTH/OpenMinion compatibility mismatch on the configured text adapter, not a Cortensor defect.
- A subsequent HTTP 200 attempt settled at 690 tokens and 33.645s, then raised ValueError in application completion handling. Its response body and exact failing substep were not retained, so the historical root cause is unknown.
- The later successful live workflow used the revised OpenMinion completion path and produced a valid typed result. It proves that the current path can complete, not which field or response format caused the old ValueError.

Offline fixtures now cover HTTP 200 followed by SDK rejection, empty final content, reasoning-only content, truncated JSON, fenced JSON, malformed JSON, missing fields, invalid citations, missing tool evidence, failed user predicates and a provider-settled but application-rejected result. Diagnostics persist safe stage/shape/length/finish-reason/usage metadata without prompts, response bodies, reasoning or unrestricted exception text.

## OpenMinion behavior and useful boundaries

The live path uses the pinned OpenMinion 0.1.27 runtime, the OpenAI-compatible Cortensor adapter, one registered read-only local tool and one bounded SDK completion. Tool execution is selected locally and verified from a callback record; it is not provider-native function calling.

LLMCTL retries, SDK provider retries and BERTH retries are disabled for this bounded release verification. Each outbound completion still crosses the D1 reservation guard. Unknown outcomes retain their reservations and cannot trigger blind retries. OpenMinion issue #888 already discusses optional Portal retry behavior; BERTH did not claim that existing report as an original finding.

The model is not the authority for admission, resource arithmetic, budget use, approval or dispatch. The production plan uses a deterministic CP-SAT solver, a separate constraint verifier and a profile tied to the workload revision and model. The plan admits one job using 3,006 tokens and one request, even though its measured p95 is 970 tokens, because the successful reservation was larger. This is a conservative trade-off, not a provider capacity reservation.

Durable OpenMinion memory, native skills, delegation and every session/task lifecycle feature are not demonstrated as successful production capabilities. We do not claim them based on fixtures alone.

## Real-trace replay

A separate one-trace replay uses the signed successful run, profile and D1 ledger. Naive, historical-average and BERTH all admit the one workload; the observed outcome is one successful workload and one provider request for each replayed decision. Naive predicts 1,000 tokens, the one-sample historical average predicts 970, and BERTH plans 3,006. BERTH overestimates this observed run by 2,036 tokens while preserving 70,628 tokens of unresolved exposure. Deadline misses, production planning time and provider-capacity violations remain unknown. This is one real trace, not a statistically meaningful benchmark. See the [replay JSON](../evidence/live/real-trace-replay-20261218.json) and [synthetic comparison](BENCHMARKS.md).

## Confirmed BERTH findings and upstream feedback

- The empty-attempt measurement bug was in BERTH profile aggregation. Regression tests require missing attempt data to remain unknown rather than become measured zero.
- The earlier unadvertised-function 502 arose on BERTH's OpenMinion/text-adapter path. The workaround keeps a registered tool invocation and uses the pinned SDK's bounded completion API without advertising unsupported native functions.
- The ValueError response-normalization stage for the historical job cannot be identified because its response was not retained. BERTH's new safe diagnostics address future observability; no upstream bug is established.
- Portal aggregate token analytics cannot reconcile D1 requests that lack matching provider request IDs. BERTH retains those holds. An exact-ID owner-attested reconciliation path exists for future requests, but the Portal aggregate is never apportioned.
- A practical upstream improvement request is an authenticated read-only per-request usage interface with stable request IDs, total usage and outcome metadata for failed requests, plus explicit fields showing which quota counters are enforced. Drafts are in [maintainer feedback](maintainer-feedback-drafts.md) and have not been published.

## Reproduction

Run the full exact-commit suite through GitHub Actions run [#49](https://github.com/ometere123/berth/actions/runs/50253491911) on commit `6e5164c6815748620dc4604dd4bead663cb892fe`. Verify the live receipt with:

    python -m berth verify-receipt evidence/live/openminion-run-4e3be0b2-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json

Independently check the sanitized production plan with:

    python -m berth verify-plan evidence/live/production-capacity-plan-20261218.json

Regenerate the real-trace replay without provider traffic with:

    python scripts/replay_live_trace.py

The dated provider snapshot, receipt, plan and replay artifacts keep live, historical and synthetic evidence separate. No new upstream issue or security report has been filed.
