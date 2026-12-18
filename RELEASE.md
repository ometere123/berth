# BERTH release record — 2026-12-18 10:28 UTC

**Release verdict: incomplete.** The authorized one-run production schedule completed successfully and is disabled. Self-service onboarding, signed contract import, and evidence-provenance checks are implemented and locally verified, but production migration/deployment, hosted registration verification, exact-final-commit CI, and final judge media remain outstanding.

## Live scheduled workflow

- Schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c` was bound to exact verified plan `a26d4387-6369-43d9-8145-ca0d6986d8e4` (hash `5ddf598259b261aed42851c75a928f68ca9fad7e734f546fc1fd153011b7e5db`) and dispatched exactly one job, `5740470a-687d-41fd-9d9e-42e2119f45e8`. It auto-disabled with zero remaining runs.
- The live OpenMinion 0.1.27 → Cortensor `oss-20b` call invoked registered `lookup_berth_reference`, returned validated typed output, passed four workload predicates, and settled 1,070 tokens at 184.781 seconds. Application duration was 188.338 seconds; no retry was sent.
- Receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` verifies Ed25519 integrity and authenticity. See the [receipt](evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json) and [sanitized observation](evidence/live/openminion-scheduled-occurrence-5740470a-observation.json).
- Profile `c3814908-0636-488a-bbbc-d82ea3080550` contains 3 complete observations (2 application successes, 1 application failure, 0 unknown among those runs); mean 1,033 tokens, p95 1,070 tokens, latency p50/p95 47.079/188.338 seconds. It is provisional and the schedule used the earlier profile revision.

## Ledger and deployment state

- Read-only production D1 at 09:55 UTC: 14 owner attempts, 5,746 confirmed tokens, 7 unsettled holds totaling 70,628 tokens, 76,374 conservatively accounted out of the 100,000-token cumulative cap. Nominal remaining grant: 16 requests / 23,626 tokens. No running job, enabled schedule, or active reservation. Provider rolling quota remains unknown; historical owner Portal evidence dated 2026-12-16 is not current telemetry.
- Existing app URLs: [console](https://berth-console-eight.vercel.app) and [showcase](https://berth-console-eight.vercel.app/showcase). Production at the previous checkpoint used Vercel/Render source `f08b8f1` and Cloudflare Worker version 35. This working tree is not deployed. Migration `0021_self_service_onboarding.sql` is additive, locally exercised, and not yet applied to production. Pre-migration bookmark and quiescence evidence: [migration precheck](evidence/hosted/d1-migration-precheck-0021-20261218.json).

## Current local verification

- Core Python **97 passed**, runner Python **63 passed**, Worker Node tests **19 passed**, contract lifecycle **2 passed**, evidence manifest/public bundle **6 passed**.
- Chromium/Firefox browser suite: **24 passed, 2 skipped**; the skips are the separate local vertical tests. Local vertical Browser → BFF → Worker/D1 → fixture runner → signed receipt passed **1/1** with **zero provider requests**. Workspace isolation fixture passed sequentially; it covered two self-service identities plus two owner-managed fixtures, with zero provider calls.
- Web production build, control-plane TypeScript check, Wrangler dry-run, npm audits (0 findings at the configured high threshold), and `pip-audit` against the project virtual environment passed. `git diff --check` and the 171-file evidence manifest check passed.
- Earlier GitHub Actions run [#50](https://github.com/ometere123/berth/actions/runs/50255764109) passed on `f08b8f1`; it is not for this working tree. The current acceptance matrix contains 88 rows: **30 PASS, 26 IN_PROGRESS, 31 NOT_RUN, 1 BLOCKED**.

## Remaining release limitations

- The self-service registration interface and isolated BYOK boundaries have only local fixture verification so far. No production onboarding request or external tenant inference has been made.
- Seven historical holds totaling 70,628 tokens remain unsettled; no inference has been made in this checkpoint.
- The contract import uses pre-registered trust keys and has no source-side revocation feed. No production contract is recorded.
- The current 88-second captioned MP4 is a synthetic public showcase walkthrough, not the full live execution demonstration. The 1–5 minute recording and official submission are pending; no submission has been made.
- Gemma4 remains conditional on team coordination; qwen has no live BERTH comparison. Paid inference stays disabled.
