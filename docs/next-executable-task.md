# Next executable work

The latest committed source is `14d5015ff63415bbd0bfea09884ce219e01db6a2`. CI run #16 passed on that exact SHA. The public production browser, BFF anonymous gate, Cloudflare Worker health, D1 schema, and Render health/anonymous denial were independently checked and recorded. This is a partial hosted vertical; authenticated private production execution, actual model inference, queue recurrence, and recovery are not yet verified.

## Continue in this order

1. Refresh the production-source deployment evidence. Redeploy the unchanged Worker and Render source against the current release commit after the documentation/evidence commit, verify Vercel/Worker/runner status, and rerun safe hosted health, anonymous-denial, D1-ledger, and migration checks. Do not send inference.
2. Close the transport/recovery tests without provider calls: test D1 reservation/settlement races and idempotency against local D1; verify retry classification, timeout, cancellation, settlement loss, queue duplicate delivery, lease fencing, pause/revoke, unknown-outcome recovery, and redaction. Add property-based and authorization cases; keep unsupported cases explicitly open.
3. Integrate the actual worker-to-runner protected planning and fixture execution path in isolated staging where it can be exercised without provider traffic. The current local vertical uses a fixture runner, and the hosted internal plan API currently only has an unauthenticated 401 check.
4. Continue workload profiles and demand forecasts from measured or declared evidence, with missing/unknown telemetry kept distinct. Complete optimizer counterfactuals, rolling-window/DST tests, contract consent/revision/withdrawal, aggregation suppression, and operator views.
5. Complete authentication/RBAC and tenant isolation. Current `workspace_id='owner'` is single-tenant; do not present this as multi-tenant authorization.
6. Produce the remaining runbooks, evidence manifest/checksums, Building Blocks Tested and What We Learned updates, demo artifacts, and submission PR only after verifying official hackathon instructions and destination.
7. Re-evaluate live inference only if a fresh authoritative D1 grant and provider entitlement allow a useful workflow's worst-case budget despite the four unknown attempts. Otherwise leave the authorized grant untouched. Gemma4 remains conditional and paid OpenAI remains disabled.

## Hard constraints

- The one cumulative grant remains 30 attempts / 50,000 tokens. Latest verified ledger: 5 attempts, 46,122 reserved, 42,142 accounted, 4 unknown, 0 active reservations. Unknown outcomes are not provider-reported consumption. Do not try another live request while the full worst-case cost cannot be bounded safely.
- Cloudflare free Cron is blocked by five account-wide triggers already in use. Do not alter unrelated triggers or upgrade. Continue independent queue testing and other modules.
- Use fixture-only tests for unsafe failure scenarios. Never call the public provider from the public showcase.

This file is a continuation pointer, not a release declaration.
