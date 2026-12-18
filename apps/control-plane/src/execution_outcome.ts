export type RunnerJobState = "SUCCEEDED" | "FAILED" | "UNKNOWN_OUTCOME";

/**
 * Keep a settled HTTP inference response distinct from an application failure.
 * 5xx and transport ambiguity remain unknown; a 4xx application rejection is
 * failed, while its attempt-level provider accounting remains authoritative.
 */
export function classifyRunnerOutcome(
  status: number,
  outputVerified: boolean,
  reportedCode?: unknown,
): { state: RunnerJobState; errorCode: string | null } {
  if (status >= 200 && status < 300) {
    return outputVerified
      ? { state: "SUCCEEDED", errorCode: null }
      : { state: "FAILED", errorCode: "ACCEPTANCE_CRITERIA_FAILED" };
  }
  const safeCode = typeof reportedCode === "string" && /^[A-Z0-9_]{1,64}$/.test(reportedCode)
    ? reportedCode
    : `HTTP_${Number.isInteger(status) && status >= 100 && status <= 599 ? status : "UNKNOWN"}`;
  return {
    state: status >= 500 ? "UNKNOWN_OUTCOME" : "FAILED",
    errorCode: safeCode,
  };
}
