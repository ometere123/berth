# Operations runbook

## Routine health check

1. Open the private BERTH console and authenticate.
2. Refresh usage and provider snapshot age. A stale Portal snapshot must remain visibly stale; it must not be treated as current remaining provider quota.
3. Open Operations and check the Worker health endpoint and the authenticated runner health check. A cold Render response can be `UNKNOWN_COLD_START_OR_NETWORK`; retry the health check, not an inference request.
4. Check D1 job states, outstanding reservations, unknown outcomes, queue lag, and the most recent scheduler events. BERTH's one-minute Cron tick scans due schedules, recovers expired leases, and re-enqueues bounded pending work. Delayed Queue events remain the normal dispatch path; Cron is the recovery path.

### Cloudflare Cron slot change

On 2026-12-16 the owner authorized freeing one account-wide Cron slot from the least disruptive listed candidate. I removed only the `*/15 * * * *` trigger from `turnspike-gateway-staging`; the Worker, deployments, bindings, secrets, queues, databases and source repository were not changed. Its deployed `scheduled` handler runs ledger reconciliation and retention purging, so staging reconciliation and cleanup are now manual until restored. Production `turnspike-gateway` and `mercery-api` triggers remain intact. The removed schedule is reversible: call `PUT /accounts/{account_id}/workers/scripts/turnspike-gateway-staging/schedules` with `[ { "cron": "*/15 * * * *" } ]`.

The BERTH Worker is configured with `* * * * *`; a real `cron_tick` at 2026-12-16 09:49:05 UTC was read from D1. This verifies a scheduled invocation wrote a control event, not that a scheduled workload executed. No keep-alive requests are used.
5. Verify the D1 grant ledger against the cumulative owner authorization before initiating additional tests.

## When inference is denied

- **Grant limit:** do not retry or create a fresh deployment/session to reset the limit. Resolve existing unknown reservations first.
- **Provider authentication/permission:** stop live requests. Never echo credentials into logs or screenshots. Confirm the configured account and model out of band.
- **Provider 429:** record the actual response and any documented recovery metadata, keep the failure distinct from successful token analytics, and project recovery only from observed rolling-window evidence. Do not invent headers or fixed reset timestamps.
- **Runner timeout:** leave the D1 job as unknown and retain reservation. Do not blindly retry; use provider logs or account evidence to reconcile if available.
- **Runner unavailable/cold start:** check `/healthz` through the authenticated Worker endpoint. No keep-alive requests are permitted.

## Deployment and recovery

### Job cancellation and credential revocation

Workspace owners can request cancellation with `POST /api/v1/jobs/{job_id}/cancel` and `{ "confirmed": true }`. This is an application-side stop, not a provider cancellation request. The D1 transaction fences the job and selects its outcome against the attempt ledger: with no authorized attempt row, the job becomes `CANCELED` and later transport reservations are rejected; if an attempt exists, the job becomes `UNKNOWN_OUTCOME`, any unsettled reservation stays held, and late runner callbacks cannot overwrite the fenced state. Repeating a cancellation is idempotent. Inspect `attempts_recorded`, `unsettled_reservations`, and `remote_outcome`; `NOT_SENT`, `UNKNOWN`, and `SETTLED` have distinct meanings. `remote_cancel_confirmed` remains false because BERTH does not have a verified Cortensor request-cancellation API. If a provider request ID is available, use the exact Portal-detail reconciliation process below; otherwise preserve the hold.

Revoking a workspace Cortensor credential erases its encrypted material, disables its workspace budget, stops future schedules and queue events, cancels queued work, fences running work into `UNKNOWN_OUTCOME`, and revokes approved plans. A running provider request may continue remotely. The UI and API must not claim that remote execution was stopped or release its uncertainty hold. Local regression evidence for the transaction, race, fence, and confirmation behavior is [`../evidence/local/cancel-revoke-regression-20261218.json`](../evidence/local/cancel-revoke-regression-20261218.json); hosted cancellation has not been independently exercised.

- Worker source/config: `apps/control-plane/src/index.ts`, migrations, and `wrangler.toml`.
- D1 is authoritative; apply only forward, additive migrations after checking existing schema and recording the migration result. The local SQLite regression `tests/test_migrations.py::test_pre_0022_backup_restore_preserves_unknown_hold_and_migrates_forward` verifies a disposable fixture backup/restore, preservation of an unresolved token hold, and forward application of migration 0022. It does **not** verify Cloudflare D1 point-in-time restore, production rollback, or recovery of hosted records; take and verify a provider-managed recovery point in a non-production environment before any destructive or non-additive migration. No production restore has been performed.
- Queue consumer batch size is one. The Worker has an observed one-minute Cron trigger. Verify due-job dispatch and lease recovery independently before relying on recurring workloads. Avoid paid Cron workarounds and manual duplicate queue insertion.
- Model-backed workflows are asynchronous: `POST /api/v1/workflows/{pack}` returns `202` and a durable job ID. Poll `GET /api/v1/jobs/{id}` for the terminal state. The current source bounds a provider request at 240 seconds, an OpenMinion turn at 390 seconds, the Worker-to-runner request at 420 seconds, and the D1 execution lease at eight minutes. The authenticated Operations health check surfaces the timeout policy reported by the deployed runner; until that response confirms a matching revision, treat the deployed value as unknown and do not infer it from source alone. If a call is canceled or a lease expires after entering RUNNING, reconcile it as unknown and retain all associated reservations.
- Every SDK request must reserve through the D1 transport boundary before dispatch. LLMCTL HTTP retries remain disabled. A known upstream failure may be followed by another SDK completion only when settlement was acknowledged and the new completion obtains a distinct D1 reservation. Unknown outcomes, missing usage, or lost settlement acknowledgment must not be replayed automatically.
- Evidence-backed schedule approval is tied to a verified plan hash, profile version, workload revision and the current grant ledger. An active schedule allows one occurrence, then pauses. A changed ledger, revised workload, changed profile, expired approval or exhausted run allowance pauses dispatch before new inference. The legacy exploratory planner cannot authorize a schedule. Operators must create a new measured profile and approved plan for additional occurrences; this is deliberately bounded under the cumulative verification grant.
- Portal reconciliation is available only for an unknown attempt with a captured provider request ID. In the private Evidence view, compare the full ID and model with the authenticated Portal detail; record the displayed result, latency, observation time, and total tokens only when Portal provides a numeric value. The endpoint and D1 trigger require an exact request ID/model match, and a second matching submission is idempotent while a conflicting submission is rejected. BERTH signs the owner attestation, not a provider statement. The workflow and attempt remain `UNKNOWN`; numeric tokens only replace the matching conservative token hold. If the request ID is missing or Portal only has aggregate counters, leave the reservation untouched. Never estimate a failed request's tokens or infer identity from matching aggregate counts.
- The source-level 240-second provider bound exceeds the four owner-observed successful Portal latencies (17.1s–81.8s) with bounded margin. The last independently confirmed Render revision used the prior 120-second bound; check the deployed runner policy before a live test. The observations are a small owner-provided sample and do not establish a tail-latency percentile or explain the separate failed request. Keep the 390-second OpenMinion turn, 420-second Worker-to-runner request, and eight-minute lease ordered above the active provider bound. A provider completion observed in Portal does not establish that the parent OpenMinion workflow produced a valid typed output.
- Render filesystem is ephemeral; do not use it as a system of record. Deploy from the `work` branch using the repository's Python 3.12.14 pin, `apps/runner/requirements.lock`, and the native Python start command.
- Vercel builds from `apps/web`. The BFF is the only browser route to the Worker.
- Resource deployment and status evidence should record project/service IDs, deployment IDs, source commit, and exact health response.

## Incident handling

Pause schedules before changing workload/runtime policy. Keep the existing D1 grant and unknown reservations. Preserve safe request IDs and hashes, never raw provider credentials. Document failure mode and time, owner-observed provider state, actual D1 rows, and each recovery action. Restarting or redeploying must not reset the global attempt or token cap.
