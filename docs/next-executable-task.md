# Next executable work

Continue from the deployed async timeout revision and preserve the live D1 ledger.

## Immediate sequence

1. The timeout mismatch fix, exact-ID reconciliation, deterministic workload criteria, profile semantics, resource-specific planner bounds, and synthetic benchmark are recorded. Migrations 0016 and 0017 have been applied to production D1. Commit the current plan-bound scheduling and showcase changes, deploy the exact Worker and Vercel revisions, and verify their exact-head CI. The most recent already-green exact-head run before these changes is #49950231009 for `4a450a4e5c99be65b3b62af5a03d9ddea5819672`.
2. Continue the incomplete matrix rows that do not require private owner authentication: durable schedule recovery, consented demand aggregation across distinct workspaces, measured-profile-to-forecast integration, tenant authorization tests, public UI accessibility/browser review, full OpenMinion building-block coverage, and submission documentation.
3. For actual production inference, use the approved authenticated workspace session to create a useful workload, execute it through the deployed OpenMinion runner and Cortensor, poll the durable job, then verify D1 attempt settlement, typed output, measured workload profile, forecast, deterministic plan and signed receipt. Provider log successes alone do not satisfy this step.
4. Reconcile each remaining acceptance row against runnable evidence. Current matrix count is 9 PASS / 33 IN_PROGRESS / 45 NOT_RUN / 1 BLOCKED; move rows only when their exact tests and artifacts verify the criterion.

The authentication dependency only gates private production actions. Keep advancing all local tests, public UI work, integrations, documentation, and evidence that do not require an owner session.

## Durable boundaries

- The cumulative free Cortensor grant is at most 30 requests / 100,000 conservatively accounted tokens across all sessions and deployments. Four historical unknown attempts continue to hold 42,026 tokens. Never release or rewrite them based on Portal aggregate totals.
- Use `oss-20b` as primary and `qwen` only as an eligible alternative. Do not use Gemma4 without coordination. Keep paid OpenAI and paid infrastructure disabled.
- Provider calls are bounded at 120 seconds; the OpenMinion turn at 300 seconds; the Worker-to-runner request at 420 seconds; and the D1 queue lease at eight minutes. The 120-second provider bound exceeds the owner-observed successful latencies (17.1–81.8 seconds) with a bounded margin; the five Portal requests include one failure whose cause is unknown. Workflows return 202 and are monitored by D1-backed job state. Unknown outcomes are not blindly replayed or released from grant accounting based on aggregate Portal usage.
- Cloudflare Cron slot removal was limited to the previously authorized `turnspike-gateway-staging` schedule. Do not change other Workers or add keep-alive traffic. Restoration details are in the operations runbook.
- Track actual evidence and exact release revisions in `STATUS.md`, `ACCEPTANCE_MATRIX.csv`, and `docs/implementation-evidence.md`. Do not mark implementation as PASS without demonstrated verification.
