# BERTH status — 2026-12-18 08:10 UTC

**Release verdict: incomplete.** A previous authenticated OpenMinion workflow completed successfully and produced a signed receipt, a provisional measured profile and an exact-profile plan. The latest saved-revision run received a settled provider response but failed one user acceptance predicate. The one-run scheduled occurrence also completed at the provider but BERTH rejected its truncated output. The correction for the latest citation mismatch is tested in source; its Render deployment and one bounded corrected run are still required. There is no active job or schedule.

## Source, CI and deployments

- Repository: [ometere123/berth](https://github.com/ometere123/berth), branch `work`, source `6e5164c6815748620dc4604dd4bead663cb892fe`.
- Exact source GitHub Actions run [#49](https://github.com/ometere123/berth/actions/runs/50253491911) passed. CI ran 82 core tests, 63 runner tests, 18 control-plane tests, security audits, TypeScript, Wrangler dry run, production frontend build, local vertical workflow, tenant-isolation workflow, and 16 browser tests (2 configured skips).
- Vercel production is READY for `6e5164c`; console: [berth-console-eight.vercel.app](https://berth-console-eight.vercel.app), showcase: [public synthetic showcase](https://berth-console-eight.vercel.app/showcase).
- Cloudflare `berth-control` remains on Worker version 35; no Worker code changed in `6e5164c`. D1, execution queue, dead-letter queue and the existing one-minute Cron remain configured.
- Render free service remains live, but its latest deployment still serves source `3ddcc2c`. It reports OpenMinion 0.1.27, a 240-second SDK/provider cap, 768 output tokens, one provider request per workload, zero retries and disabled paid fallback. The `6e5164c` source-selection correction has not yet been verified on Render.

## Production execution evidence

- Successful run `4e3be0b2-6db0-44d3-8d5b-fb1803c692b6` used the normal owner login and traversed the hosted BFF → Worker/D1/Queue → Render → OpenMinion → Cortensor path. Its registered `lookup_berth_reference` tool executed; typed output, citation checks and all four user predicates passed. One `oss-20b` request settled at 970 tokens and 56.730 seconds. Profile `06888bdd-7ff2-4d0b-8d2d-6aebf6ae0b3c` has one successful sample and remains provisional. Receipt `1b7593e6-cb3c-41a6-b5d2-d50ab3a42cc1` verifies with the pinned Ed25519 trust store.
- The latest revision-3 job `aebc48f1-03d7-4b3d-9032-f74a13faafa4` invoked the registered tool once and received Cortensor HTTP 200 (`oss-20b`, 1,033 provider tokens, 61.742 seconds, `finish_reason=stop`). BERTH rejected its output because the required `berth:execution:v1` citation predicate failed; three other predicates passed. The safe receipt and observation are [`openminion-run-aebc48f1-receipt.json`](evidence/live/openminion-run-aebc48f1-receipt.json) and [`openminion-run-aebc48f1-observation.json`](evidence/live/openminion-run-aebc48f1-observation.json). The production output body was not retained.
- Commit `6e5164c` routes reservation questions to the reviewed execution reference. A deterministic fixture uses the exact submitted question and all four original predicates; it passes. CI #49 passed this source. It has not yet been observed in a new live result.
- The earlier single scheduled run is consumed and disabled. Provider HTTP 200 settled at 1,052 tokens, but the 512-token generation limit ended with truncation and the application rejected the output. This is a signed failure receipt, not a successful scheduled workload.
- The earlier job `d8593e06-e19e-439b-9979-739d3aacc641` returned provider HTTP 200 (690 tokens, 33.645 seconds) followed by an SDK/application `ValueError`. Its sanitized response body and exact failing substep were not retained. Offline fixtures classify a ValueError in SDK response normalization and prove that settled provider usage remains settled even when application validation rejects. No original response is reconstructed and no upstream defect is claimed.

## Planning, schedule and ledger

- The existing production plan `cb8eb5b8-cbd5-477d-8fc2-4547527f1c98` was independently verified and approved for the earlier successful revision-2 profile. Its approval is now expired; do not reuse it. The old schedule `0e56252e-d3ae-4a1b-92d5-ef8ecf8542ec` is disabled and its occurrence was not a successful application run.
- Read-only D1 snapshot at `2026-12-18T08:07:47Z`: cumulative authorization **30 attempts / 100,000 tokens**; **12 attempts**, **3,861 confirmed provider tokens**, **70,628 unresolved token exposure across 7 attempts**, **74,489 total conservatively accounted**, and **18 attempts / 25,511 nominal tokens remaining**. No attempt was reserved at snapshot time. No unresolved hold has been released or assigned aggregate Portal usage.
- D1 also reported zero nonterminal jobs, zero active schedules, six profiles, one approved-but-expired plan, six receipts, one successful job and two failed jobs. The owner-observed Free Plan Portal snapshot is historical (Dec 16); current provider rolling quota is unknown. Its request counters are recorded rollout telemetry, not provider-enforced limits.

## Verification and acceptance

The latest matrix has 88 rows: **24 PASS, 28 IN_PROGRESS, 35 NOT_RUN, 1 BLOCKED**. Only demonstrated gates are PASS; a settled provider response with failed user predicates does not count as a successful workflow. Gemma4 remains conditional on team coordination and paid OpenAI remains disabled.

## Remaining release gates

1. Wait for the authorized Render service's source to match the tested `6e5164c` correction and verify `/healthz`.
2. Re-read D1 immediately before a single corrected, no-retry `oss-20b` workflow. Preserve the seven existing holds and stop if the attempt or token headroom guard fails.
3. On successful accepted output only, independently verify its receipt and measured profile; produce a fresh exact-profile plan, approve that plan, then create one bounded plan-bound schedule. Verify its one occurrence, accounting, receipt and automatic disablement. Do not reuse an expired plan or replay an uncertain job.
4. Refresh the real-trace replay and submission docs from actual results, regenerate the evidence manifest, update applicable matrix rows, deploy the final revision and wait for green CI on that exact commit.
5. The existing 88-second walkthrough is a silent public showcase recording, not the requested live private workflow demo. Keep it labeled honestly; a narrated recording remains unverified.

See [implementation evidence](docs/implementation-evidence.md), [Cortensor observations](docs/cortensor-observations.md), [benchmarks](docs/BENCHMARKS.md), [limitations](docs/LIMITATIONS.md), and [submission state](docs/SUBMISSION.md).
