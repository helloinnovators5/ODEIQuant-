const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INSTRUMENT = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const QUANTITY = /^(?:0|[1-9]\d{0,17})(?:\.\d{1,12})?$/;
const TERMINAL = new Set(["filled", "cancelled", "rejected", "expired", "failed"]);
const TRANSITIONS = Object.freeze({
  draft: new Set(["pending_risk"]),
  pending_risk: new Set(["risk_approved", "rejected"]),
  risk_approved: new Set(["submitted", "rejected"]),
  submitted: new Set(["partially_filled", "filled", "cancelled", "rejected", "expired", "failed"]),
  partially_filled: new Set(["partially_filled", "filled", "cancelled", "failed"]),
  filled: new Set(),
  cancelled: new Set(),
  rejected: new Set(),
  expired: new Set(),
  failed: new Set(),
});

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some((key) => typeof key !== "string" || !Object.hasOwn(descriptors[key], "value")) ||
    (allowedKeys && keys.some((key) => !allowedKeys.includes(key)))
  ) {
    throw new TypeError(`${label} must contain only supported own data properties.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

const ORDER_FIELDS = [
  "orderId",
  "tenantId",
  "workspaceId",
  "synthetic",
  "executionMode",
  "side",
  "instrumentId",
  "orderType",
  "quantity",
  "status",
  "version",
  "riskPolicyVersion",
];

function validOrder(order) {
  let safe;
  try {
    safe = readOwnDataRecord(order, "Simulation order", ORDER_FIELDS);
  } catch {
    return false;
  }
  return (
    UUID.test(safe.orderId ?? "") &&
    UUID.test(safe.tenantId ?? "") &&
    UUID.test(safe.workspaceId ?? "") &&
    safe.synthetic === true &&
    safe.executionMode === "simulation" &&
    ["buy", "sell"].includes(safe.side) &&
    INSTRUMENT.test(safe.instrumentId ?? "") &&
    ["market", "limit"].includes(safe.orderType) &&
    typeof safe.quantity === "string" &&
    QUANTITY.test(safe.quantity) &&
    Number.isSafeInteger(safe.version) &&
    safe.version >= 1 &&
    safe.version < Number.MAX_SAFE_INTEGER &&
    TRANSITIONS[safe.status] instanceof Set &&
    (safe.riskPolicyVersion === undefined ||
      (typeof safe.riskPolicyVersion === "string" && safe.riskPolicyVersion.length > 0))
  );
}

/**
 * Create an isolated simulation-only order aggregate. This module has no
 * broker, exchange, wallet or network adapter and cannot create live orders.
 */
export function createSimulatedOrder(input) {
  input = readOwnDataRecord(input, "Simulation order input", [
    "orderId",
    "tenantId",
    "workspaceId",
    "side",
    "instrumentId",
    "orderType",
    "quantity",
    "executionMode",
  ]);
  if (
    !UUID.test(input.orderId ?? "") ||
    !UUID.test(input.tenantId ?? "") ||
    !UUID.test(input.workspaceId ?? "") ||
    !["buy", "sell"].includes(input.side) ||
    !INSTRUMENT.test(input.instrumentId ?? "") ||
    !["market", "limit"].includes(input.orderType) ||
    (input.executionMode !== undefined && input.executionMode !== "simulation") ||
    typeof input.quantity !== "string" ||
    !QUANTITY.test(input.quantity) ||
    /^0(?:\.0+)?$/.test(input.quantity)
  ) {
    throw new TypeError("Simulation order identity or order terms are invalid.");
  }
  return Object.freeze({
    orderId: input.orderId.toLowerCase(),
    tenantId: input.tenantId.toLowerCase(),
    workspaceId: input.workspaceId.toLowerCase(),
    synthetic: true,
    executionMode: "simulation",
    side: input.side,
    instrumentId: input.instrumentId,
    orderType: input.orderType,
    quantity: input.quantity,
    status: "draft",
    version: 1,
  });
}

/**
 * Advance a simulation-only order. Risk authorization is rechecked at both
 * approval and simulated submission boundaries. Fill/cancel outcomes require
 * an injected simulator; no external execution path is available.
 */
export async function transitionSimulatedOrder(input) {
  const options = readOwnDataRecord(input, "Simulation transition input", [
    "order",
    "nextStatus",
    "authorizeRisk",
    "simulateOutcome",
  ]);
  const order = readOwnDataRecord(options.order, "Simulation order", ORDER_FIELDS);
  if (!validOrder(order)) throw new TypeError("A valid simulation-only order is required.");
  const { nextStatus, authorizeRisk, simulateOutcome } = options;
  if (typeof nextStatus !== "string" || !TRANSITIONS[order.status].has(nextStatus)) {
    throw new Error("Order state transition is not permitted.");
  }

  let riskPolicyVersion;
  if (nextStatus === "risk_approved" || nextStatus === "submitted") {
    if (typeof authorizeRisk !== "function") {
      throw new Error("Independent risk authorization is required.");
    }
    const decision = readOwnDataRecord(
      await authorizeRisk(Object.freeze({ ...order })),
      "Independent risk decision",
      ["allowed", "policyVersion", "reasons", "observed", "limits"],
    );
    if (
      decision.allowed !== true ||
      typeof decision.policyVersion !== "string" ||
      decision.policyVersion.length < 1
    ) {
      throw new Error("Independent risk authorization denied the order.");
    }
    riskPolicyVersion = decision.policyVersion;
  }

  if (["partially_filled", "filled", "cancelled", "expired", "failed"].includes(nextStatus)) {
    if (typeof simulateOutcome !== "function") {
      throw new Error("A simulation outcome adapter is required for this transition.");
    }
    const result = readOwnDataRecord(
      await simulateOutcome(Object.freeze({ ...order }), nextStatus),
      "Simulation outcome",
      ["accepted"],
    );
    if (result.accepted !== true) {
      throw new Error("Simulation outcome was not accepted.");
    }
  }

  return Object.freeze({
    ...order,
    status: nextStatus,
    version: order.version + 1,
    ...(riskPolicyVersion ? { riskPolicyVersion } : {}),
  });
}

export function isTerminalOrderStatus(status) {
  return TERMINAL.has(status);
}
