# Operations runbook

## Routine health check

1. Open the private BERTH console and authenticate.
2. Refresh usage and provider snapshot age. A stale Portal snapshot must remain visibly stale; it must not be treated as current remaining provider quota.
3. Open Operations and check the Worker health endpoint and the authenticated runner health check. A cold Render response can be `UNKNOWN_COLD_START_OR_NETWORK`; retry the health check, not an inference request.
4. Check D1 job states, outstanding reservations, unknown outcomes, queue lag, and the most recent scheduler events. This Cloudflare account currently has no BERTH Cron trigger because its free plan is at the account-wide five-trigger cap; a stored recurrence will not run automatically until that capacity is available.
5. Verify the D1 grant ledger against the cumulative owner authorization before initiating additional tests.

## When inference is denied

- **Grant limit:** do not retry or create a fresh deployment/session to reset the limit. Resolve existing unknown reservations first.
- **Provider authentication/permission:** stop live requests. Never echo credentials into logs or screenshots. Confirm the configured account and model out of band.
- **Provider 429:** record the actual response and any documented recovery metadata, keep the failure distinct from successful token analytics, and project recovery only from observed rolling-window evidence. Do not invent headers or fixed reset timestamps.
- **Runner timeout:** leave the D1 job as unknown and retain reservation. Do not blindly retry; use provider logs or account evidence to reconcile if available.
- **Runner unavailable/cold start:** check `/healthz` through the authenticated Worker endpoint. No keep-alive requests are permitted.

## Deployment and recovery

- Worker source/config: `apps/control-plane/src/index.ts`, migrations, and `wrangler.toml`.
- D1 is authoritative; apply only forward, additive migrations after checking existing schema and recording the migration result. This repository does not yet implement automatic D1 backup/restore verification.
- Queue consumer batch size is one. The Worker scheduled handler scans a bounded number of due schedules per tick, but no hosted Cron trigger is configured. Do not claim or rely on automatic recurrence. The free-tier limit is documented in `BLOCKERS.md`; avoid paid Cron workarounds and manual duplicate queue insertion.
- Render filesystem is ephemeral; do not use it as a system of record. Deploy from the `work` branch using the repository's Python 3.12.14 pin, `apps/runner/requirements.lock`, and the native Python start command.
- Vercel builds from `apps/web`. The BFF is the only browser route to the Worker.
- Resource deployment and status evidence should record project/service IDs, deployment IDs, source commit, and exact health response.

## Incident handling

Pause schedules before changing workload/runtime policy. Keep the existing D1 grant and unknown reservations. Preserve safe request IDs and hashes, never raw provider credentials. Document failure mode and time, owner-observed provider state, actual D1 rows, and each recovery action. Restarting or redeploying must not reset the global attempt or token cap.
