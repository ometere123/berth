# Building Blocks Tested

## OpenMinion 0.1.27

The fixture suite instantiates the pinned SDK's typed `Agent`, Pydantic output models, registered read-only `@tool`, per-job session ID, and provider adapters. It exercises text-based tool fallback, multiple model requests per tool turn, request reservations, response parsing, and typed output under controlled responses. These tests make no provider request.

The Portal compatibility profile does not use native function calling. The typed tool workflow may therefore need a tool-selection completion followed by a final-answer completion. BERTH checks provider usage and actual model identity from the response. Missing or malformed usage, unknown timeout, unacknowledged settlement, 429, authentication failure, and unsupported model/endpoint halt the run. Redirect following is disabled before dispatch.

OpenMinion's pinned runtime retry setting does not configure the separate LLMCTL completion loop. BERTH now installs an explicit `llmctl.yaml` in the ephemeral runtime home with a single bounded retry and no raw-provider logging. A controlled `Agent.run` fixture returning HTTP 503 generated two completion requests; both were separately reserved and settled. Only a known, acknowledged 502/503/504 can receive one jittered retry. This source/fixture finding is not a reported upstream defect. OpenMinion issue [#888](https://github.com/OpenMinion/openminion/issues/888) already tracks optional retries.

Two earlier production workflows produced four `UNKNOWN` transport rows and no typed output. The provider read timed out without a response; BERTH preserves the 42,026 tokens reserved for those outcomes. The D1 grant extension is additive and immutable: original grant 30 / 50,000 plus an owner-authorized zero-request / 50,000-token extension, for 30 / 100,000 effective. Production D1 evidence is at [`evidence/hosted/grant-extension-20261216.json`](../evidence/hosted/grant-extension-20261216.json). No unknown settlement was fabricated, and no inference was sent during this change set.

The SDK's durable memory, skills, tasks, approval flow, and delegation are not all integrated with the production execution path and are not claimed as exercised.

## Planning, simulation, schemas, and receipts

- The OR-Tools CP-SAT planner handles finite-horizon integer resource windows, eligibility, priorities, concurrency, and deadlines. An independent deterministic verifier recomputes hard constraints in local tests.
- Seeded SimPy fixtures cover repeatability, deadlines, failures, retries, and outage windows without provider traffic.
- Python migration tests apply the D1 schema in local SQLite and check immutable grants, reservations, idempotency, receipt schemas, and workload manifests.
- Python/TypeScript receipt fixtures verify shared canonical bytes, hashes, signatures, and tampering. This does not establish a production live receipt.

## Current local verification

- Core suite: 34 passed.
- Runner suite: 27 passed.
- Control-plane TypeScript check and Wrangler deployment dry run passed.
- `pip-audit --strict` reported no known vulnerabilities; control-plane and web `npm audit --audit-level=high` found zero vulnerabilities.
- Next.js production build passed.
- Local browser vertical workflow passed through Next.js, local Worker/D1, fixture runner, and signed receipt; its D1 provider ledger had zero attempts.
- Playwright: 4 passed, 2 isolated local-Worker cases skipped, across Chromium and Firefox. These browser flows use synthetic fixtures and assert no Cortensor request.
- Exact-commit CI run #18 passed on `f7c99e84913b98e0c1ff39ec13aaba5703234d2a`. The current worktree changes have not yet been committed or run in exact-SHA CI.

## Explicitly unverified

No successful model-backed OpenMinion result, production measured profile, recurring production execution, or signed live receipt exists. Hosted authenticated planning and schedule recovery, multi-workspace authentication/RBAC, cross-tenant isolation, privacy-preserving demand aggregation, arbitrary acceptance-criteria evaluation, complete property-based security/recovery tests, and the current BERTH Cron trigger remain unverified. See [`ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv), [`STATUS.md`](../STATUS.md), and [`docs/implementation-evidence.md`](implementation-evidence.md).
