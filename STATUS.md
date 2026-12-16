# BERTH status

**Release state: incomplete; do not submit as complete.** BERTH has a public Vercel showcase, live Cloudflare Worker/D1/Queue control plane, a free Render Python runner, and a local browser-to-Worker-to-D1 fixture workflow. The authenticated production workflow has not produced a successful model-backed OpenMinion result, measured production profile, signed live receipt, or recurring production run.

The acceptance matrix currently records **9 PASS, 31 IN_PROGRESS, 47 NOT_RUN, and 1 BLOCKED** across 88 criteria. Each PASS applies only to its named criterion. The authorized staging Cron slot has been freed, so BERTH Cron is now in progress and requires deployment and an observed tick. Gemma4 coordination remains the single blocked criterion.

## Current source and verification

- Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`. Last committed revision: `f7c99e84913b98e0c1ff39ec13aaba5703234d2a`. The active worktree includes the transport retry policy, additive D1 grant-extension migration, Worker grant API changes, and BERTH Cron configuration.
- Exact-commit GitHub Actions run #18 passed on `f7c99e8`: [run 49747036981](https://github.com/ometere123/berth/actions/runs/49747036981). The active uncommitted changes do not yet have an exact-SHA CI result.
- Local verification on the active worktree: 33 core tests passed, 27 runner tests passed, control-plane TypeScript check passed, and Wrangler deployment dry run passed. The dry run reports the existing D1 and Queue bindings.
- A controlled SDK retry fixture and bounded provider payload assertions pass. No new inference request was sent.

## Production state

- **D1 grant:** The original immutable grant remains 30 requests / 50,000 tokens. Migration `0012_authorized_grant_extension.sql` and its immutable owner-authorized 50,000-token extension are now applied in production. The effective ceiling is 30 / 100,000. The D1 ledger still has five attempts, 46,122 reserved tokens, 42,142 conservatively accounted tokens, four `UNKNOWN` outcomes and zero active reservations. All four unknown reservations remain held. Evidence: [`evidence/hosted/grant-extension-20261216.json`](evidence/hosted/grant-extension-20261216.json).
- **Cortensor:** The current authenticated model-list endpoint returned `oss-20b` and `qwen` among listed aliases. It did not provide current account plan or usage. The environment's non-secret `CORTENSOR_MODEL` setting is `gemma4`, inconsistent with the authorized live models; the runner sets the model explicitly and rejects anything outside the allowlist. Do not issue inference until current Free Plan entitlement and provider headroom are verified. OpenAI fallback remains disabled.
- **Cron:** The owner-authorized `*/15 * * * *` trigger was removed from `turnspike-gateway-staging`, preserving production schedules. BERTH's `* * * * *` trigger is in the local Wrangler config but has not yet been deployed or observed in D1. The staging maintenance Worker and its state were not deleted or changed. Restore instructions are in [`docs/operations-runbook.md`](docs/operations-runbook.md).
- **Cloudflare Worker:** `berth-control` remains live at [https://berth-control.delealufejoel.workers.dev](https://berth-control.delealufejoel.workers.dev). The current deployed version predates the uncommitted grant-cap response changes. Cloudflare MCP is authenticated; Wrangler CLI has no local account token, so resource changes use the connected Cloudflare API.
- **Render:** Dedicated free runner `berth-runner` is at [https://berth-runner.onrender.com](https://berth-runner.onrender.com). The current transport retry changes are not deployed. Hosted authenticated planning and execution are not verified.
- **Vercel:** Public showcase is [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app). Earlier browser checks passed at desktop, tablet and mobile sizes; a new final-revision browser pass remains outstanding.

## Open release gates

- Successful authorized Cortensor-backed OpenMinion workflow, actual acceptance criteria, a measured production workload profile, signed live receipt, and an authorized recurring schedule. Current provider free-plan headroom is unverified; unknown attempts remain reserved.
- Authenticated multi-workspace membership/RBAC and adversarial cross-tenant tests. The present API is still single-owner.
- Complete measured-profile forecasting, rolling-window planning, privacy-safe cross-workspace contract aggregation, hosted schedule recovery and reconciliation verification.
- Production Worker/Render/Vercel deployment against the final revision, hosted browser/security evidence, exact-SHA CI for this worktree, comprehensive dependency/secret scans, and complete 88-row evidence links.
- Building Blocks Tested, What We Learned, demo video/artifact and verified official hackathon submission destination/PR requirements.

BERTH is not complete or submission-ready. See [`BLOCKERS.md`](BLOCKERS.md), [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv), and [`docs/next-executable-task.md`](docs/next-executable-task.md).
