# Security and privacy

## Authentication and access

The current deployment is an owner-only workspace, not a multi-tenant or multi-user product. The Worker uses a signed eight-hour session, HttpOnly/Secure/SameSite=Lax cookie, CSRF token, origin validation, constant-time password comparison, and per-IP login failure throttling. All private API routes require a session; all mutation routes require matching origin and CSRF headers. Internal runner routes require the separate bearer token. Do not expose these shared owner secrets to additional users.

## Inference and spending

The Worker D1 ledger is the authoritative hard limit for the cumulative owner-authorized 30-attempt/100,000-token grant. A conservative UTF-8 serialized request-size upper bound plus output limit is reserved before every SDK inference. Each attempt is uniquely identified; retries reserve separately. Unknown outcomes hold their ceiling. The user-visible model allowlist is `oss-20b` and `qwen`. OpenAI fallback and all paid inference are disabled; Gemma4 remains unavailable pending coordination approval.

The initial grant is an owner authorization ceiling, not a provider quota. Provider request thresholds shown in Portal were recorded rollout counters and are not represented as provider-enforced limits. Only use live inference when the current D1 ledger and provider account state leave adequate headroom.

## Prompt and tool safety

Workload inputs and model output are untrusted. Agents receive a fixed reviewed corpus through a read-only local tool. No arbitrary URL fetch, user-supplied executable tool, or automatic remediation is present. Typed output is schema-validated and citation identifiers are checked. Source citations do not establish unsupported facts. Output should be reviewed before external use.

## Credentials, logs, and retention

Cortensor API credentials are kept in Render's secret environment. Session, password, runner, and signing secrets are Cloudflare Worker secrets. They are not stored in the repository, browser bundle, evidence body, screenshots, or logs. Direct workload prompts are not retained in the direct job record; explicitly approved recurring prompts are stored in D1 with the schedule. Result text is stored as job output and receipt evidence. Delete or withdraw a demand contract to remove it from active aggregates; historical revisions are retained for audit.

## Demand contracts

Contracts are private by default and share only aggregated demand after explicit opt-in. Workspace pseudonyms are HMAC-derived; operator aggregates require five distinct workspaces. Counts are declared demand unless the signed contract explicitly references separately collected observations. A contract is never an actual provider reservation. Contract withdrawal removes it from active operator totals.

## Known security limitations

- There is one owner principal and a shared password, not full RBAC, multi-tenant isolation, account recovery, or enterprise SSO.
- Browser CSRF and origin checks protect the current same-origin console. Hosting and secret rotation must be kept current.
- OpenMinion session and memory state is local to a free-tier Render instance and may be lost on restart. D1 accounting remains durable.
- Provider usage telemetry may be absent or incomplete. Unknown usage remains reserved; no calendar-reset assumption is made.
- A signature proves artifact integrity, not independent truth or Cortensor endorsement.
