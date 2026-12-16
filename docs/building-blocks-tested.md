# Building Blocks Tested

## OpenMinion 0.1.27

The pinned Python suite instantiates the SDK's typed `Agent`, Pydantic output models, a registered read-only `@tool`, and the provider adapter. Fixture tests exercise multiple model requests for one tool turn and guard the shared transport boundary for both OpenMinion's OpenAI and Cortensor adapters. Every provider request fixture must reserve before dispatch and settle after a known response; unknown, quota, authentication, cancellation, and settlement-loss cases fail closed. The SDK's output validation, local session identifier, and tool invocation are exercised without sending provider traffic.

The adapter's compatibility profile is configured for Cortensor Portal's documented text endpoint with SDK text-based tool fallback. Native provider function calling and multimodal support are not assumed. The runner does not yet exercise every OpenMinion subsystem: durable cross-run memory, native skills, task scheduling, approval flows, and delegation are not all integrated in the production path and are not claimed as tested building blocks.

One direct `oss-20b` HTTP smoke request returned 116 provider-reported tokens; this is not an OpenMinion workflow. Two real OpenMinion docs-assistance actions each generated two transport attempts and returned no verified typed result or signed receipt. All four SDK attempts remain `UNKNOWN`. They are documented in [`evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json). The remaining authorized grant cannot conservatively cover another meaningful workflow; live inference is paused.

## Planning, simulation, schemas, and receipts

- OR-Tools CP-SAT finite-horizon planning uses explicit integer resource windows, eligibility, priorities, concurrency, and deadlines. A separate deterministic verifier recomputes hard constraints.
- Seeded SimPy fixtures exercise repeatability, deadlines, failures, retries, and outage windows without provider traffic.
- Python tests apply all D1 migrations to a local SQLite database and check budget and workload-manifest behavior.
- Ed25519 receipt primitives are tested for valid signatures, tampering, and unsigned integrity. This does not prove that the current deployed Worker receipt body conforms to the full shared receipt contract; cross-runtime receipt verification remains open.

## Control plane, frontend, and runner

- FastAPI runner tests verify bearer authentication, strict request schemas, safe error responses, authenticated CP-SAT planning, seeded simulation, and redacted health output.
- The transport-guard suite covers concurrency, known retryable upstream errors, timeout, cancellation, auth/quota denial, settlement loss, unsupported model/endpoint, redirect policy, and SDK multi-call behavior using controlled fixtures.
- Current local browser verification runs Chromium and Firefox against deterministic API fixtures. It checks all eleven owner routes, public and sign-in pages, fixture workload/planning/simulation/schedule/evidence interactions, anonymous state, controlled API outage, accessibility, responsive viewports, and export. It makes zero Cortensor requests.
- The deployed Worker/D1/Queue and Render service health have prior hosted evidence. Production migrations 0009 and 0010 are applied and the configured dead-letter consumer exists. Hosted recurrence and dead-letter replay have not been exercised.

## Explicitly unverified

No successful model-backed OpenMinion workload, typed real output, workload profile, or signed production receipt exists. The current local Playwright suite is not a substitute for production authenticated E2E. Hosted plan/schedule execution, queue lease recovery, cross-tenant RBAC, contract aggregation/withdrawal attacks, and exact-current-commit CI are still open. See the acceptance matrix and [`STATUS.md`](../STATUS.md).
