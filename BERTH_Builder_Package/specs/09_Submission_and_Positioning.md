# Hackathon submission, owner value and positioning

## Why BERTH exists
An inference platform needs answers beyond whether its endpoint returned a successful response: which useful agent workloads are recurring, what their end-to-end calls and resource envelopes look like, when those jobs are needed, what actually constrains them, and what changes would allow more work to complete. A builder today can observe a single agent run and still be unable to answer whether the same useful workflow fits the next hour, day or rolling quota window. BERTH closes that gap with measured OpenMinion workload profiles, verified admission plans, safe recurring execution and opt-in capacity demand contracts. It gives builders a usable operating console and gives platform operators a demand signal with receipts, privacy boundaries and uncertainty, not a demand claim inferred from market hype. This is an asserted product hypothesis, to be demonstrated rather than represented as a confirmed internal founder priority.

The founder-facing demo should make one operational decision unusually clear: **given these useful agent workloads and these stated constraints, what can run, what misses a deadline, and what smallest adjustment would admit more work?** The output is a deterministic verified plan and a portable evidence-backed request, not an LLM opinion. Show the work even when the answer is that current capacity is unknown or evidence is insufficient.

## Competition audit and distinction
A planning-stage public audit reviewed a broad search of candidate repositories, public PR descriptions, selected READMEs and actual implementation files; the closest observed concepts included agent scheduling (Night Shift), monitoring/health, routing/benchmarking, diagnostics, triage and release verification. The audit is not proof of exhaustive coverage or an official shortlist, and private/unindexed/late submissions may exist. Before coding, re-open the official submissions PR list, check new and overlapping repositories for *implemented* features, preserve a dated internal audit with URLs, exact commit/branch, file paths, direct observations vs unknown, and summarize structural overlap. Inspect at least scheduling, routing/profiling, permission/monitoring, benchmark and maintainer-facing products. Search public source, not just project titles. Do not copy competitor code, assets, names, or interfaces; comply with licenses for any specifically selected external dependency. Do not present unverifiable competitor deficiencies or insult other builders. Public pitch stands on BERTH's own demonstrated strengths; no competing project names needed in README, landing page or submission.

Differentiation must be proved as a connected workflow:
- Measure the whole SDK run including hidden or extra inference attempts if observable; record unknown accounting explicitly.
- Translate a task-backed recurring workload into profiles and a multi-constraint temporal plan, not a count of prompt calls.
- Compute and independently verify admission, resource envelope and counterfactual minimum change; distinguish modeled demand from actual usage and stated quota from physical infrastructure.
- Operate admitted jobs with policy, leases, reconciliation, actual results and drift.
- Produce reusable, consented evidence-backed demand contracts and privacy-safe aggregation with actionable choices. Never call them reserved capacity.
If competitor source implements the entire connected workflow, document overlap accurately and distinguish through measurable execution/quality, verified constraints, privacy and receipts; do not add random features just for difference.

## Evidence-first submission (use actual organizer instructions)
Review the official event page and submission repository before submitting; requirements or endpoint locations may change. Deliver:
1. Public dedicated BERTH Git repository, clear license/dependencies, README with purpose, screenshots of actual web console, live URL only if verified, precise setup commands and no-key fixture path. Pin SDK version and other dependencies; verify clean clone.
2. Real useful agent workflow with exact OpenMinion version, actual authorized model/provider, step-by-step evidence IDs, inputs/resources, quality checks and outputs. Show the OpenMinion agent contract, tool calls, permission grant, session isolation, diagnostics and task/delegation/skill use where implemented. Never count a thin HTTP model call or fake tool invocation as SDK integration.
3. Three layers of demo: keyless deterministic demonstration and receipts; actual live workflow (safe/redacted); controlled outage or scenario explicitly marked as simulated. Publish a short 1–5 minute recorded demo per hackathon brief, with captions and links. No editing that deceptively makes simulated output look live. Include separate optional detailed walkthrough.
4. Building Blocks Tested.md: per building block, actual SDK API/module/version, purpose, actual experiment and result, expected/actual behavior, evidence link, caveats, friction and actionable improvement. Cover agent execution, model selection, tools, permissions, sessions, memory, skills, tasks, delegation, diagnostics when supported and actually exercised. Distinguish implemented/tested/unsupported/not exercised.
5. What We Learned.md: prioritized maintainer feedback with concrete reproduction, expected vs actual, impact, exact version, safe request or trace ID and follow-up recommendation; report stable findings even if no bug. Useful observations include usage/hidden calls, model latency, provider-capability reporting, retries/errors and permission granularity; do not prejudge findings. Record limitations on Portal/Gemma4 if approval or capacity prevented testing. No fake bug-fix PR or duplicate original issue claim.
6. Reproducible evidence directory and manifest, verified live-vs-fixture provenance, exact CI runs, deployment health and limitations. Record all incomplete gates and residual risk. Include developer CLI with reusable schemas and examples as bonus materials.
7. Submit PR to the event-designated repository after confirming its exact instructions and authorization. The coding agent may prepare all materials, fork/branch/PR only when explicitly authorized under the user's account/tool and the event repo allows it. Do not impersonate user, auto-accept unapproved legal terms, or publish confidential logs. If authorization missing, provide final one-step submission instructions and exact ready links.

Non-security OpenMinion bug: search existing issues, reproduce in pinned clean environment, make minimal example, file with expected/actual and sanitized evidence only with user permission; await team acknowledgement and scope confirmation before substantive fix PR. Security reports via private policy/team channel; do not include exploit steps or secrets in submission. Bug-fix bonus is discretionary; a report alone is not a qualifying fix PR. Never delay core build on maintainer response. Team coordination for Gemma4 remains separate.

## Demo script (3:30–4:45 target)
- 0:00–0:25: "One successful agent run doesn't tell you whether tomorrow's work fits." Explain measured demand versus quota; no invented Cortensor internals.
- 0:25–1:15: select the reference workload; inspect approved permissions/caps and actual OpenMinion/Cortensor run with real response, citations/checks and per-call accounting. Timestamp, model, session, run ID and evidence badge visible.
- 1:15–2:05: profile based on real observations (or label declared values distinctly); launch deterministic planner, inspect refused/unknown jobs and why, compare feasible alternative. Independently verify plan receipt.
- 2:05–2:50: show recurring lifecycle from creation to real completion if authorized; display an intentionally controlled fault or replay with explicit fixture badge demonstrating unknown-outcome protection, not a fake live event.
- 2:50–3:35: export capacity contract, import an explicitly synthetic multi-workspace scenario, see suppressed/private cells and an actionable operator decision. Show real and synthetic values segregated.
- 3:35–4:15: reveal no-key reproduction, tested SDK features and actionable product finding, links to actual evidence and repo. Keep demo clear if live access is blocked; report blocked live claims and do not describe the package as hackathon-qualified without a real model run.
No voiceover overstating the sample size, founder endorsement, prize, capacity guarantees, hardware forecast or actual adoption.

## Rubric trace
| Rubric section | BERTH's required proof |
|---|---|
| Useful working outcome (25%) | Actual useful workload executes; profiles and admission plans drive repeatable outcome; operator request explains trade-offs. |
| Meaningful SDK (20%) | Real SDK calls govern workload, tools, sessions, diagnostics and supported features; tested versioned contracts. |
| Reproducibility/demo (20%) | Pinned deps, deterministic verifier, validated exports, no-key demo, real video, public accessible evidence. |
| Findings/improvements (25%) | Honest concrete findings with repro, expected/actual and suggestions; no fabricated bug. |
| Relevance (10%) | Capacity/demand evidence and recurring-work operational constraints directly serve Cortensor builders/operators. |
Bonus: authorized Portal/Gemma4 test, original substantive acknowledged fix PR, reusable adapters/schemas/tests/docs if actually delivered. No guaranteed score or placement. Do not count an unacknowledged or untested fix as a bonus.

## Release exit
Review gate matrix: PASS requires direct linked evidence; conditional external blocks are not PASS. Complete everything independently where authorized, record exact blockers for only those truly requiring a human. Mark actual version and known limitations. Never use "production ready", "all tests passed", "deployed", "live", "secure" or "complete" beyond what the final evidence supports. Record last commit, branch, clean status, CI results and accessible public URLs.
