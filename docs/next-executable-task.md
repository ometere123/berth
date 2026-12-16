# Next executable work

The last committed revision is `b7a1bf8768793a1a1fd84850a10aa88840b50a25` and GitHub Actions run #17 passed on that exact SHA. The worktree contains a transport-boundary change that now stops successful-but-unaccounted responses and failed settlements. All 26 runner tests pass locally; exact-SHA CI and redeployment of that runner change are still pending.

## Continue in this order

1. Commit and push the transport settlement hardening, retry/follow-up tests, and documentation. Wait for the exact-SHA GitHub Actions run and fix any failures.
2. Verify the resulting Render deployment uses that same source revision. Recheck health and unauthenticated internal denial; do not send inference. The production Vercel frontend is already on `b7a1bf8`; the Worker source is unchanged from its latest deployment.
3. Close the remaining local D1 concurrency and recovery tests: queue duplicate delivery, lease/fence ownership, pause/revoke/cancel, unknown outcome, restart and replay boundaries. Add property-based and adversarial authorization cases.
4. Integrate the authenticated hosted planning and fixture execution path where it can be tested without provider traffic. The current hosted runner verification only establishes health and 401 denial for an unauthenticated plan call.
5. Continue forecast/profile evidence, optimizer counterfactuals and rolling-window/DST cases; then demand contract consent, expiry/revision/withdrawal, deduplication, aggregation suppression, privacy attacks and operator views.
6. Complete authentication/RBAC. Current `workspace_id='owner'` is single-tenant and must not be presented as cross-tenant security.
7. Finish runbooks, checksummed evidence, reproducible demo artifacts, Building Blocks Tested/What We Learned, and submission materials after verifying the official event destination.
8. Re-evaluate live inference only if the authoritative grant ledger and provider entitlement safely bound a meaningful workflow despite four unknown requests. Otherwise leave the remaining grant untouched. Gemma4 remains conditional; paid OpenAI remains disabled.

## Hard constraints

- The one cumulative Cortensor grant is 30 attempts / 50,000 tokens. Latest verified D1 ledger: 5 attempts, 46,122 reserved, 42,142 accounted, 4 unknown, 0 active. Unknown outcomes are not provider-reported consumption. Do not make another live request when its full worst-case cost cannot be bounded safely.
- Cloudflare free Cron is blocked by five account-wide triggers already in use. Do not alter unrelated triggers, upgrade, or send artificial keep-alive traffic. Continue all work not requiring Cron.
- Use fixtures for unsafe failures. The public showcase cannot invoke private inference.

This file is a continuation pointer, not a release declaration.
