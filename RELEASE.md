# BERTH release record

## Current verification checkpoint — 2026-12-18

BERTH has no verified production release or official Hackathon #5 submission. The public console and synthetic showcase are deployed, and the control plane, D1, Queue, Cron and Render runner exist. A direct Cortensor smoke request succeeded, but no useful typed Cortensor-backed OpenMinion workflow has completed and been independently verified.

The latest production D1 observation contains eight cumulative attempts, 70,744 conservatively accounted tokens, and seven attempts with unknown token consumption holding 70,628 tokens. The 30-attempt / 100,000-token cumulative grant includes its auditable 50,000-token extension. Two partial telemetry profiles have zero complete samples; there is no verified production plan or schedule. Both production run receipts are `UNKNOWN_OUTCOME`.

The current worktree includes a revised one-completion OpenMinion SDK path, responsive graphite/violet UI refinements, updated screenshots and evidence. These changes are not yet represented by a commit, CI run or production deployment. See [STATUS.md](STATUS.md), [the acceptance matrix](ACCEPTANCE_MATRIX.csv), and [current limitations](docs/LIMITATIONS.md).

## Historical checkpoint — 2026-12-17

At this earlier checkpoint, BERTH had a direct Cortensor smoke request, guarded OpenMinion fixtures, a deterministic planner, a synthetic benchmark, local signed fixture receipts, and an isolated synthetic plan → approval → Queue schedule test. No successful typed model-backed OpenMinion workflow or scheduled production execution had been verified. This historical note is superseded by the current D1 and source state above.

A future release entry must name its exact commit, successful CI run, deployed revisions, live SDK receipt, and individually verified acceptance criteria. A test or implementation claim alone does not establish a production release.
