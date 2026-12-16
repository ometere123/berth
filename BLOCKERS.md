# Blockers and remaining release gates

BERTH is not complete. Continue engineering and verification within the authorized free-tier hosting and Cortensor inference grant.

| Dependency or gate | Current status | Handling |
|---|---|---|
| Owner authentication for production workflow | The app's `ADMIN_PASSWORD` and session-signing key exist only as Cloudflare Worker secrets. No owner browser session or auth credential is available to this execution environment. The browser automation surface also failed to initialize. | Anonymous execution was verified to return 401 before queueing. A valid owner session is required to execute or schedule a private production workload; no login attempts were made and no inference was dispatched. |
| Cortensor live SDK workflow | The owner-observed Portal log shows four successful provider requests, but these do not map to D1 attempt IDs or prove an OpenMinion workflow. The two historical SDK workflows produced no typed output and remain unknown in D1. | Use the deployed 120s provider request timeout, 300s OpenMinion turn, 420s runner deadline, and eight-minute lease. Preserve all four historical holds. Do not call BERTH complete until an authenticated production job returns validated output and receipt evidence. |
| Cortensor grant | Owner-authorized cumulative ceiling: 30 attempts / 100,000 conservative tokens. Latest D1 ledger: five attempts, 42,142 conservatively accounted tokens, four unknown holds totaling 42,026, zero active reservations. | Nominal available authorization is 25 attempts / 57,858 conservatively accounted tokens, subject to D1 and fresh entitlement evidence. Do not reset the grant or infer individual settlements from Portal aggregate totals. |
| Acceptance matrix | 9 PASS, 32 IN_PROGRESS, 46 NOT_RUN, 1 BLOCKED across the original 88 criteria. | Continue each incomplete row with implementation and evidence. Gemma4 coordination is the single explicitly blocked row; do not attempt Gemma4. |
| Cloudflare Cron capacity | The owner authorized removing only the `*/15 * * * *` trigger from `turnspike-gateway-staging`. BERTH has an active `* * * * *` trigger; D1 recorded a tick at 09:49:05 UTC. | Do not change other Cron triggers. Staging schedule restoration instructions remain in the operations runbook. No recurring BERTH workload execution has been verified. |
| Paid inference and paid infrastructure | No spending authorization. | Keep OpenAI fallback disabled and use only existing free-tier resources. |
| Vercel hosting terms | Project is deployed and responds successfully; account-level free-tier eligibility was not independently verified. | Do not claim account-level hosting-term verification or upgrade the account. |
| Official hackathon submission | Official submission repository, current rules, and PR destination are not independently verified. | Prepare materials, inspect the official requirements, and do not claim submission without an authorized successful action. |

## Latest deployed revision

At `2cfdf6c232185eaf58af2d282cb56e284ec2a852`, exact-commit GitHub Actions run #20 passed. The Cloudflare Worker, Vercel frontend, and Render runner are deployed from that revision; D1 migrations 0013 and 0014 are applied. Worker and runner health checks and the public console return 200. Evidence is in [the hosted deployment observation](evidence/hosted/async-timeout-deployment-20261216.json).

This confirms availability and configuration, not private authenticated execution, provider output quality, measured workload profiles, durable recurring workload success, or signed live receipts. The current workspace needs an owner-authenticated BERTH session before the production execution path can be exercised. Continue all non-authentication-gated work while that dependency is unavailable.
