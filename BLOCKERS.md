# Blockers and external dependencies

Continue all engineering and deployments within the authorized free-tier boundary. Dedicated GitHub, Cloudflare, Render, and Vercel project connections are active; source deployments and public read-only checks have been completed. The complete product is not yet built or verified.

| Dependency | Status | Handling |
|---|---|---|
| Cloudflare Cron capacity | The account had five Cron triggers; one owner-authorized `*/15 * * * *` staging maintenance trigger was removed from `turnspike-gateway-staging`. | The slot is available. BERTH's `* * * * *` trigger is configured in source but not deployed/verified yet. Configure and verify the live schedule and a D1 tick. Restore the staging trigger with `PUT /accounts/{account_id}/workers/scripts/turnspike-gateway-staging/schedules` body `[ { "cron": "*/15 * * * *" } ]`. Staging reconciliation and retention purge are manual until restored; production triggers were preserved. |
| Cortensor live-workflow budget | Production D1 now records the original immutable 30 / 50,000 grant plus the owner's immutable 0-request / 50,000-token extension. Five attempts, 46,122 reserved, 42,142 conservatively accounted, four `UNKNOWN`, zero active. | Preserve all four unknown holds. Do not issue live inference until current Free Plan entitlement, credential association and provider headroom are verified. See `evidence/hosted/grant-extension-20261216.json`. |
| Gemma4 coordination | Required hackathon team coordination is not documented. | Do not send Gemma4 inference. |
| Paid OpenAI inference | No spending authorization. | Keep paid fallback fully disabled; use controlled fixtures. |
| Vercel free-tier eligibility | Deployment is live, but the connected account's current plan/eligible quota has not been independently confirmed. | Do not claim hosting-term verification until the account plan is confirmed via an authorized account view. No paid spend or upgrade was made. |
| Runtime model configuration | The selected cloud environment reports `CORTENSOR_MODEL=gemma4`, while this grant permits only `oss-20b` or `qwen`. | The request path explicitly sets and enforces the eligible model. Keep Gemma4 blocked and never use the environment default; update or remove the unused conflicting setting after verifying deployment config. |
| Official submission destination | The official hackathon repository, current submission instructions, and PR destination have not been verified. | Search event sources and instructions before opening a submission PR or claiming submission. |

No user action is required for ordinary engineering. If a future step truly requires new authorization, additional spending, unavailable account permissions, or account-level Cron capacity, document the exact blocker and continue other workstreams.
