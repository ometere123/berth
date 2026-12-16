# What We Learned

## Cortensor Portal and accounting

The Portal documentation identifies `https://api.cortensor.app` and the OpenAI-compatible `POST /v1/chat/completions` and Anthropic-compatible `POST /v1/messages` routes. The OpenMinion SDK base URL is configured as `https://api.cortensor.app/v1`; its OpenAI adapter appends `/chat/completions`, so BERTH does not add a second `/v1`. OpenAI compatibility uses Bearer authentication. The documented compatibility modes cover text and SSE; native function calling, multimodal input, and unlisted aliases are not assumed.

The owner observed a Free Plan snapshot on 2026-12-16 at 1:22 AM GMT+1: session tokens 116 / 200,000, weekly tokens 116 / 2,000,000, recorded rolling two-hour request counters 1 / 100, recorded rolling seven-day counters 1 / 1,000, and zero quota-limited attempts. Portal distinguishes token usage it enforces from request counters still being recorded during rollout. BERTH treats the request counters as observed telemetry, not a provider-enforced allowance. The snapshot is dated and does not update automatically.

Portal describes rolling two-hour and seven-day windows, gradual recovery as older usage ages out, and 429 responses with active-window/recovery information. No safe BERTH observation of a quota-limited response or provider recovery fields exists. BERTH does not invent response headers or assume fixed calendar resets. Successful-response token analytics do not establish complete accounting for failed or unknown outcomes.

At the owner observation, `oss-20b` and `qwen` were listed and eligible by BERTH policy. `oss-120b` was an alias with no hosted capacity assigned. `gemma4` remained subject to team coordination. No live Gemma4 or `oss-120b` request was made.

One short direct `oss-20b` compatibility smoke succeeded with HTTP 200, 74 input + 42 output = 116 provider-reported tokens, and about 18.94 seconds elapsed. This establishes a successful direct compatibility request at that time; it is not an OpenMinion workflow, useful-workload receipt, quota refresh, throughput sample, or reliability estimate.

## OpenMinion adapter behavior

OpenMinion 0.1.27 uses a shared `_http_json_post` helper in its configured OpenAI-compatible adapter. Fixture tests intercept that boundary for both the OpenAI and Cortensor adapter modules. The Portal profile disables native structured function calling and enables OpenMinion's text-based tool envelope fallback. A typed tool turn therefore may require more than one inference request.

In a controlled fixture, one docs-assistance `Agent.run` produced four adapter requests with serialized bodies of 7,605, 11,554, 2,942, and 3,494 bytes. These are fixture payload bytes, not provider token usage. The result demonstrates why BERTH reserves every adapter call separately, including internal tool turns and typed repair attempts. The transport guard rejects unbounded requests, restricts the endpoint and models, disables SDK redirect following, reserves before send, and never repeats an unknown or quota/auth-denied request.

The production SDK attempts exposed a limitation: two docs-assistance actions each reached two model requests, but neither produced a verified typed result or signed receipt. All four attempts remain `UNKNOWN`, with conservative reservations held. This is not evidence of a Cortensor defect; there is no provider response or usage telemetry for those outcomes. The last D1 read showed 5 attempts and 42,142 conservatively accounted tokens, including the separate 116-token smoke. The nominal 7,858-token remainder is below the conservative bound for another meaningful workflow, so no further live call is made.

The pinned OpenMinion Portal adapter intentionally disables transport-level HTTP retries because resubmission is not idempotent. Upstream issue [#888](https://github.com/OpenMinion/openminion/issues/888) is an existing opt-in retry feature request; BERTH did not file it as a new bug. A controlled test with the actual pinned `Agent.run` path and a fixture 503 observed two SDK-generated completion POSTs. BERTH reserved and settled each under a distinct attempt ID. Fixture tests also show that timeouts, absent provider usage, and unacknowledged settlement stop the next outbound request. These are SDK/adapter fixture findings, not additional live Cortensor observations.

The current agent code uses typed Pydantic outputs, a local read-only reference `@tool`, and a per-job OpenMinion session identifier. Durable cross-run memory, native SDK skills, task scheduling, approvals, and delegation are not all connected to the production execution path. They are not claimed as exercised. The local CP-SAT planner, independent verifier, SimPy scenario engine, D1 reservation logic, and Ed25519 primitives have fixture or unit coverage, not complete hosted end-to-end evidence.

## Reproduction and limits

Reproduce the direct smoke metadata and the two unknown SDK outcomes from the sanitized JSON files under `evidence/live/`. Reproduce adapter and retry behavior with `python -m unittest discover -s apps/runner/tests -v`; these tests use fixtures and make no Cortensor requests. Reproduce the browser verification with `BERTH_E2E_SCREENSHOT_DIR=../../docs/screenshots npm run e2e --prefix apps/web`; this suite is explicitly synthetic and asserts zero requests to the Cortensor host.

The dependency installer, UI and browser suite are committed. The current Vercel production deployment is READY on `14d5015`; Cloudflare Worker and free Render service revisions `146c73e` contain the same unchanged control-plane and runner source files. Their health endpoints returned 200, while an unauthenticated Render plan request returned 401. These checks are not evidence of authenticated hosted planning or successful inference. Do not infer an upstream bug from missing SDK output, and search existing issues before making an original-bug claim. No hackathon issue or fix PR is claimed here.
