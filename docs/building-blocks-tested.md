# Building Blocks Tested

This report distinguishes production observations from fixtures and replay. The latest real workload is one useful sample; it is not a reliability estimate.

## OpenMinion and Cortensor

- Pinned SDK: OpenMinion 0.1.27.
- The production workflow uses OpenMinion's `APIRuntime` and registered `lookup_berth_reference` tool through the public SDK. It then uses the SDK-owned `APIRuntime.llm.client.complete` adapter for one schema-guided text completion. The integration does not call a provider HTTP endpoint directly and does not claim Cortensor-native function calling.
- Bounded high-level Agent API feasibility: the recorded high-level path against the configured Cortensor text route returned HTTP 502 twice with `Model returned a function that was not advertised in this request.` The sanitized [`UNKNOWN_OUTCOME` evidence](../evidence/hosted/openminion-unknown-outcome-20261218.json) preserves both attempts and 20,012 held tokens. Retrying the high-level route did not yield an admissible result, and no further paid request was made. It demonstrated OpenMinion execution, but not with the accounting and output-validation boundary required by this workflow. The verified SDK adapter path keeps BERTH's provider reservation, output validation and signed receipt controls in the completed run. This is a compatibility observation for the pinned SDK/configuration, not proof of an SDK or Cortensor defect.
- Production path: owner authentication → durable D1 job → Cloudflare Queue → Render FastAPI → OpenMinion SDK → Cortensor Portal `oss-20b` → validated output and signed receipt.
- Latest successful job: `af26ef07-9bf7-4770-b490-4f55104aef33`, revision 3. The registered read-only `lookup_berth_reference` tool executed against the reviewed `berth:execution:v1` source. Typed output passed all four user-defined deterministic predicates.
- One provider attempt settled HTTP 200 at 815 tokens / 43,656 ms. Receipt `5703879a-10b4-4bd3-b770-1efb5fc9cced` verifies with the pinned Ed25519 trust store. Sanitized artifacts: [receipt](../evidence/live/openminion-run-af26ef07-receipt.json), [observation](../evidence/live/openminion-run-af26ef07-observation.json).
- OpenMinion tool execution is application-selected and locally verified via the SDK tool-run API; Cortensor's documented text route does not establish native function calling. BERTH does not claim a provider-issued tool call.
- The configured runner allows one provider attempt/workload, zero retries, a 768-token output bound, a 240-second SDK/provider timeout, and disabled paid fallback. Render `/healthz` reports those values and source `b103d9e2e4f0fda213a13f543e89f0e3b44cfaa6`.
- `oss-20b` is the only model used in successful live workflow evidence. `qwen` is eligible but not live-compared; Gemma4 is conditional on team coordination. OpenAI paid fallback was not used.

## Profiles, budget and unknowns

- Latest production profile `c3814908-0636-488a-bbbc-d82ea3080550`: three complete runs, two successful application runs, one failed application run, no unknowns, mean measured tokens 1,033, token p95 1,070 and latency p50/p95 47,079/188,338 ms. Provisional small sample; see [the latest D1 snapshot](../evidence/hosted/owner-grant-observation-20261218T1202Z.json).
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

Exact GitHub Actions [run #52](https://github.com/ometere123/berth/actions/runs/50277812777) passed on `b103d9e2e4f0fda213a13f543e89f0e3b44cfaa6`. Its log records 95 core Python tests, 63 runner tests, 2 demand-contract lifecycle tests, 19 Worker Node tests, 1 local vertical E2E test, and 24 of 26 browser tests passing (2 configured skips). It also passed the evidence manifest, Python dependency audit, npm audits, Worker typecheck, Wrangler dry run and production web build. A separate clean clone independently ran 97 core and 63 runner tests, Worker typecheck, web build, local vertical and workspace-isolation fixtures, CLI scenario/schema checks, receipt authenticity, plan constraints and tamper rejection; see [clean-clone record](../evidence/local/clean-clone-verification-b103d9e-20261218.json). This evidence does not establish that every original acceptance criterion is complete.

The [public showcase](https://berth-console-eight.vercel.app/showcase) is credential-free and synthetic. Self-service `/register` is hosted-verified on the public production deployment without invitation or platform-owner approval. The test created a zero-budget, disabled workspace with no provider credential; it checked session/CSRF/logout/re-login, own-workspace scope, cross-tenant denial, export and disablement, with zero inference and no owner-grant change. Migration 0021, Worker version, and preserved D1/Queue/Cron bindings are recorded in [hosted migration evidence](../evidence/hosted/d1-migration-0021-self-service-20261218.json). Production screenshots across five widths are linked [here](screenshots/berth-self-service-production-20261218/README.md). No external tenant BYOK or inference has been tested. The 138.64-second [browser recording](../evidence/hosted/berth-hackathon5-demo-20261218.mp4) shows hosted public routes and saved live evidence alongside separately labeled synthetic scenarios; it has captions and disclosed locally synthesized narration. It starts no inference and does not show a private authenticated workspace session.

## Not demonstrated

No live qwen comparison, Gemma4 request, paid OpenAI request, native provider function calling, durable OpenMinion memory, delegated execution, or complete production skills/task lifecycle is claimed. The full RBAC/IDOR matrix, production queue recovery/fencing, rollback restore, and provider quota reads remain open as shown in `ACCEPTANCE_MATRIX.csv` and `LIMITATIONS.md`.
