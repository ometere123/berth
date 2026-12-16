# What We Learned

## Cortensor Portal and accounting

Portal documentation identifies `https://api.cortensor.app` and the OpenAI-compatible `POST /v1/chat/completions` and Anthropic-compatible `POST /v1/messages` routes. The OpenMinion SDK base URL is `https://api.cortensor.app/v1`; the adapter appends `/chat/completions`, so BERTH does not add another `/v1`. OpenAI compatibility uses Bearer authentication. The documented compatibility routes cover text and SSE. Native function calling, multimodal input, and unlisted aliases are not assumed.

The owner observed a Free Plan snapshot on 2026-12-16 at 1:22 AM GMT+1: session tokens 116 / 200,000, weekly tokens 116 / 2,000,000, recorded rolling two-hour request counters 1 / 100, recorded rolling seven-day counters 1 / 1,000, and zero quota-limited attempts. A later owner refresh at approximately 09:32 WAT showed 0 / 200,000 rolling session tokens, 7,360 / 2,000,000 weekly tokens, recorded counters 0 / 100 and 4 / 1,000, and zero quota-limited attempts. Portal distinguishes enforced token use from request counters still being recorded during rollout. BERTH treats those counters as observed telemetry, not provider-enforced limits. These are dated owner observations, not live telemetry.

Portal describes rolling two-hour and seven-day token windows, gradual recovery as older usage ages out, and 429 responses with active-window/recovery information. BERTH has no verified live observation of quota recovery fields and does not invent response headers or fixed calendar resets. Successful-response token analytics do not account for failed and unknown outcomes.

At the owner observation, `oss-20b` and `qwen` were listed; `oss-120b` lacked assigned hosted capacity, and `gemma4` remained subject to team coordination. A later authenticated read-only model-list response again included `oss-20b` and `qwen`, but did not establish current Free Plan status or remaining quota. No Gemma4 or `oss-120b` inference was made.

One direct `oss-20b` smoke succeeded with HTTP 200, 74 input + 42 output = 116 provider-reported tokens, and about 18.94 seconds elapsed. This proves a direct compatibility request at that time, not a successful OpenMinion workload or a current account quota snapshot.

## OpenMinion transport investigation

Two hosted docs-assistance workflows generated four provider transport attempts. Render logs show client-side provider read timeouts; the requests returned no provider response, usage, or status that can establish whether Cortensor accepted them. All four D1 rows therefore remain `UNKNOWN`, retaining 42,026 reserved tokens. This is not evidence of a Cortensor defect. BERTH does not release the holds without authoritative settlement evidence.

OpenMinion 0.1.27 performs a typed tool workflow over multiple completions. Cortensor's documented text route does not establish native function calling, so the SDK adapter uses its text-based tool envelope. The first request can ask the model to invoke the local reference tool; a subsequent request produces the typed result. Each request must pass through D1 reservation and settlement.

Source inspection found that OpenMinion's `runtime.provider_retry_max_attempts` and LLMCTL's `llmctl.retries.max_retries` are separate policies. The pinned SDK's provider policy is a maximum-attempt count (not a retry count); BERTH sets it to one total attempt per lane. The generated LLMCTL transport configuration explicitly sets `max_retries` to zero, because a timeout or repeated POST may duplicate inference. The BERTH transport guard still records each SDK-generated completion through the same D1 reservation boundary, including safe follow-up calls after an acknowledged 502/503/504. A timeout, unknown outcome, missing provider usage, 429, authentication failure, or lost settlement halts further sends. A direct low-level fixture that explicitly re-enters the guard after an acknowledged 503 proves the second call receives its own reservation; it is not evidence of a successful live workflow.

The owner-provided Portal request log showed four successful `oss-20b` completion latencies of 17.1s, 34.2s, 72.4s and 81.8s, totaling 7,360 tokens, plus one failed request. Two successful responses exceeded the earlier 45-second transport limit. This supports a BERTH/client timeout mismatch; it does not identify the failed request's cause or map those requests to D1 attempts. BERTH now applies a 120-second per-request cap, a 300-second OpenMinion turn limit, a 420-second Worker-to-runner deadline, and an eight-minute durable lease. A useful typed tool workflow can make two provider requests; every completion is reserved before send. The two historical workflows remain unknown because they used earlier timeout configurations and produced no typed output. Controlled fixture payload checks cap serialized requests at 16,000 conservative tokens and output at 192 tokens. Serialized bytes are not represented as provider token counts.

Upstream OpenMinion issue [#888](https://github.com/OpenMinion/openminion/issues/888) already tracks optional retry behavior for Portal requests. BERTH did not claim it as a new bug. No original Cortensor or OpenMinion defect is established by the available evidence.

## Product limits still visible

The current runtime exercises the pinned typed `Agent`, Pydantic output, local read-only `@tool`, per-job session identifier, and guarded provider transport. Durable memory, native skills, task scheduling, approvals, and delegation are not yet all connected to production execution and are not claimed as tested. User acceptance criteria are stored and sent to the runtime, but substantive per-criterion verification still needs implementation; generic schema/citation checks are not presented as proof of arbitrary criteria.

The local CP-SAT planner, independent verifier, SimPy engine, D1 fixture flow, and Ed25519 receipt primitives have local coverage. The Worker and Vercel console are deployed at `e6066f8`; the live Render runner is on `2cfdf6c`, where its Python source last changed. Exact-commit CI #23 passed. Health and anonymous-auth rejection checks pass. Production still lacks a successful authenticated model-backed OpenMinion run, measured workload profile, recurring production job, and signed live receipt. The Portal's successful individual requests do not establish a completed SDK workflow.

## Reproduction

Run `python -m unittest discover -s apps/runner/tests -v` for fixture-only OpenMinion behavior; no provider requests are made. Run `python scripts/run_local_vertical_e2e.py` for the local browser → Next.js BFF → Worker/D1 → fixture runner → signed receipt path. It records zero inference attempts and is synthetic evidence. Hosted UI checks and screenshots are also explicitly labeled by evidence mode.
