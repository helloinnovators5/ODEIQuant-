/**
 * OQ-21 Strategy Marketplace: entitlement enforcement and risk labelling.
 * A licence never widens on its own, and an expired, suspended or over-seated
 * licence denies access rather than degrading to free access.
 */
const LICENCE_STATES = new Set(["active", "expired", "suspended", "revoked"]);
const RISK_LABELS = Object.freeze(["low", "moderate", "high", "restricted"]);

/** Decide whether a licence grants a specific strategy version right now. */
export function checkEntitlement({ licence, strategyVersion, nowMs = Date.now() } = {}) {
  if (!licence || typeof licence !== "object") throw new TypeError("A licence record is required.");
  if (!LICENCE_STATES.has(licence.status)) throw new RangeError("Licence status is not a known state.");
  if (typeof strategyVersion !== "string" || strategyVersion.length === 0) {
    throw new TypeError("A strategy version is required.");
  }
  if (!Number.isSafeInteger(nowMs)) throw new RangeError("nowMs must be an integer timestamp.");

  const reasons = [];
  if (licence.status === "suspended") reasons.push("licence_suspended");
  if (licence.status === "revoked") reasons.push("licence_revoked");
  if (licence.status === "expired") reasons.push("licence_expired");
  if (
    licence.expiresAtMs !== undefined &&
    (!Number.isSafeInteger(licence.expiresAtMs) || licence.expiresAtMs < 0)
  ) {
    throw new RangeError("licence.expiresAtMs must be a non-negative integer timestamp.");
  }
  if (Number.isSafeInteger(licence.expiresAtMs) && licence.expiresAtMs <= nowMs) {
    reasons.push("licence_expired");
  }
  if (
    !Array.isArray(licence.versions) ||
    licence.versions.length === 0 ||
    licence.versions.some((version) => typeof version !== "string" || version.trim().length === 0) ||
    new Set(licence.versions).size !== licence.versions.length
  ) {
    throw new TypeError("licence.versions must contain unique, non-empty version identifiers.");
  }
  const versions = licence.versions;
  if (!versions.includes(strategyVersion)) reasons.push("version_not_licensed");
  if (licence.seats !== undefined || licence.seatsUsed !== undefined) {
    if (
      !Number.isSafeInteger(licence.seats) ||
      licence.seats <= 0 ||
      !Number.isSafeInteger(licence.seatsUsed) ||
      licence.seatsUsed < 0
    ) {
      throw new RangeError("Licence seats and seatsUsed must be valid non-negative integers.");
    }
    if (licence.seatsUsed >= licence.seats) reasons.push("seat_limit_reached");
  }
  return Object.freeze({
    allowed: reasons.length === 0,
    strategyVersion,
    reasons: Object.freeze([...new Set(reasons)]),
  });
}

/** Classify disclosed performance into the published risk labels. */
export function classifyStrategyRisk({ maxDrawdownPct, annualisedVolatilityPct, leverage } = {}) {
  for (const [label, value] of Object.entries({ maxDrawdownPct, annualisedVolatilityPct, leverage })) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new RangeError(`${label} must be a non-negative finite number.`);
    }
  }
  if (maxDrawdownPct > 100) throw new RangeError("maxDrawdownPct cannot exceed 100.");
  let label = "restricted";
  if (maxDrawdownPct <= 10 && annualisedVolatilityPct <= 15 && leverage <= 1) label = "low";
  else if (maxDrawdownPct <= 25 && annualisedVolatilityPct <= 30 && leverage <= 2) label = "moderate";
  else if (maxDrawdownPct <= 50 && annualisedVolatilityPct <= 60 && leverage <= 3) label = "high";
  return Object.freeze({ label, labels: RISK_LABELS });
}

/** Every publication gate must pass; the response names what is still missing. */
export function assertPublishable({ riskReviewed, performanceDisclosed, ownerVerified } = {}) {
  const gates = { riskReviewed, performanceDisclosed, ownerVerified };
  for (const [gate, value] of Object.entries(gates)) {
    if (typeof value !== "boolean") throw new TypeError(`${gate} must be explicitly boolean.`);
  }
  const missing = Object.entries(gates)
    .filter(([, value]) => value !== true)
    .map(([gate]) => gate);
  return Object.freeze({ publishable: missing.length === 0, missing: Object.freeze(missing) });
}
