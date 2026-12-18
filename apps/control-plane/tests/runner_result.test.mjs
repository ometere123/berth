import test from "node:test";
import assert from "node:assert/strict";
import { verifyAgentResult } from "../src/runner_result.ts";

const criteria = ["citation:valid", "field:answer:present"];
function validResult() {
  return {
    output: {
      answer: "A bounded plan preserves unresolved reservations.",
      citations: ["berth:planning:v1"],
    },
    quality_checks: [
      { check: "typed_output", outcome: "PASS" },
      { check: "bundled_source_citation", outcome: "PASS" },
      { check: "citation_is_in_reviewed_corpus", outcome: "PASS" },
      { check: "openminion_registered_tool_invocation", outcome: "PASS" },
    ],
    acceptance_criteria_checks: criteria.map((criterion) => ({ criterion, outcome: "PASS" })),
    tool_invocations: { lookup_berth_reference: 1 },
    tool_execution: {
      name: "lookup_berth_reference",
      execution_mode: "OPENMINION_SDK_EXECUTE_TOOL_RUN",
      verified: true,
      source_id: "berth:planning:v1",
      request_id: "tool-request-123",
      session_id: "berth-session-123",
    },
  };
}

test("live success requires a verified SDK registered-tool invocation", () => {
  assert.equal(verifyAgentResult(validResult(), criteria, true), true);
});

test("live success is rejected if the tool result or invocation check is absent", () => {
  const result = validResult();
  delete result.tool_execution;
  assert.equal(verifyAgentResult(result, criteria, true), false);
  assert.equal(verifyAgentResult(validResult(), [], true), false);
});

test("live success rejects unverified tools and invalid source identifiers", () => {
  const unverified = validResult();
  unverified.tool_execution.verified = false;
  assert.equal(verifyAgentResult(unverified, criteria, true), false);
  const unreviewed = validResult();
  unreviewed.tool_execution.source_id = "https://attacker.invalid/";
  assert.equal(verifyAgentResult(unreviewed, criteria, true), false);
});

test("fixture acceptance may omit a live tool envelope but still checks deterministic criteria", () => {
  const result = validResult();
  delete result.tool_execution;
  delete result.tool_invocations;
  delete result.quality_checks[3];
  assert.equal(verifyAgentResult(result, criteria, false), true);
});

test("user acceptance predicates remain exact and mandatory", () => {
  const result = validResult();
  result.acceptance_criteria_checks[0].outcome = "FAIL";
  assert.equal(verifyAgentResult(result, criteria, true), false);
});
