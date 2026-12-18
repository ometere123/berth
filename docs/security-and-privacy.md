# Security and privacy

## Authentication and access

The production account retains its owner workspace and login, and public `/register` creates isolated self-service workspaces without an invitation. New workspaces receive a one-time generated access credential, zero inference budget, and disabled execution. Additive membership support lets workspace owners invite members, assign operator/editor/viewer roles, revoke memberships, and disable workspaces. New Worker sessions use an eight-hour idle expiry, a 24-hour absolute lifetime, and a D1 registry so logout revokes the active session family server-side. `POST /api/v1/auth/refresh` requires a still-valid session, exact origin, and CSRF token; expired sessions must sign in again. Cookies are HttpOnly/Secure/SameSite=Lax. The Worker also uses constant-time owner-password comparison and per-IP login failure throttling. Membership sessions re-check active membership on each request. Internal runner routes require a separate bearer token. The additive session migration and renewal behavior have local Worker/D1 verification; production deployment and hosted renewal/logout replay are still pending. Older signed cookies remain valid only until their original expiry unless refresh or logout stores a digest-only revocation marker. Cross-tenant production adversarial coverage is not yet complete; test identities must not be represented as independent customers.

## Inference and spending

The Worker D1 ledger is the authoritative hard limit for the cumulative owner-authorized 30-attempt/100,000-token grant. A conservative UTF-8 serialized request-size upper bound plus output limit is reserved before every SDK inference. Each attempt is uniquely identified; retries reserve separately. Unknown outcomes hold their ceiling. The user-visible model allowlist is `oss-20b` and `qwen`. OpenAI fallback and all paid inference are disabled; Gemma4 remains unavailable pending coordination approval.

The initial grant is an owner authorization ceiling, not a provider quota. Provider request thresholds shown in Portal were recorded rollout counters and are not represented as provider-enforced limits. Only use live inference when the current D1 ledger and provider account state leave adequate headroom.

## Prompt and tool safety

Workload inputs and model output are untrusted. Agents receive a fixed reviewed corpus through a read-only local tool. No arbitrary URL fetch, user-supplied executable tool, or automatic remediation is present. Typed output is schema-validated and citation identifiers are checked. Source citations do not establish unsupported facts. Output should be reviewed before external use.

## Credentials, logs, and retention

The platform owner provider key remains in Render's secret environment. BYOK credentials are encrypted with a tenant-bound context in D1 and are decrypted only for the authorized Worker-to-runner dispatch; raw keys are not returned to the browser. Session, password, runner, and signing secrets are Cloudflare Worker secrets. Credentials are not stored in the public bundle, exported evidence, screenshots, or application logs. Direct workload prompts are not retained in the direct job record; explicitly approved recurring prompts are stored in D1 with the schedule. Result text is stored as job output and receipt evidence. Delete or withdraw a demand contract to remove it from active aggregates; historical revisions are retained for audit.

## Demand contracts

Contracts are private by default and share only aggregated demand after explicit opt-in. Workspace pseudonyms are HMAC-derived; operator aggregates require five distinct workspaces. Counts are declared demand unless the signed contract explicitly references separately collected observations. A contract is never an actual provider reservation. Contract withdrawal removes it from active operator totals.

## Known security limitations

- The owner account uses an owner password; other workspace memberships use one-time generated credentials. Enterprise SSO and self-service password recovery are not implemented. Cross-tenant production verification remains incomplete.
- Enterprise SSO is not implemented. Owner credential recovery requires the one-time recovery code; if the owner loses it, BERTH does not provide a hidden platform recovery bypass.
- Browser CSRF and origin checks protect the current same-origin console. Hosting and secret rotation must be kept current.
- OpenMinion session and memory state is local to a free-tier Render instance and may be lost on restart. D1 accounting remains durable.
- Provider usage telemetry may be absent or incomplete. Unknown usage remains reserved; no calendar-reset assumption is made.
- A signature proves artifact integrity, not independent truth or Cortensor endorsement.
- A heuristic secret-pattern scan found no candidate strings in the 289 tracked and non-ignored text files scanned, but it is not a dedicated secret scanner and excludes ignored environment files and runtime secret stores; see [scan scope and limitations](../evidence/local/secret-pattern-scan-20261218.json).
