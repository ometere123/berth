# Blockers and external dependencies

No external permission is currently needed to continue the implementation and deployment already authorized by the owner. Connected GitHub, Cloudflare, Render, and Vercel accounts have responded to resource discovery. The repository connection and resource-creation permissions must still be confirmed by actual service creation and deployment results.

| Dependency | Status | Handling |
|---|---|---|
| Gemma4 coordination | External conditional authorization | Do not send Gemma4 inference. Use only eligible `oss-20b` or `qwen` for the existing cumulative grant. |
| Paid OpenAI inference | No spending authorization | Keep all paid fallback calls disabled. Use fixtures for policy tests. |
| Official hackathon submission target / PR | Not yet verified | Search the event repository and instructions before claiming a submission or opening an unrelated PR. |
| Cortensor quota telemetry | Owner-observed dashboard snapshot; request counters explicitly not confirmed enforced limits | Keep source and observation time visible; query D1 cumulative grant before every real workload; treat unknown attempts conservatively. |

## Required engineering work

The hosted vertical workflow, all remaining acceptance criteria, exhaustive browser/security testing, final CI against the release commit, and submission artifacts are still required. These are implementation tasks, not external blockers. Continue them rather than treating this document as a stopping point.
