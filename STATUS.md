# BERTH status

**Release state: incomplete.** BERTH has a public Vercel showcase, a deployed Cloudflare Worker/D1/Queues control plane, and a native Render Python runner. The deployed production revisions still predate the current uncommitted worktree. No real OpenMinion workload has produced a typed result or signed receipt, and the safe remainder of the authorized Cortensor grant cannot cover another meaningful run.

The 88-row acceptance matrix currently records **7 PASS, 17 IN_PROGRESS, 62 NOT_RUN, and 2 BLOCKED**. The passes are M0.02 (pinned runtime and security audit), M4.02 (cross-runtime signed receipt verification), M5.02 (responsive UI with visual review), M5.03 (overview/provider screens and safe provenance labels), M5.12 (public synthetic showcase), M5.13 (axe, focus and keyboard checks), and M6.04 (production BFF connectivity). Passing these criteria does not imply whole-milestone or release completion.

## Source, CI, and worktree

- Branch: `work`. Last committed revision: `9998dfabbc477716bd78a915c100ae9fbfb44fc7`.
- The active worktree contains additional dependency-security, UI routing, responsive navigation, accessibility, and browser-suite changes. They are not yet committed or deployed.
- GitHub Actions run **49719464025** passed for `9998dfabbc477716bd78a915c100ae9fbfb44fc7`. CI for the active worktree has not run yet.
- Clean Python 3.12.14 verification passed 28 core and 22 runner tests, `pip check`, `pip-audit --strict`, and a signed receipt CLI fixture. Next.js production build passed; Chromium and Firefox Playwright suites passed 4/4 tests with synthetic API fixtures. A separate browser-driven local Worker/D1/runner-stub workflow passed through the actual Next.js BFF, created one workload revision and approved schedule, independently verified an OPTIMAL plan, ran seeded simulation, persisted a successful fixture job, and verified an Ed25519 receipt. The isolated D1 ledger recorded zero provider attempts. Evidence and screenshots are in `evidence/local/browser-local-worker-fixture-20261216.json`, `evidence/local/browser-local-worker-fixture-receipt.json`, and `docs/screenshots/local-worker-fixture-*.png`; prior lower-level integration evidence remains in `evidence/local/worker-d1-vertical-fixture-signed-20261216.json` and `evidence/local/browser-e2e-20261216.json`.
- `npm audit --audit-level=high` reports zero vulnerabilities for both the web and control-plane packages.

## Deployed resources (last independently observed)

- **Vercel:** [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app), deployment `dpl_HYVGJvpy6hrjk1ihJiCfATH5Tgeb`, READY on `9998dfabbc477716bd78a915c100ae9fbfb44fc7`.
- **Cloudflare:** Worker `berth-control` version 7 from source `f22b66f`; `/healthz` returned 200. D1 migrations 0009 and 0010 are applied. Queue `berth-executions` and its dead-letter queue are configured. No dead-letter replay has been performed in production.
- **Render:** free service [`berth-runner`](https://berth-runner.onrender.com), deployment `dep-dch176tg1s2s73avqsgg`, source `c38ee80`; `/healthz` returned 200 and OpenMinion 0.1.27. The current dependency remediation installer has not yet been deployed.
- **Cron:** no BERTH Cron trigger is installed. Cloudflare error 10072 reported all five free account-wide trigger slots in use. Do not modify unrelated triggers or upgrade.

The Vercel, Worker, D1, Queue, and Render snapshots are detailed in `evidence/hosted/deployment-9998dfa.json`. Hosted production browser evidence applies to the last deployed revisions; the newly expanded private-workspace browser suite runs locally against deterministic fixtures.

## Cortensor accounting and live evidence

The last read-only D1 ledger showed **5 attempts / 42,142 conservatively accounted tokens / 4 unknown attempts / 0 active reservations** against the one-time 30-attempt / 50,000-token grant. This consists of one direct `oss-20b` HTTP smoke with 116 provider-reported tokens and four SDK attempts held unknown across two failed OpenMinion workflows. Unknown reservations are not provider-reported consumption. The nominal remainder of 7,858 tokens is below the next meaningful SDK workflow's conservative bound; no further live request is made.

The owner-observed Free Plan portal snapshot showed 116 / 200,000 session tokens, 116 / 2,000,000 weekly tokens, and request counters of 1 / 100 and 1 / 1,000. Portal distinguishes enforced token usage from request counters still being recorded during rollout. The request figures are not represented as provider-enforced limits or live telemetry. Gemma4 remains conditional on hackathon coordination; paid OpenAI inference remains disabled.

## Mandatory release gates still open

The private UI suite is fixture-backed; it does not verify authenticated production workflows. A one-owner account is not tenant RBAC. The production Worker/runner revisions have not been updated to the active source. Queue schedule execution and recovery have not been verified on hosted resources. Cross-runtime receipt schema/hash/signature verification passes locally, but production trust key rotation, demand-contract privacy attacks, cross-tenant authorization, and complete fault/recovery suites remain open. The 62 NOT_RUN and 17 IN_PROGRESS rows remain authoritative in `ACCEPTANCE_MATRIX.csv`.

See `docs/implementation-evidence.md`, `docs/next-executable-task.md`, and `BLOCKERS.md` for exact evidence and outstanding work. BERTH is not submission-ready or complete.
