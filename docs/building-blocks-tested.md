# Building Blocks Tested

This report distinguishes production observations from fixtures and replay. The latest real workload is one useful sample; it is not a reliability estimate.

## OpenMinion and Cortensor

- Pinned SDK: OpenMinion 0.1.27.
- Production path: owner authentication → durable D1 job → Cloudflare Queue → Render FastAPI → OpenMinion SDK → Cortensor Portal `oss-20b` → validated output and signed receipt.
- Latest successful job: `af26ef07-9bf7-4770-b490-4f55104aef33`, revision 3. The registered read-only `lookup_berth_reference` tool executed against the reviewed `berth:execution:v1` source. Typed output passed all four user-defined deterministic predicates.
- One provider attempt settled HTTP 200 at 815 tokens / 43,656 ms. Receipt `5703879a-10b4-4bd3-b770-1efb5fc9cced` verifies with the pinned Ed25519 trust store. Sanitized artifacts: [receipt](../evidence/live/openminion-run-af26ef07-receipt.json), [observation](../evidence/live/openminion-run-af26ef07-observation.json).
- OpenMinion tool execution is application-selected and locally verified via the SDK tool-run API; Cortensor's documented text route does not establish native function calling. BERTH does not claim a provider-issued tool call.
- The configured runner allows one provider attempt/workload, zero retries, a 768-token output bound, a 240-second SDK/provider timeout, and disabled paid fallback. Render `/healthz` reports those values and the deployed `f08b8f1` source.
- `oss-20b` is the only model used in successful live workflow evidence. `qwen` is eligible but not live-compared; Gemma4 is conditional on team coordination. OpenAI paid fallback was not used.

## Profiles, budget and unknowns

- Latest production profile `c3814908-0636-488a-bbbc-d82ea3080550`: three complete runs, two successful application runs, one failed application run, no unknowns, mean measured tokens 1,033, token p95 1,070 and latency p50/p95 47,079/188,338 ms. Provisional small sample; see [the latest D1 snapshot](../evidence/hosted/production-ledger-observation-20261218T0955Z.json).
- D1 grant read at 2026-12-18 09:55 UTC: 14/30 cumulative attempts, 5,746 provider-confirmed tokens, 70,628 tokens held across seven unsettled attempts (two application-failed and five unknown), 76,374 conservatively accounted, and 16 requests/23,626 tokens nominally remaining. No hold was released or apportioned from aggregate Portal usage.
- Five jobs remain UNKNOWN_OUTCOME. Provider settlement, application success, output acceptance and token certainty are recorded as separate facts. The owner's aggregate Portal dashboard is historical; current rolling quota is unknown.
- No credential, prompt, private response, or unrestricted reasoning content appears in published live evidence.

## Planning, verification and schedules

- Plan `a26d4387-6369-43d9-8145-ca0d6986d8e4` used profile v2, revision3, existing grant exposure and one admitted job. Independent verifier passed; the exact canonical hash was approved. The 16,000-token attempt envelope is a BERTH admission bound, not measured usage or Cortensor-reserved capacity.
- Portable plan evidence passes `python -m berth verify-plan`; the sanitized export cannot recompute the backend hash because private context is omitted. Receipt CLI verifies both integrity and authenticity.
- One plan-bound schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c` dispatched exactly one job, `5740470a-687d-41fd-9d9e-42e2119f45e8`; it succeeded and the schedule disabled itself with zero remaining occurrences. Its one `oss-20b` request settled at 1,070 tokens / 184.781 seconds. The signed receipt verifies and the scheduled observation is sanitized.
- Earlier bounded schedule `0e56252e-d3ae-4a1b-92d5-ef8ecf8542ec` did execute but was application-rejected after its old 512-token output bound truncated the provider response; it auto-disabled and is preserved as a signed failure observation.

## Findings and fixtures

- The first source-correction attempt returned provider HTTP 200/1,033 tokens but failed a required citation predicate. BERTH's source-selection correction is in `6e5164c`; the corrected revision-3 live success now demonstrates that saved question, tool/source citation and predicates pass in production.
- The later scheduled live run confirms a longer successful provider completion: 184.781 seconds. This is consistent with the need for the configured 240-second bound and asynchronous durable job state; it does not establish an upstream fault or latency guarantee.
- The historical HTTP200/690-token `ValueError` response was not retained; its exact substep is unknown. Tests cover safe diagnostics for SDK normalization failure after provider settlement, empty/reasoning-only content, truncation, fenced/malformed JSON, schema/citation/tool/acceptance failures. Those fixtures do not reconstruct the old response.
- A distinct earlier 502 said a function was not advertised. The configured adapter path was corrected to avoid unsupported provider-native function advertisement; this is classified as a BERTH/OpenMinion integration issue, not a confirmed Cortensor defect.
- The new [revision-3 real-trace replay](../evidence/live/real-trace-replay-revision3-20261218.json) compares 1,000 naive, 815 successful-history, and 16,000 BERTH predicted tokens to 815 observed. All admit one trace; the BERTH conservative tradeoff is a 15,185-token overestimate. No performance improvement or statistical conclusion is claimed.

## CI and public experience

Exact GitHub Actions [run #50](https://github.com/ometere123/berth/actions/runs/50255764109) passed on `f08b8f159bb2ffeb0d9c6f5987532e893500e9a8`: 82 core, 63 runner, 18 control-plane and 16 browser tests (2 configured skips), plus audits, type/build/Wrangler, local vertical and tenant isolation. Current local verification includes 94 core tests, 63 runner tests, 19 Worker tests, one contract-lifecycle test, TypeScript, frontend build, both dependency audits, local vertical browser→BFF→Worker/D1→fixture runner→receipt, and workspace isolation with zero provider calls. The current working-tree browser suite is still being reconciled after the public evidence revision changed; exact-final-commit CI remains required.

The [public showcase](https://berth-console-eight.vercel.app/showcase) is credential-free and synthetic. Public captures report responsive Chromium/Axe review; no provider request is possible from that path. Self-service registration, recovery, BYOK-consent gating and workspace isolation pass local isolated Worker/D1 fixtures with zero provider inference calls. Migration 0021 is still pending production deployment. The existing silent 88-second walkthrough does not record the private live flow. A narrated live execution recording is not claimed.

## Not demonstrated

No live qwen comparison, Gemma4 request, paid OpenAI request, native provider function calling, durable OpenMinion memory, delegated execution, or complete production skills/task lifecycle is claimed. Self-service has only local isolated verification; production deployment and authenticated no-provider browser verification remain outstanding.
