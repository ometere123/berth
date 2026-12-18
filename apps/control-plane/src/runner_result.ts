type AgentResult = {
  output?: { answer?: unknown; summary?: unknown; citations?: unknown };
  quality_checks?: Array<{ check?: unknown; outcome?: unknown }>;
  acceptance_criteria_checks?: Array<{ criterion?: unknown; outcome?: unknown }>;
  tool_invocations?: { lookup_berth_reference?: unknown };
  tool_execution?: {
    name?: unknown;
    execution_mode?: unknown;
    verified?: unknown;
    source_id?: unknown;
    request_id?: unknown;
    session_id?: unknown;
  };
};

const safeId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 160 && /^[A-Za-z0-9._:-]+$/.test(value);

/** Verify durable runner output; live jobs require evidence from the registered OpenMinion tool. */
export function verifyAgentResult(data: AgentResult, expectedCriteria: unknown, requireToolEvidence: boolean): boolean {
  const output = data?.output;
  if (!output || typeof output !== "object" || !Array.isArray(output.citations) || output.citations.length < 1
    || output.citations.some((citation) => typeof citation !== "string" || citation.length < 1)) return false;
  const text = output.answer ?? output.summary;
  if (typeof text !== "string" || text.trim().length < 12) return false;

  const checks = Array.isArray(data.quality_checks) ? data.quality_checks : [];
  const outcomes = new Map(checks.filter((check) => check && typeof check === "object").map((check) => [check.check, check.outcome]));
  if (!["typed_output", "bundled_source_citation", "citation_is_in_reviewed_corpus"].every((name) => outcomes.get(name) === "PASS")) return false;

  if (requireToolEvidence) {
    const tool = data.tool_execution;
    if (outcomes.get("openminion_registered_tool_invocation") !== "PASS"
      || tool?.name !== "lookup_berth_reference"
      || tool.execution_mode !== "OPENMINION_SDK_EXECUTE_TOOL_RUN"
      || tool.verified !== true
      || typeof tool.source_id !== "string"
      || !/^berth:[a-z0-9_-]{1,40}:v1$/.test(tool.source_id)
      || !safeId(tool.request_id)
      || !safeId(tool.session_id)
      || !Number.isInteger(data.tool_invocations?.lookup_berth_reference)
      || Number(data.tool_invocations?.lookup_berth_reference) < 1) return false;
  }

  if (!Array.isArray(expectedCriteria) || !expectedCriteria.every((criterion) => typeof criterion === "string")) return false;
  const criteria = data.acceptance_criteria_checks;
  return Array.isArray(criteria) && criteria.length === expectedCriteria.length
    && criteria.every((check, index) => check.criterion === expectedCriteria[index] && check.outcome === "PASS");
}
