# Capacity comparison

Protocol: [frozen evaluation](benchmark-protocol-2026-12-16.md). Raw inputs, exact decisions and per-strategy metrics: [synthetic benchmark JSON](../evidence/local/benchmark-20261216.json). Reproduce with `.venv/bin/python -c "from berth.benchmark import report; import json; print(json.dumps(report(), indent=2))"`.

| Synthetic scenario | Naive admitted / violations | Historical average admitted / violations | BERTH admitted / violations |
| --- | ---: | ---: | ---: |
| Neutral | 3 / 0 | 3 / 0 | 3 / 0 |
| Quota pressure with unresolved hold | 4 / 1 | 4 / 1 | 2 / 0 |
| Latency and deadline | 2 / 0 | 2 / 0 | 2 / 0 |
| Provider failure | 2 / 0 | 2 / 0 | 2 / 0 |
| Incomplete telemetry | 2 / 0 | 2 / 0 | 1 / 0 |

The five scenarios are authored synthetic inputs. BERTH avoids one modeled token-cap violation in the pressure case, while admitting fewer jobs there and in the incomplete-telemetry case. Neutral conditions tie; all strategies miss the same modeled deadline in two scenarios. These finite fixtures are not live performance results or statistical evidence.

## Live trace replays

Two independent replays preserve distinct workload/profile revisions. Both are saved-receipt replays; neither sends a provider request.

### Earlier revision-2 run

[`real-trace-replay-20261218.json`](../evidence/live/real-trace-replay-20261218.json) replays a signed 970-token, 56.730-second success against its then-current profile and D1 state.

| Strategy | Predicted tokens | Observed | Admitted | Error (observed − predicted) |
| --- | ---: | ---: | ---: | ---: |
| Naive | 1,000 | 970 | 1 | −30 |
| Historical successful average, n=1 | 970 | 970 | 1 | 0 |
| BERTH envelope | 3,006 | 970 | 1 | −2,036 |

### Corrected revision-3 run

[`real-trace-replay-revision3-20261218.json`](../evidence/live/real-trace-replay-revision3-20261218.json) replays receipt `5703879a-10b4-4bd3-b770-1efb5fc9cced`, a successful 815-token / 43.656-second run. It uses the associated two-run profile (one success), approved plan envelope and the point-in-time D1 ledger (13 attempts, 75,304 accounted tokens, seven unresolved holds). Reproduce with `python scripts/replay_corrected_live_trace.py`.

| Strategy | Predicted tokens | Observed | Admitted | Error (observed − predicted) |
| --- | ---: | ---: | ---: | ---: |
| Naive | 1,000 | 815 | 1 | −185 |
| Historical successful average, n=1 | 815 | 815 | 1 | 0 |
| BERTH internal envelope | 16,000 | 815 | 1 | −15,185 |

All three admit this one trace. BERTH's more conservative envelope preserves the seven unresolved attempts but consumes substantially more modeled headroom. No capacity violation was observed in this one replay, and no baseline superiority is established. Provider rolling quota, live schedule outcome, planning timing, and statistical error bounds are not inferred. The plan is a BERTH admission decision, not an actual Cortensor reservation.

## Interpretation limits

The frozen synthetic protocol remains unchanged. Live replay is useful for inspecting how current evidence affects a single decision and makes tradeoffs visible; it cannot establish general demand, reliability, capacity improvement, model quality, or significance. Do not combine these results into a larger sample or describe replay as a new execution.
