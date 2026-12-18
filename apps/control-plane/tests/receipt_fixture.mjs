import { buildRunReceiptBody, receipt } from "../src/receipts.ts";

const start = "2026-12-16T01:22:00.000Z";
const end = "2026-12-16T01:22:03.000Z";
const body = buildRunReceiptBody({
  jobId: "fixture-job-1",
  workloadId: "fixture-workload-1",
  revision: 1,
  revisionHash: "a".repeat(64),
  model: "oss-20b",
  adapterId: "docs-assistance",
  inputFingerprint: "b".repeat(64),
  mode: "LIVE",
  outcome: "SUCCEEDED",
  startedAt: start,
  endedAt: end,
  data: {
    actual_model: "oss-20b",
    sdk_version: "0.1.27",
    output: { answer: "This private output must never enter the receipt." },
    quality_checks: [
      { check: "typed_output", outcome: "PASS" },
      { check: "bundled_source_citation", outcome: "PASS" },
      { check: "citation_is_in_reviewed_corpus", outcome: "PASS" },
      { check: "openminion_registered_tool_invocation", outcome: "PASS" },
    ],
    tool_execution: {
      name: "lookup_berth_reference",
      execution_mode: "OPENMINION_SDK_EXECUTE_TOOL_RUN",
      verified: true,
      source_id: "berth:planning:v1",
      request_id: "tool-request-fixture",
      session_id: "tool-session-fixture",
    },
  },
}, [
  {
    id: "fixture-attempt-1",
    model: "oss-20b",
    state: "SUCCEEDED",
    reserved_tokens: 256,
    actual_tokens: 116,
    http_status: 200,
    started_at: start,
    finished_at: end,
    provider_request_id: "gw-fixture-123",
    actual_model: "oss-20b",
    provider_latency_ms: 2821,
  },
]);

const pair = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const privateBytes = new Uint8Array(await crypto.subtle.exportKey("pkcs8", pair.privateKey));
const publicBytes = new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey));
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const db = { prepare: () => ({ bind: () => ({ run: async () => ({ success: true }) }) }) };
const envelope = await receipt({
  DB: db,
  RECEIPT_PRIVATE_KEY: b64(privateBytes),
  RECEIPT_PUBLIC_KEY: b64(publicBytes),
}, body);
const derivedEnvelope = await receipt({
  DB: db,
  RECEIPT_PRIVATE_KEY: b64(privateBytes),
}, body);
console.log(JSON.stringify({
  envelope,
  derived_envelope: derivedEnvelope,
  trust_store: {
    keys: [{
      issuer_id: envelope.issuer_id,
      key_id: envelope.key_id,
      algorithm: "Ed25519",
      public_key_base64: b64(publicBytes),
    }],
  },
}));
