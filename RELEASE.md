# BERTH release record — 2026-12-18

**Release verdict: incomplete.** The real OpenMinion workload and its one bounded scheduled occurrence are complete, signed, and independently verifiable. Production self-service registration now works without inference or platform-owner approval. Many original criteria remain in progress or unverified; see the 88-row [`ACCEPTANCE_MATRIX.csv`](ACCEPTANCE_MATRIX.csv).

## Production evidence

- Live scheduled job `5740470a-687d-41fd-9d9e-42e2119f45e8` succeeded using OpenMinion 0.1.27, Cortensor `oss-20b`, registered tool `lookup_berth_reference`, typed validation, and four acceptance predicates. Provider usage: one request, 1,070 tokens, 184.781 seconds; no retry. The schedule auto-disabled after one occurrence.
- Receipt `5e60df3e-85ff-462f-b18c-5c2e1a4c91ca` is signed and passes independent integrity/authenticity checks. Profile `c3814908-0636-488a-bbbc-d82ea3080550` is provisional (3 complete outcomes, 2 app successes, 1 app failure); the approved schedule used an earlier profile revision.
- D1 migration 0021 preserved existing records and unresolved reservations. The hosted onboarding test created no provider credential, had zero allowance and zero inference, denied cross-tenant access, verified session recovery and disabled the test workspace. No owner-grant accounting changed.
- Vercel, Worker/D1/Queue/Cron and Render deployments are documented in [`deployment-verification-b103d9e-20261218.json`](evidence/hosted/deployment-verification-b103d9e-20261218.json). The deployed schedule has already terminated; no additional schedule was created.

## Source and checks

- Source: `ometere123/berth`, branch `work`, revision `b103d9e2e4f0fda213a13f543e89f0e3b44cfaa6`.
- GitHub Actions [run #52](https://github.com/ometere123/berth/actions/runs/50277812777), run ID `50277812777`, passed on that exact commit. It ran core and runner suites, audits, Worker type/Node tests, Wrangler dry-run, web production build, local vertical E2E, workspace isolation and browser E2E.
- Clean-clone evidence records installation, plan/receipt checks and tamper rejection at this revision: [`clean-clone-verification-b103d9e-20261218.json`](evidence/local/clean-clone-verification-b103d9e-20261218.json). No provider call was made.

## Resource accounting and limits

The latest read-only D1 observation ([12:02 UTC record](evidence/hosted/owner-grant-observation-20261218T1202Z.json)) confirms 14 of 30 cumulative owner-grant attempts were used. D1 reported 5,746 provider-confirmed tokens and retains 70,628 reserved tokens across seven unsettled attempts (two `FAILED` app outcomes, five `UNKNOWN_OUTCOME`); conservative accounting is 76,374/100,000. Nominal internal headroom is 16 attempts / 23,626 tokens. Unknown holds remain. Provider rolling quota is `UNKNOWN`; dated owner Portal observations are not current telemetry and aggregate counts are not apportioned to requests.

The hosted BYOK path has not been exercised with a separate real tenant credential. There is no independent provider quota endpoint verification. No current qwen comparison, Gemma4 request or paid OpenAI inference is claimed. OpenAI fallback remains disabled. A 138.64-second browser recording of the public app and saved evidence, with separate synthetic scenarios, captions, and disclosed locally synthesized narration, is included at `evidence/hosted/berth-hackathon5-demo-20261218.mp4`. It does not depict a fresh live inference request. The official submission destination remains unverified.

No hackathon submission, public upstream issue, security report, or fix PR is claimed. This release record is not a completion or prize claim.
