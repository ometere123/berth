# Building Blocks Tested

## OpenMinion

The pinned SDK version is OpenMinion 0.1.27. Offline contract tests instantiate the actual SDK `Agent`, use typed Pydantic output schemas, invoke a registered read-only `@tool`, and mock the adapter's transport. The tests exercise documentation, release briefing, and incident intake, including a tool turn and multiple SDK-generated inference requests. The adapter transport is patched at the shared `_http_json_post` boundary for both OpenMinion's OpenAI and Cortensor adapters; every attempt is tested against D1 reservation/settlement fixtures.

Fixture evidence is not a model-backed result. The separate [`evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) is a direct HTTP smoke request, not an OpenMinion workflow. One production OpenMinion docs-assistance action was attempted; two provider transport attempts timed out at the original 20-second limit, both remain unknown in D1, and the action produced no output or receipt. See [`evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json). The source now uses a 45-second bounded adapter timeout; that fix still needs a hosted deploy and successful model-backed evidence.

## Planner, schemas, and receipts

- OR-Tools CP-SAT finite-horizon planning is exercised with explicit windows, eligibility, priorities, concurrency, and deadlines; the result is checked by an independent deterministic verifier.
- SimPy scenarios test seeded repeatability, queue/deadline behavior, failure retries, and outage windows without network/provider traffic.
- Python contract tests apply all local D1 migrations and validate generated workload-manifest shape.
- Ed25519 receipt primitives are tested for valid signatures, tampering, and unsigned authenticity. Live deployment signatures remain dependent on configured Cloudflare secrets.

## Control plane, frontend, and runtime

- FastAPI tests verify bearer protection, required reservation context, health response redaction, and authenticated simulation.
- Transport-guard fixtures exercise concurrency, retry, timeout, cancellation, unknown outcome, settlement failure, unsupported endpoints/models, and typed SDK multi-call behavior.
- TypeScript checking, Next.js production builds, and Worker dry-run bundling are part of repository verification.
- Production D1, Worker health, Queue binding, Vercel BFF connectivity, Render health, and desktop/mobile showcase rendering have hosted evidence. Cloudflare Cron has no configured trigger because the free account is at its five-trigger limit. Queue delivery and recurring schedule recovery, authenticated browser workflows, and successful live SDK results remain unverified.
