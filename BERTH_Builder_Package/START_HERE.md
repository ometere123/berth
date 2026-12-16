# BERTH — full-scope builder handover
Version 1.0 • December 16, 2026 • owner intent: cloud-first, zero-cost hosting where feasible, Cortensor-first, no mandatory local setup.

## How to use
1. Upload/unzip this package into the chosen dedicated **berth** Git repository or cloud coding workspace. Do not mix this project with unrelated repositories.
2. Connect the coding environment to the repository and allow approved package registry/service network access. Add the available secrets in the environment secret manager (see `specs/08_Deployment_and_Operations.md`). An optional OpenAI key is a fallback, not the principal runtime.
3. Send the full contents of `MASTER_BUILD_PROMPT.md` to Codex or Claude Code. Tell it to read every included specification in order. The agent is authorized by this prompt to implement, test, commit, push to the dedicated repository, and provision/deploy **only the dedicated BERTH free-tier resources**, subject to the account permissions and budget boundaries below. Do not interpret these instructions as permission to send credentials, enable paid services, access unrelated resources, or bypass any provider policy.
4. The agent must produce a real completion report, not a hypothetical architecture. It should work independently through all gates and continue on unblocked work if a provider or credential is unavailable. A missing external authorization must be disclosed, not fabricated.

## Read order
- MASTER_BUILD_PROMPT.md — controlling mandate, non-negotiable gates and completion requirements.
- specs/01_Product_and_Scope.md — purpose, users, product behavior, milestones.
- specs/02_Architecture_and_Runtime.md — OpenMinion integration, execution, data flow, workload adapters.
- specs/03_Measurement_and_Intelligence.md — telemetry, profiling, forecasts, deterministic optimizer, simulations.
- specs/04_Data_API_and_Contracts.md — D1, API shape, state transitions, tenancy, evidence formats.
- specs/05_Design_and_UX.md — professional visual system, full screen inventory, responsiveness, operational UX.
- specs/06_Security_Privacy_and_Cost.md — safety, permissions, approval, quota, isolation, threat model.
- specs/07_Testing_and_Evidence.md — acceptance gates, real/simulated separation, live verification, evidence.
- specs/08_Deployment_and_Operations.md — cloud-only, free tiers, provisioning, secrets, runbooks.
- specs/09_Submission_and_Positioning.md — judge-ready materials, founder value, known competition and sources.
- contracts/ — example versioned JSON Schemas, not generated application code.
- fixtures/ — clearly synthetic, non-live development fixture only.
- ACCEPTANCE_MATRIX.csv — required gate list; every item initially NOT_RUN.
- SOURCES.md — reference material verified in the planning conversation, and items to check before implementing.

## Key architecture
Vercel or Netlify (Next.js web console) → Cloudflare Worker (control plane, Hono/TypeScript) → D1 (authoritative state) + Queue/Cron (dispatch and recovery) → Render free web service (Python/OpenMinion/OR-Tools/SimPy, bounded on-demand execution). The Python executor exercises actual OpenMinion workflows; the Worker is not an LLM replacement. No local Docker. No requirement for an always-awake Render instance. Clear cold-start UX; no artificial keep-alive. Offline CLI and GitHub CI support reproducible tests and recorded evidence.

## Current evidence vs assumptions
- User's Portal screenshot lists `gemma4`, `oss-20b`, `qwen` and offers key creation. Listing ≠ successful model call or available capacity. No API secret was supplied to this document and no live runs have been performed by this document.
- OpenMinion v0.1.27 was latest published at planning time; pin it initially and only upgrade with recorded regression tests.
- Portal ordinary self-service signup is visible; Gemma4 testing requires team coordination under Hackathon #5 rules. Continue with permitted models while waiting for any extra approval.
- Render Free sleeps after inactivity and is not production-grade continuous compute; free services and quotas are subject to changes. Verify at deployment time. No paid resources unless separately explicitly authorized.
- This is a specification package, not an implementation, live deployment, or verified result.

- `ENV_TEMPLATE.env`: names and safe defaults; add your real credentials only through secret storage, not by editing this file for commit.
- `ACCEPTANCE_MATRIX_GUIDE.md`: rules for updating gate evidence.
- `PACKAGE_SHA256SUMS.txt`: integrity of the handover (not implementation evidence).

## Minimize owner involvement
Once the dedicated workspace, repository and authorized cloud accounts are connected, the coding agent can choose architecture details, write code, run tests, provision allowed resources, fix failures and prepare submission artifacts without asking for each action. To avoid separate model approval questions, the owner may explicitly pre-authorize an initial **bounded** live verification grant in the cloud configuration: for example up to 30 Portal requests and 50,000 total tokens across that initial test batch, only if documented free entitlement is sufficient and the model alias is permitted. These are suggested owner-selected caps, not Cortensor limits and not instructions to exhaust them; zero disables live runs. The code should use whichever is smaller: owner cap, current verified provider entitlement, and per-run plan bounds. If budget, telemetry or free entitlement is unknown and a safe bound cannot be verified, block the affected live operation. A recurring schedule receives its own time-limited plan-bound grant and automatic per-call policy checks; no repeated owner click for routine jobs already within that grant. Optional OpenAI use requires separate owner-selected hard cost cap plus explicit allow flag; for example a $1 total experiment budget is 1,000,000 micro-USD, not a default and not permission to pay. Possession of either key is not permission to spend. The agent cannot bypass one-time account authorization, Gemma4 coordination, missing service permission or unapproved payment; all other work continues.
