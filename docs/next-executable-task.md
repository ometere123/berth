# Current continuation state — 2026-12-18

This document records the next executable state; it is not a completion claim.

## Verified checkpoint

- Repository `ometere123/berth`, branch `work`, last pushed commit `ac291e7e98c893bf8fcb4e1c0606f45e34032052`.
- GitHub Actions run #38 (`50196350575`) passed on that exact commit.
- Vercel production deployment `dpl_6ePmDmVbDC91CmHvDdghPxCsDkcc` is READY from `ac291e7`.
- Cloudflare Worker version 26 is deployed from `98d692581ba01aa52b5e9e2533508cdd1b2e140c`; D1 migration 0020 is verified in production.
- Render is still serving `bed13fb9af76078b7d9eff8df1be8022b53fbd12`. Its source used a 120-second provider cap. Current branch source changes that to 240 seconds and now reports the configured runtime policy from runner health. Do not claim the new bound is deployed until the response confirms it.
- Current source changes additionally expose runner policy through authenticated Worker health and Operations UI. They have passed 72 core tests, 40 runner tests, control-plane type checking, Wrangler dry run, and the Next.js production build; run the browser/evidence checks before the next push.

## Authoritative production state

Read-only D1 inspection at 2026-12-18 01:09:45 UTC found 6 owner attempts, 116 provider-reported tokens, 5 unknown attempts holding 50,616 tokens, and 50,732 conservatively accounted tokens. The cumulative grant remains 30 attempts / 100,000 tokens; nominal remaining D1 headroom is 24 attempts / 49,268 tokens. There are no active jobs or schedules. Preserve every unknown hold. The latest hosted workspace smoke passed with zero inference; all QA workspaces created by the test were disabled. See [`../evidence/hosted/workspace-isolation-20261218.json`](../evidence/hosted/workspace-isolation-20261218.json).

## Execute next

The next source push should contain the current runtime-health changes, corrected timeout descriptions, and updated evidence. Wait for exact-commit CI and Vercel/Render deployment state. If Render's automatic deploy still does not follow the `work` branch update, use the already-authorized minimal configuration deployment to set `RUNNER_CREDENTIAL_SCOPE=workspace-v1` (merge only; preserve all existing secrets and bindings), then confirm Render builds the latest branch revision. Do not submit a provider credential or enable a developer workspace without a distinct eligible free-plan key.

Once the deployed runner reports the 240-second provider timeout, refresh D1 through the authenticated owner path and confirm no active job. Then run one useful `oss-20b` workload through the normal authenticated workload API and durable Cloudflare Queue path. Each outbound SDK request must obtain a separate D1 reservation. Stop after any unknown outcome and keep its hold. A successful run requires a durable typed result, useful registered tool invocation, all user predicates passing, settled per-attempt accounting, a measured profile, and an independently verified signed receipt. Keep enough budget for one final plan-bound scheduled demonstration; do not spend the cumulative grant on exploratory retries.

After the measured profile, continue the production path through forecast, deterministic plan, independent verification, exact-hash approval, one bounded scheduled execution, automatic termination, and signed evidence. Update only the acceptance rows with evidence that satisfies their actual verification requirement. The current matrix remains 9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, 1 BLOCKED; Gemma4 is conditional.
