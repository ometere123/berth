# Implementation evidence and limitations

## Source and local verification

The current continuation work is based on the `work` branch at its previously reported checkpoint `b1092b321bb30ef0f71b9850f9a9a34a793d08e9`. The current implementation is a large uncommitted working tree and must be tied to a new source SHA and exact CI run before release. The repository CI workflow now covers Python suites, the CLI fixtures, Worker type-check/dry-run, and Next.js production build.

Observed local results for the current source tree:

- `python -m unittest discover -s tests -v`: 21 passed.
- `python -m unittest discover -s apps/runner/tests -v`: 12 passed.
- `python -m pip check`: no broken requirements.
- `npm run check` in `apps/control-plane`: passed.
- `npx wrangler deploy --dry-run` in `apps/control-plane`: produced a 53.45 KiB bundle with D1 and Queue bindings.
- `npm run build --prefix apps/web`: passed and rendered `/`, `/showcase`, and the dynamic BFF route.
- All local D1 migrations apply in order in SQLite-based tests; generated workload contract shape passes strict JSON Schema validation.

## Live control-plane evidence

- Authenticated Cloudflare account has a dedicated D1 database `berth-control` (`f8db61c6-8eb3-4de9-805b-7a133db358c2`).
- Live D1 query returned the owner-authorized initial grant (30 attempts, 50,000 tokens) and one existing smoke attempt / 116 accounted tokens.
- Migrations 0006–0008 were applied through D1 SQL API. The dedicated `berth-executions` Queue was created (`18dea62ef4964b149e33d46153c6eacd`).
- As of this document checkpoint, no Worker script has been deployed, so D1 data paths through the application, Queue consumer, and Cron are not independently verified.
- Render's first native deployment selected Python 3.14.10 and failed because the locked `ortools==9.14.6206` has no compatible 3.14 wheel. Python 3.12.14 resolved the build; the first startup then exposed the monorepo engine package missing from Uvicorn's import path. The runner now adds the repo root deterministically; a hosted restart/health check is required to verify the fix.
- Cloudflare rejected the BERTH 15-minute Cron trigger with API error 10072: the free account has reached its five-trigger limit. Paid upgrades are outside authorization. The Worker and queue consumer are deployed, but native Cloudflare Cron remains blocked while other free schedule paths are investigated.

## Provider evidence

[`evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) records a successful direct HTTP `oss-20b` request with HTTP 200 and 116 provider-reported tokens. It is not a run through the OpenMinion SDK and does not validate the workload packs. The owner independently observed a Free Plan snapshot on 2026-12-16 with 116 / 200,000 session tokens, 116 / 2,000,000 weekly tokens, and recorded request counters 1 / 100 and 1 / 1,000. Portal described those request counters as still being recorded during rollout, not as confirmed provider-enforced thresholds.

## Synthetic and fixture evidence

The OpenMinion 0.1.27 test path uses its real typed Agent/tool interfaces and a controlled adapter response fixture. The fixture tool turn produced four guarded SDK calls, each with an independent reservation/settlement fixture; measured request body bytes were 7,605, 11,554, 2,942, and 3,494. These bytes are not model tokens and are not a Cortensor run. The release and incident packs also pass typed-output fixtures. See [Building Blocks Tested](building-blocks-tested.md).

## Limitations

There is no live OpenMinion model result at this checkpoint, no hosted application deployment, and no browser end-to-end or external security audit result. The current deployment is owner-only, not full multi-tenant RBAC. The free Render filesystem is ephemeral. Provider-reported usage can be missing; unknowns remain reserved. Do not mark the related acceptance criteria PASS without new evidence.
