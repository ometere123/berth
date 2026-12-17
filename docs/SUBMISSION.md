# Hackathon submission draft — hold for release gate

**Do not submit this draft as a completed product.** At 2026-12-17 08:30 UTC, the official [`cortensor/community-projects`](https://github.com/cortensor/community-projects) `main` README requested a project directory, `README.md`, `STATUS.md`, `RELEASE.md`, a root `PROJECTS.yml` entry, MIT license compliance, and a review PR from a developer branch. The current root listing did **not** contain `PROJECTS.yml`, so its README and tree disagree; do not invent an entry or choose a submission location from that text alone. The Hackathon #5 documentation URL returned HTTP 403 in this environment, so the track-specific form, deadline and any newer instructions remain unverified here. Recheck organizer instructions before publishing.

## Draft PR title

BERTH: evidence-backed capacity planning for Cortensor OpenMinion workloads

## Draft PR body

BERTH is a capacity decision and controlled-execution console for Cortensor builders. It records OpenMinion inference attempts through an authoritative D1 grant ledger, keeps uncertain outcomes reserved, uses OR-Tools CP-SAT and an independent verifier for admission decisions, and attaches signed evidence to completed jobs. The public showcase is keyless and explicitly synthetic.

Source: [ometere123/berth](https://github.com/ometere123/berth). Public demo: [BERTH showcase](https://berth-console-eight.vercel.app/showcase). Reproduction: [Quickstart](QUICKSTART.md). Benchmark: [protocol and results](BENCHMARKS.md). Building-block findings: [report](building-blocks-tested.md) and [What We Learned](what-we-learned.md).

Draft maintainer feedback is [prepared for review](maintainer-feedback-drafts.md); it has not been filed as an original bug or upstream fix PR.

**Release evidence still required before this PR may claim a finished live integration:** successful typed Cortensor-backed OpenMinion workflow with useful tool call; a measured production profile; plan approval and bounded hosted scheduled execution; signed live receipt; complete tenant/security verification; exact final green CI; and the remaining applicable acceptance criteria. No prize, user-adoption or provider-capacity claim is made.

The local [release record](../RELEASE.md) is a development changelog, not an official release declaration. The source is MIT licensed in [LICENSE.md](../LICENSE.md). No official submission PR has been opened or represented as accepted.
