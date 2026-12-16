# Blockers and external dependencies

Continue all engineering and resource operations within the authorized free-tier boundary. Dedicated GitHub, Cloudflare, Render, and Vercel resources now exist and have been exercised. One hosted scheduling dependency is account-level and presently unavailable under that boundary.

| Dependency | Status | Handling |
|---|---|---|
| Gemma4 coordination | External conditional authorization | Do not send Gemma4 inference. Use only eligible `oss-20b` or `qwen` for the existing cumulative grant. |
| Paid OpenAI inference | No spending authorization | Keep all paid fallback calls disabled. Use fixtures for policy tests. |
| Official hackathon submission target / PR | Not yet verified | Search the event repository and instructions before claiming a submission or opening an unrelated PR. |
| Cortensor quota telemetry | Owner-observed dashboard snapshot; request counters explicitly not confirmed enforced limits | Keep source and observation time visible; query D1 cumulative grant before every real workload; treat unknown attempts conservatively. |
| Cloudflare Cron capacity | Cloudflare returned error 10072: five account-wide Cron triggers are already in use on the free account | Do not remove or change unrelated triggers and do not upgrade to paid. Continue queue-based scheduling and recovery without touching unrelated triggers or paying. Queue-delayed recurrence staging (up to 24 hours per delivery) is being implemented, but hosted recurring schedule verification remains blocked until safe free-tier Cron capacity becomes available. |

## Required engineering work

The live grant currently has 7,858 nominal tokens remaining against a conservative request bound that exceeds that balance; no further live workflow can be safely attempted under the current accounting. The successful OpenMinion-backed workflow, all remaining acceptance criteria, hosted queue/schedule verification, exhaustive browser/security testing, final CI against the release commit, and submission artifacts are still required. The configured free Cloudflare Cron trigger is the one confirmed account-level blocker; do not claim its acceptance gate passed.
