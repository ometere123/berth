/** Output budget declared in saved workload revisions.
 * Keep this aligned with the runner's guarded OpenMinion completion ceiling.
 */
export const WORKLOAD_OUTPUT_TOKEN_BOUND = 768;

export function workloadResourceBounds(runtimePolicyRef = "berth:runtime-policy:v1") {
  return [
    { dimension: "REQUESTS", value: 8, source: "DECLARED", missing_reason: null, evidence_refs: [runtimePolicyRef] },
    { dimension: "OUTPUT_TOKENS", value: WORKLOAD_OUTPUT_TOKEN_BOUND, source: "DECLARED", missing_reason: null, evidence_refs: [runtimePolicyRef] },
    { dimension: "TOTAL_TOKENS", value: 32000, source: "DECLARED", missing_reason: null, evidence_refs: [runtimePolicyRef] },
    { dimension: "DURATION_MS", value: 420000, source: "DECLARED", missing_reason: null, evidence_refs: [runtimePolicyRef] },
  ];
}
