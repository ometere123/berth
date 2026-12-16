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

The D1 grant ledger contains the cumulative owner grant 30 attempts / 50,000 tokens and, when last checked, one attempt / 116 accounted tokens. Attempt reservations are cumulative across restarts and deployments. The live SDK must reserve each generated call separately, including retries, typed-output repair, delegation, and tool turns. Unknown outcomes hold their maximum reservation.

## Quota and recovery policy

Portal documentation describes rolling two-hour and seven-day windows, gradual recovery as counted usage leaves a window, contribution from successful requests and upstream failures, and quota-limited attempts being logged without additional consumption. HTTP 429 responses may include active-window/recovery details. BERTH only records fields actually returned; it does not invent headers or response data. Recovery projections must be based on observed timestamps and actual window metadata. The successful-response analytics chart is not a complete quota ledger. Incomplete telemetry and uncertain outcomes remain separately visible.

The provider's recorded request-counter thresholds are not the same as a BERTH safety cap. BERTH's 30-attempt / 50,000-token cumulative grant is the owner's independent test budget. Stop if the durable grant, provider account, authentication, model eligibility, or available quota cannot be safely established.

## Current findings

No actual OpenMinion-backed Cortensor workflow has been captured at the checkpoint documented here. The typed SDK fixtures are in `apps/runner/tests` and demonstrate multi-request behavior under control, not provider findings. Add model latency, request count, returned usage, actual model identity, and reliability findings only after a live SDK receipt exists.
