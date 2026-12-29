import { describe, expect, it, vi } from "vitest";
import { createMongoMarketDataStore, MarketDataStoreError } from "./mongodb-market-data.mjs";
import { normalizeOhlcvBar } from "../modules/market-data.mjs";

const base = {
  providerId: "PROVIDER_A",
  instrumentId: "SOL-USD",
  interval: "1m",
  timestamp: "2026-12-05T12:00:00.000Z",
  receivedAt: "2026-12-05T12:00:01.000Z",
  open: "100.125",
  high: "102",
  low: "99.5",
  close: "101.75",
  volume: "10",
};

function createCollection(seed = []) {
  const documents = new Map(
    seed.map((document) => [
      [document.providerId, document.instrumentId, document.interval, document.timestamp].join("|"),
      structuredClone(document),
    ]),
  );
  const indexes = [];
  const collection = {
    createIndex: vi.fn(async (...args) => {
      indexes.push(args);
      return args[1]?.name ?? "index";
    }),
    bulkWrite: vi.fn(async (operations) => {
      let upsertedCount = 0;
      for (const operation of operations) {
        const { filter, update } = operation.updateOne;
        const key = [filter.providerId, filter.instrumentId, filter.interval, filter.timestamp].join("|");
        if (!documents.has(key)) {
          documents.set(key, structuredClone(update.$setOnInsert));
          upsertedCount += 1;
        }
      }
      return { upsertedCount };
    }),
    find: vi.fn((filter) => {
      const rows = [...documents.values()].filter((row) => {
        if (
          row.providerId !== filter.providerId ||
          row.instrumentId !== filter.instrumentId ||
          row.interval !== filter.interval
        ) {
          return false;
        }
        if (filter.timestamp?.$in && !filter.timestamp.$in.includes(row.timestamp)) return false;
        if (filter.timestamp?.$gte && row.timestamp < filter.timestamp.$gte) return false;
        if (filter.timestamp?.$lte && row.timestamp > filter.timestamp.$lte) return false;
        return true;
      });
      const cursor = {
        sort() {
          rows.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
          return cursor;
        },
        limit(value) {
          rows.splice(value);
          return cursor;
        },
        async toArray() {
          return structuredClone(rows);
        },
      };
      return cursor;
    }),
  };
  return { collection, documents, indexes };
}

function barAt(timestamp, overrides = {}) {
  const receivedAt = new Date(Date.parse(timestamp) + 1_000).toISOString();
  return normalizeOhlcvBar({ ...base, timestamp, receivedAt, ...overrides });
}

describe("MongoDB immutable OQ-05 market-data store", () => {
  it("creates unique source-bar and series lookup indexes", async () => {
    const mock = createCollection();
    const store = createMongoMarketDataStore({ collection: mock.collection });
    await store.ensureIndexes();
    expect(mock.indexes).toHaveLength(2);
    expect(mock.indexes[0][1]).toMatchObject({
      unique: true,
      name: "market_data_source_bar_unique",
    });
  });

  it("inserts normalized bars and treats exact provider observations as idempotent replays", async () => {
    const mock = createCollection();
    const store = createMongoMarketDataStore({ collection: mock.collection });
    const bars = [
      barAt("2026-12-05T12:00:00.000Z"),
      barAt("2026-12-05T12:01:00.000Z"),
    ];
    await expect(store.upsertBatch({ bars })).resolves.toMatchObject({
      providerId: "PROVIDER_A",
      instrumentId: "SOL-USD",
      interval: "1m",
      barCount: 2,
      insertedCount: 2,
      replayedCount: 0,
    });
    await expect(
      store.upsertBatch({
        bars: bars.map((bar) => ({
          ...bar,
          receivedAt: "2026-12-05T12:05:00.000Z",
          provenance: {
            ...bar.provenance,
            receivedAt: "2026-12-05T12:05:00.000Z",
          },
        })),
      }),
    ).resolves.toMatchObject({ insertedCount: 0, replayedCount: 2 });
    expect(mock.documents.size).toBe(2);
  });

  it("rejects conflicting provider values without overwriting the first candle", async () => {
    const mock = createCollection();
    const store = createMongoMarketDataStore({ collection: mock.collection });
    const original = barAt("2026-12-05T12:00:00.000Z");
    await store.upsertBatch({ bars: [original] });
    const changed = barAt("2026-12-05T12:00:00.000Z", { close: "101.5" });
    await expect(store.upsertBatch({ bars: [changed] })).rejects.toMatchObject({
      code: "MARKET_DATA_CONFLICT",
    });
    const stored = [...mock.documents.values()][0];
    expect(stored.close).toBe("101.75");
  });

  it("reads a bounded chronological series and validates stored fingerprints", async () => {
    const mock = createCollection();
    const store = createMongoMarketDataStore({ collection: mock.collection });
    const bars = [
      barAt("2026-12-05T12:00:00.000Z"),
      barAt("2026-12-05T12:01:00.000Z"),
      barAt("2026-12-05T12:02:00.000Z"),
    ];
    await store.upsertBatch({ bars });
    await expect(
      store.readSeries({
        providerId: "PROVIDER_A",
        instrumentId: "SOL-USD",
        interval: "1m",
        from: "2026-12-05T12:01:00.000Z",
        to: "2026-12-05T12:02:00.000Z",
        limit: 10,
      }),
    ).resolves.toHaveLength(2);
    const first = [...mock.documents.values()][0];
    mock.documents.set(
      [first.providerId, first.instrumentId, first.interval, first.timestamp].join("|"),
      { ...first, close: "1" },
    );
    await expect(
      store.readSeries({ providerId: "PROVIDER_A", instrumentId: "SOL-USD", interval: "1m" }),
    ).rejects.toBeInstanceOf(MarketDataStoreError);
  });

  it("rejects malformed, mixed-identity, duplicate and unbounded input", async () => {
    const mock = createCollection();
    const store = createMongoMarketDataStore({ collection: mock.collection });
    await expect(store.upsertBatch({ bars: [] })).rejects.toThrow(/between 1 and/);
    const first = barAt("2026-12-05T12:00:00.000Z");
    const second = barAt("2026-12-05T12:01:00.000Z", { providerId: "PROVIDER_B" });
    await expect(store.upsertBatch({ bars: [first, second] })).rejects.toThrow(/one provider/);
    await expect(store.upsertBatch({ bars: [first, first] })).rejects.toThrow(/strictly increasing/);
    await expect(
      store.readSeries({ providerId: "PROVIDER_A", instrumentId: "SOL-USD", interval: "1m", limit: 50_001 }),
    ).rejects.toThrow(/limit/);
  });

  it("rejects sparse and accessor-backed bar arrays without invoking getters", async () => {
    const store = createMongoMarketDataStore({ collection: createCollection().collection });
    const sparse = [];
    sparse.length = 1;
    await expect(store.upsertBatch({ bars: sparse })).rejects.toThrow(/dense/);
    let getterCalled = false;
    const unsafeBars = [];
    Object.defineProperty(unsafeBars, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        return barAt("2026-12-05T12:00:00.000Z");
      },
    });
    unsafeBars.length = 1;
    await expect(store.upsertBatch({ bars: unsafeBars })).rejects.toThrow(/dense array/);
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed store options and batch records without invoking getters", async () => {
    let getterCalled = false;
    const unsafe = {};
    Object.defineProperty(unsafe, "bars", {
      enumerable: true,
      get() {
        getterCalled = true;
        return [barAt("2026-12-05T12:00:00.000Z")];
      },
    });
    const store = createMongoMarketDataStore({ collection: createCollection().collection });
    await expect(store.upsertBatch(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("requires a MongoDB collection with the required persistence methods", () => {
    expect(() => createMongoMarketDataStore({ collection: {} })).toThrow(/bulkWrite/);
  });
});
