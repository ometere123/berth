# Next executable work

Continue from the deployed async timeout revision and preserve the live D1 ledger.

## Immediate sequence

1. Exact-head CI #49956309098 passed on `8ad2554f46375441e1892a5aa95ca2b74f5aac63`; Vercel is READY on that commit, Worker version `292d4cfc-f12a-4915-8c4f-75fe118dbaca` is deployed, and Render is live on `0777ab59c539ec3b104e3e2bc3f8e9e26a206c93`. The current uncommitted positive synthetic plan/schedule fixture has passed and should be committed, pushed, and checked against a new exact-head CI run. It does not alter deployed executable code.
2. Continue incomplete rows that do not require owner authentication: positive and negative schedule recovery/concurrency tests, tenant authorization, consented distinct-workspace aggregation, rolling capacity evidence, public UI/browser review, OpenMinion building blocks, and submission evidence.
3. Production live inference remains gated by an authenticated owner session unavailable to this environment. Do not create a hidden admin bypass. When available, execute one bounded `oss-20b` OpenMinion workload, then verify the durable job, per-attempt D1 settlement, typed output, actual profile, exact plan, approval, bounded scheduled run and signed receipt. The Portal's four successful requests are not proof of any completed SDK workflow.
4. Reconcile every matrix row against evidence. Current matrix count: 9 PASS / 39 IN_PROGRESS / 39 NOT_RUN / 1 BLOCKED. Keep fixture and live results distinct.

## Durable boundaries

- The cumulative free Cortensor grant is at most 30 requests / 100,000 conservatively accounted tokens across all sessions and deployments. Four historical unknown attempts continue to hold 42,026 tokens. Never release or rewrite them based on Portal aggregate totals.
- Use `oss-20b` as primary and `qwen` only as an eligible alternative. Do not use Gemma4 without coordination. Keep paid OpenAI and paid infrastructure disabled.
- Provider calls are bounded at 120 seconds; the OpenMinion turn at 300 seconds; the Worker-to-runner request at 420 seconds; and the D1 queue lease at eight minutes. The 120-second provider bound exceeds the owner-observed successful latencies (17.1–81.8 seconds) with a bounded margin; the five Portal requests include one failure whose cause is unknown. Workflows return 202 and are monitored by D1-backed job state. Unknown outcomes are not blindly replayed or released from grant accounting based on aggregate Portal usage.
- Cloudflare Cron slot removal was limited to the previously authorized `turnspike-gateway-staging` schedule. Do not change other Workers or add keep-alive traffic. Restoration details are in the operations runbook.
- Track actual evidence and exact release revisions in `STATUS.md`, `ACCEPTANCE_MATRIX.csv`, and `docs/implementation-evidence.md`. Do not mark implementation as PASS without demonstrated verification.
