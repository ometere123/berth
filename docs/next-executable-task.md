# Next executable work

Continue from the deployed async timeout revision and preserve the live D1 ledger.

## Immediate sequence

1. The timeout mismatch fix, exact-request reconciliation deployment, hosted screenshots, manifest update and status references are recorded. CI run #23 verifies the application source revision `e6066f8588365464294dce293ee41b4bac26b55b`; the evidence/documentation commit still requires its own exact-head CI.
2. Continue the incomplete matrix rows that do not require private owner authentication: durable schedule execution/recovery, consented demand contracts and aggregation, workload/profile-to-forecast integration, criteria enforcement, tenant authorization tests, public UI accessibility/browser review and submission documentation.
3. For actual production inference, use the approved authenticated workspace session to create a useful workload, execute it through the deployed OpenMinion runner and Cortensor, poll the durable job, then verify D1 attempt settlement, typed output, measured workload profile, forecast, deterministic plan and signed receipt. Provider log successes alone do not satisfy this step.
4. Reconcile each remaining acceptance row against runnable evidence. Keep the current 9 PASS / 32 IN_PROGRESS / 46 NOT_RUN / 1 BLOCKED classification until new evidence demonstrates additional criteria.

The authentication dependency only gates private production actions. Keep advancing all local tests, public UI work, integrations, documentation, and evidence that do not require an owner session.

## Durable boundaries

- The cumulative free Cortensor grant is at most 30 requests / 100,000 conservatively accounted tokens across all sessions and deployments. Four historical unknown attempts continue to hold 42,026 tokens. Never release or rewrite them based on Portal aggregate totals.
- Use `oss-20b` as primary and `qwen` only as an eligible alternative. Do not use Gemma4 without coordination. Keep paid OpenAI and paid infrastructure disabled.
- Provider calls are bounded at 120 seconds; the OpenMinion turn at 300 seconds; the Worker-to-runner request at 420 seconds; and the D1 queue lease at eight minutes. The 120-second provider bound exceeds the owner-observed successful latencies (17.1–81.8 seconds) with a bounded margin; the five Portal requests include one failure whose cause is unknown. Workflows return 202 and are monitored by D1-backed job state. Unknown outcomes are not blindly replayed or released from grant accounting based on aggregate Portal usage.
- Cloudflare Cron slot removal was limited to the previously authorized `turnspike-gateway-staging` schedule. Do not change other Workers or add keep-alive traffic. Restoration details are in the operations runbook.
- Track actual evidence and exact release revisions in `STATUS.md`, `ACCEPTANCE_MATRIX.csv`, and `docs/implementation-evidence.md`. Do not mark implementation as PASS without demonstrated verification.
