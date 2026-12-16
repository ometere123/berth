# Next executable work

Continue until every applicable acceptance gate has evidence. The most recent exact CI result is run #18 for `f7c99e84913b98e0c1ff39ec13aaba5703234d2a`; a newer local worktree change set contains the additive Cortensor grant extension, SDK transport retry control, Worker grant-cap response, and BERTH Cron config. It has not yet been committed or run in exact-SHA CI.

## Current verified state

- Local tests: 33 core, 27 runner; control-plane TypeScript check and Wrangler dry-run pass.
- Production D1: original 30 / 50,000 grant preserved; immutable owner-authorized extension raises tokens to 100,000 while request cap remains 30. Five attempts, 46,122 reserved, 42,142 conservatively accounted, four unknown, zero active. Do not release unknown holds.
- The `turnspike-gateway-staging` `*/15 * * * *` trigger was removed with explicit owner authorization. Production Workers were left intact. The staging trigger is reversible as described in the operations runbook.
- The authenticated Cloudflare connection is usable; Wrangler CLI has no token in this environment. The deployed BERTH Worker still needs the current source and Cron schedule.
- A read-only model-list check showed `oss-20b` and `qwen` listed. It did not verify current Free Plan usage/headroom. Do not send live inference until fresh Portal/account evidence verifies both plan and remaining capacity. The configured environment model says `gemma4`; the runner uses an explicit allowlisted model, and Gemma4 stays blocked.

## Continue in this order

1. Review and commit the current changes, regenerate and verify the evidence manifest, and push to `work`. Wait for the exact-commit Actions result; fix and rerun any failure.
2. Deploy the exact Worker source through the authenticated Cloudflare connection without changing existing secrets/bindings, verify the effective grant API and D1 ledger, then configure BERTH's one-minute Cron schedule and independently observe a real D1 `cron_tick`.
3. Deploy the exact runner source to the existing free Render service; verify deployment revision, health and internal authorization. Keep inference disabled pending fresh Portal headroom evidence.
4. Deploy the final web source to the existing Vercel project and inspect the actual private/public flows at desktop, tablet and mobile sizes. Verify all API responses are from production and keep the anonymous showcase unable to execute private inference.
5. Continue the full product gaps in the 88-row matrix: multi-workspace authentication and RBAC, meaningful acceptance predicates, measured profile/forecast integration, rolling-window planning, hosted schedule and recovery behavior, consented multi-workspace demand aggregation, adversarial security, and remaining docs/submission materials.
6. After current provider headroom is verified, run one bounded useful OpenMinion workload through the existing adapter and D1 reservation boundary. Reconcile each attempt and validate typed output before scheduling or expanding to other packs.

## Hard constraints

- The cumulative live grant is at most 30 requests / 100,000 conservative tokens. Every retry and SDK call consumes a separate attempt reservation. Preserve the five historical attempts and all four unknown holds.
- Only verified free-plan Cortensor inference using authorized `oss-20b` or `qwen` is covered. Gemma4 requires separate team coordination. Paid OpenAI fallback and paid infrastructure remain disabled.
- Cron slot removal was limited to the specifically authorized staging Worker. Do not alter other services or add keep-alive traffic.
- `STATUS.md` and `ACCEPTANCE_MATRIX.csv` are current evidence records. Keep incomplete rows incomplete; implementation alone is not PASS.
