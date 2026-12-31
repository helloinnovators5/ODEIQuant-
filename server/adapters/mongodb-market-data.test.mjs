import { describe, expect, it, vi } from "vitest";
import { createMongoMarketDataStore } from "./mongodb-market-data.mjs";

function fakeCollection() {
  const rows = new Map();
  const key = (row) => [row.providerId, row.instrumentId, row.interval, row.timestamp].join("|");
  return {
    rows,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    insertOne: vi.fn(async (record) => {
      const id = key(record);
      if (rows.has(id)) {
        const error = new Error("duplicate");
        error.code = 11000;
        throw error;
      }
      rows.set(id, structuredClone(record));
      return { acknowledged: true };
    }),
    findOne: vi.fn(async (query) => rows.get(key(query)) ?? null),
    find: vi.fn((query) => ({
      sort: () => ({
        limit: (limit) => ({
          toArray: async () =>
            [...rows.values()]
              .filter(
                (row) =>
                  row.providerId === query.providerId &&
                  row.instrumentId === query.instrumentId &&
                  row.interval === query.interval &&
                  (!query.timestamp?.$gte || row.timestamp >= query.timestamp.$gte) &&
                  (!query.timestamp?.$lte || row.timestamp <= query.timestamp.$lte),
              )
              .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
              .slice(0, limit),
        }),
      }),
    })),
  };
}

const bar = (overrides = {}) => {
  const value = {
    providerId: "PROVIDER-A",
    instrumentId: "BTC-USD",
    interval: "1m",
    timestamp: "2026-12-29T10:00:00.000Z",
    receivedAt: "2026-12-29T10:00:01.000Z",
    open: "100",
    high: "102",
    low: "99",
    close: "101",
    volume: "10",
    ...overrides,
  };
  return {
    ...value,
    provenance: {
      providerId: value.providerId,
      sourceTimestamp: value.timestamp,
      receivedAt: value.receivedAt,
    },
  };
};

describe("MongoDB append-only market-data ledger", () => {
  it("creates a unique source observation index", async () => {
    const collection = fakeCollection();
    await createMongoMarketDataStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenCalledWith(
      { providerId: 1, instrumentId: 1, interval: 1, timestamp: 1 },
      { unique: true, name: "uq_market_data_source_observation" },
    );
  });

  it("appends immutable observations and reads a scoped chronological series", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({
      collection,
      now: () => new Date("2026-12-29T10:00:02.000Z"),
    });
    const first = bar();
    const second = bar({
      timestamp: "2026-12-29T10:01:00.000Z",
      receivedAt: "2026-12-29T10:01:01.000Z",
    });
    await expect(store.appendBars({ bars: [first, second] })).resolves.toMatchObject({
      created: 2,
      replayed: 0,
    });
    const series = await store.getSeries({
      providerId: "PROVIDER-A",
      instrumentId: "BTC-USD",
      interval: "1m",
    });
    expect(series.map((item) => item.timestamp)).toEqual([first.timestamp, second.timestamp]);
    expect(series[0].createdAt.toISOString()).toBe("2026-12-29T10:00:02.000Z");
  });

  it("treats identical source observations as replays and changed observations as conflicts", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({ collection });
    await store.appendBars({ bars: [bar()] });
    await expect(store.appendBars({ bars: [bar()] })).resolves.toMatchObject({
      created: 0,
      replayed: 1,
      conflicts: 0,
    });
    await expect(
      store.appendBars({ bars: [bar({ receivedAt: "2026-12-29T10:05:00.000Z" })] }),
    ).resolves.toMatchObject({
      created: 0,
      replayed: 1,
      conflicts: 0,
    });
    await expect(store.appendBars({ bars: [bar({ close: "100.5" })] })).resolves.toMatchObject({
      created: 0,
      replayed: 0,
      conflicts: 1,
    });
    expect(collection.insertOne).toHaveBeenCalledTimes(4);
  });

  it("isolates provider, instrument and interval and bounds result sets", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({ collection });
    await store.appendBars({ bars: [bar()] });
    await store.appendBars({ bars: [bar({ instrumentId: "ETH-USD" })] });
    expect(
      await store.getSeries({ providerId: "PROVIDER-A", instrumentId: "ETH-USD", interval: "1m" }),
    ).toHaveLength(1);
    await expect(
      store.getSeries({ providerId: "PROVIDER-A", instrumentId: "BTC-USD", interval: "1m", limit: 0 }),
    ).rejects.toThrow(/between 1/);
  });

  it("rejects sparse/accessor-backed arrays and series option getters without invoking them", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({ collection });
    const sparse = [];
    sparse.length = 1;
    await expect(store.appendBars({ bars: sparse })).rejects.toThrow(/dense array/);

    let getterCalled = false;
    const unsafeBars = [];
    Object.defineProperty(unsafeBars, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        return bar();
      },
    });
    unsafeBars.length = 1;
    await expect(store.appendBars({ bars: unsafeBars })).rejects.toThrow(/dense array/);
    const unsafeQuery = {};
    Object.defineProperty(unsafeQuery, "limit", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    await expect(store.getSeries(unsafeQuery)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects custom-prototype and extra-property bar batches before persistence", async () => {
    const customPrototypeCollection = fakeCollection();
    const customPrototypeStore = createMongoMarketDataStore({ collection: customPrototypeCollection });
    const customPrototypeBars = Object.setPrototypeOf([bar()], { injected: true });
    await expect(customPrototypeStore.appendBars({ bars: customPrototypeBars })).rejects.toThrow(
      /standard Array prototype/,
    );
    expect(customPrototypeCollection.insertOne).not.toHaveBeenCalled();

    const extraPropertyCollection = fakeCollection();
    const extraPropertyStore = createMongoMarketDataStore({ collection: extraPropertyCollection });
    const extraPropertyBars = [bar()];
    Object.defineProperty(extraPropertyBars, "unexpected", { value: true, enumerable: true });
    await expect(extraPropertyStore.appendBars({ bars: extraPropertyBars })).rejects.toThrow(
      /extra properties/,
    );
    expect(extraPropertyCollection.insertOne).not.toHaveBeenCalled();
  });

  it("rejects malformed, hostile and duplicate batch input without persistence", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({ collection });
    const getter = vi.fn(() => [bar()]);
    const request = {};
    Object.defineProperty(request, "bars", { enumerable: true, get: getter });
    await expect(store.appendBars(request)).rejects.toThrow(/own data properties/);
    expect(getter).not.toHaveBeenCalled();
    const duplicate = bar();
    await expect(store.appendBars({ bars: [duplicate, duplicate] })).rejects.toThrow(
      /one provider, instrument and interval|duplicate source/,
    );
    expect(collection.insertOne).not.toHaveBeenCalled();
    await expect(store.appendBars({ bars: [bar({ close: "not-a-price" })] })).rejects.toThrow();
    expect(collection.insertOne).not.toHaveBeenCalled();
  });

  it("uses intrinsic Date validation for persisted timestamps and injected clock values", async () => {
    let getterCalled = false;
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({
      collection,
      now: () => {
        const value = new Date("2026-12-29T10:00:02.000Z");
        Object.defineProperty(value, "getTime", {
          get() {
            getterCalled = true;
            throw new Error("untrusted Date getter executed");
          },
        });
        return value;
      },
    });
    await expect(store.appendBars({ bars: [bar()] })).resolves.toMatchObject({ created: 1 });
    expect(getterCalled).toBe(false);

    const key = "PROVIDER-A|BTC-USD|1m|2026-12-29T10:00:00.000Z";
    const stored = collection.rows.get(key);
    Object.defineProperty(stored.createdAt, "getTime", {
      get() {
        getterCalled = true;
        throw new Error("untrusted persisted Date getter executed");
      },
    });
    collection.rows.set(key, stored);
    const series = await store.getSeries({
      providerId: "PROVIDER-A",
      instrumentId: "BTC-USD",
      interval: "1m",
    });
    expect(series[0].createdAt.toISOString()).toBe("2026-12-29T10:00:02.000Z");
    expect(getterCalled).toBe(false);
  });

  it("rejects tampered stored observations and invalid timestamps", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({ collection });
    await store.appendBars({ bars: [bar()] });
    const stored = collection.rows.get("PROVIDER-A|BTC-USD|1m|2026-12-29T10:00:00.000Z");
    stored.close = "100.5";
    collection.rows.set("PROVIDER-A|BTC-USD|1m|2026-12-29T10:00:00.000Z", stored);
    await expect(
      store.getSeries({ providerId: "PROVIDER-A", instrumentId: "BTC-USD", interval: "1m" }),
    ).rejects.toThrow(/digest/);
    await expect(
      store.getSeries({ providerId: "PROVIDER-A", instrumentId: "BTC-USD", interval: "1m", from: "bad" }),
    ).rejects.toThrow(/from/);

    const provenanceCollection = fakeCollection();
    const provenanceStore = createMongoMarketDataStore({ collection: provenanceCollection });
    await provenanceStore.appendBars({ bars: [bar()] });
    const provenanceKey = "PROVIDER-A|BTC-USD|1m|2026-12-29T10:00:00.000Z";
    const provenanceRow = provenanceCollection.rows.get(provenanceKey);
    provenanceRow.provenance.sourceTimestamp = "2026-12-29T10:01:00.000Z";
    provenanceCollection.rows.set(provenanceKey, provenanceRow);
    await expect(
      provenanceStore.getSeries({ providerId: "PROVIDER-A", instrumentId: "BTC-USD", interval: "1m" }),
    ).rejects.toThrow(/inconsistent provider provenance/);
  });
  it("rejects hostile database cursor result arrays without invoking accessors", async () => {
    const collection = fakeCollection();
    const store = createMongoMarketDataStore({ collection });
    await store.appendBars({ bars: [bar()] });
    const stored = [...collection.rows.values()][0];
    let getterCalled = false;
    const unsafeRows = [];
    Object.defineProperty(unsafeRows, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted cursor getter executed");
      },
    });
    unsafeRows.length = 1;
    collection.find = vi.fn(() => ({
      sort: () => ({
        limit: () => ({ toArray: async () => unsafeRows }),
      }),
    }));
    await expect(
      store.getSeries({ providerId: "PROVIDER-A", instrumentId: "BTC-USD", interval: "1m" }),
    ).rejects.toThrow(/dense own-data arrays|accessors/);
    expect(getterCalled).toBe(false);

    const extraPropertyRows = [stored];
    extraPropertyRows.unexpected = true;
    collection.find = vi.fn(() => ({
      sort: () => ({
        limit: () => ({ toArray: async () => extraPropertyRows }),
      }),
    }));
    await expect(
      store.getSeries({ providerId: "PROVIDER-A", instrumentId: "BTC-USD", interval: "1m" }),
    ).rejects.toThrow(/dense own-data arrays/);
  });
});
