# Cortensor account and transport observations

## Owner-observed Portal snapshot (2026-12-16)

The owner independently checked the authenticated Cortensor Portal after the successful smoke request. The account was on the Free Plan and showed 116 / 200,000 session tokens, 116 / 2,000,000 weekly tokens, recorded two-hour requests 1 / 100, recorded seven-day requests 1 / 1,000, quota-limited attempts 0, and last counted request 2026-12-16 at 1:22 AM GMT+1. No active usage or model activity was present beyond that smoke request at the time of the snapshot.

The owner later refreshed the authenticated dashboard at approximately 09:32 WAT (08:32 UTC) on 2026-12-16. It showed Free Plan; 0/200,000 session tokens; 7,360/2,000,000 weekly tokens; recorded request counters 0/100 (two-hour) and 4/1,000 (seven-day); zero quota-limited attempts; and last counted request 04:16 GMT+1 (03:16 UTC). Displayed headroom was 200,000 session tokens and 1,992,640 weekly tokens. This remains a point-in-time owner observation, not continuous telemetry. See [`../evidence/hosted/portal-snapshot-and-cron-20261216.json`](../evidence/hosted/portal-snapshot-and-cron-20261216.json).

The Portal's 7,360 weekly tokens do not match BERTH's conservative reservation total. Do not use aggregate counters to settle individual attempts or release any unknown hold. Portal's request counters are recorded rollout telemetry and are not represented as provider-enforced request limits.

### Provider request-log feedback

The owner reports the Portal request log showed four successful `oss-20b` requests totaling 7,360 tokens, one failed request, and successful latencies of 17.1s, 34.2s, 72.4s, and 81.8s. The 45-second BERTH transport cap applied to the earlier workflows was shorter than two of those successful provider latencies. This is strong evidence for a client/provider timeout mismatch, but does not identify which historical D1 rows correspond to which Portal request IDs, and does not prove either OpenMinion workflow completed. See [`../evidence/hosted/cortensor-portal-log-observation-20261216.json`](../evidence/hosted/cortensor-portal-log-observation-20261216.json).

BERTH uses a bounded async workflow path. Current runner source allows 240 seconds per provider call, 390 seconds for the OpenMinion turn, 420 seconds for Worker-to-runner execution, and an eight-minute D1 lease. The previously deployed runner used 120 seconds; the authenticated Operations health view now reports the configuration of the actual deployed runner. The 240-second source bound covers the longest owner-observed successful call with a limited sample-based margin; it is not a claim about a latency percentile. One Portal request failed, but its cause remains unknown. The four successful provider entries do not prove a typed OpenMinion job completed.

An exact-ID Portal reconciliation path records owner-verified detail with provenance and a BERTH-signed envelope. It is not provider-signed evidence. A numeric token count can only replace the reserved token estimate of the matching attempt; missing values retain the hold, and job state remains unknown. Historic D1 attempts without captured provider request IDs are ineligible. The Portal total is not apportioned across attempts.

Until request IDs can be matched to individual D1 attempts, the four `UNKNOWN` reservations remain unchanged. The runner records the pinned SDK's provider request ID when exposed, measured per-request latency, actual model identity, and token settlement in D1. The current source chain is 240 seconds per provider request, 390 seconds per OpenMinion turn, 420 seconds for Worker-to-runner transport, and an eight-minute fenced D1 lease; hosted runtime values must be confirmed from health before a live call. Workflow dispatch returns 202 and runs through Cloudflare Queues; the owner console polls durable state. Per-run and grant reservations stop excess calls before send.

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

The D1 grant ledger now contains the cumulative owner grant of 30 attempts / 100,000 tokens after an immutable authorized extension. A later authenticated D1 read showed five attempts / 42,142 conservatively accounted tokens: the 116-token direct smoke and four SDK requests whose outcomes remained unknown. See [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json). The four reservations total 42,026 tokens and are not provider-reported usage. The grant nominally leaves 25 attempts / 57,858 tokens after conservative holds. Further live requests must use the updated deployed transport guard and current owner-observed entitlement evidence.

## Quota and recovery policy

Portal documentation describes rolling two-hour and seven-day windows, gradual recovery as counted usage leaves a window, contribution from successful requests and upstream failures, and quota-limited attempts being logged without additional consumption. HTTP 429 responses may include active-window/recovery details. BERTH only records fields actually returned; it does not invent headers or response data. Recovery projections must be based on observed timestamps and actual window metadata. The successful-response analytics chart is not a complete quota ledger. Incomplete telemetry and uncertain outcomes remain separately visible.

The provider's recorded request-counter thresholds are not the same as a BERTH safety cap. BERTH's 30-attempt / 100,000-token cumulative grant is the owner's independent test budget. Stop if the durable grant, provider account, authentication, model eligibility, or available quota cannot be safely established.

## Live SDK finding

Two production `docs-assistance` actions have been attempted using OpenMinion 0.1.27 and the configured `oss-20b` text adapter. Each generated two separately reserved outbound requests. The first pair timed out with the earlier 20-second read limit; the second pair also ended without a verified response after timeout configuration was raised. Both jobs ended `UNKNOWN_OUTCOME`, with no typed answer, profile, or signed receipt. Provider-reported usage and provider request IDs were unavailable. BERTH did not repeat either user action after the uncertain outcome. See both live evidence files above. These outcomes do not demonstrate a Cortensor defect or a reliability rate, and the D1 reservations must not be reported as provider consumption.

This is one failure observation, not a reliability or model-quality estimate. Do not infer that Cortensor consumed 20,765 tokens; that is the conservative D1 hold while upstream outcomes remain unknown.
