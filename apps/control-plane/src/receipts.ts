type ReceiptEnv = {
  DB: D1Database;
  SESSION_SECRET: string;
  RECEIPT_PRIVATE_KEY?: string;
  RECEIPT_PUBLIC_KEY?: string;
};

type AttemptRow = {
  id: string;
  model: string;
  state: string;
  reserved_tokens: number;
  actual_tokens: number | null;
  http_status: number | null;
  started_at: string;
  finished_at: string | null;
  provider_request_id: string | null;
  actual_model: string | null;
  provider_latency_ms: number | null;
};

export type RunReceiptInput = {
  workspaceId?: string;
  jobId: string;
  workloadId: string;
  revision: number;
  revisionHash: string;
  model: string;
  adapterId: string;
  inputFingerprint: string;
  mode: string;
  outcome: string;
  startedAt: string;
  endedAt: string | null;
  data?: Record<string, any>;
};

const encoder = new TextEncoder();
const toHex = (bytes: Uint8Array) => Array.from(bytes, (x) => x.toString(16).padStart(2, "0")).join("");
const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromBase64Url = (value: string) => {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), (c) => c.charCodeAt(0));
};

// Receipt data is restricted to JSON Schema safe integers and ASCII field names.
// Under those bounds, JSON.stringify supplies the RFC 8785 string/number forms.
export function canonical(value: any): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new Error("receipt numbers must be safe integers");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    const keys = Object.keys(value);
    if (keys.some((key) => !/^[\x20-\x7e]+$/.test(key))) throw new Error("receipt keys must be printable ASCII");
    return `{${keys.sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}`;
  }
  throw new Error("unsupported receipt value");
}

export async function receipt(env: ReceiptEnv, body: Record<string, unknown>) {
  const bytes = encoder.encode(canonical(body));
  const contentSha256 = toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)));
  const hasPrivate = Boolean(env.RECEIPT_PRIVATE_KEY);
  const hasPublic = Boolean(env.RECEIPT_PUBLIC_KEY);
  if (!hasPrivate && hasPublic) throw new Error("receipt public key is configured without its private key");

  let signature: string | null = null;
  let algorithm: "Ed25519" | "NONE" = "NONE";
  let keyId: string | null = null;
  if (hasPrivate && env.RECEIPT_PRIVATE_KEY) {
    const privateBytes = Uint8Array.from(atob(env.RECEIPT_PRIVATE_KEY), (c) => c.charCodeAt(0));
    const privateKey = await crypto.subtle.importKey("pkcs8", privateBytes, { name: "Ed25519" }, true, ["sign"]);
    let publicKey: CryptoKey;
    let publicBytes: Uint8Array;
    if (env.RECEIPT_PUBLIC_KEY) {
      publicBytes = Uint8Array.from(atob(env.RECEIPT_PUBLIC_KEY), (c) => c.charCodeAt(0));
      publicKey = await crypto.subtle.importKey("spki", publicBytes, { name: "Ed25519" }, false, ["verify"]);
    } else {
      const jwk = await crypto.subtle.exportKey("jwk", privateKey);
      if (!jwk.x) throw new Error("receipt public key could not be derived from the configured Ed25519 key");
      publicKey = await crypto.subtle.importKey("raw", fromBase64Url(jwk.x), { name: "Ed25519" }, true, ["verify"]);
      publicBytes = new Uint8Array(await crypto.subtle.exportKey("spki", publicKey));
    }
    const signed = new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, privateKey, bytes));
    if (!(await crypto.subtle.verify({ name: "Ed25519" }, publicKey, signed, bytes))) {
      throw new Error("receipt signing key pair does not match");
    }
    signature = toBase64(signed);
    algorithm = "Ed25519";
    keyId = `berth-ed25519-${toHex(new Uint8Array(await crypto.subtle.digest("SHA-256", publicBytes))).slice(0, 16)}`;
    await env.DB.prepare("INSERT INTO receipt_signing_keys(key_id,issuer_id,algorithm,public_key_base64,created_at) VALUES(?,?,?,?,?) ON CONFLICT(key_id) DO NOTHING")
      .bind(keyId, "berth-owner-workspace", algorithm, toBase64(publicBytes), new Date().toISOString())
      .run();
  }

  return {
    schema_version: "1.0",
    body,
    canonicalization: "RFC8785",
    content_sha256: contentSha256,
    issuer_id: "berth-owner-workspace",
    key_id: keyId,
    signature_algorithm: algorithm,
    signature_base64: signature,
  };
}

function iso(value: string | null): string | null {
  if (!value) return null;
  const normalized = value.includes("T") ? value : `${value.replace(" ", "T")}Z`;
  const parsed = new Date(normalized);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString() : null;
}

function attemptState(row: AttemptRow): string {
  if (row.http_status === 429) return "RATE_LIMITED";
  if (row.state === "SUCCEEDED") return "SUCCEEDED";
  if (row.state === "FAILED") return "FAILED";
  if (row.state === "RESERVED") return "UNKNOWN_OUTCOME";
  if (row.state === "UNKNOWN") return "UNKNOWN_OUTCOME";
  return "UNKNOWN_OUTCOME";
}

function safeLabel(value: unknown, pattern: RegExp, max = 80): string | null {
  return typeof value === "string" && value.length <= max && pattern.test(value) ? value : null;
}

function safeInteger(value: unknown): number | null {
  return Number.isSafeInteger(value) && Number(value) >= 0 ? Number(value) : null;
}

function safeKeyList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 32).flatMap((item) => {
    const key = safeLabel(item, /^[A-Za-z0-9_.:-]{1,64}$/, 64);
    return key ? [key] : [];
  });
}

function safeShape(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  return {
    normalized_fields: safeKeyList(raw.normalized_fields),
    provider_fields: safeKeyList(raw.provider_fields),
    choice_fields: safeKeyList(raw.choice_fields),
    message_fields: safeKeyList(raw.message_fields),
    raw_final_content_present: typeof raw.raw_final_content_present === "boolean" ? raw.raw_final_content_present : null,
  };
}

function safeProviderShape(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const usage = raw.token_usage && typeof raw.token_usage === "object" && !Array.isArray(raw.token_usage)
    ? raw.token_usage as Record<string, unknown>
    : {};
  return {
    provider_fields: safeKeyList(raw.provider_fields),
    choice_count: safeInteger(raw.choice_count),
    choice_fields: safeKeyList(raw.choice_fields),
    message_fields: safeKeyList(raw.message_fields),
    content_present: typeof raw.content_present === "boolean" ? raw.content_present : null,
    content_bytes: safeInteger(raw.content_bytes),
    reasoning_present: typeof raw.reasoning_present === "boolean" ? raw.reasoning_present : null,
    finish_reason: safeLabel(raw.finish_reason, /^[A-Za-z0-9_.:-]{1,80}$/, 80),
    token_usage: {
      input_tokens: safeInteger(usage.input_tokens ?? usage.prompt_tokens),
      output_tokens: safeInteger(usage.output_tokens ?? usage.completion_tokens),
      total_tokens: safeInteger(usage.total_tokens),
    },
  };
}

function safeExecutionDiagnostics(data: Record<string, any> | undefined): Record<string, unknown> | undefined {
  if (!data || typeof data !== "object") return undefined;
  const diagnostics = data.diagnostics && typeof data.diagnostics === "object" && !Array.isArray(data.diagnostics)
    ? data.diagnostics as Record<string, unknown>
    : {};
  const sdkDetails = diagnostics.sdk_error_details && typeof diagnostics.sdk_error_details === "object"
    ? diagnostics.sdk_error_details as Record<string, unknown>
    : {};
  const usage = diagnostics.token_usage && typeof diagnostics.token_usage === "object" && !Array.isArray(diagnostics.token_usage)
    ? diagnostics.token_usage as Record<string, unknown>
    : {};
  const exceptionType = safeLabel(
    diagnostics.exception_type ?? diagnostics.sdk_exception_type,
    /^[A-Za-z][A-Za-z0-9_]{0,79}$/,
    80,
  );
  const exceptionModule = safeLabel(diagnostics.exception_module, /^[A-Za-z0-9_.]{1,120}$/, 120);
  const category = safeLabel(
    diagnostics.exception_message_category,
    /^[a-z_]{1,64}$/,
    64,
  );
  const stage = safeLabel(data.stage, /^[a-z_]{1,64}$/, 64);
  const validationStage = safeLabel(diagnostics.validation_stage, /^[a-z_]{1,64}$/, 64);
  const result: Record<string, unknown> = {
    code: safeLabel(data.code, /^[A-Z0-9_]{1,64}$/, 64),
    stage,
    validation_stage: validationStage,
    exception_type: exceptionType,
    exception_module: exceptionModule,
    exception_category: category,
    exception_message_bytes: safeInteger(diagnostics.exception_message_bytes ?? diagnostics.sdk_error_message_bytes),
    sdk_error_code: safeLabel(diagnostics.sdk_error_code, /^[A-Za-z0-9_.:-]{1,64}$/, 64),
    finish_reason: safeLabel(
      diagnostics.finish_reason ?? sdkDetails.finish_reason,
      /^[A-Za-z0-9_.:-]{1,80}$/,
      80,
    ),
    content_present: typeof diagnostics.content_present === "boolean" ? diagnostics.content_present : null,
    reasoning_present: typeof diagnostics.reasoning_present === "boolean" ? diagnostics.reasoning_present : null,
    output_bytes: safeInteger(diagnostics.output_bytes),
    normalized_output_bytes: safeInteger(diagnostics.normalized_output_bytes),
    tool_invocation_count: Array.isArray(data.tool_invocations) ? Math.min(data.tool_invocations.length, 100) : 0,
    response_shape: safeShape(diagnostics.response_shape),
    token_usage: {
      input_tokens: safeInteger(usage.input_tokens ?? usage.prompt_tokens),
      output_tokens: safeInteger(usage.output_tokens ?? usage.completion_tokens),
      total_tokens: safeInteger(usage.total_tokens),
      reasoning_tokens: safeInteger(usage.reasoning_tokens),
      total_source: safeLabel(usage.total_source, /^[A-Za-z0-9_.:-]{1,24}$/, 24),
    },
    provider_response_shapes: Array.isArray(diagnostics.provider_response_shapes)
      ? diagnostics.provider_response_shapes.slice(0, 8).flatMap((shape: unknown) => {
          const safe = safeProviderShape(shape);
          return safe ? [safe] : [];
        })
      : [],
  };
  if (!result.code && !result.stage && !validationStage && !exceptionType && !diagnostics.response_shape) return undefined;
  return result;
}

export function buildRunReceiptBody(input: RunReceiptInput, rows: AttemptRow[]) {
  const refs = (row: AttemptRow, suffix: string) => [`attempt:${row.id}:${suffix}`];
  const attempts = rows.map((row) => {
    const started = iso(row.started_at) ?? input.startedAt;
    const finished = iso(row.finished_at);
    const elapsed = typeof row.provider_latency_ms === "number" && Number.isSafeInteger(row.provider_latency_ms) && row.provider_latency_ms >= 0
      ? row.provider_latency_ms
      : finished ? Math.max(0, Date.parse(finished) - Date.parse(started)) : null;
    const requestId = typeof row.provider_request_id === "string"
      && row.provider_request_id.length <= 160
      && /^[A-Za-z0-9._:-]+$/.test(row.provider_request_id)
      ? row.provider_request_id
      : null;
    const metrics = [
      {
        dimension: "REQUESTS",
        value: row.http_status === null ? null : 1,
        source: row.http_status === null ? "UNKNOWN" : input.mode === "LIVE" ? "OBSERVED" : "FIXTURE",
        missing_reason: row.http_status === null ? "No HTTP response status was observed for this reserved attempt." : null,
        evidence_refs: row.http_status === null ? [] : refs(row, "http-status"),
      },
      {
        dimension: "INPUT_TOKENS",
        value: null,
        source: "UNKNOWN",
        missing_reason: "BERTH settlement records total tokens only; input/output split was not returned.",
        evidence_refs: [],
      },
      {
        dimension: "OUTPUT_TOKENS",
        value: null,
        source: "UNKNOWN",
        missing_reason: "BERTH settlement records total tokens only; input/output split was not returned.",
        evidence_refs: [],
      },
      {
        dimension: "TOTAL_TOKENS",
        value: row.actual_tokens,
        source: row.actual_tokens === null ? "UNKNOWN" : input.mode === "LIVE" ? "OBSERVED" : "FIXTURE",
        missing_reason: row.actual_tokens === null ? "Provider usage telemetry is unavailable; the conservative reservation remains accounted." : null,
        evidence_refs: row.actual_tokens === null ? [] : refs(row, "provider-usage"),
      },
    ];
    return {
      attempt_id: row.id,
      call_id: row.id,
      provider: "cortensor",
      configured_model: row.model,
      actual_model: typeof row.actual_model === "string" ? row.actual_model.slice(0, 300) : typeof input.data?.actual_model === "string" ? input.data.actual_model.slice(0, 300) : null,
      purpose: `openminion:${input.adapterId}`,
      state: attemptState(row),
      start_at: started,
      finished_at: finished,
      elapsed_ms: elapsed,
      metrics,
      safe_request_id: requestId,
      error_code: row.state === "FAILED" ? `HTTP_${row.http_status ?? "UNKNOWN"}` : null,
    };
  });

  const knownUsage = rows.length > 0 && rows.every((row) => row.actual_tokens !== null);
  const observed = rows.some((row) => row.http_status !== null || row.actual_tokens !== null);
  const qualityChecks = Array.isArray(input.data?.quality_checks)
    ? input.data.quality_checks.slice(0, 50).map((check: any) => ({
        check_id: typeof check.check_id === "string" ? check.check_id : String(check.check ?? "agent-quality-check").slice(0, 300),
        outcome: ["PASS", "FAIL", "UNKNOWN", "NOT_RUN"].includes(check.outcome) ? check.outcome : "UNKNOWN",
        evidence_ref: `job:${input.jobId}`,
      }))
    : [];
  const tool = input.data?.tool_execution;
  const verifiedTool = tool && tool.name === "lookup_berth_reference"
    && tool.execution_mode === "OPENMINION_SDK_EXECUTE_TOOL_RUN"
    && tool.verified === true
    && typeof tool.source_id === "string"
    && /^berth:[a-z0-9_-]{1,40}:v1$/.test(tool.source_id)
    && qualityChecks.some((check) => check.check_id === "openminion_registered_tool_invocation" && check.outcome === "PASS")
    ? tool as { name: string; source_id: string }
    : null;
  const totalReserved = rows.reduce((sum, row) => sum + row.reserved_tokens, 0);
  const diagnosticNotes: string[] = [];
  if (!knownUsage) diagnosticNotes.push(`Actual token usage is incomplete; ${totalReserved} reserved tokens remain conservatively accounted.`);
  if (input.outcome !== "SUCCEEDED") diagnosticNotes.push(`Run outcome: ${input.outcome}.`);
  if (verifiedTool) diagnosticNotes.push(`OpenMinion registered tool verified: ${verifiedTool.name} (${verifiedTool.source_id}).`);
  if (typeof input.data?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(input.data.code)) {
    diagnosticNotes.push(`Application workflow result: ${input.data.code}.`);
  }
  if (typeof input.data?.stage === "string" && /^[a-z_]{1,48}$/.test(input.data.stage)) {
    diagnosticNotes.push(`Application stage: ${input.data.stage}.`);
  }
  const executionDiagnostics = safeExecutionDiagnostics(input.data);
  if (executionDiagnostics?.code) {
    diagnosticNotes.push(`Application completion classification: ${executionDiagnostics.code}.`);
  }
  if (executionDiagnostics?.stage) diagnosticNotes.push(`Application validation stage: ${executionDiagnostics.stage}.`);

  return {
    schema_version: "1.0",
    mode: input.mode === "LIVE" ? "LIVE" : "FIXTURE",
    run_id: input.jobId,
    workload_id: input.workloadId,
    workload_revision: input.revision,
    sdk_version: typeof input.data?.sdk_version === "string" ? input.data.sdk_version.slice(0, 300) : "unknown",
    provider_adapter_version: "openminion@0.1.27:cortensor-openai-compat",
    input_fingerprint: input.inputFingerprint,
    started_at: input.startedAt,
    ended_at: input.endedAt,
    outcome: input.outcome,
    attempts,
    quality_checks: qualityChecks,
    accounting_coverage: input.mode !== "LIVE" ? "FIXTURE" : knownUsage ? "COMPLETE_OBSERVED" : observed ? "PARTIAL_OBSERVED" : "UNKNOWN",
    diagnostic_notes: diagnosticNotes,
    ...(executionDiagnostics ? { execution_diagnostics: executionDiagnostics } : {}),
    artifact_refs: [
      `job:${input.jobId}`,
      `workload-revision:sha256:${input.revisionHash}`,
      ...(verifiedTool ? [`openminion-tool:${verifiedTool.name}:${verifiedTool.source_id}`] : []),
    ],
  };
}

export async function persistRunReceipt(env: ReceiptEnv, input: RunReceiptInput, prompt: string) {
  const query = "SELECT id,model,state,reserved_tokens,actual_tokens,http_status,started_at,finished_at,provider_request_id,actual_model,provider_latency_ms FROM verification_attempts WHERE job_id=? AND workspace_id=? ORDER BY started_at";
  const result = await env.DB.prepare(query).bind(input.jobId, input.workspaceId || "owner").all<AttemptRow>();
  const body = buildRunReceiptBody(input, result.results);
  // Use a keyed fingerprint so the prompt is neither stored nor dictionary-recoverable from the receipt.
  const hmacKey = await crypto.subtle.importKey("raw", encoder.encode(env.SESSION_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const fingerprint = toHex(new Uint8Array(await crypto.subtle.sign("HMAC", hmacKey, encoder.encode(`receipt-input:v1:${prompt}`))));
  body.input_fingerprint = fingerprint;
  const envelope = await receipt(env, body);
  const createdAt = new Date().toISOString();
  await env.DB.prepare("INSERT INTO run_receipts(id,workspace_id,job_id,schema_version,body_json,body_sha256,signature_algorithm,signature,issuer_id,created_at,key_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
    .bind(crypto.randomUUID(), input.workspaceId || "owner", input.jobId, "1.0", JSON.stringify(envelope.body), envelope.content_sha256, envelope.signature_algorithm, envelope.signature_base64, envelope.issuer_id, createdAt, envelope.key_id)
    .run();
  return envelope;
}
