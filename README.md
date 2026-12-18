# BERTH

**BERTH measures Cortensor-backed OpenMinion workloads, preserves per-request uncertainty, and verifies whether workloads fit a builder’s remaining capacity before scheduling.** It answers: “Which OpenMinion workloads can I safely commit to running with my remaining capacity?” Cortensor supplies model inference; OpenMinion executes the agent workflow; BERTH’s deterministic planner and independent verifier govern admission.

**Try it:** the [public interactive showcase](https://berth-console-eight.vercel.app/showcase) is credential-free and synthetic; the [private console](https://berth-console-eight.vercel.app) requires a workspace session. **Latest verified live path (2026-12-18):** an authenticated workload completed through the deployed BFF → Cloudflare Worker/D1/Queue → Render → OpenMinion 0.1.27 → Cortensor `oss-20b`. The SDK invoked its registered read-only tool and passed four user predicates. The one-run schedule then completed exactly once, settling 1,070 provider tokens in 184.781 seconds; its signed receipt verifies and the schedule is disabled. Earlier live execution settled 815 tokens in 43.656 seconds. The measured profile is provisional (3 complete runs, 2 successes, 1 failed application run). The exact plan used for the schedule was independently verified and bound to the run; its 16,000-token envelope is a conservative BERTH constraint, not measured consumption or provider capacity.

**Inspect evidence:** the [latest sanitized evidence bundle](evidence/live/public-evidence-bundle-rev4-20261218.json), [signed scheduled-run receipt](evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json), [sanitized run observation](evidence/live/openminion-scheduled-occurrence-5740470a-observation.json), [independently checked plan](evidence/live/production-capacity-plan-rev3-20261218.json), [exact plan/schedule binding](evidence/live/production-plan-and-schedule-rev3-20261218.json), [real-trace replay](evidence/live/real-trace-replay-revision3-20261218.json), [current Vercel public-route verification](evidence/hosted/vercel-39f-public-paths-20261218.json), [Worker deployment and owner ledger](evidence/hosted/cancellation-and-accounting-deploy-25c001e-20261218.json), [lease migration/runner deployment](evidence/hosted/lease-renewal-deployment-d64c91a-20261218.json), [hosted self-service proof](evidence/hosted/self-service-onboarding-20261218.json), and [checksums](evidence/evidence-manifest.json). **Reproduce:** follow [QUICKSTART.md](docs/QUICKSTART.md), verify the receipt and plan, then replay saved evidence with `python scripts/replay_corrected_live_trace.py`; no inference is sent. **Demo:** [watch the 2:19 captioned browser recording](evidence/hosted/berth-hackathon5-demo-20261218.mp4), with [captions](evidence/hosted/berth-hackathon5-demo-20261218.vtt), [thumbnail](evidence/hosted/berth-hackathon5-demo-thumbnail-20261218.png), and [capture provenance](evidence/hosted/berth-hackathon5-demo-20261218.json). It records the actual public application and saved live evidence alongside explicitly synthetic scenarios; the narration is locally synthesized and no provider request was made while recording. It is previously recorded footage, not a fresh execution. The older [88-second public walkthrough](evidence/hosted/berth-public-judge-walkthrough-20261218-captioned.mp4) is supplemental. **Current limits:** the measured profile is provisional; 14 owner-grant attempts account for 5,746 provider-confirmed tokens and 70,628 unsettled reservation tokens (76,374 conservatively accounted), leaving nominal internal grant headroom of 16 attempts / 23,626 tokens. Current provider rolling quota is unknown. Hosted registration works with zero allowance and no provider credential; independent tenant BYOK has not been live-tested. See [status](STATUS.md) and [limitations](docs/LIMITATIONS.md).

## Product paths

- **Live console:** [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app), Vercel deployment `dpl_ByLGKvsKxRBQLevCZQzmNFfnhYTC` from source `39f1821`. The landing, registration, recovery, invitation and showcase routes returned HTTP 200; the anonymous session endpoint returned `{"data":null}`. Cloudflare Worker source remains `25c001e`, and Render runner source remains `d64c91a`. Private actions require the owner workspace session.
- **Private console:** workload studio, bounded execution, observed profiles, CP-SAT planning, seeded simulation, durable schedules, provider limits, capacity contracts, evidence, and operations.
- **Public showcase:** [interactive capacity scenario](https://berth-console-eight.vercel.app/showcase) uses explicitly synthetic fixtures. It has no provider credentials and cannot run private inference.
- **Reproducible capacity comparison:** [protocol](docs/benchmark-protocol-2026-12-16.md), [all synthetic results](evidence/local/benchmark-20261216.json), and [plain-language findings](docs/BENCHMARKS.md). This is not a measured production improvement claim.
- **Visual system:** BERTH uses an original graphite/violet identity and evidence-labeled operational states; see the [design tokens and interaction rules](docs/UI_DESIGN_SYSTEM.md) and current [responsive UI captures](docs/screenshots/berth-ui-redesign-20261218/README.md).
- **Workspace onboarding:** `/register` creates an isolated owner workspace without invitation or platform-owner approval; `/recover` rotates one-time owner credentials; workspace owners can invite and manage their team. New tenants start with zero request/token allowance, execution disabled, no credential and quota `UNKNOWN`. Hosted no-provider registration, own-workspace scope, cross-workspace denial, export and disable/revocation are recorded in [production evidence](evidence/hosted/self-service-onboarding-20261218.json). See [responsive production captures](docs/screenshots/berth-self-service-production-20261218/README.md), [onboarding instructions](docs/SELF_SERVICE_WORKSPACES.md) and [workspace authentication/isolation](docs/workspace-auth.md). Independent tenant BYOK execution remains unverified.
- **Workspace isolation evidence:** isolated Worker/D1 tests cover separate self-service identities and owner-managed workspaces, CSRF, throttling, recovery races, cross-tenant denial, BYOK isolation, revocation and independent budgets. The hosted registration test confirms the production BFF/Worker/D1 path, zero default budget, no owner-grant visibility, and no provider request. See [local fixture evidence](evidence/local/workspace-isolation-fixture-20261218.json) and [hosted test evidence](evidence/hosted/self-service-onboarding-20261218.json).
- **Hosted public screenshots:** [desktop](docs/screenshots/production-showcase-desktop-20261218.png) and [mobile](docs/screenshots/production-showcase-mobile-20261218.png), with [live browser verification](evidence/hosted/showcase-browser-review-20261218.json). The public scenario is synthetic and sent no provider requests.
- **Runner:** FastAPI, OpenMinion 0.1.27, OR-Tools, and SimPy on Render. A guarded OpenMinion HTTP adapter reserves every model request through the Worker before sending it to the Cortensor OpenAI-compatible text endpoint.

The source of truth for scope is [the nine milestone specifications](BERTH_Builder_Package/specs/) and [the 88-row acceptance matrix](ACCEPTANCE_MATRIX.csv). Read [STATUS.md](STATUS.md) for the verified state and outstanding gates. A test or implementation alone does not count as an acceptance pass.

Source is [MIT licensed](LICENSE.md). [RELEASE.md](RELEASE.md) records the current development state and does not assert a finished release.

For an independent first visit, use the [judge guide](docs/JUDGE_GUIDE.md), [keyless quickstart](docs/QUICKSTART.md), and [current limitations](docs/LIMITATIONS.md). The [submission draft](docs/SUBMISSION.md) is held until the live release gate is verified.

## Architecture

```text
Browser ── same-origin BFF ── Cloudflare Worker ── D1 (authoritative state)
                                      │              ├─ inference reservations
                                      │              ├─ workloads, profiles, jobs, receipts
                                      │              └─ schedules and demand contracts
                                      ├─ Cloudflare Queue + scheduled recovery handler
                                      └─ authenticated internal HTTP ── Render FastAPI
                                                                       └─ OpenMinion ── Cortensor Portal
```

See [architecture and data flow](docs/architecture.md), [security and privacy](docs/security-and-privacy.md), and the [operations runbook](docs/operations-runbook.md).

## Workload packs

Three versioned workload adapters are included:

1. **Documentation assistance** answers from a fixed, reviewed BERTH corpus and cites source IDs.
2. **Release compatibility briefing** returns typed compatibility verdicts, blockers, unknowns, and citations.
3. **Incident intake** structures reported facts and missing evidence. It cannot execute remediation.

All packs use OpenMinion typed outputs and read-only, local reference tools. Arbitrary URLs and user-controlled tools are not fetched or executed. Each workload criterion is a supported deterministic check over the typed result, such as a required phrase, exact citation, field value, or nonempty investigation list. Unsupported criteria are rejected before inference, and every submitted criterion must pass for a job to be marked successful. These checks do not establish semantic truth; see [workload acceptance criteria](docs/workload-criteria.md). Provider model identity is reported as unknown unless the response states it.

## Run checks locally

Requirements: Python 3.12, Node.js 22, and npm. No Docker is needed for local tests.

The runner installs the pinned OpenMinion 0.1.27 wheel from PyPI and applies a
reproducible wheel metadata-only compatibility patch for Pillow 13. The upstream
wheel caps Pillow below 13, while Pillow 13 is required to clear the current
Pillow advisories. SDK source code is unchanged; the installer verifies the
published PyPI hash, records both wheel hashes, and checks the resolved
environment. CI runs focused Pillow 13 compatibility tests against the SDK's
image normalizer.

```bash
python -m venv .venv
. .venv/bin/activate
bash apps/runner/install_runtime.sh
python -m unittest discover -s tests -v
python -m unittest discover -s apps/runner/tests -v
npm ci --prefix apps/control-plane
npm run check --prefix apps/control-plane
npm audit --audit-level=high --prefix apps/control-plane
npm ci --prefix apps/web
npm run build --prefix apps/web
npm audit --audit-level=high --prefix apps/web
npx playwright install chromium firefox
npm run e2e --prefix apps/web
python scripts/test_local_workspace_isolation.py
python scripts/run_local_vertical_e2e.py
```

The browser suite uses deterministic API fixtures, verifies all private navigation
routes, synthetic workflow, planning and schedule interactions, receipt download,
anonymous gating, controlled API outage, keyboard dismissal, and axe checks. The
committed SHA-256 and provenance manifest covers `evidence/` and `docs/screenshots/`;
verify the committed tree with `python scripts/build_evidence_manifest.py --check`
before local vertical runs. The local vertical and workspace-isolation harnesses
refresh dated synthetic artifacts; in a disposable clone, rebuild and recheck the
manifest after those runs. They make no Cortensor request. Set
`BERTH_E2E_SCREENSHOT_DIR` to save desktop, tablet, and mobile fixture captures.

To exercise the browser against a real local Next.js BFF, Cloudflare Worker,
fresh D1 migrations, and authenticated Python runner boundary, run:

```bash
python scripts/run_local_vertical_e2e.py
```

This harness creates a temporary Ed25519 key and local-only credentials, strips
provider credentials from its child processes, and uses a fixture runner with no
inference client. It verifies saved workload revisions, independently checked
CP-SAT planning, seeded simulation, job state, receipt export, and the receipt
CLI. A separate, explicitly synthetic profile seed verifies a positive plan,
exact-hash approval, bounded Queue schedule, and zero-admission approval denial
under quota pressure. The isolated D1 initially records zero provider attempts;
the later quota-pressure attempts are synthetic reservations only. It saves
synthetic evidence and screenshots under
`evidence/local/` and `docs/screenshots/`; the test key is not a production trust
anchor. The script restores a pre-existing `apps/control-plane/.dev.vars` file
and removes its generated values on exit.

Keyless offline examples:

```bash
python -m berth scenario BERTH_Builder_Package/fixtures/illustrative_capacity_scenario.json
python -m berth validate-manifest BERTH_Builder_Package/fixtures/synthetic_workload_manifest.json
```

These fixtures are synthetic. They do not establish provider quota, availability, capacity, or real workload quality. Use the [demo script](docs/demo-script.md) to reproduce the evidence-backed walkthrough.

## Deployment configuration

Production is split across a Vercel Next.js project (`apps/web`), the `berth-control` Cloudflare Worker with the existing `berth-control` D1 database and `berth-executions` Queue, and a native Python Render web service. The Worker and Render service are dedicated BERTH resources. Deploy configs stay in `apps/control-plane/wrangler.toml` and `apps/runner/render.yaml`.

The browser talks to the Worker through the same-origin Next.js BFF. The Worker requires an authenticated owner session and CSRF protection for mutation routes. The Python runner accepts only Worker-authenticated internal calls. Provider credentials remain in Render secret environment variables; signing and session keys remain Cloudflare Worker secrets. No secret belongs in `NEXT_PUBLIC_*`, repository files, logs, receipts, screenshots, or public showcase data.

Required deployment values are documented without values in [`apps/web/.env.example`](apps/web/.env.example) and `apps/runner/render.yaml`. Platform and Cortensor credentials remain in their service secret stores; do not copy secrets into this repository. OpenAI fallback is default-deny and paid OpenAI inference is not enabled.

## CLI

`python -m berth scenario <file>` validates the explicitly simulated one-dimensional example. `python -m berth validate-manifest <file>` applies semantic checks to a manifest; the contract JSON Schema must also be applied for full schema validation. `python -m berth verify-receipt <file> --trust-store <file>` validates the shared receipt schemas, canonical hash, semantic checks, and Ed25519 signature against an out-of-band trust store. `python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json` independently checks the latest exported plan's modeled constraints and measured-profile envelope. Because the sanitized plan omits private execution context, it does not recompute or authenticate the backend plan hash. `python scripts/replay_corrected_live_trace.py` reproduces its one-trace comparison offline. This CLI does not dispatch jobs or infer.

See [receipt verification](docs/receipt-verification.md) for the trust-store format and key-pinning rules.

## Evidence and limits

A read-only D1 query at 2026-12-18 12:48 UTC confirmed the cumulative owner grant of 30 attempts / 100,000 tokens: 14 attempts, 5,746 provider-confirmed tokens, and seven unsettled attempts holding 70,628 tokens. Conservative accounting is 76,374, leaving nominal internal headroom of 16 attempts / 23,626 tokens. Current provider rolling quota is unknown. The owner Portal snapshot is historical; request counters are not treated as provider-enforced limits. No attempt is reconciled from aggregate counts.

The revision-3 replay compares a 1,000-token naive estimate, an 815-token successful-history estimate, and a 16,000-token BERTH admission envelope against one 815-token execution. All admit it; BERTH overestimates this sample by 15,185 tokens. The [current schedule evidence](evidence/live/openminion-scheduled-occurrence-5740470a-observation.json) records a later 1,070-token request taking 184.781 seconds, and the profile has been refreshed to three complete samples. This remains a small-sample tradeoff, not a performance or reliability claim. The [plan](evidence/live/production-capacity-plan-rev3-20261218.json) and [schedule binding](evidence/live/production-plan-and-schedule-rev3-20261218.json) describe the earlier profile version used at approval; they make no provider reservation claim.

See the [acceptance matrix](ACCEPTANCE_MATRIX.csv), [implementation evidence](docs/implementation-evidence.md), [Cortensor observations](docs/cortensor-observations.md), [Building Blocks Tested](docs/building-blocks-tested.md), and [What We Learned](docs/what-we-learned.md) for mode-separated results. The one-run schedule succeeded and is disabled; self-service no-provider onboarding is hosted-verified. Release remains incomplete while the matrix contains unverified requirements and the official hackathon submission destination has not been confirmed.

## Current release state

BERTH must not be called complete until each applicable criterion is independently verified. The current documented status is in [STATUS.md](STATUS.md); known external dependencies are in [BLOCKERS.md](BLOCKERS.md). Gemma4 testing remains conditional on team coordination. Paid OpenAI inference remains disabled without a separate explicit budget authorization.
