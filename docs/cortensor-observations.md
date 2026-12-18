# Cortensor and OpenMinion observations

All owner Portal details below are dated observations, not current telemetry. Live BERTH records are separately identified. No upstream defect is claimed without source-level evidence.

## Latest live integration evidence — 2026-12-18

Authenticated job `af26ef07-9bf7-4770-b490-4f55104aef33` completed through the deployed Vercel BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion 0.1.27 → Cortensor `oss-20b` path. OpenMinion ran registered read-only tool `lookup_berth_reference` for reviewed source `berth:execution:v1`, then completed one guarded model request. The typed result passed four submitted workload predicates. Cortensor HTTP 200 usage settled at 815 tokens and 43.656 seconds. Receipt `5703879a-10b4-4bd3-b770-1efb5fc9cced` independently verifies; see [sanitized receipt](../evidence/live/openminion-run-af26ef07-receipt.json) and [observation](../evidence/live/openminion-run-af26ef07-observation.json).

Runner health reports a 240-second SDK/provider completion bound, 768 output tokens, one provider attempt per workload, zero SDK/LLMCTL/BERTH retries, paid fallback disabled, and eligible `oss-20b` / `qwen`. A 43.656-second success demonstrates this request finished inside the configured bound, not that future latency is guaranteed.

The single approved scheduled occurrence also completed through the deployed queue/runner path as job `5740470a-687d-41fd-9d9e-42e2119f45e8`. It invoked the registered tool, passed typed-output validation and all four user predicates, and settled its only `oss-20b` request at HTTP 200 / 1,070 tokens / **184.781 seconds**. Total application execution was 188.338 seconds. The exact schedule is disabled with zero runs remaining and no duplicate job. Its Ed25519 receipt verifies; see [scheduled receipt](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json) and [sanitized observation](../evidence/live/openminion-scheduled-occurrence-5740470a-observation.json).

**Classification: BERTH latency and execution-path observation.** This successful 184.781-second provider response is substantially slower than the four successful owner-observed Portal samples from 2026-12-16 (17.1–81.8 seconds). The current 240-second bounded transport completed it; durable asynchronous execution prevented the browser/request lifetime from controlling the job. One request cannot establish a distribution or SLA, and this is not evidence of an upstream fault.

The current revision-3 profile has three complete observations, two accepted successes and one failed application run. Mean tokens are 1,033; all-run and successful-only token p95 are 1,070; latency p50/p95 are 47,079/188,338 ms. The sample remains provisional. The completed schedule used its exact previously approved plan and 16,000-token conservative internal admission envelope; that is neither measured use nor provider-reserved capacity. The schedule used the prior profile version, so a future schedule requires a new plan from the current profile.

A separate settled 1,033-token revision-3 provider response failed the required execution-source citation predicate. That exposed a BERTH source-selection defect, corrected in `6e5164c` and now exercised successfully in the later live run. The output text was not retained. The earlier signed schedule attempt used a 512-token output cap and ended truncated; BERTH correctly rejected application output after provider settlement and disabled that one-run schedule.

## Historical ValueError: evidence and limits

Job `d8593e06-e19e-439b-9979-739d3aacc641` returned Cortensor HTTP 200, 690 provider tokens and 33.645 seconds before Render recorded `ValueError`. Its sanitized response, unrestricted runner trace and exact failing substep were not retained. The output cannot be retrieved from an authorized evidence store and is not recreated by another inference request. Therefore the exact cause of this historical ValueError remains unknown.

Inspection of pinned OpenMinion 0.1.27 source shows separate `output_text`, assistant messages, thinking, usage, finish reason, provider raw response and typed error fields. Provider completion and application validation are distinct. BERTH fixtures cover normalization failure after a settled HTTP200, empty final content, reasoning-only content, truncated JSON, fenced JSON, malformed JSON, missing fields, citation rejection, missing tool evidence and user predicate failure. Safe diagnostics retain validation stage, response field names, content/reasoning presence and lengths, finish reason when available, and usage; they omit prompts, model output, reasoning text, credentials and unrestricted exception detail. Fixtures establish new handling, not the missing historical cause.

## Owner-observed Portal evidence

On 2026-12-16 at approximately 09:32 WAT (08:32 UTC), the owner refreshed the authenticated Portal: Free Plan; 0/200,000 rolling two-hour tokens; 7,360/2,000,000 rolling seven-day tokens; recorded request counters 0/100 (two-hour) and 4/1,000 (seven-day); zero quota-limited attempts; last counted request 04:16 GMT+1 (03:16 UTC). Portal distinguished enforced token windows from request counters being recorded during rollout. These counters are not represented as enforced request limits. See [dated Portal snapshot](../evidence/hosted/portal-snapshot-and-cron-20261216.json).

The owner reports the Portal request log showed four successful `oss-20b` requests totaling 7,360 tokens, with latencies 17.1s, 34.2s, 72.4s and 81.8s, and one failed request. The earlier BERTH 45-second timeout was shorter than two observed successful requests; this supports a timeout-policy mismatch as a plausible issue in those earlier attempts, but does not explain other failures or prove an OpenMinion workflow completed. See [sanitized owner observation](../evidence/hosted/cortensor-portal-log-observation-20261216.json).

Provider docs describe rolling two-hour and seven-day token windows, gradual recovery as older usage ages out, upstream failures counting where documented, quota-limited attempts appearing in logs without extra quota consumption, and 429 recovery/window information where returned. The current provider usage endpoint has not been documented as read-only or accessible in BERTH. Current rolling quota is UNKNOWN. BERTH does not invent headers or allocate the Portal aggregate to individual requests.

## Gateway and model contract

- Gateway base: `https://api.cortensor.app`.
- OpenAI-compatible route: `POST /v1/chat/completions`, Bearer auth; SDK base `https://api.cortensor.app/v1` with the adapter appending `/chat/completions` once.
- Anthropic route: `POST /v1/messages`, `x-api-key`; legacy route: `POST /v1/completions`.
- Documented compatibility supports text and SSE streaming. BERTH uses bounded non-streaming text.
- Native function calling, multimodal input and unsupported provider capabilities are not assumed. The live tool is a registered local OpenMinion tool; it is not a Cortensor tool call.
- Historical Portal model listing included `oss-20b` and `qwen`; `gemma4` was listed but remains disabled absent documented team coordination. The `oss-120b` alias had no assigned hosted capacity at that observation. The successful live workflow used `oss-20b`; no live qwen comparison is claimed.

## Classified implementation findings

### BERTH defect: conservative grant envelope

The revision-3 measured run consumed 815 tokens, but planning used a 16,000-token per-attempt internal envelope. Single-trace replay shows all baselines admit; BERTH overestimates this run by 15,185 tokens. This is not an upstream issue. Improve the envelope only with enough profile/request-size evidence to safely bound prompt and output demand.

### BERTH/OpenMinion integration compatibility: unadvertised function response

Two earlier provider requests returned HTTP 502 with `Model returned a function that was not advertised in this request.` The failure was on the configured BERTH/OpenMinion adapter path, where provider-native tool capability was not established. The workaround retains a useful registered local tool, calls the pinned SDK's supported completion API without unsupported native function advertisement, and applies one reserved provider completion. The observation does not establish a Cortensor defect.

### Historical BERTH response-validation failures

A 1,033-token HTTP200 output failed an actual user citation predicate; the fix is now live-verified by the later accepted run. The prior 512-token cap caused a scheduled output truncation; raised to 768 and the corrected live workflow completed. The old HTTP200/690-token `ValueError` cannot be reconstructed. These are BERTH application/integration observations, not confirmed upstream bugs.

### Product evidence limitation: request-level accounting visibility

The seven unresolved D1 holds retain 70,628 tokens because request-specific settlement detail is missing. The owner's aggregate 7,360-token figure does not identify the corresponding D1 requests. A provider-documented authenticated read-only per-request endpoint with stable IDs, token usage and outcome metadata (including failed requests), and explicit fields for enforced versus recorded quota counters, would allow safer reconciliation. This is a product feedback recommendation, not a confirmed provider defect.

Draft maintainer feedback is in [maintainer-feedback-drafts.md](maintainer-feedback-drafts.md); it has not been published. Existing OpenMinion issue #888 discusses optional Portal retry behavior; BERTH does not claim it as an original bug.

## Reproduction

```bash
python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json
python scripts/replay_corrected_live_trace.py
```

The replay is offline and makes no provider call. The scheduled run and production no-provider onboarding are complete and remain labeled as previously recorded evidence. Current CI, deployments, and matrix counts are tracked in [STATUS.md](../STATUS.md); 52 other acceptance criteria remain open, and the official submission destination is still unverified. No additional inference is needed to capture the existing demo footage.
