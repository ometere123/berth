# BERTH release status — 2026-12-18 10:28 UTC

**Verdict: not release complete.** The live scheduled OpenMinion run is complete and verified. The self-service registration work is locally verified but still awaits a safe production migration/deployment and hosted no-provider test. The current working-tree release has not yet been committed or passed exact-commit CI.

## Current production evidence

- The one-run exact-plan schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c` completed its sole occurrence and is disabled with `remaining_runs=0`. Job `5740470a-687d-41fd-9d9e-42e2119f45e8` succeeded through the durable Queue → Render → OpenMinion 0.1.27 → Cortensor path. It invoked `lookup_berth_reference`, produced validated typed output, and passed all four user acceptance predicates.
- Its single `oss-20b` provider request settled at HTTP 200, 1,070 tokens, and 184.781 seconds; end-to-end application duration was 188.338 seconds. The 3,098-token reservation settled to 1,070. There was no retry.
- Receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` verifies integrity and authenticity with the separately held trust-store key. The sanitized observation and receipt are in [`evidence/live`](evidence/live/openminion-scheduled-occurrence-5740470a-observation.json) and [`evidence/live`](evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json).
- Profile `c3814908-0636-488a-bbbc-d82ea3080550` has three complete runs: two accepted application successes, one application failure, and no unknown outcomes among those three. Its mean measured tokens are 1,033, p95 is 1,070, and latency p50/p95 is 47.079/188.338 seconds. This is a provisional small sample. The approved schedule references the earlier profile version.
- Read-only production D1 at 2026-12-18 09:55 UTC showed 14 cumulative owner attempts, 5,746 confirmed provider tokens, and 70,628 tokens retained across seven unsettled attempts. Conservatively accounted usage was 76,374/100,000; nominal project-grant headroom was 16 attempts / 23,626 tokens. No active job, enabled schedule, or RESERVED attempt was present. The owner-provided Free Plan snapshot is dated 2026-12-16; current provider rolling quota remains `UNKNOWN`.
- The public bundle [`public-evidence-bundle-rev4`](evidence/live/public-evidence-bundle-rev4-20261218.json) is sanitized, signed-receipt verified, and clearly states that provider capacity is not reserved.

## Self-service onboarding checkpoint

- `/register` and `/recover`, one-time owner credentials, confirmation, independent zero-budget budgets, D1-backed registration throttles, encrypted/replay-safe disclosure, tenant-scoped BYOK storage, explicit usage/billing consent, credential revocation, and owner recovery are implemented locally.
- Two self-service and two owner-managed workspaces were exercised against disposable Worker/D1 state. Tests confirmed independent budgets, cross-tenant denial, replay protection, CSRF, rate limits, recovery races, credential and membership revocation, zero owner-grant changes, and zero provider calls. Evidence: [`workspace-isolation-fixture`](evidence/local/workspace-isolation-fixture-20261218.json). Browser coverage and responsive screenshots are included under [`docs/screenshots/berth-ui-redesign-20261218`](docs/screenshots/berth-ui-redesign-20261218/README.md).
- Migration `0021_self_service_onboarding.sql` is additive and locally applied in tests. Production D1 still has the pre-onboarding schema; the migration has not been applied and the onboarding code has not been deployed or hosted-tested. A pre-migration Cloudflare D1 bookmark and read-only quiescence check are preserved in [`d1-migration-precheck`](evidence/hosted/d1-migration-precheck-0021-20261218.json).
- New workspaces cannot access the owner's provider credential or cumulative verification grant. Provider model discovery does not establish free-plan entitlement, account identity, or current quota; those remain explicitly attested or unknown. OpenAI fallback remains disabled.

## Source, deployment, and verification

- Repository `ometere123/berth`, branch `work`. The local base revision is `f08b8f159bb2ffeb0d9c6f5987532e893500e9a8`; this checkpoint contains uncommitted additive onboarding, contract import, test, and documentation changes. Earlier pushed CI run [#50](https://github.com/ometere123/berth/actions/runs/50255764109) passed for the prior `f08b8f1` commit only; it is not evidence for this working tree.
- Existing production URLs remain [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app) and [`/showcase`](https://berth-console-eight.vercel.app/showcase). Prior Vercel/Render/Worker deployment details are in [`deployment-verification-20261218T0843Z`](evidence/hosted/deployment-verification-20261218T0843Z.json). New onboarding code is not yet live.
- Local checks on the current worktree: core **97 passed**, runner **63 passed**, Worker Node tests **19 passed**, contract lifecycle **2 passed**, public evidence and manifest tests **6 passed**, Chromium/Firefox **24 passed / 2 skipped**, local vertical browser/D1/runner fixture **1 passed**, workspace-isolation integration **passed**. Web production build, Worker TypeScript check, Wrangler dry-run, and both npm high-severity audits passed. A project-venv `pip-audit --strict --path .venv/lib/python3.12/site-packages` reported no known vulnerabilities; whole-environment audit is affected by an unrelated base-image distribution `artifact_tool_v2` absent from BERTH's lockfile. Exact-commit CI remains pending.
- [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv) retains all 88 criteria: **30 PASS, 26 IN_PROGRESS, 31 NOT_RUN, 1 BLOCKED**. A PASS row has an evidence path; it does not imply every production deployment or optional model was exercised.

## Outstanding release limitations

- Production onboarding migration/deployment and authenticated no-provider registration test are pending.
- 70,628 tokens remain conservatively held for seven unsettled historical attempts; there is no request-specific evidence to release or reassign those holds. No further live inference was used for this checkpoint.
- Contract import and aggregation have isolated local Worker/D1 tests; no production demand contracts or external source-revocation feed are present. Imports trust only previously registered signing keys.
- The existing 88-second captioned MP4 is a public synthetic-showcase walkthrough, not the completed live workflow. A narrated 1–5 minute final recording is still outstanding. The submission remains a draft and no official submission has been made.
- Gemma4 remains conditional on hackathon-team coordination; qwen has no live comparative run. Paid inference remains disabled.
