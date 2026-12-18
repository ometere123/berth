# BERTH release record — 2026-12-18

**Release verdict: incomplete.** The real OpenMinion workload and its one bounded scheduled occurrence are complete, signed, and independently verifiable. Production self-service registration now works without inference or platform-owner approval. Many original criteria remain in progress or unverified; see the 88-row [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv).

## Production evidence

- Live scheduled job `5740470a-687d-41fd-9d9e-42e2119f45e8` succeeded using OpenMinion 0.1.27, Cortensor `oss-20b`, registered tool `lookup_berth_reference`, typed validation, and four acceptance predicates. Provider usage: one request, 1,070 tokens, 184.781 seconds; no retry. The schedule auto-disabled after one occurrence.
- Receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` is signed and passes independent integrity/authenticity checks. Profile `c3814908-0636-488a-bbbc-d82ea3080550` is provisional (3 complete outcomes, 2 app successes, 1 app failure); the approved schedule used an earlier profile revision.
- D1 migration 0021 preserved existing records and unresolved reservations. The hosted onboarding test created no provider credential, had zero allowance and zero inference, denied cross-tenant access, verified session recovery and disabled the test workspace. No owner-grant accounting changed.
- Current Vercel and Worker code revisions, exact CI result, unchanged D1 ledger, bindings and Cron are recorded in [`idempotent-attempt-acknowledgment-deploy-046bd23-20261218.json`](evidence/hosted/idempotent-attempt-acknowledgment-deploy-046bd23-20261218.json). The earlier [`lease-renewal-deployment-d64c91a-20261218.json`](evidence/hosted/lease-renewal-deployment-d64c91a-20261218.json) remains the source-matched migration/runner record; [`deployment-verification-b103d9e-20261218.json`](evidence/hosted/deployment-verification-b103d9e-20261218.json) is historical. The one-use schedule has terminated; this release created no schedule.

## Source and checks

- Source: `ometere123/berth`, branch `work`, current revision `046bd23115a51400cb771e29f6814d1ab82661db`.
- GitHub Actions [run #55](https://github.com/ometere123/berth/actions/runs/50304477908), run ID `50304477908`, passed on that exact commit. It ran core and runner suites, strict dependency audits, control-plane type/Node tests, Wrangler dry-run, web production build, local vertical E2E, workspace isolation and browser E2E.
- Earlier clean-clone evidence at b103 records installation, plan/receipt checks and tamper rejection: [`clean-clone-verification-b103d9e-20261218.json`](evidence/local/clean-clone-verification-b103d9e-20261218.json). No provider call was made in that reproduction.
- Vercel production is READY at deployment `dpl_9KJpgHK4YrtXJzhMZ3q7uQybi55e` from 046. Cloudflare `berth-control` version 38 (`e0d03ea4-5a1f-4d74-9a68-e2cf89246395`) serves 100% traffic from 046 via deployment `73048728-2c10-4eb1-82be-679e8cfb9129`. The one-minute Cron and D1/Queue/secret binding names were retained. Render remains live on d64; no runner files changed in the 046 source range. The anonymous same-origin session check returned 200. No new inference, D1 migration or scheduled occurrence was created. Local fixtures validate replay/idempotency; hosted queue redelivery and callback replay are not claimed.

## Resource accounting and limits

The latest read-only D1 observation ([13:33 UTC release record](evidence/hosted/idempotent-attempt-acknowledgment-deploy-046bd23-20261218.json)) confirms 14 of 30 cumulative owner-grant attempts were used. D1 reports 5,746 provider-confirmed tokens and retains 70,628 tokens in unresolved reservations; conservative accounting is 76,374/100,000. Nominal internal headroom is 16 attempts / 23,626 tokens. Unknown holds remain. Provider rolling quota is `UNKNOWN`; dated owner Portal observations are not current telemetry and aggregate counts are not apportioned to requests.

The hosted BYOK path has not been exercised with a separate real tenant credential. There is no independent provider quota endpoint verification. No current qwen comparison, Gemma4 request or paid OpenAI inference is claimed. OpenAI fallback remains disabled. A 138.64-second browser recording of the public app and saved evidence, with separate synthetic scenarios, captions, and disclosed locally synthesized narration, is included at `evidence/hosted/berth-hackathon5-demo-20261218.mp4`. It does not depict a fresh live inference request. The official submission destination remains unverified.

No hackathon submission, public upstream issue, security report, or fix PR is claimed. This release record is not a completion or prize claim.
