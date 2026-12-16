# What We Learned

## Provider and account observations

The authenticated Portal documentation identifies the gateway `https://api.cortensor.app`, OpenAI-compatible `POST /v1/chat/completions`, and text/SSE support. OpenAI compatibility uses a Bearer token. The configured OpenMinion SDK base is the `/v1` root and the request adapter posts to `/chat/completions`; this avoids a duplicate `/v1` path. Portal-listed eligible models at the owner observation were `oss-20b` and `qwen`. No native function calling or multimodal support is assumed. `oss-120b` is not used because hosted capacity was not assigned, and Gemma4 is not used pending team coordination.

The owner-confirmed Free Plan observation showed session and weekly token limits and recorded request counters. Portal explicitly distinguishes enforced token usage from request counters still being recorded during rollout. BERTH labels the request thresholds as owner-observed provider telemetry and may apply its own conservative caps with separate provenance. The D1 grant is independent of these Portal counters.

One direct HTTP smoke request is recorded separately and reports 116 total tokens. This only establishes that a short direct compatibility request succeeded at that time. It does not verify OpenMinion SDK integration, a workload pack, repeated reliability, or live quota remaining.

## SDK integration findings (fixture mode)

The typed OpenMinion docs workload reached a registered tool turn and issued four adapter transport calls in the controlled fixture: serialized request bodies were 7,605, 11,554, 2,942, and 3,494 bytes. These are measured fixture payload bytes, not provider token usage. It demonstrates why a user-visible action can generate more than one model request. BERTH reserves each adapter call independently and fails closed if the conservative byte-plus-output envelope exceeds a per-attempt or per-job cap.

The adapter helper is a shared interception point used by both configured OpenMinion adapters. This has been tested against the pinned SDK, but internal SDK behavior may change after dependency upgrades; re-run the transport contract tests before changing the pinned version.

## Live SDK finding

The first production `docs-assistance` run used OpenMinion 0.1.27 with configured alias `oss-20b`. It generated two separately reserved requests, both timed out at the configured 20-second read limit, and ended `UNKNOWN_OUTCOME` without a typed answer or signed receipt. D1 retained reservations of 8,423 and 12,342 tokens, so the BERTH ledger moved from 1 attempt / 116 accounted tokens to 3 attempts / 20,881 accounted tokens. These figures are conservative BERTH reservations, not Cortensor-reported consumption. Per-request response usage and provider request IDs were unavailable; the SDK run and gateway request identifiers are preserved in [`evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json).

The independent smoke took 18.94 seconds, leaving too little margin under the 20-second SDK timeout. Source settings now allow 45 seconds per provider request and 110 seconds for the agent turn, still within the 120-second Worker and 130-second web proxy bounds. A fresh Render deploy and successful model-backed workflow are still required to verify this adjustment. One failed workflow is not a reliability estimate or provider bug report.
