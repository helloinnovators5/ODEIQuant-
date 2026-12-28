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

function plainDataObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain enumerable own data properties only.`);
    }
  }
  return value;
}

function denseDataArray(value, label, maximum = 1_000) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new TypeError(`${label} must be a bounded array.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain only own data entries.`);
  }
  const values = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain sparse entries.`);
    }
    values.push(descriptor.value);
  }
  return values;
}

function validateOrder(order, { expectedVersion, validateFillState = true } = {}) {
  plainDataObject(order, "Order aggregate");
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
  if (
    typeof order.quantity !== "string" ||
    !/^[1-9][0-9]*$/.test(order.quantity) ||
    !Number.isSafeInteger(Number(order.quantity))
  ) {
    throw new RangeError("Order quantity must be a positive safe integer string.");
  }
  const fillEvents = denseDataArray(order.fillEvents ?? [], "Order fillEvents");
  const ids = new Set();
  let cumulativeFillQuantity = 0;
  for (const fill of fillEvents) {
    plainDataObject(fill, "Order fill event");
    if (
      Reflect.ownKeys(fill).some(
        (key) => !["eventId", "quantity", "priceMinor", "notionalMinor", "feeMinor"].includes(key),
      )
    ) {
      throw new TypeError("Order fill event contains unsupported properties.");
    }
    const fillId = uuid(fill.eventId, "fill eventId");
    if (ids.has(fillId)) throw new TypeError("Order aggregate contains duplicate fill event IDs.");
    ids.add(fillId);
    if (
      !Number.isSafeInteger(fill.quantity) ||
      fill.quantity < 1 ||
      !Number.isSafeInteger(fill.priceMinor) ||
      fill.priceMinor < 1 ||
      !Number.isSafeInteger(fill.notionalMinor) ||
      fill.notionalMinor < 1 ||
      (fill.feeMinor !== undefined && (!Number.isSafeInteger(fill.feeMinor) || fill.feeMinor < 0))
    ) {
      throw new RangeError("Fill quantities and minor-unit prices must be positive safe integers.");
    }
    const expectedNotionalMinor = fill.quantity * fill.priceMinor;
    if (!Number.isSafeInteger(expectedNotionalMinor) || fill.notionalMinor !== expectedNotionalMinor) {
      throw new RangeError("Fill notional must equal quantity multiplied by price in minor units.");
    }
    cumulativeFillQuantity += fill.quantity;
    if (!Number.isSafeInteger(cumulativeFillQuantity)) {
      throw new RangeError("Cumulative order fill quantity exceeds the safe integer range.");
    }
  }
  const requestedQuantity = Number(order.quantity);
  if (
    validateFillState &&
    (cumulativeFillQuantity > requestedQuantity ||
      (order.status === "filled" && cumulativeFillQuantity !== requestedQuantity) ||
      (order.status === "partially_filled" &&
        !(cumulativeFillQuantity > 0 && cumulativeFillQuantity < requestedQuantity)) ||
      (!["partially_filled", "filled"].includes(order.status) && cumulativeFillQuantity !== 0))
  ) {
    throw new RangeError("Order fill quantity is inconsistent with its requested quantity or status.");
  }
  return JSON.parse(JSON.stringify(normalized));
}

function readStoredOrderDocument(document, scope) {
  plainDataObject(document, "Stored simulation order document");
  const order = validateOrder(document.order);
  const transitionEventIds = denseDataArray(
    document.transitionEventIds ?? [],
    "Stored order transition event IDs",
  );
  if (
    document.tenantId !== scope.tenantId ||
    document.workspaceId !== scope.workspaceId ||
    document.orderId !== order.orderId ||
    document.version !== order.version ||
    (scope.orderId !== undefined && document.orderId !== scope.orderId) ||
    order.tenantId !== scope.tenantId ||
    order.workspaceId !== scope.workspaceId ||
    new Set(transitionEventIds).size !== transitionEventIds.length ||
    transitionEventIds.some((id) => typeof id !== "string" || !UUID.test(id))
  ) {
    throw new Error("Stored simulation order scope, version or transition history is invalid.");
  }
  return Object.freeze({
    order: Object.freeze(order),
    transitionEventIds: Object.freeze(transitionEventIds),
  });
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
      const stored = readStoredOrderDocument(existing, {
        tenantId: normalized.tenantId,
        workspaceId: normalized.workspaceId,
        orderId: normalized.orderId,
      });
      const same = JSON.stringify(stored.order) === JSON.stringify(normalized);
      return Object.freeze({
        status: same ? "replay" : "conflict",
        order: stored.order,
      });
    }
  }

  async function get({ tenantId, workspaceId, orderId } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      orderId: uuid(orderId, "orderId"),
    };
    const document = await collection.findOne(scope);
    return document ? readStoredOrderDocument(document, scope).order : null;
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
    const normalized = validateOrder(nextOrder, {
      expectedVersion: expectedVersion + 1,
      validateFillState: false,
    });
    if (
      normalized.tenantId !== scope.tenantId ||
      normalized.workspaceId !== scope.workspaceId ||
      normalized.orderId !== scope.orderId
    ) {
      throw new TypeError("Order transition cannot change its tenant, workspace or order identity.");
    }
    const existing = await collection.findOne(scope);
    if (!existing) return Object.freeze({ status: "not_found" });
    const stored = readStoredOrderDocument(existing, scope);
    const currentOrder = stored.order;
    if (stored.transitionEventIds.includes(transitionEventId)) {
      return Object.freeze({ status: "replay", order: currentOrder });
    }
    if (existing.version !== expectedVersion) {
      return Object.freeze({ status: "version_conflict", order: Object.freeze(currentOrder) });
    }
    if (!ORDER_TRANSITIONS[currentOrder.status]?.has(normalized.status)) {
      throw new Error("Durable simulation order transition is not permitted.");
    }
    validateOrder(normalized, { expectedVersion: expectedVersion + 1 });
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
    const storedLatest = readStoredOrderDocument(latest, scope);
    const replayed = storedLatest.transitionEventIds.includes(transitionEventId);
    return Object.freeze({
      status: replayed ? "replay" : "version_conflict",
      order: storedLatest.order,
    });
  }

  async function recordFill({ tenantId, workspaceId, orderId, expectedVersion, eventId, fill } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      orderId: uuid(orderId, "orderId"),
    };
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
      throw new RangeError("expectedVersion must be a positive safe integer.");
    }
    const fillEventId = uuid(eventId, "fill eventId");
    plainDataObject(fill, "Simulation fill");
    if (Reflect.ownKeys(fill).some((key) => !["quantity", "priceMinor", "feeMinor"].includes(key))) {
      throw new TypeError("Simulation fill contains unsupported properties.");
    }
    const quantity = fill.quantity;
    const priceMinor = fill.priceMinor;
    const feeMinor = fill.feeMinor ?? 0;
    if (
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      !Number.isSafeInteger(priceMinor) ||
      priceMinor < 1 ||
      !Number.isSafeInteger(feeMinor) ||
      feeMinor < 0
    ) {
      throw new RangeError(
        "Simulation fill quantity and price must be positive safe integers and fee must be non-negative.",
      );
    }
    const notionalMinor = quantity * priceMinor;
    if (!Number.isSafeInteger(notionalMinor) || notionalMinor < 1) {
      throw new RangeError("Simulation fill notional exceeds the safe integer range.");
    }
    const normalizedFill = Object.freeze({
      eventId: fillEventId,
      quantity,
      priceMinor,
      notionalMinor,
      feeMinor,
    });
    const existing = await collection.findOne(scope);
    if (!existing) return Object.freeze({ status: "not_found" });
    const stored = readStoredOrderDocument(existing, scope);
    const currentOrder = stored.order;
    const priorFill = (currentOrder.fillEvents ?? []).find((item) => item.eventId === fillEventId);
    if (priorFill) {
      const same = ["quantity", "priceMinor", "notionalMinor", "feeMinor"].every(
        (key) => (priorFill[key] ?? 0) === normalizedFill[key],
      );
      return Object.freeze({ status: same ? "replay" : "event_conflict", order: stored.order });
    }
    if (stored.transitionEventIds.includes(fillEventId)) {
      return Object.freeze({ status: "event_conflict", order: stored.order });
    }
    if (existing.version !== expectedVersion) {
      return Object.freeze({ status: "version_conflict", order: stored.order });
    }
    if (!["submitted", "partially_filled"].includes(currentOrder.status)) {
      throw new Error("Simulation fills may only be recorded against submitted or partially filled orders.");
    }
    if (typeof currentOrder.quantity !== "string" || !/^[1-9][0-9]*$/.test(currentOrder.quantity)) {
      throw new Error("Persisted simulation order quantity is invalid for fill reconciliation.");
    }
    const requestedQuantity = Number(currentOrder.quantity);
    if (!Number.isSafeInteger(requestedQuantity)) {
      throw new RangeError("Persisted simulation order quantity exceeds the safe integer range.");
    }
    const priorQuantity = (currentOrder.fillEvents ?? []).reduce((total, item) => {
      const next = total + item.quantity;
      if (!Number.isSafeInteger(next)) {
        throw new RangeError("Cumulative simulation fill quantity is unsafe.");
      }
      return next;
    }, 0);
    const cumulativeQuantity = priorQuantity + quantity;
    if (!Number.isSafeInteger(cumulativeQuantity) || cumulativeQuantity > requestedQuantity) {
      throw new RangeError("Simulation fills cannot exceed the remaining order quantity.");
    }
    const nextOrder = validateOrder(
      {
        ...currentOrder,
        status: cumulativeQuantity === requestedQuantity ? "filled" : "partially_filled",
        version: expectedVersion + 1,
        fillEvents: [...(currentOrder.fillEvents ?? []), normalizedFill],
      },
      { expectedVersion: expectedVersion + 1 },
    );
    const result = await collection.updateOne(
      { ...scope, version: expectedVersion, "order.status": currentOrder.status },
      {
        $set: { order: nextOrder, version: nextOrder.version, updatedAt: new Date() },
        $addToSet: { transitionEventIds: fillEventId },
      },
    );
    if (result?.matchedCount === 1) {
      return Object.freeze({ status: "recorded", order: Object.freeze(nextOrder) });
    }
    const latest = await collection.findOne(scope);
    if (!latest) return Object.freeze({ status: "not_found" });
    const storedLatest = readStoredOrderDocument(latest, scope);
    const replay = (storedLatest.order.fillEvents ?? []).find((item) => item.eventId === fillEventId);
    if (replay) {
      const same = ["quantity", "priceMinor", "notionalMinor", "feeMinor"].every(
        (key) => (replay[key] ?? 0) === normalizedFill[key],
      );
      return Object.freeze({ status: same ? "replay" : "event_conflict", order: storedLatest.order });
    }
    return Object.freeze({ status: "version_conflict", order: storedLatest.order });
  }

  return Object.freeze({ ensureIndexes, create, get, transition, recordFill });
}
