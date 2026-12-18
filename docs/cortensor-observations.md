# Cortensor account and transport observations

## Owner-observed Portal snapshot (2026-12-16)

The owner independently checked the authenticated Cortensor Portal after the successful smoke request. The account was on the Free Plan and showed 116 / 200,000 session tokens, 116 / 2,000,000 weekly tokens, recorded two-hour requests 1 / 100, recorded seven-day requests 1 / 1,000, quota-limited attempts 0, and last counted request 2026-12-16 at 1:22 AM GMT+1. No active usage or model activity was present beyond that smoke request at the time of the snapshot.

The owner later refreshed the authenticated dashboard at approximately 09:32 WAT (08:32 UTC) on 2026-12-16. It showed Free Plan; 0/200,000 session tokens; 7,360/2,000,000 weekly tokens; recorded request counters 0/100 (two-hour) and 4/1,000 (seven-day); zero quota-limited attempts; and last counted request 04:16 GMT+1 (03:16 UTC). Displayed headroom was 200,000 session tokens and 1,992,640 weekly tokens. This remains a point-in-time owner observation, not continuous telemetry. See [`../evidence/hosted/portal-snapshot-and-cron-20261216.json`](../evidence/hosted/portal-snapshot-and-cron-20261216.json).

The Portal's 7,360 weekly tokens do not match BERTH's conservative reservation total. Do not use aggregate counters to settle individual attempts or release any unknown hold. Portal's request counters are recorded rollout telemetry and are not represented as provider-enforced request limits.

### Provider request-log feedback

The owner reports the Portal request log showed four successful `oss-20b` requests totaling 7,360 tokens, one failed request, and successful latencies of 17.1s, 34.2s, 72.4s, and 81.8s. The 45-second BERTH transport cap applied to the earlier workflows was shorter than two of those successful provider latencies. This is strong evidence for a client/provider timeout mismatch, but does not identify which historical D1 rows correspond to which Portal request IDs, and does not prove either OpenMinion workflow completed. See [`../evidence/hosted/cortensor-portal-log-observation-20261216.json`](../evidence/hosted/cortensor-portal-log-observation-20261216.json).

BERTH uses a bounded async workflow path. The local runner source allows 240 seconds for one SDK completion inside the 420-second Worker-to-runner budget and eight-minute D1 lease. The current one-completion path has no separate 390-second Agent.run timeout. The 240-second bound exceeds the small owner-observed successful sample; it is not a latency percentile or provider guarantee. The 2026-12-18 Render job instead received two HTTP 502 responses after 48.447s and 54.485s. These were not timeouts. The exception text was `Model returned a function that was not advertised in this request.` The attempts are reserved separately, actual token use is unknown, and the application produced no typed result.

An exact-ID Portal reconciliation path records owner-verified detail with provenance and a BERTH-signed envelope. It is not provider-signed evidence. A numeric token count can only replace the reserved token estimate of the matching attempt; missing values retain the hold, and job state remains unknown. Historic D1 attempts without captured provider request IDs are ineligible. The Portal total is not apportioned across attempts.

The five earlier unknown attempts remain held because aggregate Portal detail cannot settle individual requests. The two new 502 attempts have captured request IDs but null token usage; they also remain held until exact matching evidence is available. The current source chain is one 240-second SDK completion, a 420-second Worker-to-runner budget, and an eight-minute fenced D1 lease; hosted runtime values must be confirmed from health before further inference. Workflow dispatch returns 202 and runs through Cloudflare Queues; the owner console polls durable state. Per-run and grant reservations stop excess calls before send.

Portal distinguishes enforced token usage from the request counters being recorded during rollout. BERTH must not describe those request-counter numbers as enforced provider rate limits. The snapshot is owner-observed and point-in-time; it is not live telemetry and should not be assumed to remain at zero after further inference.

## Gateway contract from Portal documentation

- Base gateway: `https://api.cortensor.app`
- OpenAI-compatible endpoint: `POST /v1/chat/completions`, Bearer authentication
- Anthropic-compatible endpoint: `POST /v1/messages`, `x-api-key` authentication
- Legacy endpoint: `POST /v1/completions`
- SDK base URL: `https://api.cortensor.app/v1`; the OpenMinion OpenAI-compatible adapter appends `/chat/completions` once.
- Text and SSE streaming are documented. This product currently uses bounded non-streaming text requests. Native function calling and multimodal inputs are unverified and are not assumed.
- Portal-listed models at the observation: `gemma4`, `oss-20b`, and `qwen`; `oss-120b` alias had no assigned hosted capacity. BERTH live tests are limited to authorized eligible `oss-20b` or `qwen`; Gemma4 remains conditional on coordination.

## Live direct HTTP smoke

[`../evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) reports request ID `gw-b523888d-b3fb-4a1c-9a01-0c28746e728e`, HTTP 200, configured/returned model `oss-20b`, 74 prompt tokens + 42 completion tokens = 116 total, and 18.94 seconds elapsed. This is one short direct HTTP request. It is not an OpenMinion SDK workflow, does not characterize reliability or performance, and does not establish remaining provider quota.

The last D1 snapshot after the 2026-12-18 run showed eight attempts and 70,744 conservatively accounted tokens: 116 provider-reported tokens plus 70,628 tokens held across seven unknown-usage attempts. Five historical attempts retain 50,616 tokens, and the two 502 attempts retain 20,012 tokens. Nominal headroom at that snapshot was 22 attempts / 29,256 conservative tokens. These are D1 project-accounting figures, not Portal-reported consumption. Refresh D1 and verify no active job before any further inference.

## Quota and recovery policy

Portal documentation describes rolling two-hour and seven-day windows, gradual recovery as counted usage leaves a window, contribution from successful requests and upstream failures, and quota-limited attempts being logged without additional consumption. HTTP 429 responses may include active-window/recovery details. BERTH only records fields actually returned; it does not invent headers or response data. Recovery projections must be based on observed timestamps and actual window metadata. The successful-response analytics chart is not a complete quota ledger. Incomplete telemetry and uncertain outcomes remain separately visible.

The provider's recorded request-counter thresholds are not the same as a BERTH safety cap. BERTH's 30-attempt / 100,000-token cumulative grant is the owner's independent test budget. Stop if the durable grant, provider account, authentication, model eligibility, or available quota cannot be safely established.

## Live SDK finding

Three production `docs-assistance` actions have been attempted with OpenMinion 0.1.27 and `oss-20b`. The first two jobs generated four earlier timeout attempts. The 2026-12-18 job generated two requests; both returned HTTP 502 after 48.447s and 54.485s with an unadvertised-function error. All three workflows ended without typed output. The latest job has a signed `UNKNOWN_OUTCOME` receipt and `PARTIAL_TELEMETRY` profile with zero complete samples. The two latest attempt IDs and provider request IDs are in [`../evidence/hosted/openminion-unknown-outcome-20261218.json`](../evidence/hosted/openminion-unknown-outcome-20261218.json). These outcomes do not establish a Cortensor defect or reliability rate, and D1 holds must not be described as provider consumption.

The text-only route's function mismatch is classified as a BERTH/OpenMinion integration compatibility issue. Source now uses the pinned SDK runtime's public `APIRuntime.llm.client.complete` API after `execute_tool_run` invokes the registered read-only tool, with one outbound completion and no provider function advertisement. The fixture regression verifies that the specific 502 is not retried. This code has not yet completed a successful hosted OpenMinion workflow. Neither latency sample nor failure count supports a reliability or model-quality estimate. Do not infer that Cortensor consumed the 20,012 tokens held for the latest pair.
