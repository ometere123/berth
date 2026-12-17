# Independent judge guide

**Current release verdict: incomplete.** This guide distinguishes the deployed public experience from the still missing live OpenMinion proof. It does not ask a judge to supply a provider key.

1. Open [the public showcase](https://berth-console-eight.vercel.app/showcase). Anonymous visitors can change quantities, token and request limits, and unresolved exposure without using Cortensor. Reduce the token budget to zero to see the binding constraint. Download the labeled `SYNTHETIC` scenario JSON.
2. Read the [frozen benchmark protocol](benchmark-protocol-2026-12-16.md), [machine-readable results](../evidence/local/benchmark-20261216.json), and [comparison](BENCHMARKS.md). The neutral case ties; quota pressure favors BERTH on modeled violation avoidance while BERTH admits fewer jobs. All outcomes are authored synthetic fixtures.
3. Inspect the [production D1 read](../evidence/hosted/d1-ledger-read-20261217.json). Five attempts and four unresolved holds are real control-plane records. The four Portal successes are owner-observed provider events, not successful BERTH workflows.
4. Run the [keyless local checks](QUICKSTART.md). The browser-to-Worker-to-fixture-runner path verifies signed receipt integrity and refuses plan-bound scheduling without a complete measured profile. A separate [isolated synthetic profile](../evidence/local/plan-bound-schedule-fixture-20261217.json) tests the positive plan, exact-hash approval and Queue schedule wiring, then denies approval when quota pressure admits zero jobs. It sends zero provider requests and does not execute the delayed schedule.
5. Review the [88-row matrix](../ACCEPTANCE_MATRIX.csv), [building blocks tested](building-blocks-tested.md), [product findings](what-we-learned.md), and [current limitations](LIMITATIONS.md) before treating any claim as complete.

Production owner sign-in is required for private evidence. No public route can consume the owner grant. A judge cannot currently inspect a successful production OpenMinion replay because none has been verified. The public showcase does not depict one.
