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

The original five-scenario envelope is declared synthetic input. A separate live profile now exists with one successful OpenMinion observation; that sample is too small to validate a production demand distribution. The original synthetic result is not rewritten to use it. The full JSON preserves prediction error, remaining headroom, request amplification and planning time for each synthetic decision.

## Separate replay of one live trace

The frozen synthetic protocol and result file above are unchanged. A separate replay of the signed production run is available at [`../evidence/live/real-trace-replay-20261218.json`](../evidence/live/real-trace-replay-20261218.json). Its input is the independently verified `oss-20b` receipt, the one-sample measured profile, and the D1 grant snapshot recorded before the pending schedule. Replay code is deterministic and sends no inference: `.venv/bin/python scripts/replay_live_trace.py`.

| Strategy | Requested | Admitted | Observed | Predicted tokens | Actual tokens | Overestimate | Preserves prior unresolved holds |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Naive, 1 request / 1,000 tokens | 1 | 1 | 1 success | 1,000 | 970 | 30 | No |
| Historical successful average, n=1 | 1 | 1 | 1 success | 970 | 970 | 0 | No |
| BERTH, reservation envelope | 1 | 1 | 1 success | 3,006 | 970 | 2,036 | Yes |

All three approaches admit the observed run. This trace does not show a capacity violation avoided or a reduction in request amplification. BERTH's conservative reservation reduces nominal cumulative-grant headroom and overestimates the observed consumption by 2,036 tokens. The prior seven unresolved attempts remain held at 70,628 tokens. Provider rolling-window usage, deadline misses, false rejections, and actual planning time are unknown from this trace. One run is not statistically meaningful and does not justify a claim about provider reliability, workload distributions, or general BERTH superiority.

This is a trace-conditioned comparison, not a new independent workload sample. Naive and historical strategies deliberately ignore the unresolved hold in their admission arithmetic; the comparison exposes that modeling difference, not evidence that baseline provider capacity was actually free. The BERTH plan export records provider capacity as `UNKNOWN_NOT_RESERVED`.
