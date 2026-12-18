# BERTH release record

## Current verification checkpoint — 2026-12-18

BERTH has one successful, authenticated production OpenMinion 0.1.27 workflow against Cortensor `oss-20b`, a provisional measured profile, an independently constraint-checked and exact-hash-approved plan, and an independently verified Ed25519 run receipt. A one-run Queue schedule bound to that plan is pending its due occurrence at the latest evidence timestamp. This is not a completed release or an official Hackathon #5 submission.

The successful workflow called the registered read-only `lookup_berth_reference` tool, returned typed output, and passed four supplied acceptance predicates. Its one provider attempt settled at 970 tokens and 56.730 seconds. The profile has one sample. The approved plan uses a conservative 3,006-token admission envelope and states that provider capacity is unknown and not reserved. The [sanitized live receipt](evidence/live/openminion-run-4e3be0b2-receipt.json), [plan evidence](evidence/live/production-capacity-plan-20261218.json), [single-trace replay](evidence/live/real-trace-replay-20261218.json), and [status record](STATUS.md) preserve scope and limitations.

At the last D1 inspection before the pending schedule, 10 of 30 grant attempts and 72,404 of 100,000 conservative tokens were accounted; seven null-usage attempts retained 70,628 tokens. Historical owner Portal totals were not apportioned to those attempts. The schedule must be checked after dispatch and must terminate after its single authorized run.

The historical production job that settled 690 tokens before an application `ValueError` has no retained response body, so its exact failing field cannot be reconstructed. Offline OpenMinion 0.1.27 fixtures classify the known response cases without exposing prompts, reasoning or output. See [current limitations](docs/LIMITATIONS.md), [the 88-row matrix](ACCEPTANCE_MATRIX.csv), and [implementation evidence](docs/implementation-evidence.md).

## Historical checkpoint — 2026-12-17

At this earlier checkpoint, BERTH had a direct Cortensor smoke request, guarded OpenMinion fixtures, a deterministic planner, a synthetic benchmark, local signed fixture receipts, and an isolated synthetic plan → approval → Queue schedule test. No successful typed model-backed OpenMinion workflow or scheduled production execution had been verified. This historical note is superseded by the current D1 and source state above.

A future release entry must name its exact commit, successful CI run, deployed revisions, live SDK receipt, and individually verified acceptance criteria. A test or implementation claim alone does not establish a production release.
