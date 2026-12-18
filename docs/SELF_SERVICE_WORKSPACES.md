# Self-service workspaces

BERTH supports private developer workspaces without an invitation or platform-owner provisioning step. A self-service workspace is isolated from the account owner's verification grant and starts with inference disabled, a zero-request/zero-token budget, and unknown provider entitlement and quota.

## Create and recover access

1. Open `/register` and choose a workspace label.
2. BERTH creates a workspace-scoped owner identity and discloses a random access key and one-time recovery code. Store them in a password manager or another secure offline location. The response is `no-store`; the browser does not persist either credential.
3. Confirm that both credentials were saved. Confirmation erases BERTH's short-lived encrypted disclosure cache. Before confirmation, a retry with the same idempotency key and client address can recover the same pending response if the original response was lost.
4. Connect a Cortensor Portal key, or continue without a provider. The key is sent only over the authenticated server connection and stored as tenant-bound AES-GCM ciphertext. It is not returned by APIs, put in job payloads, or stored in browser storage.
5. To enable inference, verify the credential's model-list access, choose workspace request and token caps, attest that the key is eligible for the free plan, separately acknowledge provider billing risk, and explicitly consent to execution. The platform enforces the workspace caps and still reports provider entitlement and live quota as `UNKNOWN` or `USER_ATTESTED_NOT_INDEPENDENTLY_VERIFIED`; listing models does not verify the account plan, account identity, or available quota. OpenAI fallback is disabled.

The owner key grants owner permissions only within its workspace. It grants no platform-owner privilege, no access to another workspace, and no access to the account owner's inference grant. Reusing the account owner's Cortensor credential is rejected. Reusing the same credential fingerprint across workspaces is rejected. A provider key is not proof that two workspaces belong to different organizations.

## Team and lifecycle controls

Workspace owners can create one-time invitations, assign a non-owner role, change roles, revoke invitations or memberships, rotate the owner key, and revoke the provider credential. Owner-key recovery consumes the one-time recovery code, invalidates older sessions, replaces both credentials, disables inference, and requires fresh consent before execution. If the recovery code is lost, BERTH cannot recover it from its hash; a workspace with no usable owner credential requires an account-level recovery process rather than a hidden bypass.

An owner can export workspace workloads, jobs, profiles, plans, schedules, receipts, contracts, and sanitized attempt accounting. The export excludes provider keys, session cookies, raw prompts/job payloads, invitation tokens, credential hashes, and other tenants' records. Workspace disablement revokes the provider credential and invitations, stops schedules, cancels queued jobs, marks running jobs as unknown, and retains existing records for audit. It does not claim that a provider-side request was canceled or that an unknown token reservation is released.

## Limits and demand sharing

Workspace budgets are independent of the owner's verification ledger. New registrations are subject to a D1-backed limit of ten attempts per source address per hour and one hundred attempts globally per hour. Each workspace may configure at most 30 requests and 100,000 conservative tokens; the budget update requires fresh explicit consent when execution is enabled. Request and token usage are counted against that workspace only. These controls do not represent a Cortensor reservation or provider-quota reading.

Self-service workspaces are excluded from the operator's independent-organization aggregation threshold. A workspace must separately opt into any demand contract sharing. Aggregation uses the existing privacy threshold and suppression rules; creating multiple workspaces does not manufacture independent demand.

## Verification and provenance

The production D1 migration `0021_self_service_onboarding.sql` was applied additively only after the authorized schedule had completed, disabled, and its receipt/accounting had been checked. The production workflow is recorded in [`d1-migration-0021-self-service-20261218.json`](../evidence/hosted/d1-migration-0021-self-service-20261218.json).

The public `/register` route was exercised through Vercel BFF → Cloudflare Worker → D1 without inference: registration required neither an invite nor platform-owner approval; the test confirmed one-time disclosure/confirmation, session/CSRF, logout/re-login, workspace-only membership, zero default budget, unknown provider quota, cross-tenant denial, export, and disable/revocation. The owner grant was unchanged. See [hosted onboarding evidence](../evidence/hosted/self-service-onboarding-20261218.json) and [browser layout evidence](../evidence/hosted/self-service-registration-browser-20261218.json).

Production registration and no-provider isolation are verified. A separate tenant's real Cortensor BYOK credential and provider execution have **not** been tested. Deterministic local fixtures cover BYOK encryption, budget isolation, rotation/revocation, registration races, and cross-tenant controls; they do not prove the external provider account, plan or quota. The dated Portal free-plan report remains owner-provided historical evidence, and present provider quota is `UNKNOWN`.
