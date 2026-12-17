# Current limitations

- Two historical production OpenMinion jobs ended `UNKNOWN_OUTCOME`. The Portal owner saw four successful provider requests totaling 7,360 tokens and one failed request, but BERTH cannot map the aggregate to the four unknown attempt IDs. D1 retains 42,026 tokens in unknown reservations. No completed typed SDK workflow is verified.
- Production has no measured workload profile, verified capacity decision, approved schedule execution, signed live run receipt or consented demand contract. The evidence-backed planning and plan-bound schedule paths are implemented and locally tested, but their positive hosted paths remain unverified.
- The deployed private console uses one owner principal. Multi-workspace membership, roles and tenant isolation are not complete. This limits operator-facing cross-workspace demand aggregation.
- The Portal Usage snapshot is dated owner evidence, not live quota telemetry. BERTH's cumulative D1 grant is its own hard policy; recorded Portal request counters are not represented as provider-enforced limits.
- The 120-second provider timeout is above four observed successful latencies but is not a measured tail guarantee. Render free-tier cold starts and queue delays remain operational uncertainties.
- The public showcase and benchmark are explicitly synthetic. The benchmark has five authored cases and no statistical significance; there is no production profile prediction-accuracy result.
- A signed receipt proves issuer-signed bytes and tamper detection, not factual quality, provider truth, or network capacity reservation. Current signed browser fixture receipts use an ephemeral local test key.
- OpenMinion task delegation, durable memory, native skills and permission workflows are not fully integrated. Gemma4 requires separate team coordination; paid OpenAI fallback remains disabled.
- No complete 1–5 minute live product video or official hackathon submission PR has been produced.

See [status](../STATUS.md), [acceptance matrix](../ACCEPTANCE_MATRIX.csv), and [security policy](security-and-privacy.md) for the exact evidence and boundaries.
