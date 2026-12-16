# Implementation evidence and limitations

## Current source and CI

Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`. Last committed revision before this change set is `f7c99e84913b98e0c1ff39ec13aaba5703234d2a`. The current worktree adds explicit LLMCTL retry configuration, the immutable D1 grant extension, dynamic grant-cap reporting, and BERTH Cron configuration.

GitHub Actions run [#18](https://github.com/ometere123/berth/actions/runs/49747036981) passed on exact SHA `f7c99e8`. On the current worktree, 33 core tests, 27 runner tests, the control-plane TypeScript check, and Wrangler deployment dry run pass. Full CI, audits, web build, browser E2E, and evidence-manifest check remain outstanding for this change set.

The matrix currently records **9 PASS, 31 IN_PROGRESS, 47 NOT_RUN, and 1 BLOCKED**. See [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv) for all 88 gates and evidence references.

## Local and fixture verification

- The pinned OpenMinion 0.1.27 runtime imports in clean Python 3.12.14. The installer verifies the upstream wheel digest and applies a deterministic metadata-only Pillow compatibility patch. OpenMinion source is unchanged.
- CI run #18 passed 29 core tests and 22 runner tests. The current changes increase the local results to 33 core and 27 runner tests. Python and npm dependency audits and the web build have not yet been rerun on this worktree.
- Playwright fixture suite passed 4 tests, skipped 2 isolated Worker cases by design, and ran on Chromium and Firefox. `scripts/run_local_vertical_e2e.py` separately completed one browser-driven path through Next.js BFF, local Worker, fresh D1, and fixture runner.
- The local vertical workflow persisted a workload revision, independently verified an `OPTIMAL` CP-SAT result, ran seeded simulation 42, created an approved schedule with `capacity_reservation=false`, completed a fixture job, and verified an Ed25519 receipt using the Python CLI. Its D1 provider ledger recorded zero attempts/tokens. Evidence: [`../evidence/local/browser-local-worker-fixture-20261216.json`](../evidence/local/browser-local-worker-fixture-20261216.json) and [`../evidence/local/browser-local-worker-fixture-receipt.json`](../evidence/local/browser-local-worker-fixture-receipt.json).
- [`../evidence/evidence-manifest.json`](../evidence/evidence-manifest.json) records SHA-256 checksums and evidence classes for 46 artifacts and screenshots. `python scripts/build_evidence_manifest.py --check` verifies committed files.
- Local screenshots and the local ephemeral signing key are synthetic evidence, not production trust anchors or live inference results.

## Hosted deployment and browser evidence

- **Vercel** deployment `dpl_6CTYHQevPVxx78pAWi5aQw6eUe2i` is READY on `b7a1bf8`. Hosted browser evidence at 1440, 768, and 390 pixels showed no horizontal overflow or page errors. The public showcase fixture evaluated successfully and remained visibly labeled synthetic. See [`../evidence/hosted/browser-showcase-14d5015.json`](../evidence/hosted/browser-showcase-14d5015.json) for the previous UI-equivalent deployment and [`../evidence/hosted/deployment-14d5015.json`](../evidence/hosted/deployment-14d5015.json) for the prior deployment snapshot.
- Anonymous BFF `GET /api/berth/api/v1/session` returned 200 with `{data:null}`; anonymous protected workflow `POST` returned 401.
- **Cloudflare Worker** `berth-control` is live at 100% on deployment `753e2157-966f-4e78-b9ac-2d9389ada4f9`. Chromium observed `/healthz` return 200. Migration 0011 and the receipt signing key registry are present; primary and dead-letter Queue consumers are configured. Worker source remains `146c73e`; no later commit changed Worker source.
- **Render** free service `berth-runner` was manually redeployed from `b7a1bf8` as `dep-dch3umeq1p3s7382aksg`, status `live`. Earlier health returned 200 with SDK `0.1.27`; an unauthenticated internal plan call returned 401. The in-progress transport patch has not been deployed yet, and authenticated hosted planning/execution is not verified.
- The owner authorized removing only the `*/15 * * * *` staging trigger from `turnspike-gateway-staging`; production schedules remain intact. BERTH's one-minute Cron trigger is configured in source but has not yet been deployed or observed in D1.

## Cortensor and OpenMinion evidence

- [`../evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) records one direct `oss-20b` HTTP request: HTTP 200, 74 prompt + 42 completion = 116 provider-reported tokens, about 18.94 seconds. This is not an OpenMinion workflow.
- [`cortensor-observations.md`](cortensor-observations.md) records the owner-observed dated Free Plan Portal snapshot, endpoint/auth mapping, model list, and quota distinctions. The request-counter values are not represented as enforced provider limits or live telemetry.
- Production D1 now contains the owner-authorized immutable 50,000-token extension, preserving the original 30 / 50,000 grant and all five prior attempts. Effective grant: 30 / 100,000. The ledger remains 46,122 reserved, 42,142 conservatively accounted, 4 `UNKNOWN`, and 0 active reservations. Unknown holds were not released. See [`../evidence/hosted/grant-extension-20261216.json`](../evidence/hosted/grant-extension-20261216.json), [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json), and [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).
- OpenMinion 0.1.27 fixtures instantiate the SDK's actual typed `Agent`, Pydantic outputs, read-only `@tool`, per-job session identifier, and pinned adapter. Transport tests exercise tool-turn requests, per-request D1 reservation, concurrent calls, explicit follow-up requests after a known 503, timeout/cancellation, quota/auth denial, missing usage, and settlement loss.
- Upstream OpenMinion issue [#888](https://github.com/OpenMinion/openminion/issues/888) is an existing feature request: its Portal adapter intentionally disables HTTP-level retries because repeated POSTs are not idempotent. BERTH did not report this as an original bug. A BERTH-controlled 503 fixture through the pinned `Agent.run` path generated two SDK completion requests; both were independently reserved and settled. Unknown timeout, missing usage, or an unacknowledged settlement halted subsequent sends. These are fixture observations, not additional live Cortensor findings.
- A successful real OpenMinion typed result, measured workload profile, or signed live receipt remains unverified. The authenticated model-list response included `oss-20b` and `qwen`, but did not verify current Free Plan status or usage/headroom. No further live inference is made until those are verified.

## Verified and unverified boundaries

Verified locally: finite-horizon CP-SAT planning and independent verification, seeded SimPy scenarios, local D1 vertical state flow, cross-runtime receipt schema/hash/signature checks, the OpenMinion typed tool path under controlled adapter responses, and the current transport budget boundary fixtures.

Not independently verified: successful model-backed OpenMinion execution; authenticated production private UI; tenant RBAC; hosted authenticated planning or agent execution; queue recurrence, leases, cancellation, restart/recovery and reconciliation; adversarial demand aggregation privacy; complete property-based security and recovery suites; deployed Cron trigger; Vercel account free-tier eligibility; full OpenMinion durable memory/skills/tasks/delegation; and submission artifacts.
