# What We Learned

## Cortensor Portal and accounting

Portal documentation identifies `https://api.cortensor.app` and the OpenAI-compatible `POST /v1/chat/completions` and Anthropic-compatible `POST /v1/messages` routes. The OpenMinion SDK base URL is `https://api.cortensor.app/v1`; the adapter appends `/chat/completions`, so BERTH does not add another `/v1`. OpenAI compatibility uses Bearer authentication. The documented compatibility routes cover text and SSE. Native function calling, multimodal input, and unlisted aliases are not assumed.

The owner observed a Free Plan snapshot on 2026-12-16 at 1:22 AM GMT+1: session tokens 116 / 200,000, weekly tokens 116 / 2,000,000, recorded rolling two-hour request counters 1 / 100, recorded rolling seven-day counters 1 / 1,000, and zero quota-limited attempts. Portal distinguishes enforced token use from request counters still being recorded during rollout. BERTH treats those counters as observed telemetry, not provider-enforced limits. This is a dated owner observation, not live telemetry.

Portal describes rolling two-hour and seven-day token windows, gradual recovery as older usage ages out, and 429 responses with active-window/recovery information. BERTH has no verified live observation of quota recovery fields and does not invent response headers or fixed calendar resets. Successful-response token analytics do not account for failed and unknown outcomes.

At the owner observation, `oss-20b` and `qwen` were listed; `oss-120b` lacked assigned hosted capacity, and `gemma4` remained subject to team coordination. A later authenticated read-only model-list response again included `oss-20b` and `qwen`, but did not establish current Free Plan status or remaining quota. No Gemma4 or `oss-120b` inference was made.

One direct `oss-20b` smoke succeeded with HTTP 200, 74 input + 42 output = 116 provider-reported tokens, and about 18.94 seconds elapsed. This proves a direct compatibility request at that time, not a successful OpenMinion workload or a current account quota snapshot.

## OpenMinion transport investigation

Two hosted docs-assistance workflows generated four provider transport attempts. Render logs show client-side provider read timeouts; the requests returned no provider response, usage, or status that can establish whether Cortensor accepted them. All four D1 rows therefore remain `UNKNOWN`, retaining 42,026 reserved tokens. This is not evidence of a Cortensor defect. BERTH does not release the holds without authoritative settlement evidence.

OpenMinion 0.1.27 performs a typed tool workflow over multiple completions. Cortensor's documented text route does not establish native function calling, so the SDK adapter uses its text-based tool envelope. The first request can ask the model to invoke the local reference tool; a subsequent request produces the typed result. Each request must pass through D1 reservation and settlement.

Source inspection found that `runtime.provider_retry_max_attempts=1` alone does not govern the LLMCTL completion retry loop. Pinned LLMCTL code reads `llmctl.yaml`; its default retry policy was not the intended BERTH policy. BERTH now writes a private per-runtime file with one maximum retry, bounded backoff, strict logging redaction, a 45-second request timeout, explicit eligible model, and Cortensor Portal base URL. A controlled fixture through the actual pinned `Agent.run` path shows two completion POSTs on a known 503, each separately reserved and settled. Only acknowledged 502/503/504 errors are eligible for one jittered retry. A timeout, unknown outcome, missing provider usage, 429, authentication failure, or lost settlement halts further sends.

Controlled fixture payload checks cap serialized requests at 12,000 bytes and output at 192 tokens, limit the run to one tool, and set a 256-token tool prompt budget. Those bytes are not provider token counts. Prompt reduction and retry policy are fixture-verified but have not yet produced a successful live typed result.

Upstream OpenMinion issue [#888](https://github.com/OpenMinion/openminion/issues/888) already tracks optional retry behavior for Portal requests. BERTH did not claim it as a new bug. No original Cortensor or OpenMinion defect is established by the available evidence.

## Product limits still visible

The current runtime exercises the pinned typed `Agent`, Pydantic output, local read-only `@tool`, per-job session identifier, and guarded provider transport. Durable memory, native skills, task scheduling, approvals, and delegation are not yet all connected to production execution and are not claimed as tested. User acceptance criteria are stored and sent to the runtime, but substantive per-criterion verification still needs implementation; generic schema/citation checks are not presented as proof of arbitrary criteria.

The local CP-SAT planner, independent verifier, SimPy engine, D1 fixture flow, and Ed25519 receipt primitives have local coverage. The production flow still lacks a successful model-backed run, measured workload profile, recurring production job, and signed live receipt.

## Reproduction

Run `python -m unittest discover -s apps/runner/tests -v` for fixture-only OpenMinion behavior; no provider requests are made. Run `python scripts/run_local_vertical_e2e.py` for the local browser → Next.js BFF → Worker/D1 → fixture runner → signed receipt path. It records zero inference attempts and is synthetic evidence. Hosted UI checks and screenshots are also explicitly labeled by evidence mode.
