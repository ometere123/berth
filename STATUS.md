# BERTH status

**Release state: incomplete.** The worktree at the current continuation point contains the Next.js owner console and public synthetic showcase, Cloudflare Worker control plane and D1 migrations, and native FastAPI/OpenMinion runner. These components have local tests and deploy configurations. The live Cloudflare D1 database is migrated through 0008, and the dedicated `berth-executions` Queue exists. Production Worker, Render service, and Vercel project deployment and end-to-end hosted verification are still outstanding at this checkpoint.

## Verified locally

- Root suite: 21 tests pass (offline planning/simulation/contract/receipt/grant tests).
- Runner suite: 12 tests pass (pinned OpenMinion SDK typed-tool fixtures and transport-boundary controls).
- Cloudflare Worker TypeScript check and Wrangler 4.173.1 dry-run bundle pass.
- Next.js production build passes.
- Direct Cortensor HTTP smoke evidence: one `oss-20b` request, 116 provider-reported tokens, HTTP 200. This was not an OpenMinion SDK run.
- The authorized D1 grant contains one initial 30-request/50,000-token row. Live ledger currently reported one attempt and 116 accounted tokens when checked.

## Not yet verified

- No production Worker deployment, Queue dispatch, or Cron execution has yet been verified.
- No hosted Render runner or Vercel project has yet been verified.
- No real Cortensor-backed OpenMinion workflow has yet been captured. The SDK workflow tests use controlled fixtures.
- Browser, mobile, accessibility, security, and hosted recovery verification are outstanding.
- The 88-criterion matrix still contains required unfinished gates; only criteria with exact evidence may be marked PASS.

See [ACCEPTANCE_MATRIX.csv](ACCEPTANCE_MATRIX.csv), [BLOCKERS.md](BLOCKERS.md), and [next executable task](docs/next-executable-task.md).
