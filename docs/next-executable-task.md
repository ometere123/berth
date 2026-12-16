# Next executable work

The current worktree adds schedule queue outbox publication, dead-letter persistence and guarded replay, a runner transport identity guard, and an Operations screen for dead letters. These changes are not yet committed or deployed. The authoritative D1 observation is 5 attempts / 42,142 conservatively accounted tokens / 4 unknown attempts under a 30-attempt, 50,000-token cumulative grant. Only 7,858 tokens remain arithmetically before unknown consumption or unseen reservations, below the next meaningful SDK call's conservative bound. Do not make another live inference request.

1. Review `git diff`, verify the new evidence record has no secrets, run all local test suites, Worker type-check/dry-run, and the Next.js production build.
2. Commit and push the completed code and corrected evidence documentation. Verify GitHub Actions for the exact pushed SHA; do not treat a queued or started run as success.
3. Apply D1 migrations `0009_queue_schedule_outbox.sql` and `0010_queue_dead_letters.sql` through the authenticated Cloudflare API and independently query the resulting schema.
4. Deploy the exact Worker bundle, then configure and verify the dedicated dead-letter Queue consumer. Check the Worker health and authenticated dead-letter API without placing provider inference calls.
5. Confirm Vercel and Render deploy the pushed SHA. Recheck Render health and production BFF paths; record any platform deployment that does not follow Git auto-deploy.
6. Capture fresh desktop/tablet/mobile browser evidence against production. Exercise available safe authenticated workflows and verify the live D1 accounting and deployment revisions.
7. Continue implementing remaining criteria: successful live SDK-backed workflow is currently blocked by the remaining authorized test-token bound unless a smaller end-to-end reservation becomes safely possible; do not bypass the grant. All CI, browser, security, functional, recurring schedule, and submission gates still need criterion-specific evidence.
