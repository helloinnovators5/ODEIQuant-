import { describe, expect, it, vi } from "vitest";
import { createMongoPortfolioSnapshotStore } from "./mongodb-portfolio-snapshots.mjs";

const ids = {
  tenantId: "00000000-0000-4000-8000-000000000101",
  workspaceId: "00000000-0000-4000-8000-000000000102",
  portfolioId: "00000000-0000-4000-8000-000000000103",
  snapshotId: "00000000-0000-4000-8000-000000000104",
  priceSnapshotId: "00000000-0000-4000-8000-000000000105",
};

const snapshot = {
  ...ids,
  asOf: "2026-12-21T10:00:00.000Z",
  priceAsOf: "2026-12-21T09:59:59.000Z",
  priceSource: "licensed-feed",
  positions: [
    { instrument: "BTC-USD", quantity: 2, averageCostMinor: 9_000 },
    { instrument: "ETH-USD", quantity: 3, averageCostMinor: 2_000 },
  ],
  pricesMinor: { "BTC-USD": 10_000, "ETH-USD": 2_500 },
  cashMinor: 5_000,
};

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, portfolioId, snapshotId }) =>
    [tenantId, workspaceId, portfolioId, snapshotId ?? ""].join("|");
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
    find: vi.fn((scope) => {
      let limit = 100;
      return {
        sort: () => ({
          limit: (value) => {
            limit = value;
            return {
              toArray: async () =>
                [...records.values()]
                  .filter(
                    (record) =>
                      record.tenantId === scope.tenantId &&
                      record.workspaceId === scope.workspaceId &&
                      record.portfolioId === scope.portfolioId,
                  )
                  .sort(
                    (left, right) =>
                      right.asOf.localeCompare(left.asOf) || right.snapshotId.localeCompare(left.snapshotId),
                  )
                  .slice(0, limit),
            };
          },
        }),
      };
    }),
  };
}

describe("MongoDB immutable portfolio snapshots", () => {
  it("creates unique identity and chronological portfolio indexes", async () => {
    const collection = fakeCollection();
    await createMongoPortfolioSnapshotStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      1,
      { tenantId: 1, workspaceId: 1, portfolioId: 1, snapshotId: 1 },
      { unique: true, name: "uq_portfolio_snapshot_scope_id" },
    );
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      2,
      { tenantId: 1, workspaceId: 1, portfolioId: 1, asOf: -1, snapshotId: -1 },
      { name: "ix_portfolio_snapshot_scope_time" },
    );
  });

  it("recalculates valuation and exposure before persisting a snapshot", async () => {
    const store = createMongoPortfolioSnapshotStore({ collection: fakeCollection() });
    const result = await store.create(snapshot);
    expect(result.status).toBe("created");
    expect(result.snapshot.valuation).toEqual({
      marketValueMinor: 27_500,
      costBasisMinor: 24_000,
      unrealizedPnlMinor: 3_500,
      equityMinor: 32_500,
    });
    expect(result.snapshot.exposure.grossMinor).toBe(27_500);
    expect(result.snapshot.concentration.positionCount).toBe(2);
    expect(Object.isFrozen(result.snapshot.positions)).toBe(true);
    expect(Object.isFrozen(result.snapshot.pricesMinor)).toBe(true);
  });

  it("treats identical snapshot retries as replay and conflicting reuse as conflict", async () => {
    const store = createMongoPortfolioSnapshotStore({ collection: fakeCollection() });
    expect((await store.create(snapshot)).status).toBe("created");
    expect((await store.create(snapshot)).status).toBe("replay");
    expect((await store.create({ ...snapshot, cashMinor: 6_000 })).status).toBe("conflict");
  });

  it("rejects accessor-backed persisted snapshot documents without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoPortfolioSnapshotStore({ collection });
    await store.create(snapshot);
    const key = [ids.tenantId, ids.workspaceId, ids.portfolioId, ids.snapshotId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(record, "snapshot", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return snapshot;
      },
    });
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);
  });

  it("rejects accessor-backed nested snapshot aggregates and mismatched persisted scope", async () => {
    const collection = fakeCollection();
    const store = createMongoPortfolioSnapshotStore({ collection });
    await store.create(snapshot);
    const key = [ids.tenantId, ids.workspaceId, ids.portfolioId, ids.snapshotId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(record.snapshot, "priceSource", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return snapshot.priceSource;
      },
    });
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);

    const mismatched = {
      ...record,
      snapshot: { ...snapshot },
      portfolioId: "00000000-0000-4000-8000-000000000199",
    };
    collection.records.set(key, mismatched);
    await expect(store.get(ids)).rejects.toThrow(/scope or identity/);
  });

  it("isolates snapshots by tenant, workspace and portfolio", async () => {
    const store = createMongoPortfolioSnapshotStore({ collection: fakeCollection() });
    await store.create(snapshot);
    expect(await store.get({ ...ids, tenantId: "00000000-0000-4000-8000-000000000199" })).toBeNull();
    expect(await store.list({ ...ids, workspaceId: "00000000-0000-4000-8000-000000000198" })).toHaveLength(0);
    expect(await store.list({ ...ids })).toHaveLength(1);
  });

  it("returns the latest snapshot by observation time", async () => {
    const store = createMongoPortfolioSnapshotStore({ collection: fakeCollection() });
    await store.create(snapshot);
    const newer = {
      ...snapshot,
      snapshotId: "00000000-0000-4000-8000-000000000106",
      asOf: "2026-12-21T11:00:00.000Z",
      priceAsOf: "2026-12-21T10:59:59.000Z",
    };
    await store.create(newer);
    expect((await store.latest(ids)).snapshotId).toBe(newer.snapshotId);
    expect((await store.list({ ...ids, limit: 1 })).map((item) => item.snapshotId)).toEqual([
      newer.snapshotId,
    ]);
  });

  it("rejects future price observations, missing prices and unsafe amounts", async () => {
    const store = createMongoPortfolioSnapshotStore({
      collection: fakeCollection(),
    });
    await expect(store.create({ ...snapshot, priceAsOf: "2026-12-21T10:00:01.000Z" })).rejects.toThrow(
      /later/,
    );
    await expect(store.create({ ...snapshot, pricesMinor: { "BTC-USD": 10_000 } })).rejects.toThrow(
      /price is required/,
    );
    await expect(store.create({ ...snapshot, cashMinor: Number.MAX_SAFE_INTEGER + 1 })).rejects.toThrow(
      /integer/,
    );
  });

  it("rejects sparse, accessor-backed and custom-property position arrays before iteration", async () => {
    const store = createMongoPortfolioSnapshotStore({ collection: fakeCollection() });
    const sparse = new Array(3);
    sparse[0] = snapshot.positions[0];
    sparse[2] = snapshot.positions[1];
    await expect(store.create({ ...snapshot, positions: sparse })).rejects.toThrow(/sparse/);
    let getterCalled = false;
    const unsafe = [snapshot.positions[0]];
    Object.defineProperty(unsafe, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("position getter executed");
      },
    });
    await expect(store.create({ ...snapshot, positions: unsafe })).rejects.toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    const custom = [...snapshot.positions];
    custom.extra = "not a position";
    await expect(store.create({ ...snapshot, positions: custom })).rejects.toThrow(/custom properties/);
  });

  it("rejects accessors and unbounded list requests", async () => {
    const store = createMongoPortfolioSnapshotStore({ collection: fakeCollection() });
    const unsafe = { ...snapshot, positions: [{ ...snapshot.positions[0] }] };
    Object.defineProperty(unsafe.positions[0], "quantity", {
      enumerable: true,
      get() {
        throw new Error("getter must not execute");
      },
    });
    await expect(store.create(unsafe)).rejects.toThrow(/accessors/);
    await expect(store.list({ ...ids, limit: 501 })).rejects.toThrow(/between 1 and 500/);
  });

  it("exposes no update or delete operation and sanitizes persistence failures", async () => {
    const collection = fakeCollection();
    const store = createMongoPortfolioSnapshotStore({ collection });
    expect(store.update).toBeUndefined();
    expect(store.delete).toBeUndefined();
    collection.insertOne.mockRejectedValue(new Error("private database detail"));
    await expect(store.create(snapshot)).rejects.toThrow("Portfolio snapshot persistence failed.");
  });
});
