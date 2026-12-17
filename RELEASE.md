# BERTH release record

## Development state — 2026-12-17

BERTH has no verified production release or official Hackathon #5 submission. The public console and synthetic showcase are deployed, and the control plane, D1, Queue, Cron and Render runner exist. A direct Cortensor smoke request succeeded, but no useful typed Cortensor-backed OpenMinion workflow has completed and been independently verified.

Current evidence includes a cumulative D1 grant ledger, guarded provider transport fixtures, a deterministic planner and verifier, a synthetic benchmark, local signed fixture receipts, and an isolated synthetic plan → approval → Queue schedule test. The four historical unknown provider attempts retain 42,026 tokens of conservative reservations. The synthetic schedule was created but not dispatched to a provider.

For exact source, CI, deployment and acceptance status, use [STATUS.md](STATUS.md) and [ACCEPTANCE_MATRIX.csv](ACCEPTANCE_MATRIX.csv). Do not treat this changelog as a production certification. A later release entry must name its exact commit, successful CI run, deployed revisions, live SDK receipt, and individually verified acceptance criteria.
