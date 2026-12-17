# BERTH capacity comparison protocol (frozen before evaluation)

Date: 2026-12-16. This protocol uses authored synthetic fixtures and the separately identified owner-observed latency summary. It makes no claim of representative provider performance or statistical significance.

## Comparable decision task

Each strategy receives the same eligible jobs, deadlines, concurrency, token and request windows, existing usage, and unresolved reservations. Every admitted job is scored against the same held-out synthetic realization. The decision horizon is four slots. All hard constraints are checked by BERTH's independent `verify` function. Seed: 20261216.

* Naive: one request and 1,000 tokens per job; ignores retry exposure and uncertainty holds.
* Historical average: one request and 1,500 tokens per job, representing only successful observations; ignores unknown holds.
* BERTH: two requests and 2,000 tokens per job as an explicit conservative envelope; includes unknown holds. These numbers are scenario assumptions, not observed BERTH profiles.

The baseline assumptions are deliberately transparent, not tuned after results. BERTH may reject a job that would have fit in the held-out realization. A baseline may match or beat BERTH in simple scenarios.

## Scenarios and provenance

1. **Neutral:** three jobs, ample capacity, no hold or retry. All approaches should admit all jobs.
2. **Quota pressure:** four simultaneous jobs, 6,000-token window, 2,000-token unknown hold, one synthetic retry. Test overcommit and false rejection.
3. **Latency and deadline:** two overlapping jobs, concurrency one, deadline two slots; synthetic long duration. Test deadline misses.
4. **Provider failure:** two jobs, one synthetic failed first attempt; score successful jobs and request amplification.
5. **Incomplete telemetry:** two jobs, 4,000-token window, 2,000-token hold; BERTH must account for the hold.

All consumption, failure, retry and latency realizations are authored fixtures. The owner-observed successful provider latencies of 17.1, 34.2, 72.4 and 81.8 seconds motivate the latency scenario but are not replayed as individual BERTH runs.

## Metrics and success conditions

Report requested, admitted and successful jobs; deadline misses; token/request capacity violations under the held-out realization; false rejections relative to that realization; actual tokens, requests, request amplification, predicted versus actual use, unknown outcomes, planning milliseconds and remaining capacity. A useful result is one where BERTH avoids at least one modeled violation while exposing any additional rejection; neutral scenarios must remain visible. This is an exploratory finite-fixture comparison, not evidence of a provider-wide improvement.

Missing telemetry remains unknown. Unknown reservations are never converted to measured usage or removed from BERTH's decision. Baseline violations are computed independently from their own admitted schedules and the common realization. The output includes all cases, including ties and adverse results.
