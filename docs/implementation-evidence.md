# Implementation evidence and limitations

## Source and local verification

Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`. The last fully deployed source checkpoint was `dc55a2889c30192c6f2aa655a87868ec7ac32b30`; timeout tuning and its regression test are in the current worktree and require a new exact-SHA CI run and Render deploy before they are production evidence.

- At `dc55a28`, GitHub Actions workflow `BERTH verification`, run `49701662941` (run 6), completed successfully for that exact commit.
- The test workflow runs Python core/runner suites, CLI fixture commands, TypeScript checks, Wrangler dry-run, and a Next.js production build. CI does not verify the hosted recurring Cron path or a live SDK completion.
- Before the current timeout-tuning diff, core tests passed 21/21 and runner tests passed 12/12. `pip check`, Worker type-check/dry-run, and Next.js production build also passed. The current worktree adds a runner timeout-config assertion; rerun the complete workflow against its committed SHA.
- Local SQLite migration fixtures apply migrations in order. These do not substitute for independent production D1 migration/restore verification.

## Hosted resources

- Cloudflare account `ee6e81060aab737063fa178982e86d4f` contains dedicated D1 `berth-control` (`f8db61c6-8eb3-4de9-805b-7a133db358c2`), deployed Worker `berth-control`, and Queue `berth-executions` (`18dea62ef4964b149e33d46153c6eacd`). The Worker `/healthz` returned HTTP 200. Its bindings and secret names were verified; secret values are never included here.
- The Worker has no configured Cron trigger. Cloudflare rejected BERTH's 15-minute trigger with API error 10072 because five account-wide free-plan Cron triggers are already in use. Paid upgrades and changes to unrelated services are outside authorization. The scheduled handler is deployed, but recurring due-job recovery has not been exercised on a hosted tick.
- Render free native Python service `berth-runner` (`srv-dcgv95mk1f9s738nm4h0`) at [`https://berth-runner.onrender.com`](https://berth-runner.onrender.com) deployed `dc55a28` with Python 3.12.14 and returned HTTP 200 from `/healthz`; the response exposes the service and pinned SDK version only. The next deployment must carry timeout tuning.
- Vercel production project `berth-console` deployed `dc55a28` and serves [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app). The public `/showcase` returned HTTP 200. Authenticated access through the production same-origin BFF returned the D1 usage snapshot; the sign-in and CSRF boundary was exercised. The showcase was inspected with Chromium at 1440px and 390px; mobile had no horizontal overflow. Full authenticated browser workflows and accessibility audits remain outstanding.
- Live public health checks are not evidence of live provider execution. Render's standard service health probes are platform health checks; BERTH does not send keep-alive traffic.

## Live Cortensor and SDK evidence

- [`../evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) records one direct HTTP `oss-20b` request: HTTP 200, 74 input + 42 output = 116 provider-reported tokens, 18.94 seconds. This is not an OpenMinion workflow.
- The owner-observed Free Plan dashboard snapshot on 2026-12-16 reported 116/200,000 session and 116/2,000,000 weekly tokens; request counters were 1/100 and 1/1,000 and explicitly not verified as provider-enforced limits.
- Authenticated production API reads confirmed D1 grant 30 attempts / 50,000 tokens. Before SDK verification the ledger held 1 / 116. One production OpenMinion `docs-assistance` action generated two separately reserved calls; both timed out at the then-configured 20 seconds. The job became `UNKNOWN_OUTCOME`, and the ledger retained 2 unknown attempts totaling 20,765 conservatively accounted tokens. The D1 totals after that action were 3 attempts / 20,881 tokens. See [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json). Provider-reported usage and response IDs for those attempts were unavailable. This was a failed workflow, not a successful SDK demonstration.
- Source now raises provider request timeout to 45 seconds and agent-turn timeout to 110 seconds. The fix is not considered verified until a production redeploy and bounded successful typed output/receipt are observed. Do not infer provider consumption of reserved bytes or claim remaining provider quota from this D1 ledger.
- Gemma4 remains blocked pending hackathon coordination. Paid OpenAI inference remains disabled. No further model calls should be made unless current D1 reservations and remaining grant safely accommodate them.

## Fixture-only evidence

- Pinned OpenMinion 0.1.27 contract tests use its typed `Agent`, read-only `@tool`, structured Pydantic outputs, and actual adapter interception boundary with controlled fixtures. Fixtures exercised multiple model calls, retries, timeouts, cancellations, and unknown reservations; their payload byte sizes are not provider token usage.
- Release briefing and incident intake are demonstrated only by fixtures; only a production docs-assistance attempt has been made, and it failed with unknown outcomes.
- OR-Tools CP-SAT, independent plan verification, seeded SimPy scenarios, receipt signatures, migration shapes, and control-plane tests are offline or fixture evidence unless separately marked hosted/live.

## Outstanding release gates

The acceptance matrix remains the source of truth and no criterion should be marked PASS based only on implementation or fixtures. Open work includes successful real OpenMinion workflows, all remaining functional/UI modules, multi-tenant RBAC, D1 queue/lease/recovery integration, hosted recurring scheduling, security/browser/a11y/E2E verification, evidence manifest, complete submissions, and final CI against a release commit. See [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv) and [`../BLOCKERS.md`](../BLOCKERS.md).
