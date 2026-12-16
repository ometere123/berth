# Blockers and external dependencies

The work remains incomplete. Continue all unblocked engineering and deployment work within the owner's free-tier and inference authorization.

| Dependency | Current status | Handling |
|---|---|---|
| Cortensor entitlement | Owner-observed Free Plan snapshot from 2026-12-16 around 09:32 WAT: 0/200,000 session tokens, 7,360/2,000,000 weekly tokens, request counters 0/100 and 4/1,000, and no quota-limited attempts. This is a dated snapshot, not live telemetry. | The authorized 30-attempt / 100,000-token cumulative grant remains valid. Verify D1 before each bounded run; keep the four historical unknown reservations. Portal aggregate totals do not reconcile individual request IDs. |
| OpenMinion latency | Four owner-reported successful `oss-20b` request latencies include 72.4s and 81.8s, above BERTH's prior 45s timeout; one separate request failed. | Source now uses a 120s per-request cap, 300s agent turn, 420s Worker-to-runner limit and eight-minute fenced lease. Controlled tests and local asynchronous E2E pass. Deploy and verify exact versions before live execution. The failed request cause remains unknown. |
| Cloudflare Cron account capacity | Owner authorized removing only the `*/15 * * * *` trigger from `turnspike-gateway-staging`. BERTH has a `* * * * *` trigger and one D1 `cron_tick` was observed. | Do not change other Cron triggers. Restore the staging schedule using the operation in `docs/operations-runbook.md` when authorized by the operator. No recurring workload has been verified. |
| Gemma4 coordination | Team coordination requirement remains unresolved. | Do not send Gemma4 inference. Primary model is `oss-20b`; `qwen` is eligible alternative. |
| Paid OpenAI or paid infrastructure | No spending authorization. | Keep OpenAI fallback disabled. Use only existing free-tier services. |
| Vercel free-tier eligibility | Project is deployed; account-level eligible plan/quota has not been independently verified. | Do not claim full hosting-term verification or upgrade. Continue permitted checks. |
| Official hackathon submission | Official repository, current rules and pull-request destination are not independently verified. | Research the official source and prepare materials; do not claim a submission until an authorized submission succeeds. |

## Current engineering gate

The asynchronous timeout and transport telemetry changes are still a local worktree change set. The control-plane check, web build, 43 core/control tests, 29 runner tests, four Playwright tests, and one local vertical fixture passed; two Playwright tests were skipped by configuration. Exact-commit CI and deployment of this code remain pending. No live inference was sent after these changes.

Dedicated Cloudflare, GitHub, Render and Vercel connections are available. No duplicate credentials are needed for routine work. If a later step is blocked by actual account permissions, record the failed permitted operation and its concrete response before requesting owner action.
