# Building Blocks Tested

## OpenMinion

The pinned SDK version is OpenMinion 0.1.27. Offline contract tests instantiate the actual SDK `Agent`, use typed Pydantic output schemas, invoke a registered read-only `@tool`, and mock the adapter's transport. The tests exercise documentation, release briefing, and incident intake, including a tool turn and multiple SDK-generated inference requests. The adapter transport is patched at the shared `_http_json_post` boundary for both OpenMinion's OpenAI and Cortensor adapters; every attempt is tested against D1 reservation/settlement fixtures.

Fixture evidence is not a model-backed result. The separate [`evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) is a direct HTTP smoke request, not an OpenMinion workflow. Two production OpenMinion docs-assistance actions were attempted; each generated two provider requests and neither yielded a verified output or receipt. All four requests remain unknown in the latest D1 accounting. See [`evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json). The current grant remainder is below the conservative reservation bound for another meaningful workflow, so live inference is paused.

## Planner, schemas, and receipts

- OR-Tools CP-SAT finite-horizon planning is exercised with explicit windows, eligibility, priorities, concurrency, and deadlines; the result is checked by an independent deterministic verifier.
- SimPy scenarios test seeded repeatability, queue/deadline behavior, failure retries, and outage windows without network/provider traffic.
- Python contract tests apply all local D1 migrations and validate generated workload-manifest shape.
- Ed25519 receipt primitives are tested for valid signatures, tampering, and unsigned authenticity. Live deployment signatures remain dependent on configured Cloudflare secrets.

## Control plane, frontend, and runtime

- FastAPI tests verify bearer protection, required reservation context, health response redaction, and authenticated simulation.
- Transport-guard fixtures exercise concurrency, retry, timeout, cancellation, unknown outcome, settlement failure, unsupported endpoints/models, and typed SDK multi-call behavior.
- TypeScript checking, Next.js production builds, and Worker dry-run bundling are part of repository verification.
- Production D1, Worker health, Queue binding, Vercel BFF connectivity, Render health, and desktop/mobile showcase rendering have prior hosted evidence. The current worktree adds queue outbox/dead-letter behavior, but migrations 0009/0010 and the updated Worker bundle are not deployed yet. Cloudflare Cron has no configured trigger because the free account is at its five-trigger limit. Queue delivery and recurring schedule recovery, authenticated browser workflows, and successful live SDK results remain unverified.
