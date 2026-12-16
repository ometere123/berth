# BERTH status

**Release state: incomplete; do not submit as complete.** BERTH now has a public Vercel showcase, a live Cloudflare Worker/D1/Queue control plane, a free native Render runner, a local browser-to-Worker-to-D1-to-runner fixture workflow, and a passing exact-commit CI run. The private production workflow has not been authenticated or run end to end, and no real OpenMinion workload produced a typed result or signed receipt.

The 88-row matrix records **9 PASS, 29 IN_PROGRESS, 48 NOT_RUN, and 2 BLOCKED**. A PASS applies only to its named criterion. It does not imply full milestone completion.

## Source, CI, and local verification

- Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`.
- Current source revision: `14d5015ff63415bbd0bfea09884ce219e01db6a2`.
- GitHub Actions run [#16](https://github.com/ometere123/berth/actions/runs/49742760982) passed on that exact SHA. It ran 28 core tests, 22 runner tests, the browser-driven local Worker/D1/fixture-runner vertical test, and Playwright (4 passed, 2 isolated Worker tests skipped, Chromium and Firefox). Python dependency audit, npm audits, control-plane typecheck, Wrangler dry run, and Next.js production build passed.
- The local vertical flow persisted a workload revision, independently checked an `OPTIMAL` CP-SAT plan, ran a seeded simulation, created an approved schedule, completed a fixture job, and produced a signed receipt independently verified by the Python CLI. Its D1 provider ledger recorded zero inference attempts. This is synthetic evidence.
- The local workspace Playwright suite covers all eleven private routes and public/sign-in routes, fixture-only workload/planning/simulation/scheduling/evidence interactions, anonymous and outage states, accessibility checks, and responsive viewports. The two isolated Worker tests are intentionally skipped in that suite and run via the separate local vertical script.
- Evidence: [`docs/implementation-evidence.md`](docs/implementation-evidence.md), [`evidence/hosted/deployment-14d5015.json`](evidence/hosted/deployment-14d5015.json), and [`evidence/hosted/browser-showcase-14d5015.json`](evidence/hosted/browser-showcase-14d5015.json).

## Deployed resources

- **Vercel:** project `berth-console`; production deployment `dpl_FFocfhHY7yLE48SsjhqbFtpgub9B` is READY on `14d5015`. Public URL: [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app). Production browser verification passed at 1440, 768, and 390 pixels, with no horizontal overflow or page errors. The synthetic showcase fixture evaluated successfully. The same-origin BFF session probe returned HTTP 200 with `{data:null}`; anonymous protected workflow execution returned 401.
- **Cloudflare:** `berth-control` Worker is live at [https://berth-control.delealufejoel.workers.dev](https://berth-control.delealufejoel.workers.dev), deployment `753e2157-966f-4e78-b9ac-2d9389ada4f9`, version `cebcbda8-2cef-446b-a9a7-696e27dff055` at 100% traffic. `/healthz` returned 200 in Chromium. The dedicated `berth-control` D1 database has migration `0011_portable_receipt_keys.sql`; the `berth-executions` Queue and dead-letter consumer are configured. Cloudflare account error 10072 prevents a BERTH Cron trigger because all five free account-wide Cron slots are occupied. Worker source is `146c73e`; later `14d5015` changed only web CSS, browser diagnostics, evidence, and screenshots.
- **Render:** dedicated [`berth-runner`](https://berth-runner.onrender.com), free plan, deployment `dep-dch3iuqvcj2c739pi360` is live. `/healthz` returned 200 and SDK `0.1.27`. An unauthenticated request to its internal plan endpoint returned 401. The authenticated production plan and execution endpoints were not exercised. The deployed runner source is `146c73e`; `14d5015` does not change runner code. No artificial keep-alive traffic is used.
- Exact deployment identifiers and verification scope are recorded in the hosted evidence JSON. Production Worker/Runner currently run the same relevant code as `14d5015`, but their platform revisions are `146c73e`; deploy/recovery testing against the final documentation revision remains outstanding.

## Cortensor accounting and live evidence

The latest verified production D1 grant ledger is **5 attempts, 46,122 reserved tokens, 42,142 conservatively accounted tokens, 4 unknown outcomes, and 0 active reservations** against the cumulative 30-attempt / 50,000-token test grant. One direct `oss-20b` HTTP smoke returned 116 provider-reported tokens. Four SDK transport attempts from two OpenMinion docs-assistance runs remain `UNKNOWN`; none returned typed output, a profile, or a signed receipt. Unknown reservations are not reported as provider consumption.

The remaining nominal grant does not safely bound another meaningful SDK workflow because upstream outcomes are unknown and the conservative request bound is larger than the safe remaining amount. No further live inference is made. The owner's dated Free Plan Portal snapshot showed 116 session and weekly tokens and request counters 1/100 and 1/1,000. Portal says request counters are recorded during rollout; BERTH does not call them enforced provider limits or live telemetry. Gemma4 remains conditional on team coordination; paid OpenAI inference remains disabled.

## Release gates that remain open

- No successful Cortensor-backed OpenMinion workload, verified provider-model integration result, measured workload profile, or production signed run receipt exists.
- Authentication is single-owner (`owner`); cross-tenant workspace membership and RBAC are not implemented. The public showcase is no-key and live workflow routes deny anonymous access.
- Hosted authenticated planner, workload, queue, schedule, receipt, lease, cancellation, recovery, and restart workflows have not been end-to-end verified.
- The free Cron slot is unavailable. Hosted recurring execution and scheduled recovery are therefore blocked; the queue consumer alone does not satisfy the cron criterion.
- Demand aggregation privacy attacks, comprehensive cross-tenant security tests, exhaustive property/fault/recovery suites, Vercel plan eligibility, full OpenMinion sessions/memory/skills/tasks/delegation, and all submission artifacts remain incomplete.
- See [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv), [`BLOCKERS.md`](BLOCKERS.md), and [`docs/next-executable-task.md`](docs/next-executable-task.md). The acceptance matrix is authoritative; this repository is not yet release-ready.
