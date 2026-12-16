# What We Learned

## Provider and account observations

The authenticated Portal documentation identifies the gateway `https://api.cortensor.app`, OpenAI-compatible `POST /v1/chat/completions`, and text/SSE support. OpenAI compatibility uses a Bearer token. The configured OpenMinion SDK base is the `/v1` root and the request adapter posts to `/chat/completions`; this avoids a duplicate `/v1` path. Portal-listed eligible models at the owner observation were `oss-20b` and `qwen`. No native function calling or multimodal support is assumed. `oss-120b` is not used because hosted capacity was not assigned, and Gemma4 is not used pending team coordination.

The owner-confirmed Free Plan observation showed session and weekly token limits and recorded request counters. Portal explicitly distinguishes enforced token usage from request counters still being recorded during rollout. BERTH labels the request thresholds as owner-observed provider telemetry and may apply its own conservative caps with separate provenance. The D1 grant is independent of these Portal counters.

One direct HTTP smoke request is recorded separately and reports 116 total tokens. This only establishes that a short direct compatibility request succeeded at that time. It does not verify OpenMinion SDK integration, a workload pack, repeated reliability, or live quota remaining.

## SDK integration findings (fixture mode)

The typed OpenMinion docs workload reached a registered tool turn and issued four adapter transport calls in the controlled fixture: serialized request bodies were 7,605, 11,554, 2,942, and 3,494 bytes. These are measured fixture payload bytes, not provider token usage. It demonstrates why a user-visible action can generate more than one model request. BERTH reserves each adapter call independently and fails closed if the conservative byte-plus-output envelope exceeds a per-attempt or per-job cap.

The adapter helper is a shared interception point used by both configured OpenMinion adapters. This has been tested against the pinned SDK, but internal SDK behavior may change after dependency upgrades; re-run the transport contract tests before changing the pinned version.

## Live SDK finding

Two production OpenMinion `docs-assistance` actions each generated two separately reserved Cortensor requests, but neither returned a verified typed result or signed receipt. All four attempts remain `UNKNOWN` because provider usage or response was not observable. The latest D1 read therefore showed 5 total attempts / 42,142 conservatively accounted tokens, including the earlier 116-token direct smoke. These reservations are not provider-reported consumption. See [`evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).

The independent smoke took 18.94 seconds. A longer configured timeout did not produce a verified SDK result in the second workflow, so timeout tuning alone has not resolved the execution issue. The runner must be confirmed at its new deployed revision before diagnosing the remaining failure from application logs and safe request metadata. The latest nominal grant remainder is only 7,858 conservatively budgeted tokens, which is below the current meaningful SDK run bound; do not issue another live call. The observed failures do not establish a provider bug or reliability estimate.
