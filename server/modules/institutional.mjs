/**
 * OQ-24 Institutional & White Label: mandates, delegated approval thresholds and
 * desk isolation. A mandate narrows what a desk may do; it never widens it.
 */
const INSTRUMENT = /^[A-Z0-9.:-]{2,32}$/;

export function evaluateMandate({ mandate, order } = {}) {
  if (!mandate || typeof mandate !== "object" || Array.isArray(mandate)) {
    throw new TypeError("A mandate is required.");
  }
  if (!order || typeof order !== "object" || Array.isArray(order)) {
    throw new TypeError("An order is required.");
  }
  if (!Number.isSafeInteger(mandate.maxNotionalMinor) || mandate.maxNotionalMinor <= 0) {
    throw new RangeError("mandate.maxNotionalMinor must be a positive integer.");
  }
  if (
    !Array.isArray(mandate.allowedInstruments) ||
    mandate.allowedInstruments.length === 0 ||
    mandate.allowedInstruments.some(
      (instrument) => typeof instrument !== "string" || !INSTRUMENT.test(instrument),
    ) ||
    new Set(mandate.allowedInstruments).size !== mandate.allowedInstruments.length
  ) {
    throw new TypeError("A mandate must list unique, valid allowed instruments.");
  }
  if (
    !Array.isArray(mandate.allowedDesks) ||
    mandate.allowedDesks.length === 0 ||
    mandate.allowedDesks.some(
      (desk) => typeof desk !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(desk),
    ) ||
    new Set(mandate.allowedDesks).size !== mandate.allowedDesks.length
  ) {
    throw new TypeError("A mandate must list unique, valid allowed desks.");
  }
  if (
    !Number.isSafeInteger(mandate.secondApprovalAboveMinor) ||
    mandate.secondApprovalAboveMinor < 0 ||
    mandate.secondApprovalAboveMinor > mandate.maxNotionalMinor
  ) {
    throw new RangeError("mandate.secondApprovalAboveMinor must be within the notional limit.");
  }
  if (typeof order.instrument !== "string" || !INSTRUMENT.test(order.instrument)) {
    throw new TypeError("order.instrument must be an upper-case market symbol.");
  }
  if (!Number.isSafeInteger(order.notionalMinor) || order.notionalMinor <= 0) {
    throw new RangeError("order.notionalMinor must be a positive integer.");
  }
  if (typeof order.deskId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/.test(order.deskId)) {
    throw new TypeError("order.deskId is required.");
  }

  const reasons = [];
  if (!mandate.allowedInstruments.includes(order.instrument)) reasons.push("instrument_not_in_mandate");
  if (!mandate.allowedDesks.includes(order.deskId)) reasons.push("desk_not_in_mandate");
  if (order.notionalMinor > mandate.maxNotionalMinor) reasons.push("notional_above_mandate");

  return Object.freeze({
    allowed: reasons.length === 0,
    requiresSecondApproval: reasons.length === 0 && order.notionalMinor > mandate.secondApprovalAboveMinor,
    reasons: Object.freeze(reasons),
  });
}

/**
 * Desk isolation is enforced before any resource is read. A mismatched desk is
 * an error rather than a filter, so a caller cannot silently receive another
 * desk's book.
 */
export function assertDeskIsolation({ actorDeskId, resourceDeskId } = {}) {
  if (typeof actorDeskId !== "string" || actorDeskId.length === 0) {
    throw new TypeError("actorDeskId is required.");
  }
  if (typeof resourceDeskId !== "string" || resourceDeskId.length === 0) {
    throw new TypeError("resourceDeskId is required.");
  }
  if (actorDeskId !== resourceDeskId) {
    throw new Error("Cross-desk access is forbidden by the institutional workspace policy.");
  }
  return Object.freeze({ isolated: true, deskId: actorDeskId });
}

/** Mandate fields a delegated trader may never change without owner approval. */
export const MANDATE_LOCKED_FIELDS = Object.freeze([
  "maxNotionalMinor",
  "allowedInstruments",
  "allowedDesks",
  "secondApprovalAboveMinor",
]);

export function describeInstitutionalControls() {
  return Object.freeze({
    lockedMandateFields: MANDATE_LOCKED_FIELDS,
    isolationDimensions: Object.freeze(["tenant", "workspace", "desk"]),
    delegatedApproval: "second approver required above the mandate threshold",
  });
}
