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
.venv/bin/python scripts/run_local_vertical_e2e.py
.venv/bin/python scripts/test_local_workspace_isolation.py
```

Verify the sanitized production evidence and regenerate the public evidence download without making provider requests:

```bash
.venv/bin/python -m berth verify-receipt evidence/live/openminion-run-af26ef07-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
.venv/bin/python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json
.venv/bin/python scripts/replay_corrected_live_trace.py
python scripts/build_public_evidence_bundle.py
python scripts/build_evidence_manifest.py --check
```

The receipt command should report valid integrity and authenticity. The plan verifier checks the exported finite constraints and profile envelope; it does not assert backend hash authenticity because private context is omitted. The current D1 point-in-time snapshot is [here](../evidence/hosted/production-ledger-observation-20261218T083404Z.json), and the hosted deployment verification is [here](../evidence/hosted/deployment-verification-20261218T0843Z.json). The replay is one real trace and is not statistically meaningful; it contrasts an 815-token observation with the 16,000-token internal BERTH envelope. It makes no provider request and reports the visible 16,000-token BERTH envelope versus 815 observed tokens.

The runner's pinned OpenMinion installation uses [`apps/runner/install_runtime.sh`](../apps/runner/install_runtime.sh). The [CI workflow](../.github/workflows/ci.yml) is the authoritative clean-install sequence, including dependency audits, Wrangler dry run, browser tests and evidence-manifest verification.

For the synthetic benchmark: `.venv/bin/python -c "from berth.benchmark import report; import json; print(json.dumps(report(), indent=2))"`. Compare to the committed [raw results](../evidence/local/benchmark-20261216.json); elapsed planning milliseconds naturally vary by machine. The benchmark sends no inference.

Verify a portable fixture receipt using the trusted-key command in [receipt verification](receipt-verification.md). Do not treat its ephemeral local key as a production trust anchor. The local vertical test issues no Cortensor request. Its first D1 checkpoint must report `unknown_usage_profiles: 1`, `enabled_schedules: 0` and `signed_receipts: 1`. It then seeds a **synthetic** measured profile in disposable D1, verifies plan → exact-hash approval → bounded Queue schedule, and tests zero-admission approval denial under synthetic quota pressure. Inspect [the labeled result](../evidence/local/plan-bound-schedule-fixture-20261217.json). This later fixture does not establish a live profile, actual scheduled execution, or provider reservation.
