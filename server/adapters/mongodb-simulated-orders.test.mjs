import { describe, expect, it, vi } from "vitest";
import { createMongoSimulatedOrderStore } from "./mongodb-simulated-orders.mjs";

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, orderId }) => [tenantId, workspaceId, orderId].join("|");
  return {
    records,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    insertOne: vi.fn(async (document) => {
      const key = keyOf(document);
      if (records.has(key)) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      records.set(key, structuredClone(document));
      return { acknowledged: true };
    }),
    findOne: vi.fn(async (scope) => records.get(keyOf(scope)) ?? null),
    updateOne: vi.fn(async (scope, update) => {
      const key = keyOf(scope);
      const existing = records.get(key);
      if (
        !existing ||
        existing.version !== scope.version ||
        (scope["order.status"] !== undefined && existing.order.status !== scope["order.status"])
      )
        return { matchedCount: 0 };
      Object.assign(existing, structuredClone(update.$set));
      if (update.$addToSet) {
        for (const [field, value] of Object.entries(update.$addToSet)) {
          existing[field] ??= [];
          if (!existing[field].includes(value)) existing[field].push(value);
        }
      }
      records.set(key, existing);
      return { matchedCount: 1 };
    }),
  };
}

const ids = {
  tenantId: "00000000-0000-4000-8000-000000000001",
  workspaceId: "00000000-0000-4000-8000-000000000002",
  orderId: "00000000-0000-4000-8000-000000000003",
  eventId: "00000000-0000-4000-8000-000000000004",
};

const order = Object.freeze({
  ...ids,
  synthetic: true,
  executionMode: "simulation",
  side: "buy",
  instrumentId: "BTC-USD",
  orderType: "limit",
  quantity: "2",
  status: "draft",
  version: 1,
  fillEvents: [],
});

describe("MongoDB simulated order aggregate", () => {
  it("creates a unique tenant/workspace/order index", async () => {
    const collection = fakeCollection();
    await createMongoSimulatedOrderStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, orderId: 1 },
      { unique: true, name: "uq_simulated_order_scope_id" },
    );
  });

  it("persists simulation orders and treats identical creates as retries", async () => {
    const collection = fakeCollection();
    const store = createMongoSimulatedOrderStore({ collection });
    expect((await store.create(order)).status).toBe("created");
    expect((await store.create(order)).status).toBe("replay");
    expect(await store.get(ids)).toEqual(order);
    expect(collection.records.size).toBe(1);
  });

  it("rejects an order ID reused with different terms", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create(order);
    expect((await store.create({ ...order, quantity: "3" })).status).toBe("conflict");
  });

  it("atomically advances an order with optimistic version and transition idempotency", async () => {
    const collection = fakeCollection();
    const store = createMongoSimulatedOrderStore({ collection });
    await store.create(order);
    const nextOrder = { ...order, status: "pending_risk", version: 2 };
    const args = { ...ids, expectedVersion: 1, nextOrder };
    expect((await store.transition(args)).status).toBe("updated");
    expect((await store.transition(args)).status).toBe("replay");
    expect((await store.get(ids)).status).toBe("pending_risk");
  });

  it("rejects state-machine bypasses even when the expected version is current", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create(order);
    await expect(
      store.transition({
        ...ids,
        expectedVersion: 1,
        nextOrder: {
          ...order,
          status: "filled",
          version: 2,
          fillEvents: [
            {
              eventId: ids.eventId,
              quantity: 2,
              priceMinor: 125,
              notionalMinor: 250,
              feeMinor: 0,
            },
          ],
        },
      }),
    ).rejects.toThrow("transition is not permitted");
  });

  it("prevents order terms from being changed during a valid status transition", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create(order);
    await expect(
      store.transition({
        ...ids,
        expectedVersion: 1,
        nextOrder: { ...order, quantity: "99", status: "pending_risk", version: 2 },
      }),
    ).rejects.toThrow("terms are immutable");
  });

  it("rejects stale writers without overwriting the winner", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create(order);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      nextOrder: { ...order, status: "pending_risk", version: 2 },
    });
    const result = await store.transition({
      ...ids,
      eventId: "00000000-0000-4000-8000-000000000005",
      expectedVersion: 1,
      nextOrder: { ...order, status: "rejected", version: 2 },
    });
    expect(result.status).toBe("version_conflict");
    expect(result.order.status).toBe("pending_risk");
  });

  it("rejects accessor-backed persisted order documents without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoSimulatedOrderStore({ collection });
    await store.create(order);
    const key = [order.tenantId, order.workspaceId, order.orderId].join("|");
    const document = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(document, "order", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return order;
      },
    });
    collection.records.set(key, document);
    await expect(
      store.get({ tenantId: order.tenantId, workspaceId: order.workspaceId, orderId: order.orderId }),
    ).rejects.toThrow(/own data properties/);
    expect(getterCalls).toBe(0);
  });

  it("rejects nested fill accessors and mismatched persisted order scope", async () => {
    const collection = fakeCollection();
    const store = createMongoSimulatedOrderStore({ collection });
    await store.create(order);
    const key = [order.tenantId, order.workspaceId, order.orderId].join("|");
    const document = collection.records.get(key);
    let getterCalls = 0;
    const unsafeOrder = { ...order, fillEvents: [{}] };
    Object.defineProperty(unsafeOrder.fillEvents[0], "eventId", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return ids.eventId;
      },
    });
    document.order = unsafeOrder;
    collection.records.set(key, document);
    await expect(
      store.get({ tenantId: order.tenantId, workspaceId: order.workspaceId, orderId: order.orderId }),
    ).rejects.toThrow(/own data properties/);
    expect(getterCalls).toBe(0);

    const mismatched = {
      ...document,
      order: { ...order },
      tenantId: "00000000-0000-4000-8000-000000000099",
    };
    collection.records.set(key, mismatched);
    await expect(
      store.get({ tenantId: order.tenantId, workspaceId: order.workspaceId, orderId: order.orderId }),
    ).rejects.toThrow(/scope, version or transition history/);
  });

  it("isolates order reads and writes by tenant and workspace", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create(order);
    expect(await store.get({ ...ids, tenantId: "00000000-0000-4000-8000-000000000006" })).toBeNull();
    const result = await store.transition({
      ...ids,
      workspaceId: "00000000-0000-4000-8000-000000000007",
      expectedVersion: 1,
      nextOrder: {
        ...order,
        workspaceId: "00000000-0000-4000-8000-000000000007",
        version: 2,
        status: "pending_risk",
      },
    });
    expect(result.status).toBe("not_found");
  });

  it("rejects live-mode orders and identity changes", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await expect(store.create({ ...order, synthetic: false })).rejects.toThrow(/simulation/);
    await store.create(order);
    await expect(
      store.transition({
        ...ids,
        expectedVersion: 1,
        nextOrder: {
          ...order,
          version: 2,
          status: "pending_risk",
          tenantId: "00000000-0000-4000-8000-000000000006",
        },
      }),
    ).rejects.toThrow(/cannot change/);
  });

  it("rejects invalid versions and malformed fill records", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await expect(store.create({ ...order, version: 0 })).rejects.toThrow(/version/);
    await expect(
      store.create({
        ...order,
        fillEvents: [{ eventId: ids.eventId, quantity: 0, priceMinor: 1, notionalMinor: 1 }],
      }),
    ).rejects.toThrow(/positive/);
    await expect(
      store.create({
        ...order,
        fillEvents: [{ eventId: ids.eventId, quantity: 2, priceMinor: 125, notionalMinor: 249 }],
      }),
    ).rejects.toThrow(/must equal quantity multiplied by price/);
    await expect(
      store.create({
        ...order,
        fillEvents: [
          {
            eventId: ids.eventId,
            quantity: Number.MAX_SAFE_INTEGER,
            priceMinor: 2,
            notionalMinor: 1,
          },
        ],
      }),
    ).rejects.toThrow(/must equal quantity multiplied by price/);
    await expect(
      store.create({
        ...order,
        fillEvents: [
          {
            eventId: ids.eventId,
            quantity: 1,
            priceMinor: 2,
            notionalMinor: 2,
            feeMinor: 0,
            providerSecret: "must-not-persist",
          },
        ],
      }),
    ).rejects.toThrow(/unsupported properties/);
  });

  it("rejects persisted order statuses inconsistent with cumulative fill quantity", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    const oneUnitFill = {
      eventId: ids.eventId,
      quantity: 1,
      priceMinor: 125,
      notionalMinor: 125,
      feeMinor: 0,
    };
    await expect(store.create({ ...order, status: "filled", fillEvents: [oneUnitFill] })).rejects.toThrow(
      /inconsistent with its requested quantity or status/,
    );
    await expect(store.create({ ...order, status: "partially_filled", fillEvents: [] })).rejects.toThrow(
      /inconsistent with its requested quantity or status/,
    );
    await expect(
      store.create({
        ...order,
        status: "partially_filled",
        fillEvents: [oneUnitFill, { ...oneUnitFill, eventId: "00000000-0000-4000-8000-000000000005" }],
      }),
    ).rejects.toThrow(/inconsistent with its requested quantity or status/);
    await expect(store.create({ ...order, quantity: "9007199254740992" })).rejects.toThrow(
      /positive safe integer/,
    );
  });

  it("records partial fills cumulatively and completes only at the requested quantity", async () => {
    const collection = fakeCollection();
    const store = createMongoSimulatedOrderStore({ collection });
    await store.create({ ...order, status: "submitted", version: 3 });
    const first = await store.recordFill({
      ...ids,
      expectedVersion: 3,
      eventId: ids.eventId,
      fill: { quantity: 1, priceMinor: 125, feeMinor: 2 },
    });
    expect(first.status).toBe("recorded");
    expect(first.order.status).toBe("partially_filled");
    expect(first.order.fillEvents).toEqual([
      { eventId: ids.eventId, quantity: 1, priceMinor: 125, notionalMinor: 125, feeMinor: 2 },
    ]);
    const second = await store.recordFill({
      ...ids,
      expectedVersion: 4,
      eventId: "00000000-0000-4000-8000-000000000005",
      fill: { quantity: 1, priceMinor: 130 },
    });
    expect(second.status).toBe("recorded");
    expect(second.order.status).toBe("filled");
    expect(second.order.version).toBe(5);
    expect(second.order.fillEvents).toHaveLength(2);
  });

  it("treats identical fill events as retries and rejects event ID reuse with different economics", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create({ ...order, status: "submitted", version: 3 });
    const args = {
      ...ids,
      expectedVersion: 3,
      eventId: ids.eventId,
      fill: { quantity: 1, priceMinor: 125 },
    };
    expect((await store.recordFill(args)).status).toBe("recorded");
    expect((await store.recordFill(args)).status).toBe("replay");
    expect((await store.recordFill({ ...args, fill: { quantity: 1, priceMinor: 126 } })).status).toBe(
      "event_conflict",
    );
  });

  it("rejects overfills, fills on non-submitted orders and unsafe notional", async () => {
    const store = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await store.create({ ...order, status: "submitted", version: 3 });
    await expect(
      store.recordFill({
        ...ids,
        expectedVersion: 3,
        eventId: ids.eventId,
        fill: { quantity: 3, priceMinor: 125 },
      }),
    ).rejects.toThrow(/cannot exceed/);
    await expect(
      store.recordFill({
        ...ids,
        expectedVersion: 3,
        eventId: ids.eventId,
        fill: { quantity: Number.MAX_SAFE_INTEGER, priceMinor: 2 },
      }),
    ).rejects.toThrow(/notional exceeds/);
    const draftStore = createMongoSimulatedOrderStore({ collection: fakeCollection() });
    await draftStore.create(order);
    await expect(
      draftStore.recordFill({
        ...ids,
        expectedVersion: 1,
        eventId: ids.eventId,
        fill: { quantity: 1, priceMinor: 125 },
      }),
    ).rejects.toThrow(/only be recorded/);
  });

  it("sanitizes unexpected persistence failures", async () => {
    const collection = fakeCollection();
    collection.insertOne.mockRejectedValue(new Error("private database detail"));
    const store = createMongoSimulatedOrderStore({ collection });
    await expect(store.create(order)).rejects.toThrow("Simulated order persistence failed.");
  });
});
