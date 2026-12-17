# Building Blocks Tested

## OpenMinion 0.1.27

The controlled suite instantiates the pinned SDK's typed `Agent`, Pydantic outputs, registered read-only `@tool`, per-job session ID, and OpenAI-compatible text adapter targeting Cortensor's documented endpoint. It exercises text-based tool fallback, multi-request tool turns, actual SDK response parsing, per-attempt D1 reservations and settlement, and typed output. These tests use controlled provider fixtures and send no live model requests.

The Portal compatibility profile does not establish native function calling. BERTH uses OpenMinion's text tool envelope and validates returned citations against its reviewed local corpus. Missing or malformed provider usage, unknown timeout, unacknowledged settlement, 429, authentication failure, unsupported model/endpoint, and redirects fail closed. Each provider-generated completion passes through the reservation boundary.

Retry behavior has two explicit layers. The generated private `llmctl.yaml` sets LLMCTL HTTP retries to zero. The guard may allow a follow-up after a known, acknowledged 502/503/504 only when the pinned Agent emits it; that call requires its own reservation and is bounded by the run and grant caps. Controlled tests cover known-5xx follow-up, timeout/cancellation, quota/auth rejection, missing usage, lost settlement, concurrency, and provider request limits. The text adapter's lack of provider-side idempotency means an unknown outcome is never automatically retried. OpenMinion issue [#888](https://github.com/OpenMinion/openminion/issues/888) already tracks optional Portal retry support; BERTH did not file it as a new defect.

The owner-observed Portal request log records four successful `oss-20b` requests totaling 7,360 provider tokens at 17.1s, 34.2s, 72.4s and 81.8s, plus one failed request. Two successful latencies exceed the previous 45-second BERTH timeout. BERTH now uses a 120-second provider cap, 300-second OpenMinion turn, 420-second Worker-to-runner request, and eight-minute D1 lease. These observations support a timeout-mismatch finding, but do not map the Portal records to D1 attempt IDs or prove a completed OpenMinion workflow.

A new deterministic fixture simulates an 81.8-second successful provider completion, asserts that the pinned adapter receives the 120-second timeout, and verifies the attempt's successful settlement path. It does not send a live request or prove end-to-end SDK completion; details are in [`../evidence/local/timeout-latency-fixture-20261216.json`](../evidence/local/timeout-latency-fixture-20261216.json).

An exact-request reconciliation boundary is covered by controlled migration and API tests and deployed in production. It accepts only a single authenticated owner attestation that matches an unknown D1 attempt's captured full provider request ID and configured model. Its BERTH-signed receipt is clearly labeled owner-attested. A numeric token total may replace only that exact token hold; unknown workflow and attempt state and the consumed request count remain unchanged. Missing token usage retains the reservation. The Portal aggregate does not map to the four historic D1 attempts, whose request IDs are absent; no historic hold has been released. Exact-head CI and hosted deployment/D1 evidence: [`../evidence/hosted/portal-attempt-reconciliation-deployment-20261216.json`](../evidence/hosted/portal-attempt-reconciliation-deployment-20261216.json); local test evidence: [`../evidence/local/portal-attempt-reconciliation-20261216.json`](../evidence/local/portal-attempt-reconciliation-20261216.json).

Two earlier production OpenMinion jobs produced four D1 `UNKNOWN` attempts and no typed output. The D1 ledger conservatively holds 42,026 tokens for those four rows; the provider-reported 7,360-token aggregate does not reconcile or release them. The additive grant extension preserves the original 30 / 50,000 grant and adds 50,000 tokens, for 30 attempts / 100,000 cumulative tokens. See [`../evidence/hosted/grant-extension-20261216.json`](../evidence/hosted/grant-extension-20261216.json) and [`../evidence/hosted/d1-migration-0014-20261216.json`](../evidence/hosted/d1-migration-0014-20261216.json).

OpenMinion durable memory, native skills, task lifecycle, approval flow and delegation are not all connected to production execution and are not claimed as exercised.

## Planning, simulation, schemas, and receipts

- OR-Tools CP-SAT fixtures cover finite-horizon integer resource windows, eligibility, priorities, concurrency and deadlines; a separate deterministic verifier recomputes modeled hard constraints.
- Seeded SimPy fixtures cover repeatability, deadlines, failures, retries and outage windows without provider traffic.
- Migration tests apply D1 schemas in isolated SQLite and check grants, reservations, idempotency, receipts and workload manifests.
- Python/TypeScript receipt fixtures verify shared canonical bytes, hashes, signatures and tampering. This does not establish a production live receipt.

## Verification snapshot

- Exact GitHub Actions run [#50009912251](https://github.com/ometere123/berth/actions/runs/50009912251) passed on source revision `1f50a1e44715568d9754e604ece2ab65ef4be65e`. A later commit requires its own completed CI check; [STATUS.md](../STATUS.md) records the current release gate.
- The most recent local core suite passed 59 tests and the runner suite passed 35 tests. CI covered dependency audits, TypeScript, Wrangler dry run, Next.js build, local vertical fixture, and Chromium/Firefox browser checks.
- The local browser vertical path produced a signed **synthetic** receipt with zero provider attempts. A separate isolated D1 profile seed then tested a positive plan, exact-hash approval, bounded Queue schedule and quota-pressure denial; [the result](../evidence/local/plan-bound-schedule-fixture-20261217.json) records zero live requests and no scheduled execution. Its fixture grant and reservations are distinct from the production D1 ledger.
- Hosted public desktop/mobile showcase screenshots exist. They depict a synthetic scenario; authenticated production console pages and a successful typed live result are still unavailable as evidence. Earlier deployment observations are in [`../evidence/hosted/latency-timeout-release-verification-20261216.json`](../evidence/hosted/latency-timeout-release-verification-20261216.json); check [STATUS.md](../STATUS.md) and platform records for later exact revisions.

## Not verified

No successful authenticated model-backed OpenMinion result, production measured profile, recurring production execution, or signed live receipt exists. Hosted authentication, tenant RBAC, cross-tenant isolation, demand aggregation across distinct workspaces, arbitrary acceptance-criteria evaluation, comprehensive property-based security and recovery tests, and official submission remain incomplete. See [`../ACCEPTANCE_MATRIX.csv`](../ACCEPTANCE_MATRIX.csv), [`../STATUS.md`](../STATUS.md), and [`implementation-evidence.md`](implementation-evidence.md).
