# Implementation evidence and limitations

## Current source and CI

Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`. Current source revision is `14d5015ff63415bbd0bfea09884ce219e01db6a2`.

GitHub Actions run [#16](https://github.com/ometere123/berth/actions/runs/49742760982) passed for that exact SHA. The successful job ran 28 core tests, 22 runner tests, a browser-driven local Next.js BFF → Worker → D1 → fixture-runner vertical workflow, and Playwright with 4 passed, 2 isolated Worker tests skipped, and 0 failures across Chromium and Firefox. It also passed pip-audit, npm audits, control-plane typecheck, Wrangler dry run, and the production web build. This is the current exact-SHA CI result, not a complete acceptance pass.

The matrix currently records **9 PASS, 29 IN_PROGRESS, 48 NOT_RUN, and 2 BLOCKED**. See [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv) for all 88 individual statuses and evidence refs.

## Local and fixture verification

- The pinned OpenMinion 0.1.27 runtime imports in clean Python 3.12.14; its installer verifies the upstream wheel digest and applies a deterministic metadata-only Pillow compatibility patch. OpenMinion source code is unchanged.
- CI passed `python -m unittest discover -s tests -v` (28 tests) and `python -m unittest discover -s apps/runner/tests -v` (22 tests), `pip check`, and `pip-audit --strict`.
- Both npm package audits reported no high-severity vulnerabilities; the Next.js production build and control-plane typecheck passed; Wrangler deployment dry run passed.
- The full Playwright fixture suite passed 4 tests, 0 failed, and skipped 2 isolated Worker tests by design. The separate `scripts/run_local_vertical_e2e.py` completed 1 browser-driven vertical test against a fresh local D1 database and fixture runner.
- The vertical flow created a versioned workload, obtained an `OPTIMAL` CP-SAT plan independently verified by the runner, ran seeded simulation 42, created an approved schedule with `capacity_reservation=false`, executed a fixture job, and verified an Ed25519-signed receipt through the Python CLI. The isolated provider ledger remained at zero attempts/tokens. See [`../evidence/local/browser-local-worker-fixture-20261216.json`](../evidence/local/browser-local-worker-fixture-20261216.json) and [`../evidence/local/browser-local-worker-fixture-receipt.json`](../evidence/local/browser-local-worker-fixture-receipt.json).
- The local browser screenshots are synthetic fixture evidence. The local signing key is ephemeral and is not a production trust anchor. These artifacts do not demonstrate Cortensor inference.

## Hosted deployment and browser evidence

Hosted evidence is recorded in [`../evidence/hosted/deployment-14d5015.json`](../evidence/hosted/deployment-14d5015.json) and [`../evidence/hosted/browser-showcase-14d5015.json`](../evidence/hosted/browser-showcase-14d5015.json).

- **Vercel** deployment `dpl_FFocfhHY7yLE48SsjhqbFtpgub9B` is READY on source `14d5015`. The production `/showcase` route rendered without page errors or horizontal overflow at 1440, 768, and 390 pixels. Its interactive fixture evaluated, remained labeled synthetic, and made no provider request. Screenshots: [`../docs/screenshots/production-showcase-14d5015-desktop.png`](../docs/screenshots/production-showcase-14d5015-desktop.png) and [`../docs/screenshots/production-showcase-14d5015-mobile.png`](../docs/screenshots/production-showcase-14d5015-mobile.png).
- Anonymous same-origin BFF `GET /api/berth/api/v1/session` returned 200 with `{data:null}`. Anonymous `POST /api/berth/api/v1/workflows/docs-assistance` returned 401 `authentication required`.
- **Cloudflare Worker** `berth-control` deployment `753e2157-966f-4e78-b9ac-2d9389ada4f9`, version `cebcbda8-2cef-446b-a9a7-696e27dff055`, is serving 100% traffic. Chromium observed `/healthz` return 200. D1 migration 0011 and its `receipt_signing_keys` table were verified; primary and dead-letter Queue consumers are configured. Worker source revision is `146c73e`; the later commit `14d5015` contains no Worker source changes.
- **Render** free service `berth-runner`, deployment `dep-dch3iuqvcj2c739pi360`, is live and `/healthz` returned 200 with SDK `0.1.27`. Its unauthenticated internal plan endpoint returned 401. Authenticated hosted planner/execution was not tested. Runner source is `146c73e`, unchanged by `14d5015`.
- No Cron trigger is installed: Cloudflare returned error 10072 because all five account-wide free trigger slots are used. No unrelated trigger was modified and no paid upgrade was performed.

## Cortensor and OpenMinion evidence

- [`../evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) records one direct `oss-20b` HTTP request: status 200, 74 prompt + 42 completion = 116 provider-reported tokens, 18.94 seconds. It is not an OpenMinion workload.
- [`cortensor-observations.md`](cortensor-observations.md) records the owner-observed Free Plan Portal snapshot, compatibility endpoints, request-counter provenance, models, and quota behavior. The snapshot is point-in-time. The request-counter values are not presented as provider-enforced caps.
- The verified D1 ledger records 5 attempts, 46,122 reserved tokens, 42,142 conservatively accounted tokens, 4 `UNKNOWN`, and 0 active reservations against the cumulative 30 / 50,000 grant. Four SDK attempts from two docs-assistance runs remain unknown. See [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).
- OpenMinion 0.1.27 fixtures instantiate the SDK's actual typed `Agent`, Pydantic outputs, a read-only `@tool`, per-job session identifier, and the pinned adapter. Controlled tests exercise each adapter request reservation, tool-turn requests, retry classification, timeout, cancellation, settlement loss, and concurrency. No successful live SDK output exists. The safe remaining bound cannot cover a further meaningful run, so no more live inference is made.
- OpenAI paid fallback remains default-deny. No paid OpenAI request was made. Gemma4 and `oss-120b` live calls were not made.

## Verified and unverified boundaries

Verified locally: the finite-horizon CP-SAT planner and independent deterministic checker; seeded SimPy scenarios; D1 migration and local vertical state flow; cross-runtime receipt schema, canonical hash, and Ed25519 signature checks; transport-level reserve-before-send behavior; and fixture-backed browser interactions.

Not independently verified: successful model-backed OpenMinion execution; authenticated production private UI; tenant RBAC; hosted authenticated planning or runner execution; hosted queue recurrence, leases, cancellation, restart/recovery and reconciliation; demand contract aggregation privacy under adversarial inputs; exhaustive property-based security and recovery tests; a verified Cron deployment; Vercel account free-tier eligibility; and the full hackathon submission package. No test is marked as a substitute for these gates.
