# Workspace authentication and tenant isolation

BERTH retains the account-owner password, existing workspace access keys,
signed sessions, invitations, role changes, and membership
revocation. Self-service registration adds an independent workspace owner
identity without granting platform-owner permissions.

## Self-service registration and credential recovery

`POST /api/v1/auth/register` accepts `{"workspace_label":"..."}` only. It
requires the exact configured `Origin`, JSON content type, and a 16–128
character `Idempotency-Key`. The response creates the workspace, owner
membership, and standard secure session/CSRF cookies. It discloses a random
`berth_mem_…` access key and `berth_recover_…` recovery code once. Store both
securely outside the browser. The browser must not save either in localStorage.

If the first response is lost, a retry from the same client address with the
same idempotency key can receive the *same* pending secrets while the owner
has not confirmed them and the short disclosure window remains open. BERTH
stores only an AES-GCM encrypted, workspace- and idempotency-bound pending
response; confirmation erases that ciphertext. A retry after confirmation,
expiry, or identity rotation returns no credential. Reusing a registration
key never creates a second workspace.

After securely saving both codes, call
`POST /api/v1/auth/credential/confirm` with `{"confirmed":true}`, the exact
`Origin`, and `X-BERTH-CSRF` matching the `berth_csrf` cookie. To replace a
forgotten or exposed access key while signed in, call
`POST /api/v1/auth/credential/rotate` with the same origin and CSRF checks.
Rotation returns a new one-time access key and preserves the existing recovery
code (`recovery_code_status: "UNCHANGED"`) so a lost response does not also
destroy the recovery path. It invalidates prior sessions, disables execution,
and requires access-key confirmation and fresh execution consent. Store the
new key before confirming it; the old key becomes invalid immediately.

If the owner is signed out and cannot sign in with the access key, use
`POST /api/v1/auth/recover` with `{"workspace_id":"…","recovery_code":"…"}`,
an exact `Origin`, JSON content type, and `Idempotency-Key`. The code is stored
only as a keyed HMAC scoped to its workspace and membership and is consumed
once. Recovery rotates both credentials and the session version, stops
schedules, fences active jobs, disables the workspace budget, revokes pending
plans and prior consent, and creates a new session. The same recovery
idempotency key and source address can retrieve the same AES-GCM encrypted
pending response for up to seven days if the response was lost. Confirmation
erases that pending response. If both the access key and recovery code are
lost after sign-out, BERTH cannot recover either from its one-way digests; the
workspace owner must create a new workspace and can no longer access the
unrecoverable workspace without a separately authorized account-level
recovery process. BERTH has no hidden authentication bypass.

All authenticated state-changing requests require exact `Origin` and
`X-BERTH-CSRF`. Current sessions have an eight-hour idle expiry and a
24-hour absolute lifetime. `POST /api/v1/auth/refresh` requires the current
valid signed session plus origin and CSRF checks; it does not revive an
expired or revoked session. The console renews an active session before its
idle expiry. Logout revokes all registered session tokens in that sign-in
family server-side. Cookies are Secure, HttpOnly, SameSite=Lax, and never
expose the session value to JavaScript. Legacy signed cookies issued before
the session registry migration remain accepted only through their original
expiry; refreshing or logging out writes a keyed-by-digest revocation marker,
so the presented legacy token is denied on its next request. New logins and
renewals use the registered, revocable format. Session-version changes,
credential recovery, membership revocation, workspace disablement, and
session-family logout take effect on the next request.

## BYOK execution and budgets

A new workspace starts with zero request and token caps, execution disabled,
and provider entitlement/quota `UNKNOWN`. It never inherits the account
owner's provider key, owner verification grant, or historical usage.

`POST /api/v1/workspaces/{workspace_id}/credentials/cortensor` verifies
workspace-scoped model discovery and stores the credential as tenant-bound
AES-GCM ciphertext. The raw key is never returned, included in a job payload,
written to evidence, or sent to the browser. The owner key is rejected, as is
a provider credential fingerprint already assigned to another workspace.
Successful credential setup means only that the key can list eligible models;
it does not establish plan, provider account identity, remaining quota, or
guaranteed capacity. The credential may be configured while execution remains
disabled.

The owner can set workspace request/token caps, at most 30 requests and
100,000 conservatively accounted tokens. Enabling execution additionally
requires a verified workspace credential, a user-reported Free plan, a
separate provider-billing-risk acknowledgment, explicit usage consent, a
positive per-workspace cap, and the workspace-scoped runner. Responses
distinguish `USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED` plan status from
provider quota `UNKNOWN`. Provider model discovery is not entitlement or quota
evidence. D1 reservation triggers and the runner enforce the workspace budget
on each outbound inference; there is no fallback to the account-owner key or
OpenAI.

The provider credential's configured/enabled state is not the same as the
workspace execution-enabled state. Credential revocation erases its
ciphertext and fingerprint and disables the budget. Budget changes do not
alter provider-side quota or reserve capacity with Cortensor.

Registration attempts are limited by D1 triggers to 10 per source address per
hour and 100 across the deployment per hour. Self-service workspaces do not
count toward the operator independent-organization threshold, even when
multiple workspaces have distinct owner identities. Demand sharing remains
opt-in and subject to privacy suppression.

## Verification status

Run `python scripts/test_local_workspace_isolation.py` and
`node --experimental-strip-types --test apps/control-plane/tests/auth_session.test.mjs` to exercise
registration, CSRF, recovery, BYOK fixture, budget, tenant isolation, session
refresh, absolute expiry, and server-side logout revocation against disposable
Worker/D1 fixtures. The provider fixture is synthetic, makes zero Cortensor
requests, and cannot establish a live external tenant result. See
`evidence/local/workspace-isolation-fixture-20261218.json` for the latest
sanitized result and `evidence/local/session-lifecycle-0023-20261218.json`
for the session lifecycle results. Migration `0023_revocable_sessions.sql`
is applied in production. Hosted owner login, session lookup, refresh, renewed
session lookup, and logout were verified through the same-origin Vercel BFF;
two issued session records were revoked and none remain active. After logout,
the anonymous session endpoint returns HTTP 200 with `data: null`. See
`evidence/hosted/session-lifecycle-0023-20261218.json` and
`evidence/hosted/d1-migration-0023-worker-deployment-20261218.json`. These
checks establish the owner session lifecycle, not production verification of
every workspace role or provider-key revocation path.

The owner recovery password is retained as the encrypted, development-only
Vercel environment variable `BERTH_OWNER_RECOVERY_PASSWORD`. It is not wired
into application code or client bundles. Future authorized Codex sessions
should retrieve it using the connected Vercel environment-variable tool;
the task runtime's injected `ADMIN_PASSWORD` was not updated by this release.
The secret value is deliberately absent from repository files and evidence.
