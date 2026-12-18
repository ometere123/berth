# BERTH status — 2026-12-18

**Release state: incomplete. Do not submit as complete.** There is still no successful authenticated production OpenMinion workflow, measured production profile, evidence-backed production plan, completed bounded schedule, or signed live run receipt.

## Source and verification

- Repository: `ometere123/berth`, branch `work`.
- Last pushed source checkpoint: [`ac291e7e98c893bf8fcb4e1c0606f45e34032052`](https://github.com/ometere123/berth/commit/ac291e7e98c893bf8fcb4e1c0606f45e34032052).
- Exact GitHub Actions run [#38](https://github.com/ometere123/berth/actions/runs/50196350575) passed on that commit.
- Current local changes add runner timeout-policy health metadata and make the workspace UI display the deployed runner's reported policy. The full current worktree verification passed: 72 core and 40 runner unit tests, 7 control-plane contract/crypto tests, 16 Chromium/Firefox browser E2E tests (2 configured local-vertical skips), local vertical E2E, two-workspace isolation fixture, TypeScript, Wrangler dry run, production Next build, palette tests, pip-audit, and both npm audits. Public production browser review also passed at five viewport widths with zero Axe violations. Evidence manifest is refreshed; source changes are awaiting commit and deployment.
- Current acceptance matrix: **9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, 1 BLOCKED** across 88 rows. Gemma4 remains conditionally blocked; it is not a required live test.

## Production services

- Vercel frontend is READY at [berth-console-eight.vercel.app](https://berth-console-eight.vercel.app), deployment `dpl_6ePmDmVbDC91CmHvDdghPxCsDkcc`, source `ac291e7`. The revised public and private interface is deployed.
- Cloudflare Worker `berth-control` is deployed as version 26 from source `98d692581ba01aa52b5e9e2533508cdd1b2e140c`; D1, Queue, and the existing `* * * * *` Cron are bound.
- Production D1 migration `0020_workspace_execution_isolation.sql` is applied and was independently verified by its scoped attempt column, workspace tables, and reservation trigger. Owner grant and historic attempt rows were preserved.
- Render free service `berth-runner` remains live at `bed13fb9af76078b7d9eff8df1be8022b53fbd12`. Its deployed source uses a 120-second provider timeout and does not yet report the new timeout policy. Current branch source uses a 240-second provider cap, a 390-second OpenMinion turn, and a 420-second Worker-to-runner deadline. A Render configuration update is still needed to deploy the current source and enable the explicit workspace credential scope.
- The Render service's `/healthz` cold-start check timed out during this verification window. No keep-alive traffic was sent.

## Hosted workspace verification

The normal owner login and deployed BFF → Worker → D1 path passed a hosted workspace smoke test. It created two separate zero-budget identities, accepted an invitation, updated a member role, revoked membership, denied cross-tenant access, denied inference enablement without a verified workspace credential, and verified logout. QA workspaces were disabled afterward. The run sent **zero inference requests** and consumed **zero owner-grant attempts**. Production credential ciphertext revocation was not tested with a provider key; the local D1 fixture verified ciphertext erasure, budget disablement, and denial of new reservations.

Evidence: [hosted workspace isolation record](evidence/hosted/workspace-isolation-20261218.json). The design tokens, screenshots, responsive checks, and color audit are documented in [the visual design system](docs/UI_DESIGN_SYSTEM.md) and [visual review](docs/screenshots/berth-ui-redesign-20261218/README.md).

The anonymous deployed showcase returned HTTP 200 at 390, 768, 1024, 1440, and 1920px with no horizontal overflow; Axe reported zero violations, the infeasible synthetic case and JSON export worked, and no page errors/provider requests occurred. See [hosted browser review](evidence/hosted/showcase-browser-review-20261218.json) and the [production captures](docs/screenshots/production-showcase-mobile-20261218.png).

## Owner inference ledger

Latest read-only D1 inspection: 6 attempts, 116 provider-reported tokens, 5 unknown attempts holding 50,616 tokens, and **50,732 conservatively accounted tokens**. The authorized cumulative limit remains 30 attempts / 100,000 tokens; nominal D1 headroom is 24 attempts / 49,268 tokens. There are no active owner jobs. All five unknown holds remain in the ledger. The Portal snapshot (Free Plan, 7,360 weekly tokens, request counters, and four successful latencies plus one failure) remains owner-observed historical evidence from December 16, 2026, not current telemetry. No individual D1 attempt was reconciled from its aggregate weekly usage.

## Remaining release gates

- Deploy current Render source and health policy on the free service; verify the reported timeout and workspace credential scope.
- Complete one bounded, real `oss-20b` OpenMinion workflow through the normal authenticated Queue path, with a useful tool call, typed output, submitted acceptance predicates, per-attempt settlement, durable job, measured profile, and independently verified signed receipt.
- Use the measured profile in a production forecast and deterministic plan; independently verify, approve the exact hash, and safely execute one bounded scheduled occurrence that terminates automatically.
- Continue row-by-row work on the original 88 acceptance criteria, including capacity contracts, consented aggregation, recovery/security coverage, documentation, and judge reproducibility.
- Run all checks after the latest source edits, commit and push, wait for exact-final-commit CI, verify all deployed revisions, then update evidence and the matrix honestly.
