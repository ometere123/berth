# Next executable work

Continue the current release effort without resetting or rewriting the D1 grant ledger.

## Immediate sequence

1. Regenerate and verify the evidence manifest, review the changed files, commit the asynchronous timeout and per-attempt telemetry changes, and push them to `work`.
2. Wait for GitHub Actions to finish on the exact commit; fix any failures and rerun CI.
3. Apply migration `0014_attempt_transport_telemetry.sql` to the existing BERTH D1 database, verify the additive schema, then deploy the Worker source and preserve its existing secrets, D1 binding, Queues and Cron trigger.
4. Deploy the same exact commit to the existing free Render runner and Vercel project. Verify source revision, service health, production BFF connectivity, and anonymous denial before sending inference.
5. Re-read D1's authoritative cumulative attempts and holds. Use the owner's point-in-time Free Plan/headroom observation and existing authorization only after confirming the deployed runner explicitly selects `oss-20b` and the D1 reservation boundary is live. Execute one bounded useful OpenMinion workflow, poll durable status, and preserve unknown settlement unless per-request evidence resolves it.
6. Continue all remaining work in the 88-row matrix. The release remains incomplete until every applicable criterion has evidence and all external restrictions are honestly classified.

## Durable boundaries

- The cumulative free Cortensor grant is at most 30 requests / 100,000 conservatively accounted tokens across all sessions and deployments. Four historical unknown attempts continue to hold 42,026 tokens. Never release or rewrite them based only on Portal aggregate totals.
- Use `oss-20b` as primary and `qwen` only as an eligible alternative. Do not use Gemma4 without the required coordination. Keep paid OpenAI and paid infrastructure disabled.
- Provider calls are bounded at 120 seconds; the OpenMinion turn at 300 seconds; the Worker runner request at 420 seconds; and the D1 queue lease at eight minutes. Workflows return 202 and are monitored by D1 job state. Unknown outcomes are not blindly replayed.
- Cloudflare Cron slot removal was limited to the previously authorized `turnspike-gateway-staging` schedule. Do not change other Workers or add keep-alive traffic. Restoration details are in the operations runbook.
- Track actual evidence and exact release revisions in `STATUS.md`, `ACCEPTANCE_MATRIX.csv`, and `docs/implementation-evidence.md`. Do not mark implementation as PASS without demonstrated verification.
