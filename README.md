# BERTH

**Evidence-backed capacity planning and safe execution for Cortensor builders.** BERTH connects real OpenMinion agent workloads to Cortensor inference, reserves each outbound request against a durable D1 ledger, and uses verified plans, schedules, and signed receipts to make demand visible and reviewable.

## Product paths

- **Private console:** workload studio, bounded execution, observed profiles, CP-SAT planning, seeded simulation, durable schedules, provider limits, capacity contracts, evidence, and operations.
- **Public showcase:** [`/showcase`](/showcase) uses explicitly synthetic fixtures. It has no provider credentials and cannot run private inference.
- **Runner:** FastAPI, OpenMinion 0.1.27, OR-Tools, and SimPy on Render. A guarded OpenMinion HTTP adapter reserves every model request through the Worker before sending it to the Cortensor OpenAI-compatible text endpoint.

The source of truth for scope is [the nine milestone specifications](BERTH_Builder_Package/specs/) and [the 88-row acceptance matrix](ACCEPTANCE_MATRIX.csv). Read [STATUS.md](STATUS.md) for the verified state and outstanding gates. A test or implementation alone does not count as an acceptance pass.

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

All packs use OpenMinion typed outputs and read-only, local reference tools. Arbitrary URLs and user-controlled tools are not fetched or executed. Quality checks verify the output schema and source IDs. Provider model identity is reported as unknown unless the response states it.

## Run checks locally

Requirements: Python 3.12, Node.js 22, and npm. No Docker is needed for local tests.

```bash
python -m venv .venv
. .venv/bin/activate
python -m pip install -r apps/runner/requirements.lock
python -m unittest discover -s tests -v
python -m unittest discover -s apps/runner/tests -v
npm ci --prefix apps/control-plane
npm run check --prefix apps/control-plane
npm ci --prefix apps/web
npm run build --prefix apps/web
```

Keyless offline examples:

```bash
python -m berth scenario BERTH_Builder_Package/fixtures/illustrative_capacity_scenario.json
python -m berth validate-manifest BERTH_Builder_Package/fixtures/synthetic_workload_manifest.json
```

These fixtures are synthetic. They do not establish provider quota, availability, capacity, or real workload quality. Use the [demo script](docs/demo-script.md) to reproduce the evidence-backed walkthrough.

## Deployment configuration

Production is split across a Vercel Next.js project (`apps/web`), the `berth-control` Cloudflare Worker with the existing `berth-control` D1 database and `berth-executions` Queue, and a native Python Render web service. The Worker and Render service are dedicated BERTH resources. Deploy configs stay in `apps/control-plane/wrangler.toml` and `apps/runner/render.yaml`.

The browser talks to the Worker through the same-origin Next.js BFF. The Worker requires an authenticated owner session and CSRF protection for mutation routes. The Python runner accepts only Worker-authenticated internal calls. Provider credentials remain in Render secret environment variables; signing and session keys remain Cloudflare Worker secrets. No secret belongs in `NEXT_PUBLIC_*`, repository files, logs, receipts, screenshots, or public showcase data.

Required deployment values are documented without values in [`apps/web/.env.example`](apps/web/.env.example) and `apps/runner/render.yaml`. Existing authenticated platform connections and Cortensor environment credentials are used; do not copy secrets into this repository. OpenAI fallback is default-deny and no paid OpenAI call is required for BERTH.

## CLI

`python -m berth scenario <file>` validates the explicitly simulated one-dimensional example. `python -m berth validate-manifest <file>` applies semantic checks to a manifest; the contract JSON Schema must also be applied for full schema validation. This CLI does not dispatch jobs or infer.

## Evidence and limits

The live usage ledger accounts for each reserved Cortensor SDK transport request and holds unknown outcomes conservatively. The owner authorized one cumulative test grant of 30 attempts and 50,000 tokens. The latest verified D1 read showed 5 attempts and 42,142 conservatively accounted tokens: one successful 116-token direct HTTP smoke and four SDK attempts with unknown outcomes. The unknown reservations are not a measurement of provider consumption. The nominal test-grant remainder was at most 25 attempts and 7,858 tokens at that read, before unseen reservations or provider usage; no further live request should be made unless its full conservative bound fits the current durable grant and provider entitlement. The provider dashboard’s recorded request counters are not confirmed provider-enforced limits, and its dated Free Plan snapshot is not continuously refreshed telemetry.

See [the acceptance matrix](ACCEPTANCE_MATRIX.csv), [implementation evidence](docs/implementation-evidence.md), [Cortensor observations](docs/cortensor-observations.md), [Building Blocks Tested](docs/building-blocks-tested.md), and [What We Learned](docs/what-we-learned.md) for mode-separated, reproducible results.

## Current release state

BERTH must not be called complete until each applicable criterion is independently verified. The current documented status is in [STATUS.md](STATUS.md); known external dependencies are in [BLOCKERS.md](BLOCKERS.md). Gemma4 testing remains conditional on team coordination. Paid OpenAI inference remains disabled without a separate explicit budget authorization.
