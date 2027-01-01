import { randomUUID } from "node:crypto";
import { validateAdapterContract } from "./broker-gateway.mjs";

const SAFE_PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SAFE_ACCOUNT_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const SAFE_CLIENT_ORDER_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const POSITIVE_DECIMAL = /^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,12})?$/;

function plainRecord(value) {
  return Boolean(
    value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      Object.getPrototypeOf(value) === Object.prototype,
  );
}

function safeDecimal(value, label) {
  if (
    typeof value !== "string" ||
    !POSITIVE_DECIMAL.test(value) ||
    Number(value) <= 0 ||
    !Number.isFinite(Number(value))
  ) {
    throw new TypeError(`${label} must be a positive canonical decimal string.`);
  }
  return value;
}

function safeProviderDescription(value) {
  if (
    !plainRecord(value) ||
    typeof value.providerId !== "string" ||
    !SAFE_PROVIDER_ID.test(value.providerId) ||
    value.environment !== "sandbox" ||
    typeof value.accountId !== "string" ||
    !SAFE_ACCOUNT_ID.test(value.accountId) ||
    !Array.isArray(value.credentialScopes) ||
    value.credentialScopes.length > 8 ||
    value.credentialScopes.some(
      (scope) =>
        typeof scope !== "string" || !["read:market", "read:account", "sandbox:order"].includes(scope),
    ) ||
    new Set(value.credentialScopes).size !== value.credentialScopes.length
  ) {
    throw new Error("BROKER_SANDBOX_DESCRIPTION_INVALID");
  }
  if (!value.credentialScopes.includes("read:account") || !value.credentialScopes.includes("sandbox:order")) {
    throw new Error("BROKER_SANDBOX_SCOPES_INCOMPLETE");
  }
  if (value.credentialScopes.includes("live:execute")) {
    throw new Error("BROKER_SANDBOX_MUST_NOT_HAVE_LIVE_SCOPE");
  }
  return value;
}

/**
 * Executes a bounded lifecycle test only after the adapter identifies itself
 * as a sandbox with non-live credentials. This is certification evidence, not
 * a production/live enablement mechanism.
 */
export async function certifyBrokerSandbox({
  adapter,
  expectedProviderId,
  expectedAccountId,
  instrument,
  quantity,
  limitPrice,
  now = () => Date.now(),
} = {}) {
  const contract = validateAdapterContract(adapter);
  if (!contract.valid) {
    return Object.freeze({
      passed: false,
      reasons: Object.freeze(["broker_adapter_contract_incomplete"]),
      missing: contract.missing,
    });
  }
  if (
    typeof expectedProviderId !== "string" ||
    !SAFE_PROVIDER_ID.test(expectedProviderId) ||
    typeof expectedAccountId !== "string" ||
    !SAFE_ACCOUNT_ID.test(expectedAccountId) ||
    typeof instrument !== "string" ||
    !/^[A-Z0-9][A-Z0-9._/-]{0,31}$/.test(instrument) ||
    typeof now !== "function"
  ) {
    throw new TypeError("Broker sandbox certification scope is invalid.");
  }
  safeDecimal(quantity, "quantity");
  safeDecimal(limitPrice, "limitPrice");
  const startedAtMs = now();
  if (!Number.isSafeInteger(startedAtMs) || startedAtMs < 1)
    throw new RangeError("Certification clock is invalid.");

  const reasons = [];
  const checks = [];
  let orderId = null;
  let clientOrderId = null;
  try {
    const description = safeProviderDescription(await adapter.describe());
    if (description.providerId !== expectedProviderId) throw new Error("BROKER_PROVIDER_SCOPE_MISMATCH");
    if (description.accountId !== expectedAccountId) throw new Error("BROKER_ACCOUNT_SCOPE_MISMATCH");
    checks.push("sandbox_environment_and_credential_scopes");

    const balance = await adapter.getBalance({ accountId: expectedAccountId });
    if (
      !plainRecord(balance) ||
      balance.accountId !== expectedAccountId ||
      typeof balance.currency !== "string" ||
      !/^[A-Z]{3}$/.test(balance.currency) ||
      typeof balance.available !== "string" ||
      !/^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,8})?$/.test(balance.available)
    )
      throw new Error("BROKER_SANDBOX_BALANCE_INVALID");
    checks.push("account_read");

    clientOrderId = `odei-cert-${randomUUID()}`;
    const before = await adapter.getOrder({ accountId: expectedAccountId, clientOrderId });
    if (before !== null && before !== undefined) throw new Error("BROKER_IDEMPOTENCY_KEY_COLLISION");
    const payload = Object.freeze({
      accountId: expectedAccountId,
      clientOrderId,
      instrument,
      side: "buy",
      orderType: "limit",
      quantity,
      limitPrice,
      timeInForce: "GTC",
      postOnly: true,
    });
    const first = await adapter.placeOrder(payload);
    if (
      !plainRecord(first) ||
      typeof first.orderId !== "string" ||
      !SAFE_CLIENT_ORDER_ID.test(first.orderId) ||
      first.clientOrderId !== clientOrderId ||
      !["accepted", "open", "pending"].includes(first.status)
    )
      throw new Error("BROKER_SANDBOX_ORDER_ACCEPTANCE_INVALID");
    orderId = first.orderId;
    const replay = await adapter.placeOrder(payload);
    if (!plainRecord(replay) || replay.orderId !== orderId || replay.clientOrderId !== clientOrderId) {
      throw new Error("BROKER_CLIENT_ORDER_ID_NOT_IDEMPOTENT");
    }
    checks.push("sandbox_order_idempotency");

    const observed = await adapter.getOrder({ accountId: expectedAccountId, orderId });
    if (!plainRecord(observed) || observed.orderId !== orderId || observed.clientOrderId !== clientOrderId) {
      throw new Error("BROKER_ORDER_READBACK_MISMATCH");
    }
    checks.push("order_readback");

    const cancelled = await adapter.cancelOrder({ accountId: expectedAccountId, orderId, clientOrderId });
    if (!plainRecord(cancelled) || cancelled.orderId !== orderId || cancelled.status !== "cancelled") {
      throw new Error("BROKER_SANDBOX_CANCEL_FAILED");
    }
    const finalOrder = await adapter.getOrder({ accountId: expectedAccountId, orderId });
    if (!plainRecord(finalOrder) || finalOrder.status !== "cancelled") {
      throw new Error("BROKER_CANCEL_READBACK_FAILED");
    }
    checks.push("sandbox_cancel_and_readback");

    const reconciliation = await adapter.reconcile({ accountId: expectedAccountId, clientOrderId });
    if (
      !plainRecord(reconciliation) ||
      reconciliation.accountId !== expectedAccountId ||
      !Array.isArray(reconciliation.orders) ||
      !Array.isArray(reconciliation.fills) ||
      !Array.isArray(reconciliation.positions) ||
      !reconciliation.orders.some((item) => item?.orderId === orderId && item?.status === "cancelled")
    )
      throw new Error("BROKER_SANDBOX_RECONCILIATION_FAILED");
    checks.push("sandbox_reconciliation");

    return Object.freeze({
      passed: true,
      certificationId: randomUUID(),
      providerId: expectedProviderId,
      accountId: expectedAccountId,
      environment: "sandbox",
      instrument,
      orderId,
      clientOrderId,
      startedAt: new Date(startedAtMs).toISOString(),
      completedAt: new Date(now()).toISOString(),
      checks: Object.freeze(checks),
      reasons: Object.freeze([]),
      liveExecutionEnabled: false,
    });
  } catch (error) {
    reasons.push(
      error instanceof Error && /^[A-Z0-9_]{3,100}$/.test(error.message)
        ? error.message.toLowerCase()
        : "broker_sandbox_certification_failed",
    );
    return Object.freeze({
      passed: false,
      providerId: expectedProviderId,
      accountId: expectedAccountId,
      environment: "sandbox",
      orderId,
      clientOrderId,
      startedAt: new Date(startedAtMs).toISOString(),
      checks: Object.freeze(checks),
      reasons: Object.freeze(reasons),
      liveExecutionEnabled: false,
    });
  }
}
