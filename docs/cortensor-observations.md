# Cortensor account and transport observations

## Owner-observed Portal snapshot (2026-12-16)

The owner independently checked the authenticated Cortensor Portal after the successful smoke request. The account was on the Free Plan and showed 116 / 200,000 session tokens, 116 / 2,000,000 weekly tokens, recorded two-hour requests 1 / 100, recorded seven-day requests 1 / 1,000, quota-limited attempts 0, and last counted request 2026-12-16 at 1:22 AM GMT+1. No active usage or model activity was present beyond that smoke request at the time of the snapshot.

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

The D1 grant ledger contains the cumulative owner grant of 30 attempts / 50,000 tokens. A later authenticated D1 read showed 5 attempts / 42,142 conservatively accounted tokens: the 116-token direct smoke and four SDK requests whose outcomes remained unknown. See [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json). The four reservations total 42,026 tokens and are not provider-reported usage. No refreshed Portal snapshot is available for those later attempts. The nominal remainder is at most 25 attempts / 7,858 tokens before unobserved reservations or actual provider usage; a further meaningful SDK workflow cannot safely fit the current per-request conservative bound.

## Quota and recovery policy

Portal documentation describes rolling two-hour and seven-day windows, gradual recovery as counted usage leaves a window, contribution from successful requests and upstream failures, and quota-limited attempts being logged without additional consumption. HTTP 429 responses may include active-window/recovery details. BERTH only records fields actually returned; it does not invent headers or response data. Recovery projections must be based on observed timestamps and actual window metadata. The successful-response analytics chart is not a complete quota ledger. Incomplete telemetry and uncertain outcomes remain separately visible.

The provider's recorded request-counter thresholds are not the same as a BERTH safety cap. BERTH's 30-attempt / 50,000-token cumulative grant is the owner's independent test budget. Stop if the durable grant, provider account, authentication, model eligibility, or available quota cannot be safely established.

## Live SDK finding

Two production `docs-assistance` actions have been attempted using OpenMinion 0.1.27 and the configured `oss-20b` text adapter. Each generated two separately reserved outbound requests. The first pair timed out with the earlier 20-second read limit; the second pair also ended without a verified response after timeout configuration was raised. Both jobs ended `UNKNOWN_OUTCOME`, with no typed answer, profile, or signed receipt. Provider-reported usage and provider request IDs were unavailable. BERTH did not repeat either user action after the uncertain outcome. See both live evidence files above. These outcomes do not demonstrate a Cortensor defect or a reliability rate, and the D1 reservations must not be reported as provider consumption.

This is one failure observation, not a reliability or model-quality estimate. Do not infer that Cortensor consumed 20,765 tokens; that is the conservative D1 hold while upstream outcomes remain unknown.
