# Keyless reproduction

Use Python 3.12 and Node.js 22. Docker and a Cortensor key are not needed for these checks.

```bash
python -m venv .venv
source .venv/bin/activate
bash apps/runner/install_runtime.sh
npm ci --prefix apps/control-plane
npm ci --prefix apps/web
.venv/bin/python -m unittest discover -s tests
.venv/bin/python -m unittest discover -s apps/runner/tests
npm run check --prefix apps/control-plane
npm run build --prefix apps/web
.venv/bin/python scripts/build_evidence_manifest.py --check
.venv/bin/python scripts/run_local_vertical_e2e.py
.venv/bin/python scripts/test_local_workspace_isolation.py
.venv/bin/python scripts/build_evidence_manifest.py
.venv/bin/python scripts/build_evidence_manifest.py --check
```

Verify the sanitized production evidence and regenerate the public evidence download without making provider requests:

```bash
.venv/bin/python -m berth verify-receipt evidence/live/openminion-run-af26ef07-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
.venv/bin/python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json
.venv/bin/python scripts/replay_corrected_live_trace.py
python scripts/build_public_evidence_bundle.py
python scripts/build_evidence_manifest.py --check
```

The receipt command should report valid integrity and authenticity. The plan verifier checks the exported finite constraints and profile envelope; it does not assert backend hash authenticity because private context is omitted. The latest read-only owner ledger is recorded [here](../evidence/hosted/owner-ledger-refresh-20261218T1515Z.json); the source-matched Worker deployment and bindings are recorded [here](../evidence/hosted/cancellation-and-accounting-deploy-25c001e-20261218.json); the post-onboarding ledger is also embedded in the [hosted registration record](../evidence/hosted/self-service-onboarding-20261218.json). Migration 0021 evidence is [here](../evidence/hosted/d1-migration-0021-self-service-20261218.json). The replay is one real trace and is not statistically meaningful; it contrasts an 815-token observation with the 16,000-token internal BERTH envelope and makes no provider request. Hosted no-provider registration is verified; a real tenant-owned BYOK run remains unverified.

The runner's pinned OpenMinion installation uses [`apps/runner/install_runtime.sh`](../apps/runner/install_runtime.sh). The [CI workflow](../.github/workflows/ci.yml) is the authoritative clean-install sequence, including dependency audits, Wrangler dry run, browser tests and evidence-manifest verification. The local vertical and workspace-isolation scripts refresh dated synthetic artifacts in `evidence/local/` and `docs/screenshots/`; the first manifest check verifies the committed tree, while the final build/check records the outputs of that local run in the disposable clone.

For the synthetic benchmark: `.venv/bin/python -c "from berth.benchmark import report; import json; print(json.dumps(report(), indent=2))"`. Compare to the committed [raw results](../evidence/local/benchmark-20261216.json); elapsed planning milliseconds naturally vary by machine. The benchmark sends no inference.

Verify a portable fixture receipt using the trusted-key command in [receipt verification](receipt-verification.md). Do not treat its ephemeral local key as a production trust anchor. The local vertical test issues no Cortensor request. Its first D1 checkpoint must report `unknown_usage_profiles: 1`, `enabled_schedules: 0` and `signed_receipts: 1`. It then seeds a **synthetic** measured profile in disposable D1, verifies plan → exact-hash approval → bounded Queue schedule, and tests zero-admission approval denial under synthetic quota pressure. Inspect [the labeled result](../evidence/local/plan-bound-schedule-fixture-20261217.json). This later fixture does not establish a live profile, actual scheduled execution, or provider reservation.

The latest independent clean-clone reproduction is recorded in [`clean-clone-verification-843203f-20261218.json`](../evidence/local/clean-clone-verification-843203f-20261218.json); it was run from a fresh public clone with no credentials or provider calls. The earlier [`clean-clone-verification-b103d9e-20261218.json`](../evidence/local/clean-clone-verification-b103d9e-20261218.json) also records a content-tamper rejection check. For the deterministic CLI example, run `.venv/bin/python -m berth scenario BERTH_Builder_Package/fixtures/illustrative_capacity_scenario.json`; it is synthetic and makes no provider call.
