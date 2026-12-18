# Maintainer feedback drafts — review before posting

These are product feedback notes, **not verified upstream bug reports**. No issue or PR was published by BERTH. The owner-observed Portal data is dated 2026-12-16, and the historic D1 attempts cannot be mapped to individual Portal records. Recheck current documentation and existing reports before any external post. Security-sensitive details belong in a private channel.

## Cortensor Portal: request-level reconciliation

**Classification:** observability feature request. **Environment:** Free Plan Usage dashboard and OpenAI-compatible text route, owner-observed 2026-12-16; BERTH Worker/Render client.

**Reproduction:** Run a bounded text request through an application that records a local timeout. Open the authenticated Portal request log and compare its exact request detail with the application attempt. The owner-observed log showed four completed `oss-20b` requests totaling 7,360 tokens and one failed request. BERTH's later D1 observation still has five provider-unknown attempts and two application-failed outcomes with 70,628 tokens reserved across all seven unsettled attempts; the aggregate Portal count cannot be matched to these attempts without request-specific evidence.

**Expected developer capability:** an exact stable identifier and per-request status/usage that can be matched after a client timeout, including failed and uncertain outcomes. **Observed limit:** BERTH cannot safely assign aggregate tokens to specific attempts; 70,628 tokens of unsettled reservations remain held. This does not establish a Portal error or incorrect billing. **Current workaround:** retain conservative holds; accept only an authenticated exact-ID owner attestation when an ID was actually captured. **Request:** document and expose stable request identity and queryable status/usage for compatibility requests, with source and timestamp. Proposed fields are a request for product design, not a claim that those fields or headers currently exist.

## OpenMinion: per-attempt accounting hooks

**Classification:** SDK integration feedback, not an original defect claim. **Affected version:** pinned Python SDK 0.1.27 with LLMCTL text adapter. **Reproduction:** run a typed, tool-using local fixture and inspect each completion call, the local tool callback, SDK finalization and retry settings. The BERTH transport guard reserves each outbound call through D1; a second tool turn or retry must not inherit the first call's reservation.

**Expected developer capability:** a supported pre-send authorization callback and post-response/failure settlement callback carrying safe request identity, usage and an explicit unknown-outcome state. **Observed integration cost:** BERTH needs a guarded adapter boundary and separate SDK/LLMCTL retry configuration. Controlled fixtures establish this cost; they do not prove an unreported live SDK defect. **Workaround:** set LLMCTL HTTP retries to zero, bound the agent turn, intercept each transport call, and halt on unknown outcomes. **Recommendation:** expose documented per-attempt hooks and clear request/turn diagnostics, including failure paths.

Existing OpenMinion reports overlap adjacent topics: [#888](https://github.com/openminion/openminion/issues/888) discusses Cortensor retry policy, [#990](https://github.com/openminion/openminion/issues/990) reports loss of turn stats and IDs on output validation failure, and [#943](https://github.com/openminion/openminion/issues/943) reports missing session/thread identity on timeout. BERTH does not claim those findings as new. Search again before posting any feature request, and follow maintainer acknowledgement and fix-PR rules.
