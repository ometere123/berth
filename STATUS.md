# BERTH status

**Release state: incomplete.** The production Vercel console, Cloudflare Worker/D1/Queue, and Render Python runner exist. The public showcase and service health endpoints have been verified. A production OpenMinion 0.1.27 action was attempted against Cortensor, but its two outbound requests timed out; D1 retained both reservations as unknown. No successful model-backed OpenMinion result or receipt has been captured yet. The 88-criterion matrix currently has no PASS rows and remains the release gate.

## Hosted checkpoints

- Deployed source checkpoint before current timeout changes: `dc55a2889c30192c6f2aa655a87868ec7ac32b30`.
- GitHub Actions workflow `BERTH verification`, run `49701662941` (run 6), passed for that exact SHA. It does not cover a successful live workflow, hosted Cron, or all browser/security acceptance criteria.
- Cloudflare Worker `/healthz` returned HTTP 200. D1 `berth-control` is bound and the `berth-executions` Queue exists.
- Render's native Python service at `https://berth-runner.onrender.com` returned HTTP 200 and reported OpenMinion 0.1.27.
- Vercel public showcase at `https://berth-console-eight.vercel.app/showcase` returned HTTP 200. Authenticated production API reads passed through the same-origin BFF.
- Chromium inspected the showcase at desktop and 390px mobile widths; no horizontal overflow. A missing favicon was found and fixed in the uncommitted worktree. Screenshots must be recaptured after the next production deployment.

## Current D1 accounting observation

The live grant ledger last read as 3 attempts / 20,881 conservatively accounted tokens against a cumulative 30-attempt / 50,000-token grant. This comprises one direct HTTP smoke request with 116 provider-reported tokens plus two SDK timeouts held as `UNKNOWN` with 8,423 and 12,342 token reservations. The unknown holds are not provider-reported consumption. The owner's Free Plan dashboard snapshot is dated and is not live telemetry.

Source configuration now increases the bounded OpenMinion provider timeout from 20 to 45 seconds and the agent-turn timeout to 110 seconds; this change has not yet been deployed. A single additional real workflow may be attempted only after the new exact-SHA CI and Render deployment pass and the D1 balance is reread. Stop after any new unknown outcome.

## Confirmed blocker

Cloudflare rejected BERTH's 15-minute Cron trigger with API error 10072 because the account already uses its five free account-wide Cron triggers. Do not upgrade to paid or change unrelated triggers. Worker queue consumers, schedule persistence, and the scheduled recovery handler remain available in code, but a production recurring tick has not run.

## Remaining release gates

The product still needs successful real OpenMinion evidence, complete authentication/RBAC and tenant isolation, workload intelligence and full planning/simulation integration, production queue/lease/recovery tests, recurring schedule operation, contract aggregation verification, complete frontend/browser/a11y/security tests, deployment recovery evidence, submission materials, final CI and individual evidence for all applicable matrix rows. Implementation and local fixtures do not count as PASS.

See [the acceptance matrix](ACCEPTANCE_MATRIX.csv), [blockers](BLOCKERS.md), [implementation evidence](docs/implementation-evidence.md), and [the next executable task](docs/next-executable-task.md).
