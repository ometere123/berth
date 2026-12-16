# Implementation evidence and limitations

## Source and local verification

Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`. The last committed revision is `9998dfabbc477716bd78a915c100ae9fbfb44fc7`; the current feature and dependency-security work is still uncommitted. GitHub Actions run `49719464025` passed for the prior exact SHA only. CI for the current worktree is pending.

The 88-row matrix records 7 PASS, 17 IN_PROGRESS, 62 NOT_RUN, and 2 BLOCKED. PASS is criterion-specific. The browser and runtime evidence recorded in this worktree does not establish that the current UI or dependency lock is deployed.

Local evidence:

- A clean Python 3.12.14 environment installed the pinned OpenMinion 0.1.27 runtime using `apps/runner/install_runtime.sh`. The installer verifies the upstream wheel digest and creates a deterministic metadata-only Pillow compatibility patch; OpenMinion source code is unchanged. The installer now force-reinstalls that patched wheel on repeat runs, avoiding stale upstream metadata.
- `python -m unittest discover -s tests -v`: 28 passed. `python -m unittest discover -s apps/runner/tests -v`: 22 passed.
- `pip-audit --strict`: no known vulnerabilities. `pip check`: no broken requirements.
- Next.js production build succeeded. Chromium and Firefox Playwright: 4 passed, 0 failed. Tests use deterministic `SYNTHETIC_FIXTURE` APIs, assert zero requests to `api.cortensor.app`, check all eleven private sections, exercise workload creation/planning/simulation/schedule/evidence export fixtures, test anonymous and controlled outage states, and run axe checks. Desktop, tablet, and mobile screenshots and SHA-256 checksums are listed in [`../evidence/local/browser-e2e-20261216.json`](../evidence/local/browser-e2e-20261216.json).
- `npm audit --audit-level=high` found zero vulnerabilities in `apps/web` and `apps/control-plane`.
- The complete Playwright fixture suite passed **4 tests** across Chromium and Firefox; the two isolated Worker integration cases are skipped in that suite by default. `python scripts/run_local_vertical_e2e.py` separately passed the real browser → Next.js BFF → local Worker/D1 → fixture-runner path in Chromium.
- Control-plane TypeScript check and Wrangler dry-run passed earlier in the active worktree. The exact current CI run remains pending.

An isolated local Worker, migrated D1, and authenticated runner stub completed workload creation and revision reads, CP-SAT planning with independent verification, seeded SimPy simulation, demand-contract revision and withdrawal, approved schedule/outbox creation, job persistence, and a fixture-only OpenMinion workflow. It created a strict-schema Ed25519-signed receipt with no prompt or output; the cross-runtime Python CLI verified the content hash and signature using the local test public key. The D1 provider-attempt ledger remained empty. See [`../evidence/local/worker-d1-vertical-fixture-signed-20261216.json`](../evidence/local/worker-d1-vertical-fixture-signed-20261216.json). This is local fixture evidence, not a live model-backed or hosted run.

The current browser-driven fixture evidence uses a fresh isolated D1 store and verifies a persisted workload plus revision, `OPTIMAL` CP-SAT output independently verified by the runner, seeded simulation (42), an enabled approved schedule with `capacity_reservation=false`, one successful job, one signed receipt, and zero provider attempts/tokens. The runner log contains one planner call, one simulation call, and one fixture execution call; it contains no prompt or output. The Python CLI independently validated the receipt schema, hash and signature against the ephemeral local test key. Desktop and mobile screenshots were visually reviewed. Evidence and checksums: [`../evidence/local/browser-local-worker-fixture-20261216.json`](../evidence/local/browser-local-worker-fixture-20261216.json), [`../evidence/local/browser-local-worker-fixture-receipt.json`](../evidence/local/browser-local-worker-fixture-receipt.json), and `../docs/screenshots/local-worker-fixture-*.png`. These artifacts are synthetic, do not make the local key a production trust anchor, and do not demonstrate real OpenMinion inference.

The CP-SAT, independent verifier, SimPy, local D1 vertical workflow, and cross-runtime Ed25519 receipt path have test evidence. These checks do not demonstrate a successful hosted job, real OpenMinion inference, cross-tenant isolation, or production queue recovery.

## Production deployments last verified

- **Vercel:** production alias [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app), deployment `dpl_HYVGJvpy6hrjk1ihJiCfATH5Tgeb`, READY at source `9998dfabbc477716bd78a915c100ae9fbfb44fc7`. Same-origin `/api/berth/api/v1/session` reached the Worker and correctly represented the expected anonymous session as `{data:null}`.
- **Cloudflare:** Worker `berth-control` version 7 (`7dad9806-144f-4458-b05e-cbf82b5c2d03`) uses source `f22b66f`; `/healthz` returned HTTP 200. D1 migrations 0009 and 0010 and the `schedule_queue_events` and `queue_dead_letters` tables were verified. The execution Queue has one consumer, batch size 1, 20 retries, and its dedicated dead-letter queue. No dead-letter record or replay has been exercised in production.
- **Render:** free native Python service `berth-runner` (`srv-dcgv95mk1f9s738nm4h0`) at [https://berth-runner.onrender.com](https://berth-runner.onrender.com), deployment `dep-dch176tg1s2s73avqsgg`, source `c38ee80`. `/healthz` returned 200 and reported OpenMinion 0.1.27. This is service health evidence, not a successful model workflow. Render storage is ephemeral and the service can cold-start; no keep-alive traffic is sent.
- **Cron:** Cloudflare error 10072 reported five account-wide free Cron triggers already in use. BERTH has no Cron trigger. The delayed Queue recurrence path is deployed, but hosted recurrence and recovery remain unverified.

See [`../evidence/hosted/deployment-9998dfa.json`](../evidence/hosted/deployment-9998dfa.json). These service revisions predate the active uncommitted worktree.

## Browser verification

The production browser check covered the prior production sign-in and public showcase. The synthetic showcase ran with a zero request budget, downloaded output labeled `SYNTHETIC`, and confirmed `provider_reservation:false`; it was checked at 1440px, 768px, and 390px. Anonymous production `POST /api/v1/workloads` and `POST /api/v1/jobs` returned 401. A read-only D1 check remained at 5 attempts / 42,142 accounted tokens / 4 unknown attempts / 0 active reservations. See `evidence/hosted/browser-showcase-9998dfa.json` and the dated screenshots under `../docs/screenshots`.

The private workspace browser tests are local and fixture-only. Chromium 160.0.8195.19 and Firefox 162.0 passed the full fixture workflow and all private route checks. axe reported no violations on the public landing, sign-in screen, and every owner section. Desktop, tablet, and mobile screenshots were visually reviewed; the mobile drawer closing animation and tablet evidence layout were corrected before the final pass. This is not authenticated production browser evidence and does not prove production data integrity.

## Live Cortensor and OpenMinion evidence

- [`../evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) records one direct `oss-20b` HTTP request: HTTP 200, 74 input + 42 output = 116 provider-reported tokens, about 18.94 seconds. It is not an OpenMinion workflow.
- The owner-observed Portal snapshot from 2026-12-16 showed the Free Plan and token/request values documented in `cortensor-observations.md`. Request counters are recorded telemetry, not provider-enforced request caps, and the snapshot is not live telemetry.
- The latest verified D1 ledger showed 5 attempts and 42,142 conservatively accounted tokens against the cumulative 30-attempt / 50,000-token grant. Four SDK requests across two docs-assistance jobs remain `UNKNOWN`; neither job produced typed output, a profile, or a signed receipt. Evidence: [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).
- Unknown reservations are not provider-reported consumption. The nominal grant arithmetic leaves 7,858 tokens, below the conservative bound of another meaningful SDK workflow. No further live inference is made.
- Paid OpenAI inference remains disabled. Gemma4 remains conditional on external coordination.

## Fixture evidence and known gaps

OpenMinion 0.1.27 fixture tests instantiate its actual typed `Agent`, Pydantic outputs, read-only `@tool`, sessions, and adapter boundary. They cover multi-call tool turns, retries, timeout, cancellation, settlement loss, and unknown outcomes. Payload bytes are not provider token usage. No successful real model-backed workload pack has been produced.

Cross-runtime receipt schema, canonical hash, trusted-key signature, tamper, and invalid-schema checks now pass locally. Local fixture simulation and planning do not constitute a verified hosted end-to-end workflow. Cross-tenant RBAC is not implemented; this deployment has one owner account. Production queue delivery, recurrence, pause/revoke, restart recovery, and authenticated workload execution remain open. See [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv), [`../BLOCKERS.md`](../BLOCKERS.md), and [`next-executable-task.md`](next-executable-task.md).
