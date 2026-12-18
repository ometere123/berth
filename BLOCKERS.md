# Remaining external or conditional gates

BERTH remains **incomplete**. The core live scheduled workflow is verified, and the latest production schedule is disabled with no in-flight work. The following gates remain honestly unresolved while independent engineering continues.

| Gate | State | Evidence and next condition |
|---|---|---|
| Gemma4 live testing (M0.06) | BLOCKED / conditional | The model is not required for the core product. No documented Hackathon #5 team coordination authorizes it. Keep it disabled unless that coordination is recorded. |
| Current Cortensor provider quota | UNKNOWN | The Free Plan Portal snapshot and request log are owner-observed from 2026-12-16, not current API telemetry. Preserve request-counter provenance and do not claim current provider headroom. The project’s own D1 grant remains separately enforced. |
| Self-service registration in production | VERIFIED, no-provider only | Migration 0021 and Worker/UI are deployed; registration was exercised through the production BFF → Worker → D1 path with zero allowance, no credential, no provider calls, and no owner-grant change. Evidence: [`self-service-onboarding-20261218`](evidence/hosted/self-service-onboarding-20261218.json). This does not verify a distinct developer's real BYOK key or tenant inference. |
| Full workspace security/recovery gate | IN PROGRESS | Full RBAC/IDOR by resource, session expiry/refresh, and production queue/runner fault recovery remain open in `ACCEPTANCE_MATRIX.csv`. Do not treat the registration smoke as full security verification. |
| Independent tenant BYOK inference | UNVERIFIED | No separate Cortensor tenant key was used. Provider entitlement and current quota remain `UNKNOWN`; onboarding explicitly starts execution disabled. Local fixtures verify encryption and budget isolation only. |
| Official hackathon submission destination/authorization | UNVERIFIED | `docs/SUBMISSION.md` is a prepared draft. Do not claim submission until the official destination, current requirements and authorized upload mechanism are verified. Earlier discovery was inconclusive. |

These conditions do not block keyless workflows, local adversarial checks, production deployment verification, or other documentation. Paid OpenAI remains disabled. No paid infrastructure or service upgrade is authorized. No further Cortensor request is planned for final verification; the owner grant and all unresolved attempt reservations remain unchanged.
