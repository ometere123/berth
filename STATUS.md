# BERTH status

**Release state: incomplete; do not submit as complete.** BERTH has a public Vercel showcase, a live Cloudflare Worker/D1/Queue control plane, a free native Render runner, a local browser-to-Worker-to-D1-to-runner fixture workflow, and passing exact-SHA CI. The private production workflow has not been authenticated or run end to end, and no real OpenMinion workload produced a typed result or signed receipt.

The 88-row matrix records **9 PASS, 30 IN_PROGRESS, 47 NOT_RUN, and 2 BLOCKED**. A PASS applies only to its named criterion.

## Source, CI, and active work

- Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`.
- Last committed revision: `b7a1bf8768793a1a1fd84850a10aa88840b50a25`.
- GitHub Actions run [#17](https://github.com/ometere123/berth/actions/runs/49744927623) passed on that exact SHA: 29 core tests, 22 runner tests, local browser-driven Worker/D1/fixture-runner vertical test, Playwright (4 passed, 2 isolated Worker tests skipped, Chromium and Firefox), dependency audits, control-plane typecheck, Wrangler dry run, and Next.js production build.
- The current worktree has additional transport-boundary hardening and controlled SDK retry/unknown-outcome tests. All 26 runner tests pass locally; exact-SHA CI for this uncommitted change has not run yet.
- The local vertical flow persists a workload revision, independently checks an `OPTIMAL` CP-SAT plan, runs seeded simulation, creates an approved schedule, completes a fixture job, and verifies a signed receipt. The isolated D1 provider ledger remains at zero. This is synthetic evidence.
- The acceptance matrix is criterion-specific: [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv). Evidence and precise gaps are in [`docs/implementation-evidence.md`](docs/implementation-evidence.md).

## Deployed resources

- **Vercel:** project `berth-console`; production deployment `dpl_6CTYHQevPVxx78pAWi5aQw6eUe2i` is READY on `b7a1bf8`. Public URL: [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app). The production browser was verified at 1440, 768, and 390 pixels without overflow or page errors. The public synthetic fixture evaluated; anonymous BFF session returned 200 with `{data:null}`; protected workflow returned 401.
- **Cloudflare:** `berth-control` Worker is live at [https://berth-control.delealufejoel.workers.dev](https://berth-control.delealufejoel.workers.dev), deployment `753e2157-966f-4e78-b9ac-2d9389ada4f9`, version `cebcbda8-2cef-446b-a9a7-696e27dff055` at 100% traffic. `/healthz` returned 200 in Chromium. The dedicated `berth-control` D1 has migration `0011_portable_receipt_keys.sql`; the execution and dead-letter Queue consumers are configured. Worker source is `146c73e`; subsequent source commits did not change Worker code. Cloudflare error 10072 blocks a BERTH Cron trigger because all five free account-wide slots are occupied.
- **Render:** dedicated [`berth-runner`](https://berth-runner.onrender.com), free plan, manually redeployed on source `b7a1bf8` as `dep-dch3umeq1p3s7382aksg`, status `live`. The latest health check before the in-progress runner patch returned 200 and SDK 0.1.27. The unauthenticated internal plan endpoint returned 401. Authenticated hosted planning and execution have not been exercised. The in-progress transport changes have not yet been deployed.

## Cortensor accounting and SDK evidence

The last verified production D1 grant ledger is **5 attempts, 46,122 reserved tokens, 42,142 conservatively accounted tokens, 4 unknown outcomes, and 0 active reservations** against the cumulative 30-attempt / 50,000-token grant. One direct `oss-20b` HTTP smoke returned 116 provider-reported tokens. Four SDK attempts from two OpenMinion docs-assistance runs remain `UNKNOWN`; neither produced typed output, a profile, or a receipt. Unknown reservations are not reported as provider consumption.

The remaining nominal grant cannot safely bound another meaningful SDK run because upstream outcomes remain unknown. No further live inference is made. The owner's dated Free Plan Portal snapshot showed 116 session/weekly tokens and recorded request counters 1/100 and 1/1,000; Portal distinguished those recorded request counters from enforced token usage. The counters are not represented as provider-enforced limits or current telemetry. Gemma4 remains conditional on team coordination; paid OpenAI inference remains disabled.

## Release gates that remain open

- No successful Cortensor-backed OpenMinion workload, verified model-backed typed result, measured workload profile, or production signed receipt exists.
- Authentication is single-owner (`owner`); cross-tenant membership and RBAC are not implemented. The public showcase cannot consume private inference and anonymous live workflow requests are denied.
- Hosted authenticated planning, job execution, queue/schedule recurrence, leases, cancellation, recovery and reconciliation are not end-to-end verified.
- Cloudflare free Cron is unavailable. Hosted recurrence and Cron recovery are blocked.
- Property-based security and recovery tests, adversarial contract privacy tests, Vercel free-tier eligibility, OpenMinion memory/skills/tasks/delegation, and submission artifacts remain incomplete.
- OpenMinion upstream issue [#888](https://github.com/OpenMinion/openminion/issues/888) already tracks optional Cortensor Portal transport retry behavior. BERTH did not claim it as an original bug. The controlled BERTH fixture work verifies that every SDK-generated follow-up request is reserved and that timeout, missing usage, and lost settlement stop further sends.

BERTH is not complete or submission-ready. See [`BLOCKERS.md`](BLOCKERS.md) and [`docs/next-executable-task.md`](docs/next-executable-task.md).
