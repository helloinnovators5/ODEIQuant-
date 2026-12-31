import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * OQ-22 Developer Platform: scoped API keys, signed webhooks and version
 * negotiation. Signatures are HMAC-SHA256 over `timestamp.body` and compared in
 * constant time with a bounded clock skew.
 */
const API_VERSIONS = Object.freeze(["2026-01-01", "2026-07-01"]);
const ENVIRONMENTS = new Set(["sandbox", "production"]);

function readOptionsRecord(value, label, allowedFields) {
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
    if (typeof field !== "string" || !allowedFields.has(field)) {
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

function requireSecret(secret) {
  if (typeof secret !== "string" || secret.length < 16 || secret.length > 256) {
    throw new TypeError("A webhook secret of 16 to 256 characters is required.");
  }
  return secret;
}

function signPayload({ secret, timestampMs, body }) {
  return createHmac("sha256", secret).update(`${timestampMs}.${body}`).digest("hex");
}

/** Authorize a key against one required scope; revoked keys deny immediately. */
export function authorizeApiKey(options = {}) {
  const {
    key,
    requiredScope,
    requiredTenantId,
    nowMs = Date.now(),
  } = readOptionsRecord(
    options,
    "API-key authorization options",
    new Set(["key", "requiredScope", "requiredTenantId", "nowMs"]),
  );
  if (!key || typeof key !== "object" || Array.isArray(key)) {
    throw new TypeError("An API key record is required.");
  }
  const prototype = Object.getPrototypeOf(key);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new TypeError("An API key record must be a plain data object.");
  }
  const allowedFields = new Set(["id", "environment", "scopes", "revoked", "tenantId", "expiresAtMs"]);
  const record = Object.create(null);
  for (const field of Reflect.ownKeys(key)) {
    if (typeof field !== "string" || !allowedFields.has(field)) {
      throw new TypeError("An API key record contains an unsupported field.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(key, field);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("An API key record must contain only own data properties.");
    }
    record[field] = descriptor.value;
  }
  if (typeof requiredScope !== "string" || requiredScope.length === 0) {
    throw new TypeError("A required scope is required.");
  }
  if (!ENVIRONMENTS.has(record.environment)) {
    throw new RangeError("Key environment must be sandbox or production.");
  }
  if (!Array.isArray(record.scopes) || record.scopes.length > 64) {
    throw new TypeError("key.scopes must be a bounded array.");
  }
  if (Object.getPrototypeOf(record.scopes) !== Array.prototype) {
    throw new TypeError("key.scopes must use the standard Array prototype.");
  }
  const scopeDescriptors = Object.getOwnPropertyDescriptors(record.scopes);
  const scopeKeys = Reflect.ownKeys(scopeDescriptors);
  if (
    scopeKeys.length !== record.scopes.length + 1 ||
    scopeKeys.some(
      (field) =>
        typeof field !== "string" ||
        (field !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(field) ||
            Number(field) >= record.scopes.length ||
            !Object.hasOwn(scopeDescriptors[field] ?? {}, "value") ||
            !scopeDescriptors[field].enumerable)),
    )
  ) {
    throw new TypeError("key.scopes must be dense and contain only data properties.");
  }
  const scopes = [];
  for (let index = 0; index < record.scopes.length; index += 1) {
    const scope = Object.getOwnPropertyDescriptor(record.scopes, String(index))?.value;
    if (typeof scope !== "string" || scope.length === 0 || scope.length > 96) {
      throw new TypeError("key.scopes contains an invalid scope.");
    }
    scopes.push(scope);
  }
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new RangeError("nowMs must be a non-negative integer timestamp.");
  }
  if (
    requiredTenantId !== undefined &&
    (typeof requiredTenantId !== "string" || requiredTenantId.length === 0 || requiredTenantId.length > 128)
  ) {
    throw new TypeError("requiredTenantId must be a bounded tenant identifier.");
  }
  if (
    record.expiresAtMs !== undefined &&
    (!Number.isSafeInteger(record.expiresAtMs) || record.expiresAtMs <= 0)
  ) {
    throw new RangeError("key.expiresAtMs must be a positive integer timestamp.");
  }
  if (
    record.tenantId !== undefined &&
    (typeof record.tenantId !== "string" || record.tenantId.length === 0 || record.tenantId.length > 128)
  ) {
    throw new TypeError("key.tenantId must be a bounded tenant identifier.");
  }
  const reasons = [];
  if (record.revoked === true) reasons.push("key_revoked");
  if (record.expiresAtMs !== undefined && nowMs >= record.expiresAtMs) reasons.push("key_expired");
  if (requiredTenantId !== undefined && record.tenantId !== requiredTenantId) reasons.push("tenant_mismatch");
  if (!scopes.includes(requiredScope)) reasons.push("scope_missing");
  return Object.freeze({
    allowed: reasons.length === 0,
    keyId: typeof record.id === "string" ? record.id : null,
    environment: record.environment,
    reasons: Object.freeze(reasons),
  });
}

/** Build the `t=<ms>,v1=<hex>` header a signed webhook must carry. */
export function signWebhook(options = {}) {
  const { body, secret, timestampMs } = readOptionsRecord(
    options,
    "Webhook signing options",
    new Set(["body", "secret", "timestampMs"]),
  );
  if (typeof body !== "string" || body.length === 0 || body.length > 1_000_000) {
    throw new TypeError("A non-empty webhook body of at most 1 MB is required.");
  }
  if (!Number.isSafeInteger(timestampMs) || timestampMs <= 0) {
    throw new RangeError("timestampMs must be a positive integer.");
  }
  const signature = signPayload({ secret: requireSecret(secret), timestampMs, body });
  return Object.freeze({ signature, header: `t=${timestampMs},v1=${signature}` });
}

/** Verify a signature and reject replays outside the tolerance window. */
export function verifyWebhook(options = {}) {
  const {
    body,
    secret,
    header,
    nowMs,
    toleranceMs = 300_000,
  } = readOptionsRecord(
    options,
    "Webhook verification options",
    new Set(["body", "secret", "header", "nowMs", "toleranceMs"]),
  );
  if (typeof body !== "string" || body.length === 0 || Buffer.byteLength(body, "utf8") > 1_000_000) {
    throw new TypeError("A webhook body of at most 1 MB is required.");
  }
  if (typeof header !== "string") throw new TypeError("A signature header is required.");
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
    throw new RangeError("nowMs must be a non-negative safe integer timestamp.");
  }
  if (!Number.isSafeInteger(toleranceMs) || toleranceMs < 0 || toleranceMs > 900_000) {
    throw new RangeError("toleranceMs must be an integer between 0 and 900000.");
  }
  const parts = new Map();
  for (const part of header.split(",")) {
    const separator = part.indexOf("=");
    if (separator <= 0 || separator !== part.lastIndexOf("=")) {
      return Object.freeze({ valid: false, reason: "malformed_header" });
    }
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!["t", "v1"].includes(key) || !value || parts.has(key)) {
      return Object.freeze({ valid: false, reason: "malformed_header" });
    }
    parts.set(key, value);
  }
  if (parts.size !== 2) return Object.freeze({ valid: false, reason: "malformed_header" });
  const timestampValue = parts.get("t");
  const timestampMs = Number(timestampValue);
  const provided = parts.get("v1");
  if (
    typeof timestampValue !== "string" ||
    !/^[1-9][0-9]*$/.test(timestampValue) ||
    !Number.isSafeInteger(timestampMs) ||
    typeof provided !== "string" ||
    !/^[0-9a-f]{64}$/.test(provided)
  ) {
    return Object.freeze({ valid: false, reason: "malformed_header" });
  }
  if (Math.abs(nowMs - timestampMs) > toleranceMs) {
    return Object.freeze({ valid: false, reason: "timestamp_outside_tolerance" });
  }
  const expected = signPayload({ secret: requireSecret(secret), timestampMs, body });
  const valid = timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(provided, "hex"));
  return Object.freeze({ valid, reason: valid ? null : "signature_mismatch" });
}

/** Only a supported version is served; the caller must upgrade otherwise. */
export function checkApiVersion(options = {}) {
  const { requested } = readOptionsRecord(options, "API-version options", new Set(["requested"]));
  const version = requested ?? API_VERSIONS[API_VERSIONS.length - 1];
  return Object.freeze({
    supported: API_VERSIONS.includes(version),
    requested: version,
    latest: API_VERSIONS[API_VERSIONS.length - 1],
    supportedVersions: API_VERSIONS,
  });
}

/** Bounded webhook retry ladder, expressed in milliseconds. */
export function webhookRetryDelays(options = {}) {
  const { attempts = 5 } = readOptionsRecord(options, "Webhook retry options", new Set(["attempts"]));
  if (!Number.isSafeInteger(attempts) || attempts < 1 || attempts > 10) {
    throw new RangeError("attempts must be an integer between 1 and 10.");
  }
  const delays = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    delays.push(Math.min(3_600_000, 1_000 * 5 ** attempt));
  }
  return Object.freeze(delays);
}

export function describeDeveloperContract() {
  return Object.freeze({
    versions: API_VERSIONS,
    environments: Object.freeze([...ENVIRONMENTS]),
    signatureAlgorithm: "HMAC-SHA256",
    signatureHeader: "t=<timestampMs>,v1=<hex>",
    maxClockSkewMs: 900_000,
  });
}

/**
 * Create a bounded in-process webhook replay guard. Production deployments
 * must back the same contract with a shared durable store across instances.
 */
export function createWebhookReplayGuard(options = {}) {
  const { maxEntries = 10_000, ttlMs = 900_000 } = readOptionsRecord(
    options,
    "Webhook replay guard options",
    new Set(["maxEntries", "ttlMs"]),
  );
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1 || maxEntries > 1_000_000) {
    throw new RangeError("maxEntries must be an integer between 1 and 1000000.");
  }
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1_000 || ttlMs > 86_400_000) {
    throw new RangeError("ttlMs must be between 1000 and 86400000.");
  }
  const consumed = new Map();
  return Object.freeze({
    consume(options = {}) {
      const { eventId, nowMs = Date.now() } = readOptionsRecord(
        options,
        "Webhook replay consumption options",
        new Set(["eventId", "nowMs"]),
      );
      if (typeof eventId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(eventId)) {
        throw new TypeError("eventId must be a bounded webhook identifier.");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
        throw new RangeError("nowMs must be a non-negative integer timestamp.");
      }
      for (const [id, timestamp] of consumed) {
        if (nowMs - timestamp > ttlMs) consumed.delete(id);
      }
      if (consumed.has(eventId)) return Object.freeze({ accepted: false, reason: "duplicate_event" });
      if (consumed.size >= maxEntries) {
        return Object.freeze({ accepted: false, reason: "replay_store_capacity" });
      }
      consumed.set(eventId, nowMs);
      return Object.freeze({ accepted: true, reason: null });
    },
    get size() {
      return consumed.size;
    },
  });
}
/**
 * Evaluate a fixed-window API quota without mutating state. The caller must
 * persist and atomically increment usage in a shared store; this helper only
 * provides deterministic boundary and decision semantics.
 */
export function evaluateApiQuota(options = {}) {
  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(options))
  ) {
    throw new TypeError("Quota options must be a plain data record.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(options);
  const allowedKeys = new Set(["used", "limit", "windowStartMs", "windowDurationMs", "nowMs"]);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Quota options must contain only supported own data properties.");
    }
  }
  for (const key of ["used", "limit", "windowStartMs", "windowDurationMs"]) {
    if (!Object.hasOwn(descriptors, key)) {
      throw new TypeError(`Quota option ${key} is required.`);
    }
  }
  const { used, limit, windowStartMs, windowDurationMs } = Object.fromEntries(
    Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]),
  );
  const nowMs = Object.hasOwn(descriptors, "nowMs") ? descriptors.nowMs.value : Date.now();

  if (!Number.isSafeInteger(used) || used < 0) {
    throw new RangeError("used must be a non-negative safe integer.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1) {
    throw new RangeError("limit must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(windowStartMs) || windowStartMs < 0) {
    throw new RangeError("windowStartMs must be a non-negative safe integer.");
  }
  if (!Number.isSafeInteger(windowDurationMs) || windowDurationMs < 1_000 || windowDurationMs > 86_400_000) {
    throw new RangeError("windowDurationMs must be an integer between 1000 and 86400000.");
  }
  if (!Number.isSafeInteger(nowMs) || nowMs < windowStartMs) {
    throw new RangeError("nowMs must be a safe integer at or after windowStartMs.");
  }

  const elapsedWindows = Math.floor((nowMs - windowStartMs) / windowDurationMs);
  const currentWindowStartMs = windowStartMs + elapsedWindows * windowDurationMs;
  const resetAtMs = currentWindowStartMs + windowDurationMs;
  if (!Number.isSafeInteger(currentWindowStartMs) || !Number.isSafeInteger(resetAtMs)) {
    throw new RangeError("Quota window arithmetic exceeds the safe timestamp range.");
  }
  const effectiveUsed = elapsedWindows === 0 ? used : 0;
  const remaining = Math.max(0, limit - effectiveUsed);
  const allowed = effectiveUsed < limit;

  return Object.freeze({
    allowed,
    used: effectiveUsed,
    limit,
    remaining,
    windowStartMs: currentWindowStartMs,
    resetAtMs,
    retryAfterMs: allowed ? 0 : resetAtMs - nowMs,
  });
}
