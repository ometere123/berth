# Blockers and external dependencies

Continue all engineering and deployments within the authorized free-tier boundary. Dedicated GitHub, Cloudflare, Render, and Vercel project connections are active; source deployments and public read-only checks have been completed. The complete product is not yet built or verified.

| Dependency | Status | Handling |
|---|---|---|
| Cloudflare Cron capacity | Cloudflare returned error 10072: all five account-wide free Cron trigger slots are already used. | Keep BERTH Cron unconfigured. Do not remove/change unrelated triggers, upgrade, or send artificial keep-alive traffic. Continue queue-based local and hosted work that does not require Cron. |
| Cortensor live-workflow budget | The cumulative grant is 30 attempts / 50,000 tokens. The latest D1 ledger is 5 attempts, 46,122 reserved, 42,142 conservatively accounted, 4 unknown, 0 active. Another meaningful OpenMinion run cannot be safely bounded under the nominal remainder while outcomes are unknown. | No further live inference now. Do not reset the grant. Re-evaluate only after safe authoritative reconciliation; the owner has already authorized the cumulative grant. |
| Gemma4 coordination | Required hackathon team coordination is not documented. | Do not send Gemma4 inference. |
| Paid OpenAI inference | No spending authorization. | Keep paid fallback fully disabled; use controlled fixtures. |
| Vercel free-tier eligibility | Deployment is live, but the connected account's current plan/eligible quota has not been independently confirmed. | Do not claim hosting-term verification until the account plan is confirmed via an authorized account view. No paid spend or upgrade was made. |
| Official submission destination | The official hackathon repository, current submission instructions, and PR destination have not been verified. | Search event sources and instructions before opening a submission PR or claiming submission. |

No user action is required for ordinary engineering. If a future step truly requires new authorization, additional spending, unavailable account permissions, or account-level Cron capacity, document the exact blocker and continue other workstreams.
