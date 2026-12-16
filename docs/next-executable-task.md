# Next executable work

The current worktree contains an evidence-based timeout adjustment after the first real production OpenMinion action timed out twice. Do not repeat that workload until the new configuration is committed, CI passes, Render is confirmed live on that SHA, and D1 usage has been reread.

1. Run the runner transport suite and complete repository CI locally; validate the observation JSON and inspect the diff for secrets.
2. Commit/push the timeout change and evidence. Verify the GitHub run for the exact SHA and wait for Render to deploy that same revision.
3. Recheck the production runner and Worker health, then authenticate through Vercel and read the D1 attempt/token totals. The latest observed D1 totals were 3 attempts / 20,881 accounted tokens, including 2 unknown SDK attempts. The remaining nominal BERTH test grant was therefore at most 27 attempts / 29,119 tokens before any unseen reservations; unknown provider consumption is not a remaining-quota estimate.
4. If the D1 ledger and safe per-run bound allow it, make at most one concise real docs-assistance action with `oss-20b`, record every adapter reservation, and never repeat after an unknown result. Validate typed output, source citation, and signed receipt independently.
5. Continue integration across the product, including scheduling and D1 queue/recovery, and preserve the known Cloudflare free Cron capacity blocker. Do not use paid Render Cron or paid hosting as a workaround.
6. Complete browser workflows, accessibility/security/regression suites, deployed persistence/recovery checks, evidence manifest/checksums, submission materials, and criterion-by-criterion matrix updates. Only a verified release SHA and deployment can close the final gate.
