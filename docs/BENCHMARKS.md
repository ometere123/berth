# Capacity comparison

Protocol: [frozen evaluation](benchmark-protocol-2026-12-16.md). Raw inputs, exact decisions and all per-strategy metrics: [benchmark-20261216.json](../evidence/local/benchmark-20261216.json). Reproduce with `.venv/bin/python -c "from berth.benchmark import report; import json; print(json.dumps(report(), indent=2))"`.

| Synthetic scenario | Naive admitted / violations | Historical average admitted / violations | BERTH admitted / violations |
| --- | ---: | ---: | ---: |
| Neutral | 3 / 0 | 3 / 0 | 3 / 0 |
| Quota pressure with unresolved hold | 4 / 1 | 4 / 1 | 2 / 0 |
| Latency and deadline | 2 / 0 | 2 / 0 | 2 / 0 |
| Provider failure | 2 / 0 | 2 / 0 | 2 / 0 |
| Incomplete telemetry | 2 / 0 | 2 / 0 | 1 / 0 |

All five cases use authored synthetic consumption, outcomes and timing. BERTH avoids one modeled token-cap violation in the pressure case, while admitting fewer jobs in that case and the incomplete-telemetry case. The neutral case ties. All three miss the same modeled deadline in the latency and failure cases. This finite fixture is a reproducible decision comparison, not a live Cortensor performance result, statistical estimate, or proof of operator capacity.

The current envelope is declared, not measured from a completed BERTH SDK workflow. The benchmark cannot validate how well a production profile predicts demand until real successful OpenMinion observations are available. The full JSON preserves prediction error, remaining headroom, request amplification and planning time for each decision.
