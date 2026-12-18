# BERTH release status — 2026-12-18 12:35 UTC

**Verdict: incomplete.** The defining model-backed workflow and one bounded plan-bound scheduled occurrence are production verified. Self-service workspace registration and isolation are now hosted-verified without inference. The 88-row release matrix still contains substantial open work; this is not a completion claim.

## Production workflow

- Schedule `b366f8f1-265e-4a1b-89b0-4077fafdf49c` was bound to verified plan `a26d4387-6369-43d9-8145-ca0d6986d8e4` and completed its single occurrence. It disabled with zero remaining runs.
- Job `5740470a-687d-41fd-9d9e-42e2119f45e8` completed through Vercel BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion 0.1.27 → Cortensor `oss-20b`. The SDK executed registered read-only tool `lookup_berth_reference`; typed output and four user acceptance predicates passed.
- The provider returned HTTP 200, 1,070 tokens and 184.781 seconds. End-to-end application time was 188.338 seconds; the 3,098-token reservation settled to 1,070 and no retry occurred. Signed receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` passes integrity and authenticity verification.
- Measured profile `c3814908-0636-488a-bbbc-d82ea3080550` contains three complete runs: two application successes and one application failure. Mean/p95 usage is 1,033/1,070 tokens; latency p50/p95 is 47.079/188.338 seconds. This is provisional small-sample evidence, not a stable reliability estimate.
- See the [sanitized execution observation](evidence/live/openminion-scheduled-occurrence-5740470a-observation.json), [receipt](evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json), [profile and plan evidence](evidence/live/production-capacity-plan-rev3-20261218.json), and [schedule binding](evidence/live/production-plan-and-schedule-rev3-20261218.json).

## Self-service workspace verification

- Production `/register` created a workspace without invitation or platform-owner approval through the actual same-origin Vercel BFF → Worker → D1 path. The test confirmed one-time credential disclosure/confirmation, session and CSRF handling, logout/re-login, own-workspace scope, export and disable/revocation.
- The new workspace started with zero request/token allowance, inference disabled, no provider credential, and provider quota `UNKNOWN`. Cross-workspace budget access returned 404. No inference was sent and the owner grant did not change. Test workspace identifiers and secrets are not published.
- Migration `0021_self_service_onboarding.sql` was applied additively after a read-only quiescence check. Historical row counts and all owner-grant accounting were preserved; no unknown hold was released. The Worker code-only deployment preserved its D1/Queue bindings and `* * * * *` Cron. Cron ticks were observed after deployment.
- Evidence: [hosted no-provider onboarding](evidence/hosted/self-service-onboarding-20261218.json), [migration and Worker deployment](evidence/hosted/d1-migration-0021-self-service-20261218.json), and [desktop/mobile browser captures](docs/screenshots/berth-self-service-production-20261218/README.md). BYOK has not been exercised with an independent tenant's real Cortensor account.

## Source, CI and deployments

- Repository `ometere123/berth`, branch `work`, source commit `b103d9e2e4f0fda213a13f543e89f0e3b44cfaa6`.
- Exact-commit GitHub Actions [run #52](https://github.com/ometere123/berth/actions/runs/50277812777), run ID `50277812777`, passed for `b103d9e2e4f0fda213a13f543e89f0e3b44cfaa6`. This included core/runner tests, dependency audits, Worker type and Node tests, Wrangler dry-run, production web build, local vertical E2E, workspace isolation and browser E2E.
- Vercel production deployment `dpl_5eD2mYqMZG83ib5td5vQWJ5UZnsR` is READY at [console](https://berth-console-eight.vercel.app) and [showcase](https://berth-console-eight.vercel.app/showcase). `/register` and `/recover` return HTTP 200.
- Cloudflare Worker `berth-control` deployment `d06cc374-f0d6-4f8a-9fba-0c67f3cf89dd`, version `fba9b4d6-3642-4d1f-bad1-d96f8f24e14b`, runs the b103 source with D1 and Queue bindings; existing Cron remains `* * * * *`.
- Render deploy `dep-dcih1jflot8c73aopps0` is live at `https://berth-runner.onrender.com/healthz` and reports source revision b103. It is free-service cold-started; no keep-alive traffic is used.
- Detailed deployment record: [hosted production verification](evidence/hosted/deployment-verification-b103d9e-20261218.json).

## Acceptance state and limitations

- The matrix retains all 88 original criteria: **34 PASS, 29 IN_PROGRESS, 24 NOT_RUN, 1 BLOCKED**. Clean-clone/CLI evidence closes M0.07, M7.07 and M8.01; the verified 2:18.640 recording closes M8.05. M3.03 is now in progress: local D1/Worker tests cover bounded fenced lease renewal, queue-to-runner fence propagation, and heartbeat lifecycle, but this additive migration and code have not yet been deployed. M7.03, M8.04 and M8.06 remain in progress because their broader security, exact-final-CI and event-requirements checks are incomplete.
- A read-only production D1 check at 12:33:31 UTC found 0 queued/leased/running jobs, 0 enabled or due schedules, 5 unknown-outcome jobs, and 0 attempts in the `RESERVED` state. A schema read at 12:35:22 UTC confirmed migration 0022 was not yet applied. This is a quiescence snapshot only; it does not reconcile exposure or release any token hold. See [pre-deployment evidence](evidence/hosted/d1-quiescence-before-lease-deploy-20261218.json).
- The latest read-only owner-grant query at 12:02 UTC confirms 14 attempts, 5,746 provider-reported tokens, 70,628 tokens in seven unsettled holds, and 76,374/100,000 conservatively accounted. Nominal internal grant headroom is 16 attempts and 23,626 tokens. The earlier 10:53 D1 snapshot attributed 20,012 tokens to two application-failed outcomes and 50,616 to five provider-unknown outcomes. No hold was released. Current provider rolling headroom is `UNKNOWN`; the Portal Free Plan evidence is historical and owner-observed.
- Self-service workspaces never inherit the owner's Cortensor key or grant. A different, unconfigured self-service record observed in D1 was left untouched; no adoption or independent-organization claim is made.
- A 138.64-second captioned browser recording is available. It shows the actual public application, saved live evidence and separately labeled synthetic scenarios; narration was locally synthesized. It does not show a fresh provider execution. The official hackathon submission route has not been independently confirmed and no submission has been made.
- Gemma4 remains conditional on team coordination. qwen has not been compared in a live BERTH workflow. Paid OpenAI fallback remains disabled. No paid infrastructure is used.

## Evidence integrity

The latest owner-grant values above come from the authenticated D1/API observation embedded in the hosted migration and onboarding evidence; they are not a live provider-quota reading. Unknown attempts remain separately attributable and are not settled by aggregate Portal counters. All published screenshots are from the public registration route and contain no credentials or private workspace data. The evidence manifest is regenerated and verified as part of the final CI gate.
