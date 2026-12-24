const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER_TRANSITIONS = Object.freeze({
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

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function validateOrder(order, { expectedVersion } = {}) {
  if (
    !order ||
    typeof order !== "object" ||
    Array.isArray(order) ||
    Object.getPrototypeOf(order) !== Object.prototype
  ) {
    throw new TypeError("Order aggregate must be a plain data object.");
  }
  const normalized = {
    ...order,
    orderId: uuid(order.orderId, "orderId"),
    tenantId: uuid(order.tenantId, "tenantId"),
    workspaceId: uuid(order.workspaceId, "workspaceId"),
  };
  if (order.synthetic !== true || order.executionMode !== "simulation") {
    throw new TypeError("Only explicitly synthetic simulation orders may be persisted by this store.");
  }
  if (!Number.isSafeInteger(order.version) || order.version < 1) {
    throw new RangeError("Order aggregate version must be a positive safe integer.");
  }
  if (expectedVersion !== undefined && order.version !== expectedVersion) {
    throw new RangeError("Order aggregate version does not match the expected version.");
  }
  if (
    ![
      "draft",
      "pending_risk",
      "risk_approved",
      "submitted",
      "partially_filled",
      "filled",
      "cancelled",
      "rejected",
      "expired",
      "failed",
      "pending",
    ].includes(order.status)
  ) {
    throw new TypeError("Order aggregate status is invalid.");
  }
  if (order.fillEvents !== undefined) {
    if (!Array.isArray(order.fillEvents)) throw new TypeError("Order fillEvents must be an array.");
    const ids = new Set();
    for (const fill of order.fillEvents) {
      if (!fill || typeof fill !== "object") throw new TypeError("Order fill event is invalid.");
      const fillId = uuid(fill.eventId, "fill eventId");
      if (ids.has(fillId)) throw new TypeError("Order aggregate contains duplicate fill event IDs.");
      ids.add(fillId);
      if (
        !Number.isSafeInteger(fill.quantity) ||
        fill.quantity < 1 ||
        !Number.isSafeInteger(fill.priceMinor) ||
        fill.priceMinor < 1 ||
        !Number.isSafeInteger(fill.notionalMinor) ||
        fill.notionalMinor < 1
      ) {
        throw new RangeError("Fill quantities and minor-unit prices must be positive safe integers.");
      }
    }
  }
  return JSON.parse(JSON.stringify(normalized));
}

/**
 * Atomic single-document OQ-15 simulation order aggregate.
 * The order state and its bounded fill history are committed in one MongoDB
 * document update. Optimistic version checks prevent lost updates; fill event
 * IDs make retries distinguishable from conflicting transitions. This store
 * is deliberately simulation-only and is not a live broker order repository.
 */
export function createMongoSimulatedOrderStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.updateOne !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection implementing createIndex, insertOne, findOne and updateOne is required.",
    );
  }

  async function ensureIndexes() {
    return collection.createIndex(
      { tenantId: 1, workspaceId: 1, orderId: 1 },
      { unique: true, name: "uq_simulated_order_scope_id" },
    );
  }

  async function create(order) {
    const normalized = validateOrder(order);
    const document = {
      tenantId: normalized.tenantId,
      workspaceId: normalized.workspaceId,
      orderId: normalized.orderId,
      version: normalized.version,
      order: normalized,
      schemaVersion: 1,
      transitionEventIds: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "created", order: Object.freeze(normalized) });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Simulated order persistence failed.");
      const existing = await collection.findOne({
        tenantId: normalized.tenantId,
        workspaceId: normalized.workspaceId,
        orderId: normalized.orderId,
      });
      if (!existing) throw new Error("Duplicate simulated order winner could not be read.");
      const same = JSON.stringify(existing.order) === JSON.stringify(normalized);
      return Object.freeze({ status: same ? "replay" : "conflict", order: Object.freeze(existing.order) });
    }
  }

  async function get({ tenantId, workspaceId, orderId } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      orderId: uuid(orderId, "orderId"),
    };
    const document = await collection.findOne(scope);
    return document ? Object.freeze(validateOrder(document.order)) : null;
  }

  async function transition({ tenantId, workspaceId, orderId, expectedVersion, eventId, nextOrder } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      orderId: uuid(orderId, "orderId"),
    };
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
      throw new RangeError("expectedVersion must be a positive safe integer.");
    }
    const transitionEventId = uuid(eventId, "eventId");
    const normalized = validateOrder(nextOrder, { expectedVersion: expectedVersion + 1 });
    if (
      normalized.tenantId !== scope.tenantId ||
      normalized.workspaceId !== scope.workspaceId ||
      normalized.orderId !== scope.orderId
    ) {
      throw new TypeError("Order transition cannot change its tenant, workspace or order identity.");
    }
    const existing = await collection.findOne(scope);
    if (!existing) return Object.freeze({ status: "not_found" });
    const currentOrder = validateOrder(existing.order);
    if ((existing.transitionEventIds ?? []).includes(transitionEventId)) {
      return Object.freeze({ status: "replay", order: Object.freeze(currentOrder) });
    }
    if (existing.version !== expectedVersion) {
      return Object.freeze({ status: "version_conflict", order: Object.freeze(currentOrder) });
    }
    if (!ORDER_TRANSITIONS[currentOrder.status]?.has(normalized.status)) {
      throw new Error("Durable simulation order transition is not permitted.");
    }
    for (const field of [
      "tenantId",
      "workspaceId",
      "orderId",
      "synthetic",
      "executionMode",
      "side",
      "instrumentId",
      "orderType",
      "quantity",
    ]) {
      if (normalized[field] !== currentOrder[field]) {
        throw new Error("Durable simulation order terms are immutable after creation.");
      }
    }
    if (JSON.stringify(normalized.fillEvents ?? []) !== JSON.stringify(currentOrder.fillEvents ?? [])) {
      throw new Error("Durable simulation fill events require a separately authorized fill transition.");
    }
    const result = await collection.updateOne(
      { ...scope, version: expectedVersion, "order.status": currentOrder.status },
      {
        $set: { order: normalized, version: normalized.version, updatedAt: new Date() },
        $addToSet: { transitionEventIds: transitionEventId },
      },
    );
    if (result?.matchedCount === 1) {
      return Object.freeze({ status: "updated", order: Object.freeze(normalized) });
    }
    const latest = await collection.findOne(scope);
    if (!latest) return Object.freeze({ status: "not_found" });
    const replayed = (latest.transitionEventIds ?? []).includes(transitionEventId);
    return Object.freeze({
      status: replayed ? "replay" : "version_conflict",
      order: Object.freeze(validateOrder(latest.order)),
    });
  }

  return Object.freeze({ ensureIndexes, create, get, transition });
}
