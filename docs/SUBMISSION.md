# Cortensor Hackathon #5 submission package

## Submission summary

**BERTH — know what ran, what it used, and what is safe to run next.** BERTH helps OpenMinion developers account for provider usage when application validation fails or a request outcome is uncertain, then gate later work against an explicit internal budget. The showcase is public and keyless; its scenarios are synthetic.

- **Source:** [ometere123/berth](https://github.com/ometere123/berth), branch `work`.
- **Public experience:** [BERTH showcase](https://berth-console-eight.vercel.app/showcase); judges need no credentials.
- **Setup:** [keyless quickstart](QUICKSTART.md).
- **SDK flow:** OpenMinion 0.1.27 `Agent` and registered local read-only tool run in the worker; BERTH uses a guarded SDK completion path with a provider adapter to capture usage and validates typed output and application predicates. Cortensor native function calling is not claimed. See [Building Blocks Tested](building-blocks-tested.md).
- **Working example:** saved live receipt and sanitized observation in [`evidence/live/`](../evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json). Reproduce authenticity and policy traces using the commands below; no new inference is required.
- **Video:** [2:18 captioned demo](../evidence/hosted/berth-hackathon5-demo-20261218.mp4), within the official 1–5 minute range. It is a recording of the public UI and saved evidence, not a fresh run; narration is locally synthesized.
- **Building Blocks Tested:** [versioned integration notes and findings](building-blocks-tested.md).
- **What We Learned:** [measured result, tradeoffs, and upstream feedback](what-we-learned.md).
- **Evaluation:** [frozen protocol](benchmark-protocol-2026-12-19.md) and [synthetic offline replay](../evidence/local/hackathon-failure-matrix-20261219.json).

## Reproduction

From a clean clone with Python 3.12 and Node.js 22:

```bash
python -m venv .venv
. .venv/bin/activate
bash apps/runner/install_runtime.sh
python -m berth verify-receipt evidence/live/openminion-scheduled-occurrence-5740470a-receipt.json --trust-store docs/BERTH_RECEIPT_TRUST.json
python -m berth verify-plan evidence/live/production-capacity-plan-rev3-20261218.json
python scripts/replay_corrected_live_trace.py
python scripts/replay_hackathon_failure_matrix.py
python scripts/build_evidence_manifest.py --check
```

These commands do not use Cortensor or OpenAI credentials and do not write to production. The live run is a committed, sanitized historical observation; the policy matrix is explicitly synthetic. Full functional suites are listed in the [quickstart](QUICKSTART.md).

## Verified outcome and limitation

The recorded production task used OpenMinion 0.1.27 with Cortensor `oss-20b`, executed a registered read-only tool, passed typed-output and four deterministic workload checks, and settled 1,070 provider-reported tokens in 184.781 seconds. The profile has only three complete observations (two application successes and one failure). It is not a reliability or quota estimate.

The frozen synthetic replay finds that a fixed persistent queue with the same per-request envelope and caps matches BERTH's safety and capacity outcomes in the tested cases. The one-trace saved replay also shows BERTH's 16,000-token envelope far above observed use. This submission therefore demonstrates durable accounting and explicit uncertainty handling, while reporting that the incremental value of BERTH's planner over a simpler queue remains unproven. The product recommendation is to keep the simpler queue and ledger as the core and keep batch optimization out of the critical workflow until it shows a measured gain.

## Official event requirements and submission state

The prepared local revision is `5bd478c575baf788a926ca0e57cb73f2be7b9fb6`; a read-only `ls-remote` check confirmed GitHub `work` is still at `8cadc2e965b3a830d9b93495830f1541cd09e8ad`. The latest Clearing-family UI and submission materials are therefore not public yet. The existing production URL remains available, but it has not been redeployed with this local visual revision. Review the local commit before authorizing a push or redeploy.

The [official DoraHacks Hackathon #5 page](https://dorahacks.io/hackathon/2418/detail) describes a small working agent using OpenMinion Python SDK 0.1, a useful repeatable workflow, a real model-backed 1–5 minute demo, a public source repository with setup instructions, an SDK workflow explanation, **Building Blocks Tested**, and **What We Learned**. It asks builders to report what worked, broke, and could improve. Cortensor Portal use is encouraged but optional for qualification. The listed build deadline is December 18, 2026 in Pacific Time; the exact cutoff timezone display and remaining time must be checked on DoraHacks at submission.

Official judging weights are working/useful outcome 25%, meaningful OpenMinion use 20%, reproducibility/demo 20%, building-block findings 25%, and Cortensor builder relevance 10%. BERTH's strongest defensible evidence is one successful model-backed workflow, offline receipt/trace reproduction, and a candid finding that a simpler persistent queue matches the modeled safety outcomes. The limited live sample and synthetic comparator constrain the claims.

The event page says to fork/clone/star OpenMinion, follow OpenMinion and Cortensor on GitHub and X, submit a DoraHacks project entry, and link the public project/materials in a PR to the dedicated Hackathon #5 repository. The repository URL was to be announced before kickoff; its identity has not been confirmed from official event text available here. The public `cortensor/community-projects` repo has general contribution instructions and other Hackathon #5 entries, but that is not proof it is the dedicated required destination. Fork/star/follow state is not verified in this environment. **This local package is prepared for review, but these changes are not yet on the public branch or live site; participation steps, destination and live submission status remain unverified.** Confirm the exact PR destination and event cutoff on DoraHacks, complete any account-specific participation steps, then publish the BUIDL and required PR only after the owner authorizes external publication.

The current published source branch is public. No DoraHacks BUIDL, external project PR, upstream issue, or fix PR has been created by this work. See [upstream findings](what-we-learned.md) before proposing SDK changes; related OpenMinion work is already open.
