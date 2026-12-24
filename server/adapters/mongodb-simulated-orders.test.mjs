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
        nextOrder: { ...order, status: "filled", version: 2 },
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
  });

  it("sanitizes unexpected persistence failures", async () => {
    const collection = fakeCollection();
    collection.insertOne.mockRejectedValue(new Error("private database detail"));
    const store = createMongoSimulatedOrderStore({ collection });
    await expect(store.create(order)).rejects.toThrow("Simulated order persistence failed.");
  });
});
