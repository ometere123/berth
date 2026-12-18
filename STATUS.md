# BERTH status — 2026-12-18

**Release state: incomplete. Do not submit as complete.** There is no successful authenticated production OpenMinion workflow, complete measured production profile, verified production capacity plan, bounded scheduled execution, or successful signed live receipt.

## Source and verification

- Repository `ometere123/berth`, branch `work`.
- Latest completed CI checkpoint: [`ac2bbe63673f3b046b921a67eb75a3ecb2b575a1`](https://github.com/ometere123/berth/commit/ac2bbe63673f3b046b921a67eb75a3ecb2b575a1), GitHub Actions [#39](https://github.com/ometere123/berth/actions/runs/50196350575) passed. On this resume, `origin/work` pointed to ancestor `b9702b4`; local `work` contains that commit and is ahead. The pending checkpoint will fast-forward `work` without force.
- The current worktree has uncommitted changes to the runner SDK path, public responsive refinements, screenshot capture paths, regression tests, evidence, and status documentation. No CI run or deployment yet represents these changes.
- Current acceptance matrix: **9 PASS, 40 IN_PROGRESS, 38 NOT_RUN, 1 BLOCKED** of 88. Optional Gemma4 remains conditional.
- Local checks on the current source: 72 core tests, 41 runner tests, control-plane TypeScript check and Node tests, Wrangler dry run, Next.js production build, local vertical workflow, and isolated two-workspace Worker/D1 fixture passed. Playwright Chromium/Firefox suite: 16 passed, 2 configured local-vertical skips; all private routes passed overflow/title checks at 390, 768, 1024, 1440 and 1920px. npm audits found zero vulnerabilities; the exact pinned Python dependency list audit found none. A scan of the global tool environment could not audit a preinstalled `artifact-tool-v2` package not published on PyPI. Screenshots are synthetic UI fixtures, not live workflow evidence.

## Production deployments

- Vercel: [public console](https://berth-console-eight.vercel.app), deployment `dpl_HDhVS3fiSLht98rwVMDLgTzg7Wpy`, source `ac2bbe6`.
- Cloudflare: Worker `berth-control`, version `7d9cf59853334e188424cd18f8b9a9a8`, D1 `f8db61c6-8eb3-4de9-805b-7a133db358c2`, Queue and existing `* * * * *` Cron.
- Render: service `berth-runner`, deployment `dep-dci8p7s9v7es73bbcl80`, source `ac2bbe6`.
- These deployed revisions still use the earlier high-level OpenMinion `Agent.run` path. The pending bounded `APIRuntime.llm.client.complete` change and the latest public headline/layout refinement are not yet deployed.

## Production OpenMinion attempt and ledger

The authenticated job `6a8f01e2-b5ab-45ee-865f-e8c67f64b6a2` used `oss-20b` through the production Vercel BFF → Worker/D1/Queue → Render → OpenMinion 0.1.27 path. It ended `UNKNOWN_OUTCOME`: two individually reserved requests received HTTP 502 after 48.447s and 54.485s with `Model returned a function that was not advertised in this request.` No typed result or accepted workload was produced. Their usage is unknown; the 20,012-token reservation is retained. The signed receipt and sanitized attempt evidence are in [the hosted unknown-outcome record](evidence/hosted/openminion-unknown-outcome-20261218.json). This is a BERTH/OpenMinion path compatibility observation, not an established Cortensor defect.

Read-only D1 state after the run:

- Effective grant: 30 attempts / 100,000 tokens, represented by a 50,000 base cap plus its recorded owner-authorized 50,000-token extension.
- 8 attempts, 70,744 conservatively accounted tokens; 7 unsettled attempts retain 70,628 tokens. Nominal headroom at the 2026-12-18T02:32:50Z D1 read: 22 attempts and 29,256 tokens.
- No active job. Two production profiles are `PARTIAL_TELEMETRY`, with zero complete samples. Two production receipts are `UNKNOWN_OUTCOME`; there is no successful live receipt, verified production plan, or schedule.
- The owner-observed Free Plan Portal snapshot dated 2026-12-16 is historical. Request counters are recorded rollout telemetry, not provider-enforced request limits. Aggregate Portal tokens have not been attributed to individual D1 attempts.

## Interface review

The local UI follows BERTH's graphite/violet/lavender identity and adapts information hierarchy and mobile behavior from source and rendered reviews of Tally and Clearing. It has an original berth-lane mark and no green UI colors. The public headline now fits its intended two-line desktop/mobile composition; workspace pages and onboarding have screenshot coverage from 390px through 1920px. `tests/test_palette.py` passes, and a pixel scan of 44 retained screenshots found no pixels in the specified green hue/saturation/value range. See [design tokens](docs/UI_DESIGN_SYSTEM.md) and [visual review captures](docs/screenshots/berth-ui-redesign-20261218/README.md). Local screenshot evidence does not establish the current hosted rendering.

## Remaining release gates

- Commit the verified source and evidence, wait for the exact-commit GitHub Actions run, and deploy the resulting frontend and runner revisions.
- Verify Render's deployed SDK/timeout policy and the production BFF → queue → runner lifecycle.
- After another read-only D1 check confirms no active work and adequate effective-grant headroom, attempt at most one bounded useful OpenMinion workflow. Count every provider attempt; do not retry the failed job or release unknown holds.
- Only after a successful workflow, use its complete measured profile for forecast/planning, verify and approve the exact plan, execute one bounded schedule and verify its receipt.
- Continue row-by-row work on remaining acceptance criteria. Complete the benchmark replay, submission package and demo without describing fixtures as production evidence.
