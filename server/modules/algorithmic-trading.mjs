/**
 * OQ-11 Algorithmic Trading Engine: turns a validated signal into an execution
 * intent. Nothing here places an order; an intent is only created when an
 * independent risk evaluation has already allowed it, and live mode needs a
 * separate, unexpired approval.
 */
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,64}$/;
const SIDES = new Set(["buy", "sell"]);

export function createExecutionIntent({
  strategyVersion,
  instrument,
  side,
  quantity,
  limitPriceMinor,
  riskEvaluation,
  idempotencyKey,
  mode = "simulation",
  approval,
  nowMs = Date.now(),
} = {}) {
  if (typeof strategyVersion !== "string" || !VERSION.test(strategyVersion)) {
    throw new TypeError("A versioned strategy definition is required.");
  }
  if (typeof instrument !== "string" || !/^[A-Z0-9.:-]{2,32}$/.test(instrument)) {
    throw new TypeError("instrument must be an upper-case market symbol.");
  }
  if (!SIDES.has(side)) throw new TypeError("side must be buy or sell.");
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive integer number of units.");
  }
  if (!Number.isSafeInteger(limitPriceMinor) || limitPriceMinor <= 0) {
    throw new RangeError("limitPriceMinor must be a positive integer in minor units.");
  }
  if (typeof idempotencyKey !== "string" || !IDEMPOTENCY_KEY.test(idempotencyKey)) {
    throw new TypeError("A 8-64 character idempotency key is required.");
  }
  const notionalMinor = quantity * limitPriceMinor;
  if (!Number.isSafeInteger(notionalMinor)) {
    throw new RangeError("Order notional exceeds the safe integer range.");
  }
  if (!riskEvaluation || typeof riskEvaluation.allowed !== "boolean") {
    throw new TypeError("An independent risk evaluation is required.");
  }
  if (!["simulation", "live"].includes(mode)) throw new RangeError("mode must be simulation or live.");

  const reasons = [];
  if (!riskEvaluation.allowed) reasons.push("risk_denied");
  if (Array.isArray(riskEvaluation.reasons)) {
    for (const reason of riskEvaluation.reasons) reasons.push(`risk:${reason}`);
  }
  // Live is never inferred from a mode flag: the intent still needs the separate authorization,
  // so an unapproved live intent is refused here as well as at dispatch.
  if (mode === "live") {
    try {
      authorizeLiveExecution({ approval, nowMs });
    } catch {
      reasons.push("live_approval_invalid");
    }
  }

  return Object.freeze({
    accepted: reasons.length === 0,
    simulationOnly: mode !== "live",
    intent: Object.freeze({
      idempotencyKey,
      strategyVersion,
      instrument,
      side,
      quantity,
      limitPriceMinor,
      notionalMinor,
      mode,
    }),
    reasons: Object.freeze(reasons),
  });
}

/**
 * Live execution is a separate authorization, not a flag. Missing scope, an
 * expired approval or an anonymous approver all refuse.
 */
export function authorizeLiveExecution({ approval, nowMs = Date.now() } = {}) {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new TypeError("Live execution authorization requires a valid epoch-millisecond clock.");
  }
  if (!approval || typeof approval !== "object" || Array.isArray(approval)) {
    throw new Error("Live execution requires an explicit approval record.");
  }
  if (approval.scope !== "live:execute") {
    throw new Error("Live execution approval must carry the live:execute scope.");
  }
  if (typeof approval.approvedBy !== "string" || approval.approvedBy.length === 0) {
    throw new Error("Live execution approval must name its approver.");
  }
  if (!Number.isSafeInteger(approval.expiresAtMs) || approval.expiresAtMs <= nowMs) {
    throw new Error("Live execution approval has expired.");
  }
  return Object.freeze({ authorized: true, scope: approval.scope, expiresAtMs: approval.expiresAtMs });
}

/** Deterministic replay check: the same key must map to the same intent. */
export function replayIntent(intent, { expectedIdempotencyKey, expectedIntent } = {}) {
  if (!intent || typeof intent !== "object" || Array.isArray(intent)) {
    throw new TypeError("A recorded intent is required.");
  }
  const sameKey = intent.idempotencyKey === expectedIdempotencyKey;
  const comparableFields = [
    "strategyVersion",
    "instrument",
    "side",
    "quantity",
    "limitPriceMinor",
    "notionalMinor",
    "mode",
  ];
  const payloadMatches =
    expectedIntent === undefined ||
    (expectedIntent !== null &&
      typeof expectedIntent === "object" &&
      !Array.isArray(expectedIntent) &&
      comparableFields.every((field) => intent[field] === expectedIntent[field]));
  return Object.freeze({
    replay: sameKey && payloadMatches,
    idempotencyKey: intent.idempotencyKey,
    conflict: sameKey && !payloadMatches,
  });
}
