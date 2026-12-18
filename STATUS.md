# BERTH status

**Release state: incomplete. Do not submit as complete.** There is still no successful authenticated production OpenMinion workload, complete measured production profile, verified production plan, bounded production schedule execution, or successful signed live run receipt.

## Current checkpoint — 2026-12-18

The remote `work` branch and last CI-verified revision are `bed13fb9af76078b7d9eff8df1be8022b53fbd12`. GitHub Actions run [#36](https://github.com/ometere123/berth/actions/runs/50165737234) completed successfully on that exact commit. The local worktree adds workspace-scoped credentials and budgets, multi-workspace onboarding, the original graphite/violet interface redesign, responsive screenshots, and a revised 240-second local provider bound. These local changes have not yet been committed, deployed, or checked by CI.

The original matrix has 88 criteria: **9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, 1 BLOCKED**. The full row-level status is [ACCEPTANCE_MATRIX.csv](ACCEPTANCE_MATRIX.csv).

### Production evidence

- Production Worker `berth-control`, Vercel console, D1, Queue, Cron, and Render runner are deployed at the bed13 checkpoint. Existing Cron `* * * * *` is active. No other project's Cron was changed. The UI redesign, migration 0020, workspace budget isolation, and 240-second runner configuration are not yet deployed.
- The latest read-only production D1 inspection found 6 provider attempts, 50,732 conservatively accounted tokens, and 5 unknown attempts retaining 50,616 tokens. The three docs-assistance jobs remain `UNKNOWN_OUTCOME`; there are no active jobs or enabled schedules. One profile is `PARTIAL_TELEMETRY` with zero measured tokens, and one receipt describes an unknown outcome. Production has no verified plan or successful live receipt.
- Under the unchanged owner-approved 30-attempt / 100,000-token project grant, nominal D1 headroom at that inspection was 24 attempts and 49,268 conservative tokens. Unknown holds remain in the ledger. The Portal's 7,360 weekly-token reading is the owner-observed **2026-12-16 snapshot**, not live telemetry; no individual attempt was reconciled from that aggregate.
- The most recent live OpenMinion attempt ended after 120.414 seconds with HTTP 502 and no provider request ID, status, model, or token usage. It remains unknown. Its root cause is not established. The production runner still needs the updated 240-second timeout deployed before another bounded attempt.

### Local verification of the current worktree

- 72 core tests and 40 runner tests passed.
- 7 control-plane profile-math and credential-encryption tests passed; Worker TypeScript check and Wrangler dry run passed.
- Next.js production build passed. Playwright passed 16 and skipped 2 fixture-only local-vertical cases across Chromium and Firefox. The separate local vertical workflow passed with a synthetic runner, signed fixture receipt, and zero provider calls.
- The disposable Worker/D1 two-workspace test passed invitation acceptance, cross-tenant denial, separate budgets, oversubscription denial, credential erasure/disablement, and membership revocation. It sent zero provider calls and did not modify the owner grant.
- Public/auth pages were overflow-checked at 390, 768, 1024, 1440, and 1920 pixels. Every private route was checked at 390, 768, 1024, and 1440 pixels, with mobile and desktop captures for each plus tablet captures for Overview and Workloads. Axe checks passed on exercised routes. Source-color and screenshot-pixel audits found no green styling. These are local synthetic UI tests; they do not establish hosted deployment behavior. Captures and the machine-readable review are in [the visual review](docs/screenshots/berth-ui-redesign-20261218/README.md).

## Remaining release gates

- Deploy and verify additive migration 0020, the Worker, Vercel frontend, and Render runner without changing existing grant history or unrelated services.
- Complete one actual OpenMinion 0.1.27 `oss-20b` workload with registered tool use, typed output, acceptance checks, per-attempt settlement, durable job, measured profile, and verified signed receipt, if the existing free-tier grant and current service behavior permit.
- Complete evidence-backed production planning and one exact-plan-bound, bounded scheduled execution; verify it stops automatically.
- Finish applicable rows in all nine original milestones, resolve local and hosted tenant isolation, close remaining contracts/consent/recovery/security/documentation gaps, and retain honest distinctions between fixture, observed, estimated, stale, and unknown data.
- Commit the current work, push, wait for GitHub Actions on the exact release revision, fix failures, and verify the deployed source revisions.

The UI identity rules and workspace operation are documented in [the design system](docs/UI_DESIGN_SYSTEM.md), [workspace authentication](docs/workspace-auth.md), and [the visual review](docs/screenshots/berth-ui-redesign-20261218/README.md). Historical provider evidence and deployment references are in [implementation evidence](docs/implementation-evidence.md), [Cortensor observations](docs/cortensor-observations.md), and [the blockers register](BLOCKERS.md).
