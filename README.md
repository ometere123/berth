# BERTH

**BERTH measures Cortensor-backed OpenMinion workloads, accounts for each provider request, then checks which workloads fit a builder's remaining grant.** A provider HTTP 200 alone is not an accepted agent result: tools, typed output, user criteria and uncertain consumption all affect whether a workload is safe to schedule.

**Try it:** [public interactive showcase](https://berth-console-eight.vercel.app/showcase) (keyless and synthetic) · [private console](https://berth-console-eight.vercel.app). **Verified live path:** one authenticated OpenMinion 0.1.27 / Cortensor `oss-20b` workload completed with a registered read-only tool, typed output, four passed acceptance predicates, a provisional measured profile, a verified plan and signed receipt. A later revision-3 request settled successfully at the provider but BERTH rejected its citation predicate; the source-selection correction is in `6e5164c` and its exact-question fixture passes. The earlier one-run schedule was consumed and disabled after a provider response was truncated, so a successful scheduled workload is not claimed. **Inspect genuine evidence:** [successful signed live receipt](evidence/live/openminion-run-4e3be0b2-receipt.json), [latest sanitized failed run](evidence/live/openminion-run-aebc48f1-receipt.json), [prior verified plan](evidence/live/production-capacity-plan-20261218.json), [live-trace replay](evidence/live/real-trace-replay-20261218.json), and [checksummed evidence manifest](evidence/evidence-manifest.json). **Reproduce:** [keyless setup and tests](docs/QUICKSTART.md), then run the receipt, plan, replay and manifest checks. **Demo:** [captioned public judge walkthrough](evidence/hosted/berth-public-judge-walkthrough-20261218-captioned.mp4) and [recording notes](docs/demo-script.md); this silent recording does not show a private inference session. **Current limit:** D1 records 12 attempts, 3,861 confirmed provider tokens and 70,628 tokens held for seven unresolved attempts (74,489 conservatively accounted); current provider rolling quota is unknown. A fresh corrected production run and successful scheduled execution remain release gates; see [status](STATUS.md) and [limitations](docs/LIMITATIONS.md).

## Product paths

- **Live console:** [`https://berth-console-eight.vercel.app`](https://berth-console-eight.vercel.app). Private actions require the owner workspace session.
- **Private console:** workload studio, bounded execution, observed profiles, CP-SAT planning, seeded simulation, durable schedules, provider limits, capacity contracts, evidence, and operations.
- **Public showcase:** [interactive capacity scenario](https://berth-console-eight.vercel.app/showcase) uses explicitly synthetic fixtures. It has no provider credentials and cannot run private inference.
- **Reproducible capacity comparison:** [protocol](docs/benchmark-protocol-2026-12-16.md), [all synthetic results](evidence/local/benchmark-20261216.json), and [plain-language findings](docs/BENCHMARKS.md). This is not a measured production improvement claim.
- **Visual system:** BERTH uses an original graphite/violet identity and evidence-labeled operational states; see the [design tokens and interaction rules](docs/UI_DESIGN_SYSTEM.md) and current [responsive UI captures](docs/screenshots/berth-ui-redesign-20261218/README.md).
- **Workspace onboarding:** account owners provision isolated workspaces, invite developers, assign roles, configure verified workspace-specific Cortensor credentials and budgets, revoke access, and export or disable tenants. New workspaces have a zero execution budget and cannot draw from the account-owner verification grant. See [workspace authentication and isolation](docs/workspace-auth.md).
- **Hosted onboarding evidence:** two temporary zero-budget test workspaces passed independent-session, invitation, role-change, revocation, cross-tenant denial, logout and no-credential execution-denial checks. They were disabled after the test; no Cortensor requests were sent. Credential ciphertext revocation is covered by the local isolated D1 fixture rather than a production provider key.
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
verify it with `python scripts/build_evidence_manifest.py --check`. It
does not send Cortensor traffic. Set `BERTH_E2E_SCREENSHOT_DIR` to save the
desktop, tablet, and mobile fixture screenshots.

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

`python -m berth scenario <file>` validates the explicitly simulated one-dimensional example. `python -m berth validate-manifest <file>` applies semantic checks to a manifest; the contract JSON Schema must also be applied for full schema validation. `python -m berth verify-receipt <file> --trust-store <file>` validates the shared receipt schemas, canonical hash, semantic checks, and Ed25519 signature against an out-of-band trust store. `python -m berth verify-plan evidence/live/production-capacity-plan-20261218.json` independently checks the exported plan's modeled constraints and measured-profile envelope. Because that sanitized plan omits private execution context, it does not recompute or authenticate the backend plan hash. This CLI does not dispatch jobs or infer.

See [receipt verification](docs/receipt-verification.md) for the trust-store format and key-pinning rules.

## Evidence and limits

The live usage ledger accounts for every reserved Cortensor SDK request and retains uncertainty. At the latest read-only production D1 inspection (2026-12-18 06:56 UTC), the cumulative owner grant remained 30 attempts / 100,000 tokens: 11 attempts, 2,828 provider-reported tokens, and 70,628 tokens held across seven unresolved attempts, for 73,456 conservatively accounted tokens. Nominal project-grant headroom was 19 attempts / 26,544 tokens. This is BERTH project accounting, separate from provider rolling windows. The approved plan and its one-run schedule were consumed; that schedule auto-disabled after a provider-success/application-failure caused by a 512-token output cap. The provider settled 1,052 tokens; its signed failure receipt is [`evidence/live/scheduled-run-truncated-20261218.json`](evidence/live/scheduled-run-truncated-20261218.json). Current source raises the output allowance to 768 tokens and uses a guarded 16,000-token per-attempt planning ceiling, but that changed path still requires deployment and a fresh verified plan before another scheduled call. The [sanitized initial plan evidence](evidence/live/production-capacity-plan-20261218.json) records provider quota as unknown and not reserved. The owner-reported Portal snapshot and request log are historical (December 16, 2026): four successful `oss-20b` requests totaling 7,360 tokens, one failed request, and 17.1–81.8s successful latencies. No individual Portal request is matched to the D1 unknowns. Recorded request counters are not confirmed provider-enforced limits, and the dated Free Plan snapshot is not continuously refreshed telemetry.

See [the acceptance matrix](ACCEPTANCE_MATRIX.csv), [implementation evidence](docs/implementation-evidence.md), [Cortensor observations](docs/cortensor-observations.md), [Building Blocks Tested](docs/building-blocks-tested.md), and [What We Learned](docs/what-we-learned.md) for mode-separated, reproducible results.

## Current release state

BERTH must not be called complete until each applicable criterion is independently verified. The current documented status is in [STATUS.md](STATUS.md); known external dependencies are in [BLOCKERS.md](BLOCKERS.md). Gemma4 testing remains conditional on team coordination. Paid OpenAI inference remains disabled without a separate explicit budget authorization.
