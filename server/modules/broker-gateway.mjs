/**
 * OQ-16 Exchange & Broker Gateway: the provider-neutral adapter contract. An
 * adapter that cannot prove every required capability is rejected, and live
 * execution stays unavailable without a separate, unexpired approval.
 */
export const ADAPTER_REQUIRED_METHODS = Object.freeze([
  "describe",
  "getBalance",
  "getOrder",
  "placeOrder",
  "cancelOrder",
  "reconcile",
]);

const EXECUTION_MODES = Object.freeze(["read-only", "sandbox", "live"]);

/** Structural validation: each capability must be a callable function. */
export function validateAdapterContract(adapter) {
  if (!adapter || typeof adapter !== "object") {
    throw new TypeError("An adapter instance is required.");
  }
  const missing = ADAPTER_REQUIRED_METHODS.filter((method) => typeof adapter[method] !== "function");
  return Object.freeze({
    valid: missing.length === 0,
    missing: Object.freeze(missing),
    requiredMethodCount: ADAPTER_REQUIRED_METHODS.length,
  });
}

function isPlainDataRecord(value) {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype
    ) {
      return false;
    }
    return Reflect.ownKeys(value).every((key) => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      return typeof key === "string" && descriptor && Object.hasOwn(descriptor, "value");
    });
  } catch {
    return false;
  }
}

function validActorIdentity(value) {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 128 &&
    value.trim() === value &&
    ![...value].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 0x1f || code === 0x7f;
    })
  );
}

/**
 * Resolve the operational mode. Live requires an unexpired approval, an
 * explicit server-side enablement, a validated adapter and a scoped credential.
 * A mode flag or approval record alone can never enable live execution.
 */
export function resolveExecutionMode({
  mode,
  approval,
  nowMs = Date.now(),
  liveExecutionEnabled = false,
  adapterValidated = false,
  credentialScopes = [],
  requestedBy,
} = {}) {
  if (!EXECUTION_MODES.includes(mode)) throw new RangeError("mode must be read-only, sandbox or live.");
  if (mode !== "live") {
    return Object.freeze({ mode, allowed: true, settlesLiveFunds: false, reasons: Object.freeze([]) });
  }
  const reasons = [];
  if (!validActorIdentity(requestedBy)) reasons.push("live_requester_identity_missing");
  if (!isPlainDataRecord(approval)) {
    reasons.push("live_approval_missing");
  } else if (approval.scope !== "live:execute") {
    reasons.push("live_approval_missing");
  }
  if (
    isPlainDataRecord(approval) &&
    (!Number.isSafeInteger(approval.expiresAtMs) || approval.expiresAtMs <= nowMs)
  ) {
    reasons.push("live_approval_expired");
  }
  if (isPlainDataRecord(approval) && !validActorIdentity(approval.approvedBy)) {
    reasons.push("live_approver_missing");
  }
  if (
    validActorIdentity(requestedBy) &&
    isPlainDataRecord(approval) &&
    validActorIdentity(approval.approvedBy) &&
    approval.approvedBy === requestedBy
  ) {
    reasons.push("live_approver_must_be_independent");
  }
  if (reasons.length === 0) {
    if (liveExecutionEnabled !== true) reasons.push("live_execution_disabled");
    if (adapterValidated !== true) reasons.push("live_adapter_not_validated");
    if (!Array.isArray(credentialScopes) || !credentialScopes.includes("live:execute")) {
      reasons.push("live_execution_credential_scope_missing");
    }
  }
  return Object.freeze({
    mode,
    allowed: reasons.length === 0,
    settlesLiveFunds: reasons.length === 0,
    reasons: Object.freeze(reasons),
  });
}

/** Bounded exponential backoff, capped, with no jitter (deterministic replay). */
export function retrySchedule({ attempts, baseDelayMs, maxDelayMs } = {}) {
  if (!Number.isSafeInteger(attempts) || attempts < 1 || attempts > 10) {
    throw new RangeError("attempts must be an integer between 1 and 10.");
  }
  if (!Number.isSafeInteger(baseDelayMs) || baseDelayMs < 1 || baseDelayMs > 60_000) {
    throw new RangeError("baseDelayMs must be an integer between 1 and 60000.");
  }
  if (!Number.isSafeInteger(maxDelayMs) || maxDelayMs < baseDelayMs || maxDelayMs > 600_000) {
    throw new RangeError("maxDelayMs must be at least baseDelayMs and at most 600000.");
  }
  const delays = [];
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    delays.push(Math.min(maxDelayMs, baseDelayMs * 2 ** attempt));
  }
  return Object.freeze(delays);
}

/** Credential scopes a connection may hold; live trading is excluded. */
export const ADAPTER_CREDENTIAL_SCOPES = Object.freeze([
  "read:market",
  "read:account",
  "sandbox:order",
  "live:execute",
]);

export function describeGatewayContract() {
  return Object.freeze({
    methods: ADAPTER_REQUIRED_METHODS,
    scopes: ADAPTER_CREDENTIAL_SCOPES,
    executionModes: EXECUTION_MODES,
  });
}
