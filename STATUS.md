# BERTH status — 2026-12-18

**Release state: incomplete. Do not submit as complete.** There is no successful authenticated production OpenMinion workflow, complete measured production profile, verified production capacity plan, bounded scheduled execution, or successful signed live receipt.

## Source and verification

- Repository `ometere123/berth`, branch `work`.
- Latest completed CI checkpoint: [`5dcbd90e50d4d19109e6155be3a2e54e0b0f67ca`](https://github.com/ometere123/berth/commit/5dcbd90e50d4d19109e6155be3a2e54e0b0f67ca), GitHub Actions [#41](https://github.com/ometere123/berth/actions/runs/50219637680) passed. The fetched `origin/work` is ancestor `b9702b4823421a88ab5379bae538cdb2400c69b0`; local `work` is ahead and will be pushed as a normal fast-forward.
- The current worktree contains safe SDK completion diagnostics, a signed-receipt diagnostic schema extension, regression tests, the latest read-only D1 observation, updated evidence docs, and screenshots refreshed by synthetic browser tests. The new exact-commit CI and deployment have not yet run.
- Current acceptance matrix: **9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, 1 BLOCKED** of 88. Optional Gemma4 remains conditional.
- Local checks on the current source: 72 core tests, 61 runner tests, control-plane TypeScript check and 16 Node tests, Wrangler dry run, Next.js production build, local vertical workflow, and isolated two-workspace Worker/D1 fixture passed. Playwright Chromium/Firefox suite: 16 passed, 2 configured local-vertical skips; routes were checked at 390, 768, 1024, 1440 and 1920px. npm audits found zero vulnerabilities; `pip-audit --strict` passed in a fresh environment using the patched pinned OpenMinion wheel and runner lock. The synthetic browser fixtures make no provider calls. See [`evidence/local/openminion-completion-contract-20261218.json`](evidence/local/openminion-completion-contract-20261218.json).

## Production deployments

- Vercel: [public console](https://berth-console-eight.vercel.app), latest observed READY production deployment `dpl_FsXamD2NLokzFYXuJPAyUcK6hp7a`, source `5dcbd90`.
- Cloudflare: Worker `berth-control`, version `7d9cf59853334e188424cd18f8b9a9a8`, D1 `f8db61c6-8eb3-4de9-805b-7a133db358c2`, Queue and existing `* * * * *` Cron.
- Render: service `berth-runner`, latest live deployment `dep-dci9trqfngtc73fk0aqg`, source `874d5f3`.
- The live runner is the version that returned HTTP 200 / 690 tokens followed by an application `ValueError`; the pending response diagnostics and signed receipt changes are not yet deployed.

## Production OpenMinion attempt and ledger

The authenticated job `d8593e06-e19e-439b-9979-739d3aacc641` used `oss-20b` through the production Vercel BFF → Worker/D1/Queue → Render → OpenMinion 0.1.27 path. Cortensor returned HTTP 200, 690 tokens and 33,645ms latency; the runner then raised `ValueError`, and the application persisted `UNKNOWN_OUTCOME` with no typed result or accepted predicates. The original response body and exact failing substep were not retained, so the historical root cause remains undetermined. Earlier job `6a8f01e2-b5ab-45ee-865f-e8c67f64b6a2` returned two HTTP 502 responses with the unadvertised-function message; its 20,012-token unknown-usage hold remains. See the [provider/application mismatch record](evidence/hosted/openminion-provider-response-application-unknown-20261218.json) and the [earlier unknown-outcome record](evidence/hosted/openminion-unknown-outcome-20261218.json). These observations do not establish a Cortensor defect.

Read-only D1 state after the run:

- Effective grant: 30 attempts / 100,000 tokens, represented by a 50,000 base cap plus its recorded owner-authorized 50,000-token extension.
- 9 attempts, 806 provider-reported tokens, 71,434 conservatively accounted tokens; 7 unsettled attempts retain 70,628 tokens. Nominal headroom at the 2026-12-18T04:17:56.678Z D1 read: 21 attempts and 28,566 tokens.
- No active job. Three production profiles are `PARTIAL_TELEMETRY` with zero complete accepted samples. There are three non-success receipts, no verified production plan, no enabled schedule, and no active demand contract.
- The owner-observed Free Plan Portal snapshot dated 2026-12-16 is historical. Request counters are recorded rollout telemetry, not provider-enforced request limits. Aggregate Portal tokens have not been attributed to individual D1 attempts.

## Interface review

The local UI follows BERTH's graphite/violet/lavender identity and adapts information hierarchy and mobile behavior from source and rendered reviews of Tally and Clearing. It has an original berth-lane mark and no green UI colors. The public headline now fits its intended two-line desktop/mobile composition; workspace pages and onboarding have screenshot coverage from 390px through 1920px. `tests/test_palette.py` passes, and a pixel scan of 44 retained screenshots found no pixels in the specified green hue/saturation/value range. See [design tokens](docs/UI_DESIGN_SYSTEM.md) and [visual review captures](docs/screenshots/berth-ui-redesign-20261218/README.md). Local screenshot evidence does not establish the current hosted rendering.

## Remaining release gates

- Commit the verified source and evidence, wait for the exact-commit GitHub Actions run, and deploy the resulting frontend and runner revisions.
- Verify Render's deployed SDK/timeout policy and the production BFF → queue → runner lifecycle.
- After another read-only D1 check confirms no active work and adequate effective-grant headroom, attempt at most one bounded useful OpenMinion workflow. Count every provider attempt; do not retry the failed job or release unknown holds.
- Only after a successful workflow, use its complete measured profile for forecast/planning, verify and approve the exact plan, execute one bounded schedule and verify its receipt.
- Continue row-by-row work on remaining acceptance criteria. Complete the benchmark replay, submission package and demo without describing fixtures as production evidence.
