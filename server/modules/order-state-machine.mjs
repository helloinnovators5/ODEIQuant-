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

function validOrder(order) {
  return (
    order &&
    typeof order === "object" &&
    UUID.test(order.orderId ?? "") &&
    UUID.test(order.tenantId ?? "") &&
    UUID.test(order.workspaceId ?? "") &&
    order.synthetic === true &&
    order.executionMode === "simulation" &&
    ["buy", "sell"].includes(order.side) &&
    INSTRUMENT.test(order.instrumentId ?? "") &&
    ["market", "limit"].includes(order.orderType) &&
    typeof order.quantity === "string" &&
    QUANTITY.test(order.quantity) &&
    Number.isSafeInteger(order.version) &&
    order.version >= 1 &&
    TRANSITIONS[order.status] instanceof Set
  );
}

/**
 * Create an isolated simulation-only order aggregate. This module has no
 * broker, exchange, wallet or network adapter and cannot create live orders.
 */
export function createSimulatedOrder(input) {
  if (
    !input ||
    typeof input !== "object" ||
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
export async function transitionSimulatedOrder({ order, nextStatus, authorizeRisk, simulateOutcome } = {}) {
  if (!validOrder(order)) throw new TypeError("A valid simulation-only order is required.");
  if (typeof nextStatus !== "string" || !TRANSITIONS[order.status].has(nextStatus)) {
    throw new Error("Order state transition is not permitted.");
  }

  let riskPolicyVersion;
  if (nextStatus === "risk_approved" || nextStatus === "submitted") {
    if (typeof authorizeRisk !== "function") {
      throw new Error("Independent risk authorization is required.");
    }
    const decision = await authorizeRisk(order);
    if (
      !decision ||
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
    const result = await simulateOutcome(Object.freeze({ ...order }), nextStatus);
    if (!result || result.accepted !== true) {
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
