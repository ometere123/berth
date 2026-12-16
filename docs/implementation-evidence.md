# Implementation evidence and limitations

## Source and local verification

Repository: [`ometere123/berth`](https://github.com/ometere123/berth), branch `work`. The checked-in base revision is `78b912e1c6ad53aeba5f28caf079896aaa622a33`; the current worktree contains uncommitted schedule outbox, dead-letter, runner guard, Operations UI, test, and evidence changes. Current-worktree changes are not production evidence until committed, CI-tested, migrated, and deployed.

- GitHub Actions run `49709471763` passed for the older `78b912e` revision. It is not a result for the current code.
- Previously verified local suites include Python core and runner tests, TypeScript control-plane checking, Wrangler dry-run bundling, and a Next.js production build. Rerun them against the current exact source before relying on them.
- Migrations 0009 and 0010 add a schedule queue outbox and D1 queue dead-letter ledger. They exist locally but have not been applied to production D1.
- The acceptance matrix remains the release record: 88 criteria, 0 PASS, 19 IN_PROGRESS, 68 NOT_RUN, 1 BLOCKED. No fixture or implementation claim should be upgraded to PASS without the stated independent evidence.

## Hosted resources and deployment state

- Cloudflare account contains dedicated D1 `berth-control` and Worker `berth-control`, with Queue `berth-executions`. The Worker deployed revision is `78b912e`; D1 binding, Queue binding, Worker health, and secret names were verified earlier. Secret values are never included here.
- Queue retry policy and a dedicated `berth-executions-dead-letter` queue were configured live. The new dead-letter Worker handler and DLQ consumer still need deployment/configuration; do not claim dead-letter processing has been verified.
- Cloudflare rejected BERTH's Cron trigger with error 10072 because five account-wide free-plan Cron triggers are in use. No BERTH Cron trigger is configured. Do not remove unrelated triggers or upgrade. The code uses delayed Queue events to stage recurrence no more than 24 hours per delivery, but hosted recurring execution remains unverified.
- Render free native Python service `berth-runner` (`srv-dcgv95mk1f9s738nm4h0`) at [https://berth-runner.onrender.com](https://berth-runner.onrender.com) last had a confirmed deployment at `61887e5`. Its health endpoint and pinned OpenMinion version returned successfully. Current transport changes have not been confirmed deployed.
- Vercel production console is [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app). Earlier production browser work inspected public showcase and console views at desktop and mobile widths. Current UI changes are not deployed, and earlier ledger screenshots contain stale values. Recapture after deployment.
- Render uses ephemeral storage; cold starts are expected and no artificial keep-alive traffic is used. Public health probes do not verify a live agent workflow.

## Live Cortensor and OpenMinion evidence

- [`../evidence/live/cortensor-smoke-001.json`](../evidence/live/cortensor-smoke-001.json) records a direct HTTP `oss-20b` request: HTTP 200, 74 input + 42 output = 116 provider-reported tokens, about 18.94 seconds. This was not an OpenMinion workflow.
- The owner's point-in-time Portal observation on 2026-12-16 showed a Free Plan and 116/200,000 session tokens, 116/2,000,000 weekly tokens, and recorded request counters 1/100 and 1/1,000. Portal explicitly distinguishes enforced token usage from request counters recorded during rollout. Do not report those request counters as confirmed enforced limits.
- A subsequent authenticated D1 read showed 5 attempts / 42,142 conservatively accounted tokens under the cumulative grant of 30 attempts / 50,000 tokens. This comprises the direct smoke plus four SDK transport attempts held `UNKNOWN` across two production docs-assistance workflows. Both jobs ended without a verified typed answer, profile, or signed receipt. Evidence is in [`../evidence/live/openminion-timeout-001.json`](../evidence/live/openminion-timeout-001.json) and [`../evidence/live/openminion-sdk-002.json`](../evidence/live/openminion-sdk-002.json).
- The 42,142 figure is a BERTH reservation/accounting bound, not provider-reported consumption. Nominal grant arithmetic leaves at most 25 attempts and 7,858 tokens before unseen reservations or provider usage. That remainder is below the conservative bound for another meaningful SDK workflow, so no further live call is authorized by the present safe accounting. Do not retry uncertain outcomes. OpenAI inference remains disabled; Gemma4 remains conditional on coordination.
- No successful real OpenMinion workflow has been captured. Direct smoke, fixture-only SDK testing, and failed live SDK attempts are separate evidence categories.

## Fixture-only and offline evidence

- Pinned OpenMinion 0.1.27 tests instantiate the actual SDK `Agent`, typed Pydantic output, and a local read-only `@tool`. Transport tests intercept the shared HTTP adapter and fixture-test multiple requests, retry, timeout, cancellation, settlement, and unknown-outcome behavior. They do not show a real model result.
- Documentation assistance, release compatibility briefing, and incident intake have deterministic fixture checks; real model-backed usefulness and quality remain unverified.
- OR-Tools CP-SAT planning, independent deterministic plan verification, seeded SimPy scenarios, D1 migration fixtures, and Ed25519 receipt primitives are locally tested. Hosted planning, scheduled job execution, and signed evidence verification are not independently demonstrated end to end.
- Current worktree queue outbox/dead-letter code has local SQL and type/build coverage pending the complete regression run. Hosted migration and failure recovery still need verification.

## Outstanding release gates

A successful real OpenMinion-backed workflow, production migration and queue lifecycle, hosted recurrence, complete authentication/RBAC and tenant isolation, full workload intelligence/planning/simulation integration, capacity contract aggregation, complete professional UI and authenticated browser flows, accessibility/security/E2E tests, deployment recovery, submission materials, exact-SHA CI, and criterion-by-criterion evidence remain outstanding. See [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv), [`../BLOCKERS.md`](../BLOCKERS.md), and [`next-executable-task.md`](next-executable-task.md).
