# Current continuation state

This file is a recoverable execution checkpoint, not a completion claim.

## Source and verification checkpoint

- Repository: `ometere123/berth`, branch `work`.
- Latest completed CI checkpoint: `5dcbd90e50d4d19109e6155be3a2e54e0b0f67ca`; GitHub Actions run #41 passed. Fetched `origin/work` is ancestor `b9702b4823421a88ab5379bae538cdb2400c69b0`; local `work` will be pushed as a normal fast-forward.
- Existing production UI uses the graphite/violet system and the normal owner login. The public showcase requires no credential and makes no provider calls.
- The workspace management and invitation UI is present. Workspace-specific credentials, isolated budgets and tenant rules have fixture coverage; hosted adversarial verification remains separate.

## Latest production OpenMinion attempt

The authenticated production job `6a8f01e2-b5ab-45ee-865f-e8c67f64b6a2` ran through the Vercel BFF, Worker, D1/Queue, Render and pinned OpenMinion 0.1.27 route using `oss-20b`. It ended `UNKNOWN_OUTCOME` with no typed output or passing acceptance predicates. Two provider calls returned HTTP 502 after 48.447s and 54.485s with `Model returned a function that was not advertised in this request.` Both were separately reserved; their token usage remains null and the D1 holds total 20,012 tokens. The signed failure receipt, request IDs, profile metadata and conservative accounting are preserved in [`../evidence/hosted/openminion-unknown-outcome-20261218.json`](../evidence/hosted/openminion-unknown-outcome-20261218.json). This is an integration failure observation, not an upstream defect claim.

The latest read-only D1 inspection at 2026-12-18T04:17:56.678Z shows 9 cumulative attempts, 71,434 conservatively accounted tokens, 7 token-unknown attempts holding 70,628 tokens, and no active job. The base grant is 50,000 tokens plus the recorded owner-authorized 50,000-token extension; the cumulative effective ceiling remains 30 attempts / 100,000 tokens. Nominal remaining headroom was 21 attempts / 28,566 tokens. D1 contains three `PARTIAL_TELEMETRY` profiles, zero verified plans, zero enabled schedules, three receipts without successful outcomes, and no active demand contract. Do not release any hold or start inference without refreshing D1 and confirming no active work.

## Uncommitted changes

- Replaced the high-level `Agent.run` request loop for the text-only route with one bounded call through the pinned SDK's public `APIRuntime.llm.client.complete`, after `execute_tool_run` executes the registered read-only reference tool.
- Preserved Pydantic validation, deterministic acceptance predicates, per-request D1 reservation and settlement, isolated per-job tool session, and no paid fallback.
- Added a no-retry rule for the specific known 502 function mismatch, and removed the obsolete 390-second Agent turn health setting. The source now reports the 240-second SDK completion cap.
- Added fixture assertions for one guarded SDK completion and the known 502. Full local suites passed: 72 core tests, 41 runner tests, control-plane TypeScript and Node tests, Wrangler dry run, Next.js production build, local vertical workflow, isolated two-workspace Worker/D1 test, and 16 Chromium/Firefox browser tests (2 configured local-vertical skips). All private routes passed responsive checks at 390px, 768px, 1024px, 1440px and 1920px. The screenshot suite uses synthetic fixtures and makes no provider calls.
- Diagnosed the later provider HTTP 200 / 690-token attempt followed by application `ValueError`. Its response body and exact substep were not retained. Added no-retry, safe staged diagnostics, 512-token output fixtures, and sanitized signed-receipt diagnostics. Current local suites pass 72 core tests, 61 runner tests, 16 control-plane Node tests, the Wrangler dry run, Next.js production build, local vertical workflow, isolated workspace test, and Playwright Chromium/Firefox (16 passed, 2 configured skips). No new live inference was sent.
- Refined the public hero headline and tablet layout after live 1440px rendering wrapped the deliberate second line into two lines. Existing reference-source review and 44 synthetic route screenshots remain documented in `docs/UI_DESIGN_SYSTEM.md` and `docs/screenshots/berth-ui-redesign-20261218/`.

## Next required actions

1. Commit and push the tested changes with a normal fast-forward, then wait for the exact-commit CI result.
2. Confirm Vercel, Worker/D1, Queue/Cron and Render revisions; authenticate through the normal owner login and confirm the diagnostics policy on the live runner.
3. Refresh the D1 grant and active-job state immediately before any bounded inference. Preserve the seven outstanding token holds and do not retry the failed jobs.
4. Use at most one bounded production OpenMinion request for a useful workload. Persist and verify its output, tool evidence, acceptance predicates, provider settlement, measured profile and signed receipt before considering the next plan/schedule call.
5. Run an exact-profile verified plan and one-time schedule only if the live workflow succeeds and the remaining grant safely covers both calls; stop the schedule after one run.

The reported Portal Free Plan snapshot is owner-observed historical evidence from 2026-12-16, not live quota telemetry. Request counters are rollout records, not verified provider-enforced limits. Use `oss-20b`; qwen remains an eligible alternative. Gemma4 and paid-provider comparisons remain conditional; OpenAI inference remains disabled.
