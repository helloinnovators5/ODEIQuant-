export const REQUIRED_ACCEPTANCE_EVIDENCE_KINDS = [
  "implementation_deployed",
  "unit_tests",
  "integration_tests",
  "security_review",
  "acceptance_signoff",
  "runtime_health",
] as const;

export interface AcceptanceEvidenceSummary {
  recorded: number;
  required: number;
  complete: boolean;
  missing: string[];
}

/** Count distinct required acceptance evidence types; duplicate records never inflate coverage. */
export function summarizeAcceptanceEvidence(
  evidence: readonly { kind: string }[] = [],
): AcceptanceEvidenceSummary {
  const recordedKinds = new Set(evidence.map((item) => item.kind));
  const missing = REQUIRED_ACCEPTANCE_EVIDENCE_KINDS.filter((kind) => !recordedKinds.has(kind));
  return {
    recorded: REQUIRED_ACCEPTANCE_EVIDENCE_KINDS.length - missing.length,
    required: REQUIRED_ACCEPTANCE_EVIDENCE_KINDS.length,
    complete: missing.length === 0,
    missing: [...missing],
  };
}
