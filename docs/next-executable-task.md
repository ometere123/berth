# Current continuation state

This file is a recoverable execution checkpoint, not a completion claim.

## Source and verification checkpoint

- Repository: `ometere123/berth`, branch `work`.
- Latest completed CI checkpoint: `ac2bbe63673f3b046b921a67eb75a3ecb2b575a1`; GitHub Actions run #39 passed on that exact commit. The fetched `origin/work` ref currently points to its ancestor `b9702b4`; local `work` contains that history and will be pushed with a normal fast-forward after the current changes are finalized.
- Existing production UI uses the graphite/violet system and the normal owner login. The public showcase requires no credential and makes no provider calls.
- The workspace management and invitation UI is present. Workspace-specific credentials, isolated budgets and tenant rules have fixture coverage; hosted adversarial verification remains separate.

## Latest production OpenMinion attempt

The authenticated production job `6a8f01e2-b5ab-45ee-865f-e8c67f64b6a2` ran through the Vercel BFF, Worker, D1/Queue, Render and pinned OpenMinion 0.1.27 route using `oss-20b`. It ended `UNKNOWN_OUTCOME` with no typed output or passing acceptance predicates. Two provider calls returned HTTP 502 after 48.447s and 54.485s with `Model returned a function that was not advertised in this request.` Both were separately reserved; their token usage remains null and the D1 holds total 20,012 tokens. The signed failure receipt, request IDs, profile metadata and conservative accounting are preserved in [`../evidence/hosted/openminion-unknown-outcome-20261218.json`](../evidence/hosted/openminion-unknown-outcome-20261218.json). This is an integration failure observation, not an upstream defect claim.

The latest read-only D1 inspection shows 8 cumulative attempts, 70,744 conservatively accounted tokens, 7 token-unknown attempts holding 70,628 tokens, and no active job. The base grant is 50,000 tokens plus the recorded owner-authorized 50,000-token extension; the cumulative effective ceiling is 30 attempts / 100,000 tokens. Nominal remaining headroom was 22 attempts / 29,256 tokens. D1 contains two `PARTIAL_TELEMETRY` profiles with zero complete samples, two `UNKNOWN_OUTCOME` receipts, no verified plan, and no schedule. Do not release any hold or start another inference without refreshing D1 and confirming no active work.

## Uncommitted changes

- Replaced the high-level `Agent.run` request loop for the text-only route with one bounded call through the pinned SDK's public `APIRuntime.llm.client.complete`, after `execute_tool_run` executes the registered read-only reference tool.
- Preserved Pydantic validation, deterministic acceptance predicates, per-request D1 reservation and settlement, isolated per-job tool session, and no paid fallback.
- Added a no-retry rule for the specific known 502 function mismatch, and removed the obsolete 390-second Agent turn health setting. The source now reports the 240-second SDK completion cap.
- Added fixture assertions for one guarded SDK completion and the known 502. Full local suites passed: 72 core tests, 41 runner tests, control-plane TypeScript and Node tests, Wrangler dry run, Next.js production build, local vertical workflow, isolated two-workspace Worker/D1 test, and 16 Chromium/Firefox browser tests (2 configured local-vertical skips). All private routes passed responsive checks at 390px, 768px, 1024px, 1440px and 1920px. The screenshot suite uses synthetic fixtures and makes no provider calls.
- Refined the public hero headline and tablet layout after live 1440px rendering wrapped the deliberate second line into two lines. Existing reference-source review and 44 synthetic route screenshots remain documented in `docs/UI_DESIGN_SYSTEM.md` and `docs/screenshots/berth-ui-redesign-20261218/`.

## Next required actions

1. Commit and push the verified source and refreshed evidence with a normal fast-forward. Wait for GitHub Actions to finish and inspect the exact commit result.
2. Deploy the frontend and runner from that source, then independently verify their deployment IDs and the hosted timeout policy. The current source setting is not proof of hosted configuration.
3. Refresh D1 and confirm the active-job state, effective grant, and pending unknown reservations. Do not retry the failed job or release its holds.
4. If controls and quota permit, perform at most one bounded useful `oss-20b` OpenMinion workflow. It must produce a real registered tool invocation, valid typed output, passing acceptance predicates, durable success, settled attempts, measured profile and signed receipt. On any unknown outcome, stop live requests and retain the hold.
5. Continue profile → forecast → independently verified plan → exact-hash approval → one-shot bounded schedule → signed receipt only after the upstream evidence is complete. Auto-pause or terminate the schedule after one run.
6. Complete remaining applicable acceptance rows, then update submission evidence, benchmark replay and demo materials. Never mark a criterion PASS from implementation or a fixture alone.

The reported Portal Free Plan snapshot is owner-observed historical evidence from 2026-12-16, not live quota telemetry. Request counters are rollout records, not verified provider-enforced limits. Use `oss-20b`; qwen remains an eligible alternative. Gemma4 and paid-provider comparisons remain conditional; OpenAI inference remains disabled.
