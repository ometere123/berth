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

Workloads, jobs, profiles, plans, schedules, receipts and contracts are scoped
by authenticated workspace ID. The cumulative Cortensor verification grant is
shared across workspaces; a test identity does not create a new allowance.
Member usage views expose shared grant totals and only their own attempt
records. The owner Portal snapshot and other tenants' attempt details remain
hidden. Anonymous visitors cannot sign in without a high-entropy credential.

For an isolated hosted verification identity, run
`python scripts/provision_isolated_workspace.py` in the Cloud workspace. It
creates a private directory outside the repository with a mode-0600 access
key and a separate SQL file containing only the digest. After migration 0019,
apply the SQL using the already authenticated Cloudflare account connection.
Do not print, commit, log, or upload the access key. Sign in using the private
file, then disable the workspace or revoke the membership when verification
finishes. The provisioned workspace has source `ISOLATED_TEST`; its demand is
reported as test-origin demand and cannot be presented as customer adoption.

Operator demand aggregates require at least five opted-in, active workspaces
with five distinct founder principal IDs in the same source cohort. Duplicate
identical declarations from one workspace count once. Expired or withdrawn
contracts and disabled workspaces are excluded. This protects the threshold,
but distinct credential records alone do not establish five independent
organizations or actual provider reservations.
