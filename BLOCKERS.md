# Remaining external or conditional gates

BERTH remains **incomplete**. The core live scheduled workflow is verified, and the latest production schedule is disabled with no in-flight work. The following gates remain honestly unresolved while independent engineering continues.

| Gate | State | Evidence and next condition |
|---|---|---|
| Gemma4 live testing (M0.06) | BLOCKED / conditional | The model is not required for the core product. No documented Hackathon #5 team coordination authorizes it. Keep it disabled unless that coordination is recorded. |
| Current Cortensor provider quota | UNKNOWN | The Free Plan Portal snapshot and request log are owner-observed from 2026-12-16, not current API telemetry. Preserve request-counter provenance and do not claim current provider headroom. The project’s own D1 grant remains separately enforced. |
| Production self-service rollout | IN PROGRESS | Migration `0021_self_service_onboarding.sql` and Worker/UI code pass isolated tests, but the migration and deployment are not yet released. Complete after clean regressions and final commit CI; then verify registration through production and disable test tenants. |
| Official hackathon submission destination/authorization | UNVERIFIED | `docs/SUBMISSION.md` is a prepared draft. Do not claim submission until the official destination, current requirements and authorized upload mechanism are verified. Earlier discovery was inconclusive. |
| Full narrated live-workflow video | NOT VERIFIED | The included 88-second captioned MP4 shows the public synthetic showcase only. It is supplemental footage, not a live private workflow recording. Keep this distinction visible; a recording tool or final capture session is still required for a full narrated demonstration. |

These conditions do not block keyless workflows, local adversarial checks, production deployment verification, or other documentation. Paid OpenAI remains disabled. No paid infrastructure or service upgrade is authorized. No further Cortensor request is planned for final verification; the owner grant and all unresolved attempt reservations remain unchanged.
