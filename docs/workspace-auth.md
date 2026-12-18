# Workspace authentication and isolated verification

BERTH keeps the existing owner access key and signed eight-hour owner session.
Migration `0019_workspace_memberships.sql` adds workspaces and revocable
memberships without changing that credential or historical owner records.

An account owner can create a workspace through `POST /api/v1/workspaces` with
an idempotency key. The response displays a 256-bit `berth_mem_…` access key
once; D1 stores only its SHA-256 digest. A member signs in through the existing
access-key form. Every request verifies the signed session expiry and checks
the membership and workspace state in D1, so revocation and workspace disable
take effect immediately. Viewer sessions can read only. Editors can manage
workloads and consented demand; operators and workspace owners can execute
within their workspace. Portal attempt reconciliation remains restricted to
the original account owner.

Workloads, jobs, profiles, plans, schedules, credentials, receipts and
contracts are scoped by authenticated workspace ID. The account-owner
verification grant is not shared with developer workspaces. Each workspace
has an independent request/token budget that starts disabled at zero. Only the
account owner can create workspaces, raise a workspace's allocated caps, or
attest to its free-plan entitlement. A workspace owner can enable or disable
execution within its existing allocation. An eligible Cortensor credential
must be verified for that workspace before execution can be enabled. Credential material is AES-GCM encrypted with tenant-bound
associated data and is never returned to the browser. Before storage, the
Worker asks the token-protected runner whether the candidate matches the
account owner's provider key; the runner returns only an equality result and
does not log or echo either key. A keyed fingerprint is unique across tenant
credentials, so a provider account cannot be copied into multiple independent
workspace ledgers. Credential rotation disables that workspace budget until
the account owner reapproves it. Revoking a credential erases its ciphertext
and fingerprint and disables the workspace budget. The owner's Portal
snapshot and other tenants' attempt details remain hidden. Anonymous visitors
can use only public synthetic scenarios and cannot sign in or trigger
inference.

For an isolated local verification identity, run
`python scripts/test_local_workspace_isolation.py`. The fixture starts a
disposable Worker/D1 environment with random local-only secrets and verifies
two identities, invitation acceptance, cross-tenant denial, separate
budgets, oversubscription denial, credential revocation, and membership
revocation. It sends no provider calls and does not modify production D1 or
the owner's inference grant. The hosted application still requires a dedicated
production verification after migration `0020` is deployed; local fixture
evidence is not presented as hosted tenant-isolation proof.

Operator demand aggregates require at least five opted-in, active workspaces
with five distinct founder principal IDs in the same source cohort. Duplicate
identical declarations from one workspace count once. Expired or withdrawn
contracts and disabled workspaces are excluded. This protects the threshold,
but distinct credential records alone do not establish five independent
organizations or actual provider reservations.
