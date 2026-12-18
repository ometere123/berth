# Current limitations — 2026-12-18

BERTH is not release complete. The production OpenMinion workflow, measured profile, independently verified plan, one bounded scheduled occurrence, signed receipt, and no-provider self-service onboarding are verified. The acceptance matrix still contains open engineering and proof requirements.

## Production behavior and accounting

- The latest one-run scheduled workload used OpenMinion 0.1.27 and Cortensor `oss-20b`, called the registered read-only `lookup_berth_reference` tool, passed typed-output validation and four workload predicates, and settled 1,070 provider tokens in 184.781 seconds. The signed receipt and sanitized observation are linked from [STATUS.md](../STATUS.md). The schedule disabled after its single occurrence.
- The current measured profile has only three complete outcomes: two successful application runs and one failed application run. The mean/p95 token values (1,033/1,070) and latency p50/p95 (47.079/188.338 seconds) are provisional, not a stable forecast or reliability claim. The approved schedule used an earlier profile revision.
- At the latest verified D1 accounting observation, 14 of 30 authorized owner attempts and 76,374 of 100,000 conservative tokens are accounted. This comprises 5,746 provider-confirmed tokens and 70,628 still-held reservations across seven unsettled attempts (two failed application outcomes, five unknown). Nominal internal-grant headroom is 16 attempts / 23,626 tokens. No hold has been released or allocated using aggregate Portal usage.
- Current provider rolling quota is `UNKNOWN`. The owner-observed Free Plan dashboard is dated 2026-12-16 and is historical evidence, not current telemetry. Portal token limits and rollout request counters have different provenance; request counters are not represented as enforced limits. BERTH plans are internal commitments, not provider reservations.

## Workspace onboarding and BYOK

- Self-service registration is hosted-verified through the production BFF, Worker and D1. New workspaces have zero allowance, inference disabled, no inherited owner credential or grant, and quota `UNKNOWN`. The hosted test verified login/CSRF/logout, own-workspace scope, cross-tenant budget denial, export and disable/revocation without provider calls.
- No independent developer's real Cortensor key was used. The BYOK setup and encrypted credential boundary have local fixture coverage, but external tenant credential verification and tenant inference are unverified. Model discovery cannot establish the provider plan, account identity or quota. The platform does not silently route a missing tenant key to the platform owner's key.
- The hosted registration test retained two explicitly labeled disabled test workspaces under the documented data-retention behavior. A separate unconfigured self-service record observed in D1 was left untouched; this is not evidence of adoption or independent organization count.
- Demand-contract lifecycle and privacy-floor behavior are fixture-tested. No production demand contract exists; source-side revocation after signed import has no automatic feed and requires a later signed revision or separately supplied revocation evidence.

## Reliability, security, and product scope

- Hosted fault injection for queue loss/redelivery, runner restart, lease expiry/fencing, cancellation and late completion has not been completed. Local tests do not establish production recovery behavior.
- The full set of RBAC and IDOR checks across every resource, session expiry/refresh, secret-leak canaries, rollback/restore, and negative security review remain open in the matrix.
- No live qwen comparison has been run. Gemma4 remains conditional on hackathon-team coordination. Paid OpenAI fallback is disabled; no paid inference or infrastructure is authorized.
- The public showcase is credential-free and synthetic. The 138.64-second [captioned browser recording](../evidence/hosted/berth-hackathon5-demo-20261218.mp4) shows hosted public routes and saved live evidence beside labeled synthetic scenarios. Its voiceover is locally synthesized and the capture sent no inference. It does not show a private authenticated session or a fresh run.
- No hackathon submission, upstream public issue, security report, or fix PR has been published. The official submission destination and current rules still require authoritative confirmation before any external submission.

The exact criterion state and evidence links are in [`ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv); the truthful release summary is in [`STATUS.md`](../STATUS.md). These limitations do not waive conditional or untested requirements.
