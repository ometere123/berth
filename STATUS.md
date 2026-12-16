# BERTH status

**Release state: incomplete.** BERTH has a production Vercel console, Cloudflare Worker/D1/Queue, and a Render Python runner. The public showcase and service health endpoints have previously been verified. One direct Cortensor HTTP smoke succeeded, but two production OpenMinion workflow attempts ended with unknown outcomes and no typed output or signed receipt. Current release gate: the 88-row acceptance matrix has 0 PASS, 19 IN_PROGRESS, 68 NOT_RUN, and 1 BLOCKED.

## Current source and hosted checkpoints

- Branch `work` was at `78b912e1c6ad53aeba5f28caf079896aaa622a33` when the latest integration work began; queue outbox, dead-letter handling, runner transport protections, and Operations UI changes are currently uncommitted.
- GitHub Actions run `49709471763` passed for the older `78b912e` checkpoint, not for the current worktree. A fresh exact-SHA run is required after commit.
- Cloudflare Worker `berth-control` was deployed from `78b912e`; D1 `berth-control` and Queue `berth-executions` are live. The latest local migrations `0009` and `0010` and Worker code are not yet deployed. Queue retry/DLQ configuration was updated live, but the Worker DLQ consumer is pending deployment.
- Render `berth-runner` is live at [https://berth-runner.onrender.com](https://berth-runner.onrender.com), but its latest confirmed deployment remains `61887e5`; latest runner changes are not verified live.
- Vercel production is [https://berth-console-eight.vercel.app](https://berth-console-eight.vercel.app). The current branch changes have not yet been deployed and browser screenshots from earlier visits show stale ledger values.

## Current D1 grant observation

The latest verified D1 read recorded 5 attempts and 42,142 conservatively accounted tokens under the cumulative owner grant of 30 attempts and 50,000 tokens. It includes the successful direct HTTP smoke (116 provider-reported tokens) and four SDK requests held as `UNKNOWN` because provider usage or response was not observable. Nominal arithmetic leaves at most 25 attempts and 7,858 tokens before any unseen reservations or provider usage. The two workflow attempts produced no verified typed answer, profile, or receipt. Do not interpret reservations as provider-reported consumption or as remaining provider quota. The owner's Free Plan dashboard snapshot is point-in-time and is not continuously refreshed telemetry.

The conservative adapter reservation for a meaningful SDK run currently exceeds the nominal grant remainder, so live inference is paused. Continue fixture-backed transport and workflow testing; do not attempt a call that cannot fit the durable grant. OpenAI inference remains disabled and Gemma4 remains conditional on coordination.

## Confirmed account-level blocker

Cloudflare rejected a BERTH Cron trigger with API error 10072 because five account-wide Cron triggers are already in use on the free account. Do not remove or change unrelated triggers and do not upgrade. Queue-delayed events can stage recurrence up to the Cloudflare Queue 24-hour delay per delivery, but hosted schedule delivery and recovery remain unverified.

## Next executable work

Complete and verify the queue outbox/dead-letter implementation, apply D1 migrations 0009 and 0010, deploy the Worker and configure its dedicated dead-letter consumer, then deploy the frontend and runner. Verify exact source revisions, migration state, queue configuration, and live UI/API behavior. Continue every remaining product workstream and test. No implementation, fixture, deployment health check, or older CI run should be marked as a pass without criterion-specific evidence.

See [the acceptance matrix](ACCEPTANCE_MATRIX.csv), [blockers](BLOCKERS.md), [implementation evidence](docs/implementation-evidence.md), and [the next executable task](docs/next-executable-task.md).
