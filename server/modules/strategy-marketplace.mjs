/**
 * OQ-21 Strategy Marketplace: entitlement enforcement and risk labelling.
 * A licence never widens on its own, and an expired, suspended or over-seated
 * licence denies access rather than degrading to free access.
 */
const LICENCE_STATES = new Set(["active", "expired", "suspended", "revoked"]);
const RISK_LABELS = Object.freeze(["low", "moderate", "high", "restricted"]);

function readOwnDataRecord(value, label, allowedFields) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const record = Object.create(null);
  for (const field of Reflect.ownKeys(value)) {
    if (typeof field !== "string" || (allowedFields && !allowedFields.has(field))) {
      throw new TypeError(`${label} contains an unsupported field.`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, field);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only own data properties.`);
    }
    record[field] = descriptor.value;
  }
  return record;
}

function readDenseVersions(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError("licence.versions must contain unique, non-empty version identifiers.");
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= value.length ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError("licence.versions must be dense and contain only data properties.");
  }
  const versions = [];
  for (let index = 0; index < value.length; index += 1) {
    const version = Object.getOwnPropertyDescriptor(value, String(index)).value;
    if (typeof version !== "string" || version.trim().length === 0) {
      throw new TypeError("licence.versions must contain unique, non-empty version identifiers.");
    }
    versions.push(version);
  }
  if (new Set(versions).size !== versions.length) {
    throw new TypeError("licence.versions must contain unique, non-empty version identifiers.");
  }
  return versions;
}

/** Decide whether a licence grants a specific strategy version right now. */
export function checkEntitlement(options = {}) {
  const {
    licence: suppliedLicence,
    strategyVersion,
    nowMs = Date.now(),
  } = readOwnDataRecord(options, "entitlement options", new Set(["licence", "strategyVersion", "nowMs"]));
  const licence = readOwnDataRecord(
    suppliedLicence,
    "licence",
    new Set(["status", "versions", "expiresAtMs", "seats", "seatsUsed"]),
  );
  if (!LICENCE_STATES.has(licence.status)) throw new RangeError("Licence status is not a known state.");
  if (typeof strategyVersion !== "string" || strategyVersion.length === 0) {
    throw new TypeError("A strategy version is required.");
  }
  if (!Number.isSafeInteger(nowMs) || nowMs < 0)
    throw new RangeError("nowMs must be a non-negative integer timestamp.");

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
  const versions = readDenseVersions(licence.versions);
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
export function classifyStrategyRisk(options = {}) {
  const { maxDrawdownPct, annualisedVolatilityPct, leverage } = readOwnDataRecord(
    options,
    "strategy risk options",
    new Set(["maxDrawdownPct", "annualisedVolatilityPct", "leverage"]),
  );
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
export function assertPublishable(options = {}) {
  const gates = readOwnDataRecord(
    options,
    "publication gates",
    new Set(["riskReviewed", "performanceDisclosed", "ownerVerified"]),
  );
  for (const gate of ["riskReviewed", "performanceDisclosed", "ownerVerified"]) {
    if (typeof gates[gate] !== "boolean") throw new TypeError(`${gate} must be explicitly boolean.`);
  }
  const missing = ["riskReviewed", "performanceDisclosed", "ownerVerified"].filter(
    (gate) => gates[gate] !== true,
  );
  return Object.freeze({ publishable: missing.length === 0, missing: Object.freeze(missing) });
}
