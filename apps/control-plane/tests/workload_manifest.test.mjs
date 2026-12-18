import assert from "node:assert/strict";
import test from "node:test";
import { WORKLOAD_OUTPUT_TOKEN_BOUND, workloadResourceBounds } from "../src/workload_manifest.ts";

test("saved workload output bound matches the one-shot runner ceiling", () => {
  assert.equal(WORKLOAD_OUTPUT_TOKEN_BOUND, 768);
  const resources = workloadResourceBounds();
  assert.equal(resources.find((item) => item.dimension === "OUTPUT_TOKENS")?.value, 768);
  assert.equal(resources.find((item) => item.dimension === "TOTAL_TOKENS")?.value, 32000);
  assert.ok(resources.every((item) => item.evidence_refs[0] === "berth:runtime-policy:v1"));
});
