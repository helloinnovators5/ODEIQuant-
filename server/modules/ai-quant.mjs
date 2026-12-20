/**
 * OQ-09 AI Quant Engine: governs what an AI proposal is allowed to become. The
 * engine can never approve an action — its strongest verdict is "needs human
 * review" — because policy requires a human, risk and compliance gate.
 */
const KEYWORD = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const ADVISORY_ACTIONS = Object.freeze(["analysis", "watchlist", "paper-order-proposal"]);

function requireUnitInterval(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${label} must be a number between 0 and 1.`);
  }
  return value;
}

/**
 * Evaluate a proposal against policy. A clean proposal still stops at human
 * review; a defective one is rejected outright.
 */
export function evaluateAiProposal({ proposal, policy } = {}) {
  if (!proposal || typeof proposal !== "object" || Array.isArray(proposal)) {
    throw new TypeError("An AI proposal is required.");
  }
  if (!policy || typeof policy !== "object" || Array.isArray(policy)) {
    throw new TypeError("An AI policy is required.");
  }
  if (typeof proposal.modelId !== "string" || !KEYWORD.test(proposal.modelId)) {
    throw new TypeError("proposal.modelId must be a bounded identifier.");
  }
  const confidence = requireUnitInterval(proposal.confidence, "proposal.confidence");
  const minConfidence = requireUnitInterval(policy.minConfidence, "policy.minConfidence");
  const maxNotionalMinor = policy.maxNotionalMinor;
  if (!Number.isSafeInteger(maxNotionalMinor) || maxNotionalMinor < 0) {
    throw new RangeError("policy.maxNotionalMinor must be a non-negative safe integer.");
  }
  if (!Array.isArray(proposal.citations)) {
    throw new TypeError("proposal.citations must be an array of source references.");
  }
  if (
    !Array.isArray(policy.allowedActions) ||
    policy.allowedActions.length === 0 ||
    policy.allowedActions.some((action) => !ADVISORY_ACTIONS.includes(action))
  ) {
    throw new TypeError("policy.allowedActions must contain only supported advisory actions.");
  }

  const reasons = [];
  if (proposal.citations.length === 0) reasons.push("missing_source_citations");
  if (
    proposal.citations.length > 32 ||
    proposal.citations.some(
      (citation) =>
        typeof citation !== "string" ||
        citation.trim().length === 0 ||
        citation.length > 256 ||
        [...citation].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127),
    )
  ) {
    reasons.push("invalid_source_citation");
  }
  if (confidence < minConfidence) reasons.push("confidence_below_policy");
  if (
    typeof proposal.proposedAction !== "string" ||
    !policy.allowedActions.includes(proposal.proposedAction)
  ) {
    reasons.push("action_not_permitted");
  }
  if (
    proposal.notionalMinor !== undefined &&
    (!Number.isSafeInteger(proposal.notionalMinor) || proposal.notionalMinor < 0)
  ) {
    reasons.push("invalid_notional");
  }
  else if (proposal.proposedAction === "paper-order-proposal" && proposal.notionalMinor === undefined) {
    reasons.push("invalid_notional");
  } else if (proposal.notionalMinor > maxNotionalMinor) reasons.push("notional_above_policy");

  return Object.freeze({
    decision: reasons.length === 0 ? "needs_human_review" : "rejected",
    advisoryOnly: true,
    approvalsRequired: Object.freeze(["human_analyst", "independent_risk"]),
    policyVersion: typeof policy.version === "string" ? policy.version : null,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Refuse any AI-originated path that would reach live execution. This is the
 * structural guarantee behind "AI assists, humans decide".
 */
export function assertAdvisoryOnly({ action, origin } = {}) {
  if (typeof action !== "string") throw new TypeError("action is required.");
  if (origin !== "ai") return Object.freeze({ advisoryOnly: false, action });
  if (!ADVISORY_ACTIONS.includes(action)) {
    throw new Error(`AI origin may not perform ${action}; only advisory actions are permitted.`);
  }
  return Object.freeze({ advisoryOnly: true, action });
}

export function listAdvisoryActions() {
  return ADVISORY_ACTIONS;
}
