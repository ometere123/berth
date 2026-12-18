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

const failedBody = buildRunReceiptBody({
  jobId: "fixture-rejected-job",
  workloadId: "fixture-workload-1",
  revision: 1,
  revisionHash: "a".repeat(64),
  model: "oss-20b",
  adapterId: "docs-assistance",
  inputFingerprint: "c".repeat(64),
  mode: "LIVE",
  outcome: "FAILED",
  startedAt: start,
  endedAt: end,
  data: {
    code: "SDK_RESPONSE_NORMALIZATION_FAILED",
    stage: "sdk_completion",
    tool_invocations: [],
    diagnostics: {
      validation_stage: "sdk_completion_response_normalization",
      exception_type: "ValueError",
      exception_module: "openminion.runtime.flow",
      exception_message_category: "value_error",
      exception_message_bytes: 64,
      sdk_error_code: "PROVIDER_ERROR",
      finish_reason: "stop",
      content_present: true,
      reasoning_present: false,
      output_bytes: 0,
      normalized_output_bytes: 0,
      output_sha256: "d".repeat(64),
      raw_error_message: "PRIVATE_EXCEPTION_MESSAGE",
      response_body: "PRIVATE_MODEL_RESPONSE",
      response_shape: {
        normalized_fields: ["ok", "output_text", "usage"],
        provider_fields: ["choices", "id", "model", "usage"],
        choice_fields: ["finish_reason", "message"],
        message_fields: ["content", "role"],
        raw_final_content_present: true,
      },
      token_usage: {
        input_tokens: 44,
        output_tokens: 11,
        total_tokens: 55,
        reasoning_tokens: null,
        total_source: "provider",
      },
      provider_response_shapes: [{
        provider_fields: ["choices", "id", "model", "usage"],
        choice_count: 1,
        choice_fields: ["finish_reason", "message"],
        message_fields: ["content", "role"],
        content_present: true,
        content_bytes: 128,
        reasoning_present: false,
        finish_reason: "stop",
        token_usage: { prompt_tokens: 44, completion_tokens: 11, total_tokens: 55 },
      }],
    },
  },
}, []);
const failedEnvelope = await receipt({
  DB: db,
  RECEIPT_PRIVATE_KEY: b64(privateBytes),
  RECEIPT_PUBLIC_KEY: b64(publicBytes),
}, failedBody);
console.log(JSON.stringify({
  envelope,
  derived_envelope: derivedEnvelope,
  failed_envelope: failedEnvelope,
  trust_store: {
    keys: [{
      issuer_id: envelope.issuer_id,
      key_id: envelope.key_id,
      algorithm: "Ed25519",
      public_key_base64: b64(publicBytes),
    }],
  },
}));
