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

The D1 grant ledger contains the cumulative owner grant 30 attempts / 50,000 tokens. Before the production SDK workflow it held one direct smoke attempt / 116 accounted tokens. The first SDK workflow generated two adapter attempts; both timed out and remain `UNKNOWN`, retaining 8,423 and 12,342 conservative tokens. After that observation the ledger showed 3 attempts / 20,881 accounted tokens and 2 unknown attempts. See [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json). These are BERTH reservations, not provider-reported token usage. No refreshed Portal snapshot was available for those attempts.

## Quota and recovery policy

Portal documentation describes rolling two-hour and seven-day windows, gradual recovery as counted usage leaves a window, contribution from successful requests and upstream failures, and quota-limited attempts being logged without additional consumption. HTTP 429 responses may include active-window/recovery details. BERTH only records fields actually returned; it does not invent headers or response data. Recovery projections must be based on observed timestamps and actual window metadata. The successful-response analytics chart is not a complete quota ledger. Incomplete telemetry and uncertain outcomes remain separately visible.

The provider's recorded request-counter thresholds are not the same as a BERTH safety cap. BERTH's 30-attempt / 50,000-token cumulative grant is the owner's independent test budget. Stop if the durable grant, provider account, authentication, model eligibility, or available quota cannot be safely established.

## Live SDK finding

The first production `docs-assistance` workflow used OpenMinion 0.1.27 and the configured `oss-20b` text adapter. The SDK made two separately reserved requests; both reached the provider transport and timed out at the then-configured 20-second read limit. The job ended `UNKNOWN_OUTCOME`, produced no typed answer or receipt, and retained a total of 20,765 conservative tokens across the two attempt reservations. Provider-reported usage and provider request identifiers were unavailable. BERTH did not retry the user action. The direct smoke's 18.94-second latency showed that 20 seconds left too little headroom; source configuration now allows 45 seconds per adapter request and up to 110 seconds for the agent turn. That timeout adjustment still needs a fresh hosted deployment and a successful end-to-end SDK receipt before it is considered validated.

This is one failure observation, not a reliability or model-quality estimate. Do not infer that Cortensor consumed 20,765 tokens; that is the conservative D1 hold while upstream outcomes remain unknown.
