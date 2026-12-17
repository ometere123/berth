# Current continuation state

Production owner authentication is now established through the normal login endpoint. The only rotated secret is `ADMIN_PASSWORD`; `SESSION_SECRET`, `RUNNER_TOKEN`, `RECEIPT_PRIVATE_KEY`, and the Cortensor key were preserved. The recovery copy is encrypted in the Vercel development environment and is not read by application code. See [hosted auth and migration evidence](../evidence/hosted/owner-auth-and-migration-20261217.json).

The production D1 ledger was refreshed through the authenticated usage endpoint before any new inference: 5 total attempts, 42,142 conservatively accounted tokens, 4 unknown attempts holding 42,026 tokens, and no active reservation. The cumulative grant remains 30 requests / 100,000 tokens; nominal headroom at that observation was 25 attempts / 57,858 tokens. Historical owner-observed Portal evidence remains dated and is not current telemetry. No hold was released or apportioned.

## Immediate execution state

The current work branch is `3658fe36b531bb801a0721efececb695da9d696d` plus uncommitted runner/test/documentation changes. The updated runner adds a policy-checked OpenMinion SDK reference-tool invocation and requires tool evidence in typed results. Local verification currently passes 64 core/control tests, 36 runner tests, TypeScript checks, profile math tests, Wrangler dry run, security audits, frontend build, the local synthetic vertical run, and 10 Chromium/Firefox browser tests (2 configured skips). The checkpoint CI run #35 passed before these resumed changes.

The runner source must be deployed before invoking inference. Then refresh the protected D1 usage endpoint and execute one useful `oss-20b` workload through the authenticated workload and durable Queue path. Keep each SDK request in D1 accounting; stop immediately on an unknown outcome and preserve the corresponding hold. Do not claim the live workflow succeeded until the durable job has typed output, tool evidence, passed predicates, settled attempts, a profile, and a verified receipt.

After a measured profile exists, produce a plan using measured profile provenance and conservative resource envelopes, independently verify and approve the exact hash, then execute one bounded scheduled occurrence and verify automatic termination. Preserve conditional limits: owner Portal quota is a historical snapshot; request counters are recorded telemetry; no provider reservation is created.

The acceptance matrix remains 88 rows: 9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, and 1 BLOCKED. Gemma4 is conditionally blocked pending team coordination. OpenAI fallback and paid services remain disabled.
