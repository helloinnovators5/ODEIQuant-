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

function readOwnDataRecord(value, label, { optional = false } = {}) {
  if (optional && value == null) return null;
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))
    ) {
      throw new TypeError(`${label} must be a plain own-data record.`);
    }
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const entries = [];
    for (const key of Reflect.ownKeys(descriptors)) {
      const descriptor = descriptors[key];
      if (typeof key !== "string" || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError(`${label} must contain only own data properties.`);
      }
      entries.push([key, descriptor.value]);
    }
    return Object.fromEntries(entries);
  } catch (error) {
    if (error instanceof TypeError && /plain own-data record|own data properties/.test(error.message)) {
      throw error;
    }
    throw new TypeError(`${label} must be a safe plain own-data record.`);
  }
}

export function listSettlementStates() {
  return SETTLEMENT_STATES;
}

/**
 * Advance a settlement. "settled" additionally requires an unexpired, attributed
 * approval with the settlement:approve scope, so neither a provider callback nor
 * an anonymous approval can move cash into a settled state.
 */
export function advanceSettlement(input = {}) {
  const args = readOwnDataRecord(input, "settlement transition");
  const settlement = readOwnDataRecord(args.settlement, "settlement");
  const approval = readOwnDataRecord(args.approval, "settlement approval", { optional: true });
  const { event, evidence } = args;
  const nowMs = args.nowMs === undefined ? Date.now() : args.nowMs;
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
export function reconcileSettlement(input = {}) {
  const args = readOwnDataRecord(input, "settlement reconciliation");
  const expectedMinor = args.expectedMinor;
  const confirmedMinor = args.confirmedMinor;
  const toleranceMinor = args.toleranceMinor === undefined ? 0 : args.toleranceMinor;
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
  const record = readOwnDataRecord(evidence, "settlement evidence");
  const reasons = [];
  for (const [field, value] of Object.entries({
    providerReference: record.providerReference,
    approvalReference: record.approvalReference,
    reconciliationReference: record.reconciliationReference,
  })) {
    if (
      typeof value !== "string" ||
      value.trim().length === 0 ||
      value.length > 256 ||
      [...value].some((character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
    )
      reasons.push(`${field}_invalid`);
  }
  if (!Number.isSafeInteger(record.confirmedAmountMinor) || record.confirmedAmountMinor <= 0) {
    reasons.push("confirmed_amount_invalid");
  }
  if (
    typeof record.valueTimestamp !== "string" ||
    !Number.isFinite(Date.parse(record.valueTimestamp)) ||
    new Date(record.valueTimestamp).toISOString() !== record.valueTimestamp
  )
    reasons.push("value_timestamp_invalid");
  return Object.freeze({ valid: reasons.length === 0, reasons: Object.freeze(reasons) });
}
