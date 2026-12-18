# Current limitations

Status last refreshed 2026-12-18 at 05:43 UTC. See [STATUS.md](../STATUS.md) and the [88-row acceptance matrix](../ACCEPTANCE_MATRIX.csv) for the verified release state.

## Production evidence

- One authenticated, successful OpenMinion 0.1.27 / Cortensor oss-20b workflow is verified. It produced a typed result, executed a registered read-only tool, passed four user acceptance predicates, settled one provider attempt at 970 tokens, produced a measured profile and a signed Ed25519 receipt. The sanitized receipt is [here](../evidence/live/openminion-run-4e3be0b2-receipt.json).
- The profile contains one successful sample. Its p95 values equal that one observation and are provisional; they do not estimate stable workload demand or reliability.
- A CP-SAT plan is independently checked and exact-plan approved. A single Queue-backed scheduled occurrence is pending for 2026-12-18 06:42:37.923 UTC. It is configured to stop after that one run. Scheduled success is not yet established at this evidence timestamp.
- The prior provider HTTP 200 / 690-token attempt was followed by a ValueError and has no retained model response. Its exact failure cause cannot be reproduced or attributed. Current fixtures cover likely SDK/validation response classes, and a later workflow succeeded through the revised path; neither proves the precise historical cause.
- The one real-trace replay admits one workload under all three strategies. It records a 2,036-token BERTH overestimate on this trace (3,006 reserved versus 970 observed). One sample is not a performance or reliability result, and no statistical conclusion is valid.

## Capacity and quota

- The latest authoritative D1 ledger before the scheduled occurrence is 10 cumulative attempts, 1,776 provider-reported tokens and 70,628 tokens of unresolved exposure, for 72,404 conservatively accounted tokens. Nominal headroom under the owner-authorized grant is 20 attempts and 27,596 tokens.
- Seven null-usage attempts remain held: five UNKNOWN outcomes and two HTTP 502 failures. The aggregate 7,360-token Portal figure is not assigned to specific requests and no historical hold has been released.
- The owner-observed Free Plan dashboard is dated 2026-12-16, not current telemetry. Request counters on that dashboard are recorded rollout telemetry, not confirmed provider-enforced request limits. The current plan context explicitly sets provider capacity to UNKNOWN_NOT_RESERVED.
- The production planner uses the cumulative BERTH test grant. It cannot currently refresh Cortensor's rolling two-hour/seven-day usage through a documented read-only account endpoint; therefore it does not claim current provider quota headroom, provider scheduling guarantees, or recovery forecasts from live quota data.
- qwen is eligible but no live comparison is included. Gemma4 is not tested because team coordination remains conditional. Paid OpenAI inference and fallback remain disabled.

## OpenMinion capability scope

- The live workload proves a registered local reference tool, OpenMinion 0.1.27 completion through the Cortensor-compatible text adapter, typed output validation and per-attempt accounting.
- Cortensor's documented text endpoint does not establish native function calling. BERTH does not claim provider-native tool calling; the registered read-only lookup executed locally before the bounded model completion and its execution is evidenced separately.
- Durable memory, OpenMinion skills, delegation, and every task/session feature are not all exercised in production. They remain unclaimed where the pinned SDK or configured runtime path does not support them.
- The historical 502 “function that was not advertised” response is classified as a BERTH/OpenMinion compatibility failure on the exercised path. It is not evidence of a Cortensor defect. The original response associated with the 690-token ValueError was not retained.

## Product and submission

- The application is deployed on Vercel, Cloudflare Workers/D1/Queues/Cron and a free Render runner. Worker version 30 serves source 0803b168, Vercel is READY for the same source, and Render serves d23f139; no runner files changed between d23f139 and 0803b168.
- Hosted isolation checks used two temporary zero-budget workspaces; they did not configure a separate workspace Cortensor key or run live inference in those tenants.
- Public examples and the existing 63.76-second showcase video are synthetic and supplemental. A narrated 1–5 minute recording of the complete live and scheduled journey is not yet available.
- The plan export is sanitized and its CP-SAT constraints can be independently checked, but the exported plan hash cannot be recomputed because its private execution question is omitted. The plan is not represented as a signed provider reservation.
- Some of the 88 criteria remain in progress, not run, or externally conditional. The final matrix and CI must be updated after the scheduled occurrence. No official hackathon submission has been made.

BERTH must not be described as fully complete while these release gates remain open.
