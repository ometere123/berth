# Building Blocks Tested

This report separates live production evidence from fixtures. The successful live execution described below is one real sample, not an estimate of model reliability.

## OpenMinion and Cortensor

- Pinned SDK: OpenMinion 0.1.27.
- Live workflow: production owner login → durable D1 job → Cloudflare Queue → Render FastAPI → OpenMinion runtime → Cortensor oss-20b → persisted validated result and receipt.
- A registered read-only lookup_berth_reference tool executed and its callback was verified. The output was typed, cited the reviewed corpus, and passed four user-defined deterministic acceptance predicates.
- One outbound provider request was reserved independently, returned HTTP 200, and settled at 970 reported tokens with a 56,730 ms provider latency. The safe provider request ID is preserved in the receipt.
- The production receipt is Ed25519-signed and was checked independently using the pinned trust store. The public bundle excludes the prompt and model output.
- A measured profile exists for the same workload revision and model: n=1, 970 tokens, runner elapsed 62,123 ms. Confidence is provisional. The plan uses the greater of that p95 and the matching 3,006-token successful reservation.

The live run uses OpenMinion's public runtime completion API through its OpenAI-compatible Cortensor adapter after the SDK's registered read-only tool step. Cortensor's Portal text endpoint does not establish native provider function calling. The tool call is local and application-selected; BERTH does not claim a model-issued Cortensor function call.

The exact previous production response associated with the 690-token ValueError was not retained. Offline fixtures exercise SDK rejection, empty final content, reasoning-only output, truncation, fenced JSON, malformed JSON, missing fields, citation failure, missing tool evidence and failed acceptance predicates. One fixture verifies provider settlement remains distinct from application rejection. These tests do not prove what the unavailable historical response contained.

The configured final-verification path has zero SDK/LLMCTL/BERTH retries, a one-request workload cap, a 768-token output allowance, and a 240-second provider and SDK completion timeout. Render health reports fallback disabled and the eligible model list oss-20b/qwen. Paid OpenAI fallback is not exercised and remains disabled.

The owner-observed Portal request log from 2026-12-16 recorded four successful oss-20b requests totaling 7,360 tokens, successful latencies from 17.1 to 81.8 seconds, and one failed request. This is dated owner-provided feedback, not a live account reading. It does not reconcile individual D1 attempt rows.

## Accounting, profiles and unknown outcomes

- D1 records the successful provider attempt and its actual usage separately from the application job state and signed receipt.
- The D1 read at 2026-12-18T08:07:47Z records 12 attempts, 3,861 confirmed provider tokens, and 70,628 unresolved token exposure across seven null-usage attempts (74,489 conservative total).
- Five attempts have UNKNOWN provider outcomes; two HTTP 502 failures have known HTTP status but unknown token use. All seven reservations remain held.
- The successful live profile is scoped to workspace, workload, workload revision, revision hash and model. It records one complete sample, success count, token p95 and latency. Older partial profiles remain explicitly incomplete.
- Portal aggregate tokens have not been allocated to any D1 request. BERTH's cumulative project grant and any provider rolling token window are separate; current provider quota telemetry is unavailable.

## Deterministic planning and receipts

- The live plan consumes the measured profile and successful reservation, incorporates existing project ledger commitments, and is checked by CP-SAT plus the independent deterministic verifier.
- The approved plan hash is bound to the matching workload revision, model, measurement profile and execution-question hash. Its sanitized export can be independently checked with the local CLI; it intentionally does not recompute the backend hash because the private question is omitted.
- The earlier one-run schedule was attached to its approved plan, exact hash and Queue event. It executed one provider request and auto-disabled, but its old 512-token output cap caused truncation and BERTH rejected the application result. It is not a successful scheduled workload; plan approval is not a Cortensor network reservation.
- The live Ed25519 receipt is independent from the local synthetic receipt fixtures. Python/TypeScript receipt fixtures also verify shared canonical bytes, hashes, signatures and tampering.
- Seeded SimPy and OR-Tools tests use synthetic conditions and do not contact Cortensor.

## Local verification and CI

Exact GitHub Actions run [#49](https://github.com/ometere123/berth/actions/runs/50253491911) passed on commit `6e5164c6815748620dc4604dd4bead663cb892fe`: 82 core tests, 63 runner tests, 18 control-plane tests, dependency audits, TypeScript, Wrangler dry run, Next.js production build, local Worker/D1 workflow, workspace isolation, and 16 browser tests with 2 configured skips.

Existing browser fixture checks cover the private navigation at 390, 768, 1024, 1440 and 1920px; those screenshots contain synthetic tenant data. The public live receipt and plan exports are real production evidence. They are kept in separate evidence paths and carry explicit provenance classes.

## Not demonstrated

No live qwen comparison, Gemma4 request, paid OpenAI request, durable OpenMinion memory, delegated execution or full native skills/task lifecycle is claimed. A second revision-3 live attempt received settled HTTP 200 (1,033 tokens) but failed one saved citation predicate; `6e5164c` fixes the source-selection mismatch in a fixture, but has not yet been Render-verified. The one-run production schedule has been consumed and disabled after an application failure; a successful scheduled workload has not been demonstrated. See [current limitations](LIMITATIONS.md).
