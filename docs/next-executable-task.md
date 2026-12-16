# Next executable work

The local vertical path is now exercised with an authenticated Worker, migrated local D1, and a runner stub: workload creation and revision read → CP-SAT plan and independent verification → seeded simulation → approved schedule/outbox → fixture run → signed receipt and Python verification. The provider-attempt ledger stayed empty. Cross-runtime receipt criterion M4.02 now has reproducible evidence. The feature worktree is not committed, deployed, or covered by CI at its exact SHA.

## Immediate continuation

1. Add deterministic Worker integration tests for duplicate Queue delivery, lease/fence ownership, cancellation, pause/revoke, unknown outcomes and replay boundaries. Add adversarial demand-consent and tenant-scope tests. Keep model execution fixture-only; the remaining authorized token bound cannot safely cover a meaningful live run.
2. Inspect the deployed BERTH Worker, D1 schema, bindings, Queue consumer, and environment names through the authenticated Cloudflare connection. Apply the additive receipt-key migration, deploy only `berth-control`, and verify the hosted Worker, D1, and Queue against the current source. Do not alter unrelated account-wide Cron triggers; all free Cron slots are occupied.
3. Deploy the current runner dependency and transport boundary to the dedicated native Render service. Verify the hosted health and authenticated fixture/planning APIs without inference. Deploy the current frontend to the existing Vercel project and verify its same-origin BFF against the deployed Worker.
4. Run exact-SHA GitHub Actions, browser checks, and deployment smoke tests after committing/pushing. Record actual results and update the acceptance matrix criterion by criterion.
5. Continue through remaining criteria: workload profile and forecast evidence, constraints and simulations, reservation/job recovery, tenant RBAC and security, contract privacy, user controls, production queues, runbooks and hackathon submission materials. Revisit M0.05/M7.04 only if current ledger, safe worst-case budget, and provider evidence permit a useful OpenMinion run; never infer a pass from the earlier HTTP smoke.

## Constraints

- The last independently checked production D1 ledger recorded 5 attempts and 42,142 conservatively accounted tokens out of the cumulative 30 / 50,000 grant, including four unknown SDK attempts. No more live inference is authorized by the safe remaining bound.
- Free Cloudflare Cron is blocked by five account-wide triggers already in use. Do not modify unrelated triggers, upgrade, or create paid resources.
- Gemma4 remains conditional on hackathon-team coordination. Paid OpenAI inference remains disabled.
- Local integration and Playwright fixtures are synthetic evidence and stay separate from hosted and Cortensor evidence.

This file tracks the next executable work; it is not a release declaration. Continue until the remaining mandatory requirements are completed or a specific external blocker is verified.
