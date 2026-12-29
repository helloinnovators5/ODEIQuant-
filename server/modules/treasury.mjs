/**
 * OQ-20 Treasury & Settlement: settlement state tracking and reconciliation.
 * A settlement reaching "settled" needs a provider-confirmed amount and an
 * explicit approval; reconciliation is separate from payment success.
 */
const SETTLEMENT_STATES = Object.freeze(["instructed", "confirmed", "settled", "failed", "cancelled"]);
const TRANSITIONS = Object.freeze({
  instructed: Object.freeze(["confirmed", "failed", "cancelled"]),
  confirmed: Object.freeze(["settled", "failed"]),
  settled: Object.freeze([]),
  failed: Object.freeze(["cancelled"]),
  cancelled: Object.freeze([]),
});

export function listSettlementStates() {
  return SETTLEMENT_STATES;
}

/**
 * Advance a settlement. "settled" additionally requires an unexpired, attributed
 * approval with the settlement:approve scope, so neither a provider callback nor
 * an anonymous approval can move cash into a settled state.
 */
export function advanceSettlement({ settlement, event, approval, evidence, nowMs = Date.now() } = {}) {
  if (!settlement || typeof settlement !== "object") throw new TypeError("A settlement is required.");
  if (!SETTLEMENT_STATES.includes(settlement.state)) {
    throw new RangeError("Settlement state is not a known lifecycle state.");
  }
  if (!SETTLEMENT_STATES.includes(event)) throw new RangeError("event is not a known settlement state.");
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new RangeError("nowMs must be a non-negative safe integer epoch timestamp.");
  }
  const reasons = [];
  if (!TRANSITIONS[settlement.state].includes(event)) reasons.push("illegal_transition");
  if (event === "settled") {
    if (approval?.scope !== "settlement:approve") reasons.push("settlement_approval_missing");
    else if (!Number.isSafeInteger(approval.expiresAtMs) || approval.expiresAtMs <= nowMs) {
      reasons.push("settlement_approval_expired");
    } else if (typeof approval.approvedBy !== "string" || approval.approvedBy.length === 0) {
      reasons.push("settlement_approver_missing");
    } else {
      reasons.push(...validateSettlementEvidence(evidence).reasons);
    }
  }
  return Object.freeze({
    allowed: reasons.length === 0,
    from: settlement.state,
    to: event,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Compare the instruction with the provider-confirmed amount. A difference
 * inside tolerance is reported as reconciled but still surfaced.
 */
export function reconcileSettlement({ expectedMinor, confirmedMinor, toleranceMinor = 0 } = {}) {
  for (const [label, value] of Object.entries({ expectedMinor, confirmedMinor, toleranceMinor })) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`${label} must be a non-negative safe integer.`);
    }
  }
  const differenceMinor = confirmedMinor - expectedMinor;
  return Object.freeze({
    reconciled: Math.abs(differenceMinor) <= toleranceMinor,
    differenceMinor,
    withinTolerance: Math.abs(differenceMinor) <= toleranceMinor,
    toleranceMinor,
  });
}

/** The evidence a settlement record must carry before it is considered closed. */
export const SETTLEMENT_EVIDENCE = Object.freeze([
  "provider_reference",
  "confirmed_amount_minor",
  "value_timestamp",
  "approval_reference",
  "reconciliation_reference",
]);

/** Validate the independent provider, approval and reconciliation evidence bundle. */
export function validateSettlementEvidence(evidence) {
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) {
    return Object.freeze({ valid: false, reasons: Object.freeze(["settlement_evidence_missing"]) });
  }
  const reasons = [];
  for (const [field, value] of Object.entries({
    providerReference: evidence.providerReference,
    approvalReference: evidence.approvalReference,
    reconciliationReference: evidence.reconciliationReference,
  })) {
    if (
      typeof value !== "string" ||
      value.trim().length === 0 ||
      value.length > 256 ||
      [...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
    )
      reasons.push(`${field}_invalid`);
  }
  if (!Number.isSafeInteger(evidence.confirmedAmountMinor) || evidence.confirmedAmountMinor <= 0) {
    reasons.push("confirmed_amount_invalid");
  }
  if (
    typeof evidence.valueTimestamp !== "string" ||
    !Number.isFinite(Date.parse(evidence.valueTimestamp)) ||
    new Date(evidence.valueTimestamp).toISOString() !== evidence.valueTimestamp
  )
    reasons.push("value_timestamp_invalid");
  return Object.freeze({ valid: reasons.length === 0, reasons: Object.freeze(reasons) });
}
