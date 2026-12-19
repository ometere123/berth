An OpenMinion request can finish at the provider and still fail the task. Or it can time out after Cortensor accepted it. The developer sees no answer, but the usage may already be real. Retrying can repeat the work. Forgetting the attempt can overspend a shared budget.

BERTH makes that uncertainty visible.

This is a saved production run, not fresh inference. OpenMinion 0.1.27 ran a read-only lookup tool. Typed output passed four deterministic checks. Cortensor reported 1,070 tokens and 184.781 seconds. The signed receipt verifies offline.

Before each provider request, BERTH records a reservation. When Cortensor reports usage, the ledger settles it. When the outcome is unknown, the hold stays in place. Operators can see what happened and what may safely proceed.

The limit is clear too. The profile has only three complete observations. A plan allowed 16,000 tokens for a later run that used 1,070. That bound is conservative. It is not calibrated consumption or a promise of provider capacity.

Our failure matrix is a synthetic offline replay, not three independently deployed implementations. In its tested cases, a simple persistent queue matched BERTH on safety and admission. We have not shown that the planner earns its complexity. A durable ledger and queue may be enough.

The integration also exposed an OpenMinion compatibility boundary: the high-level Agent route returned a function-contract error twice with this pinned SDK and provider configuration. We do not claim an upstream defect. Existing OpenMinion work already covers related timeout and validation details. Our useful feedback is to preserve request usage and safe run identifiers when a response fails.

Inspect the source, replay the offline evidence, and verify the receipt yourself. BERTH shows what is known, what remains uncertain, and what the evidence cannot yet prove.
