# Hackathon submission draft — hold for release gate

**Do not submit this draft as a completed product.** The official [`cortensor/community-projects`](https://github.com/cortensor/community-projects) repository currently describes a project directory, `README.md`, `STATUS.md`, `PROJECTS.yml` entry and a review PR. Its README was checked on 2026-12-17; confirm the Hackathon #5 track-specific form and deadline against the official rules before publishing.

## Draft PR title

BERTH: evidence-backed capacity planning for Cortensor OpenMinion workloads

## Draft PR body

BERTH is a capacity decision and controlled-execution console for Cortensor builders. It records OpenMinion inference attempts through an authoritative D1 grant ledger, keeps uncertain outcomes reserved, uses OR-Tools CP-SAT and an independent verifier for admission decisions, and attaches signed evidence to completed jobs. The public showcase is keyless and explicitly synthetic.

Source: [ometere123/berth](https://github.com/ometere123/berth). Public demo: [BERTH showcase](https://berth-console-eight.vercel.app/showcase). Reproduction: [Quickstart](QUICKSTART.md). Benchmark: [protocol and results](BENCHMARKS.md). Building-block findings: [report](building-blocks-tested.md) and [What We Learned](what-we-learned.md).

**Release evidence still required before this PR may claim a finished live integration:** successful typed Cortensor-backed OpenMinion workflow with useful tool call; a measured production profile; plan approval and bounded hosted scheduled execution; signed live receipt; complete tenant/security verification; exact final green CI; and the remaining applicable acceptance criteria. No prize, user-adoption or provider-capacity claim is made.
