# Current limitations — 2026-12-19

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
- The public showcase is credential-free and synthetic. The current 148-second [submission film](../apps/berth/video/out/berth-hackathon5-demo.mp4) shows fresh public-interface footage and saved historical model evidence, and labels its interactive scenario synthetic. The earlier browser recording is retained as dated historical evidence, not the current submission demo.
- The community-projects PR is prepared locally but has not been published. The project owner is handling the DoraHacks entry. A fresh page request met the event site's human-verification challenge, so the exact deadline cutoff remains unverified; see [submission status](SUBMISSION.md).

The exact criterion state and evidence links are in [`ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv); the truthful release summary is in [`STATUS.md`](../STATUS.md). These limitations do not waive conditional or untested requirements.
