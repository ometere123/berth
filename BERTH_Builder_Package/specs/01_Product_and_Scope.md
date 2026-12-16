# BERTH: product specification

## Definition
BERTH is a cloud-first agent workload intelligence and execution control plane. Its core decision is: **can a verified recurring OpenMinion workload run within a declared resource envelope and quality deadline, and if not, what minimum change makes it feasible?** It profiles real workflows rather than arbitrary synthetic prompts; keeps a deterministic resource accounting and scheduling engine; emits evidence-backed opt-in capacity requests for developers and Cortensor. It is not a provider dashboard, chatbot, benchmark-only suite, issue triage clone, release verifier, GPU provisioning service, reservation marketplace, cost calculator, model router alone, or judge scoring tool.

## Users and principal journeys
1. Developer: describe a workload ("Respond to 20 builder questions per day, no more than 2m per question; flexible docs review can finish by 18:00, require source citation"). BERTH formulates profile, asks only clarifying questions for material unknowns, previews budget, runs permitted representatives, checks task completion, then computes minimum capacity estimate and operational plan. Developer confirms the bounded recurring plan; subsequent jobs run without further manual actions within approved scope. When requirements or provider conditions materially drift, BERTH pauses only affected jobs and offers a changed plan.
2. Operator: import opt-in verified contracts across workspaces, see declared future demand alongside verified historic usage and capacity snapshots, filter by model/capability/time/urgency/privacy, evaluate alternatives (increase eligible quota, move flexible tasks, choose qualified alternative, narrower job batching) with explicit impact. No assumption that Portal will honor a reservation.
3. Judge/reader: no-key public evidence snapshot, clear provenance, rerun deterministic core, inspect one reference live receipt and compare carefully with synthetic what-if; gated authorized live mode, no exposure of owner keys, no fabricated values.
4. Power user: Python CLI for registering adapters, measurements, dry-run schedules, verifying receipts/export/import, explicit overrides, replays. Same schemas and core logic as UI.

## Full functional modules
| Module | Required behavior |
|---|---|
| Workspaces/identities | Account or secure invite, owner/operator/member/viewer roles, workspace-scoped RBAC and tenancy, preference timezone. Public guest read-only showcase, not anonymous live inference. |
| Provider connections | Cortensor first, model discovery, capability matrix, key-presence last tested timestamp, configured aliases vs actual availability. OpenAI optional fallback with hard live spend cap, local offline replay. Optional implement other providers after Cortensor/OpenAI proven. BYOK private, encrypted storage or operator-owned credentials; no key plaintext in browser responses. |
| Workload studio | Natural language → typed requirements through OpenMinion, edit and validate, define real tasks/acceptance criteria, schedule recurrence/zone, hard vs flexible deadlines, urgency, priority, allowed provider/model and privacy. Unknown required facts block admission. Preview estimate and budget; confirm exact plan hash and limits. Version workload changes. |
| Workload packs | Curated docs-support question/answer (read docs through read-only tool, cite source IDs, exact excerpts checked), release compatibility briefing from frozen public metadata (summarize changes with source matching), structured incident/work intake from synthetic/authorized logs (bounded IDs, reasons judged via checks). Each is a genuine use case; no execution of downloaded code. At least one real useful reference pack proven end-to-end, and remaining two implemented and tested; live only when quota permits. Workload engine supports vetted allowlisted adapters and schema manifests. |
| Profiling lab | Choose reproducible input fixture set, execution modes, number of runs, provider, sample definition, approval and caps. Real model outputs must pass deterministic quality assertions or explicit rubric; distinguish malformed/incomplete/cancelled/timeout/rate-limit/unavailable. Capture SDK, provider, stage timings, actual calls, token accounting, uncertainty, trace ancestry. Show observed distribution and sample size per version. |
| Capacity sources | Manual confirmed quota envelope, authorized Portal usage/limits when supported, public health/stats snapshot (stale/partial indicators). Separate model availability, quota, and physically available compute. Never infer availability from a list of aliases or health alone. |
| Admission and planning | Optimize job start slots and provider assignments under hard constraints; prioritize actual deadlines, reduce peak/budget, protect accepted jobs, explicitly represent unknown constraints. Compare requested vs admitted demand per window. Deterministic reasons: missing evidence, limit collision, time collision, model incompatibility, provider capacity unknown/outage, budget, quality. Explain plan using facts; change plan only through approval. |
| Scenarios | Seeded isolated simulation, current workload vs bursts, sustained growth, outages, degraded latency, rate limits, retry overhead, context growth, loss of model. Show differences with same seeds and assumptions. No traffic emitted from simulator. Report missed deadlines, backlog, quota and completion rate, sensitivity; forecasts not promises. |
| Execution | Real bounded one-time jobs, approved recurring schedules, priority queues, cold start, explicit lease tokens, retries, pause/cancel, fail/recover, unknown-outcome reconcile, no side effect duplicated by retries. D1 authoritative jobs/log, no dependence on ephemeral Render filesystem. |
| Evidence ledger | Immutable attempt IDs and receipts, signed manifest, safe request IDs, versioned input fingerprint, provenance labels, verify CLI, tamper detection, explain missing values. No raw credentials, private prompts or source files in public output. |
| Demand exchange | Consent-based capacity contract draft/export, requested model/capability/latency, temporal distribution, resource bounds, observed sample counts, uncertainty, declared recurrence, expiry and hash. Import authorized contracts, normalized aggregation dedup by workspace/contract revision, revocation, privacy floor; no public singleton/group leakage. Clear operator what-if choices, compare baseline and expanded quota. |
| Operational health | Job state timeline, availability snapshot, actual last successful inference, cost/limit meter (unknown not 0), queue backlog, expired lease, stale evidence, alerts and empty/error states. Admin can disable provider/tenant or emergency pause with audit. |
| Documentation and feedback | README, SDK building blocks tested, model/telemetry observations, reproducible bug reports, evidence indexing, CLI commands, troubleshooting and safe limitations. |

## Decision quality
The model helps formulate intent, choose registered tools, synthesize grounded narratives, classify user inputs, and converse using sessions, but cannot calculate authoritative resource numbers, declare a job successful, change quota, run arbitrary code, approve itself, fabricate evidence, or override policies. The deterministic planner and validator own every decision-proven quantity, quality predicate, counter and execution state. Agent text references evidence IDs checked against the run ledger.

## Product boundaries
- Portal account limits can be rolling windows, not calendar day. Show quota provenance and expiry. No hardcoded plan limits; gateway may not expose all limits. User-supplied constraints labeled as declared.
- Each model may be text-only, lack native tool calling or have temporary service issues. Verify capabilities and use supported OpenMinion fallback mechanisms rather than fake native calls; route only to eligible qualified model.
- GPU cost and hardware capacity require operator-supplied model-serving data (hardware, concurrency, batch profile, distribution). Do not infer from token/latency metrics or label demand estimates "actual GPUs needed". If such data are voluntarily provided, optional scenario estimation with calibration and uncertainty only.
- No guarantee service acceptance, capacity commitments, availability, price, SLA, prize, or native SDK features without verification. No wallet or spend execution. No load-testing public infra without authorization and per-job caps.
- Long-term platform can accept opted-in recurring workload evidence; no promise of real external adoption in the hackathon. Showcase synthetic multi-tenant demand clearly as demo, never as external users.

## Completion gates
M0 source-truth spike/tool compatibility and baseline.
M1 typed manifests, SDK reference workload and trustworthy metering, persisted receipts, privacy.
M2 deterministic forecasts, optimizer, counterfactual simulation and exact-case tests.
M3 real approved job execution, scheduling, durable coordination, fault recovery and budget enforcement.
M4 consent/aggregate/export/replay, operator decision and privacy boundaries.
M5 complete accessible authenticated web console, public showcase, e2e.
M6 secured free-tier deployment or documented external blocker, health and ops.
M7 actual live verification within authorized quotas, adversarial/security tests, measurable meaningful findings.
M8 docs, reproducibility, exact-source CI, demo and draft submission.

Mandatory acceptance rows in ACCEPTANCE_MATRIX.csv are authoritative. Model-specific gated testing is conditional on permission and service capacity; mark blocked and prove unaffected paths. Unimplemented mandatory work cannot be called complete.
