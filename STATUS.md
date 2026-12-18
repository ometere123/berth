# BERTH status — 2026-12-18 17:24 UTC

**Verdict: incomplete.** The live OpenMinion workload, one bounded scheduled occurrence, signed receipt, self-service registration, and hosted owner session lifecycle are verified. The original 88-row matrix still has substantial open work; this is not a completion claim.

## Current release

- Repository `ometere123/berth`, branch `work`, latest pushed checkpoint `e3377071f6051b7d0169698350ef0fe8d4d70f99`. Exact GitHub Actions run #67 passed on that commit. Run #66 failed because M1.11 evidence_ref included prose interpreted as a path; the correction is included in e337707.
- Latest completed green exact-commit GitHub Actions [run #67](https://github.com/ometere123/berth/actions/runs/50347583324) passed on `e337707`; all workflow steps succeeded. The detailed test-count baseline from run #65 on `a9437e1` remains separately recorded below and is not attributed to run #67. Exact run #66 on `1c4d9d5` failed at `test_evidence_manifest.py` due to the M1.11 evidence-reference formatting; the path-only correction passed in exact run #67.
- Vercel production remains READY at [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app), deployment `dpl_Fze4LtbwuQbxqhYtC4HAfKNqQY1L` from source `a9437e1`; the [public showcase](https://berth-console-eight.vercel.app/showcase) remains credential-free and synthetic. Checkpoints `1c4d9d5` and `e337707` were skipped by Vercel Ignored Build Step. The prior READY frontend remains unchanged. See [`vercel-ignored-checkpoint-e337707-20261218.json`](evidence/hosted/vercel-ignored-checkpoint-e337707-20261218.json).
- Cloudflare Worker code version `00119408-9591-422e-be7a-e93e68f6f6d0` is from `a9437e1`. The production session migration is deployed. Following the owner-authorized credential rotation, secret-only deployment `5d28817f-b27c-4506-a710-9c984391cd82` / version `8af7aa2f-9ff1-4005-94cc-9b23cfb8b8de` serves 100%. D1, queues, dead-letter queue, and the existing `* * * * *` Cron remain bound.
- Render remains on the previously verified runner deployment `dep-dciilvcs728c738a33b0` from `d64c91a`; the runner did not change in this release. No keep-alive traffic is used.

## Verified production workflows

- Job `5740470a-687d-41fd-9d9e-42e2119f45e8`, schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c`: OpenMinion 0.1.27 → Cortensor `oss-20b`, registered `lookup_berth_reference` tool, typed result, and four workload predicates passed. One request settled 1,070 tokens at 184.781 seconds. The signed receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` independently verifies. The one-use schedule disabled after its occurrence. This is historical live execution evidence; no new inference was required or started for this release.
- Profile `c3814908-0636-488a-bbbc-d82ea3080550` has three complete outcomes (two app successes, one app failure) and remains provisional. Estimates are not a stable reliability guarantee.
- Hosted owner login, protected session lookup, refresh, renewed session lookup, and logout passed through the normal Vercel BFF. D1 retains two revoked session rows and zero active rows. The anonymous session endpoint returns HTTP 200 with `data: null` after logout. See [hosted session evidence](evidence/hosted/session-lifecycle-0023-20261218.json).
- Migration `0023_revocable_sessions.sql` was additive and directly verified in production D1. There is no production `d1_migrations` ledger table, so no migration-history row is claimed. See [migration/deployment evidence](evidence/hosted/d1-migration-0023-worker-deployment-20261218.json).
- A previously recorded 2:18.640 captioned walkthrough is available at [MP4](evidence/hosted/berth-hackathon5-demo-20261218.mp4) with [captions](evidence/hosted/berth-hackathon5-demo-20261218.vtt), [thumbnail](evidence/hosted/berth-hackathon5-demo-thumbnail-20261218.png), and [provenance](evidence/hosted/berth-hackathon5-demo-20261218.json). It depicts the public application and saved evidence alongside synthetic scenarios; it is not a fresh private run.

## Authentication secret handling

The owner-authorized rotation updated only the Cloudflare `ADMIN_PASSWORD` Worker secret. Its replacement is retained in Vercel as encrypted, development-only `BERTH_OWNER_RECOVERY_PASSWORD`; it is not read by BERTH application code, not exposed to production frontend bundles, and its value is absent from the repository and evidence. The task runtime's injected `ADMIN_PASSWORD` was not rewritten; future Codex verification should retrieve the encrypted recovery value through the authenticated Vercel connection. An early scripted login probe retained a terminal line ending and one probe received empty input after its pipe closed. Those rejected probes did not establish that the prior secret was wrong; the rotation was nevertheless performed under the explicit owner authorization, and the replacement then passed login/refresh/logout. See [hosted authentication evidence](evidence/hosted/session-lifecycle-0023-20261218.json).

## Owner grant and unresolved exposure

The production D1 ledger remains at 14 cumulative attempts, 5,746 provider-reported tokens, and 70,628 tokens held in unresolved reservations. Conservative accounting is 76,374 of the authorized 100,000-token ceiling, leaving nominal internal headroom of 16 attempts / 23,626 tokens. The provider's current rolling quota is **UNKNOWN**. Five owner jobs remain `UNKNOWN_OUTCOME`; there are no enabled owner schedules. No hold was released, no new schedule was created, and no new provider attempt was sent for this release. Portal aggregate values are not assigned to individual attempts.

## Acceptance and limitations

- The original matrix now records **41 PASS, 31 IN_PROGRESS, 15 NOT_RUN, 1 BLOCKED**. M1.11 is backed by local synthetic canary tests for export/log/evidence redaction, with no provider calls; details and limitations are in [`privacy-redaction-canary-20261218.json`](evidence/local/privacy-redaction-canary-20261218.json). M5.01 still needs broader role-administration adversarial verification; M6.02 still lacks a post-migration scheduled dispatch. The complete row-by-row status is in [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv).
- Hosted independent-tenant BYOK inference, queue redelivery under production load, production cancellation, a D1 restore, and a hosted contract cohort remain unverified. The independent organization aggregation floor is not satisfied by self-created workspaces.
- Current Cortensor rolling quota is unknown; the owner snapshot is historical. Gemma4 remains conditional on team coordination. qwen has not been compared in a live BERTH run. Paid OpenAI is disabled. No official event submission is claimed.
- No fresh live inference was needed for these release checks, so the demo uses previously recorded evidence and is clearly labeled as such.

Evidence checksums are in [`evidence/evidence-manifest.json`](evidence/evidence-manifest.json). See [`RELEASE.md`](RELEASE.md), [`docs/SUBMISSION.md`](docs/SUBMISSION.md), and [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md) for submission status and reproduction details.
