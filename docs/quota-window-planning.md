# Declared quota windows

The deterministic planner endpoint (`POST /api/v1/plans` through the authenticated control plane; `POST /internal/plan` on the runner) accepts an optional `quota_timeline` in addition to the existing `windows`. Neither endpoint dispatches work. This path compiles caller-declared policies; it does not query Cortensor or certify provider capacity.

- `epoch` is start slot zero, an ISO timestamp with a known UTC offset.
- `slot_seconds` gives constant elapsed seconds between possible start instants.
- `policies` lists separate constraints. Use `ROLLING` with `rolling_seconds`, or `CALENDAR_DAY`, `CALENDAR_WEEK` (Monday start), or `CALENDAR_MONTH` with an IANA `timezone`. Each policy needs a `dimension` matching the job envelope and a numeric `cap`.
- `prior_usage` is required, even if empty. Supply complete timestamped, conservatively accounted usage for the applicable lookback, with `dimension`, `timestamp` and `amount`. Include applicable outstanding holds. Do not send an empty list if the history is unknown, or reuse aggregate counters as request-level evidence.
- Rolling quotas use `(candidate start - duration, candidate start]` and don't reset at midnight. Calendar quotas charge starts in `[local period start, next local period start)`; a DST transition changes the elapsed duration, not the local reset time. Ambiguous or skipped reset boundaries are rejected instead of guessing.
- The response returns normalized `quota_windows` so the integer constraints can be independently replayed. Explicit `windows` continue to apply at the same time, for example for a separate capped workspace budget. A prior over-cap window can conservatively make the entire plan infeasible. It is never silently discarded.

Example addition to an ordinary planner request:

```json
{
  "quota_timeline": {
    "epoch": "2026-12-18T23:30:00Z",
    "slot_seconds": 1800,
    "policies": [
      {"dimension": "requests", "basis": "ROLLING", "cap": 2, "rolling_seconds": 3600},
      {"dimension": "requests", "basis": "CALENDAR_DAY", "cap": 10, "timezone": "Africa/Lagos"}
    ],
    "prior_usage": [
      {"dimension": "requests", "timestamp": "2026-12-18T23:00:01Z", "amount": 1}
    ]
  }
}
```

This is local planning evidence. The separate measured-workload approval path still uses its existing cumulative budget and does not consume a declared quota timeline. This addition does not generate local-time recurrence, change runtime quota guards, authorize a job, or reserve provider capacity. Hosted verification is pending.

Reproduce with `python -m unittest tests.test_quota_windows -v` and `python -m unittest discover -s apps/runner/tests -p test_runtime_api.py -v` after the checked-in runner install.
