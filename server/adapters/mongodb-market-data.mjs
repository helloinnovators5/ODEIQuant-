import { createHash } from "node:crypto";
import { normalizeOhlcvBar } from "../modules/market-data.mjs";

const INTERVALS = new Set(["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"]);
const IDENTIFIER = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const MAX_BATCH = 5_000;
const MAX_READ = 50_000;

export class MarketDataStoreError extends Error {
  constructor(code) {
    super("Market-data persistence operation failed.");
    this.name = "MarketDataStoreError";
    this.code = code;
  }
}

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
  const record = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
    record[key] = descriptor.value;
  }
  return record;
}

function fingerprint(bar) {
  const identity = {
    providerId: bar.providerId,
    instrumentId: bar.instrumentId,
    interval: bar.interval,
    timestamp: bar.timestamp,
    open: bar.open,
    high: bar.high,
    low: bar.low,
    close: bar.close,
    volume: bar.volume,
  };
  return createHash("sha256").update(JSON.stringify(identity)).digest("hex");
}

function canonicalTimestamp(value, label) {
  if (typeof value !== "string") throw new TypeError(`${label} must be canonical UTC ISO-8601.`);
  const date = new Date(value);
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== value) {
    throw new TypeError(`${label} must be canonical UTC ISO-8601.`);
  }
  return value;
}

function validateStoredRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    throw new MarketDataStoreError("MARKET_DATA_CORRUPT");
  }
  const normalized = normalizeOhlcvBar({
    providerId: row.providerId,
    instrumentId: row.instrumentId,
    interval: row.interval,
    timestamp: row.timestamp,
    receivedAt: row.receivedAt,
    open: row.open,
    high: row.high,
    low: row.low,
    close: row.close,
    volume: row.volume,
  });
  if (typeof row.contentHash !== "string" || row.contentHash !== fingerprint(normalized)) {
    throw new MarketDataStoreError("MARKET_DATA_CORRUPT");
  }
  return normalized;
}

function readCursor(collection, filter, limit) {
  const cursor = collection.find(filter);
  if (!cursor || typeof cursor.sort !== "function" || typeof cursor.limit !== "function" || typeof cursor.toArray !== "function") {
    throw new MarketDataStoreError("MARKET_DATA_UNAVAILABLE");
  }
  return cursor.sort({ timestamp: 1 }).limit(limit).toArray();
}

/**
 * Immutable, provenance-preserving MongoDB OHLCV store.
 * A provider/instrument/interval/timestamp identity can never be overwritten
 * with a different candle; conflicting source data is surfaced explicitly.
 */
export function createMongoMarketDataStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.bulkWrite !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError("A MongoDB collection with createIndex(), bulkWrite() and find() is required.");
  }

  return Object.freeze({
    async ensureIndexes() {
      try {
        await Promise.all([
          collection.createIndex(
            { providerId: 1, instrumentId: 1, interval: 1, timestamp: 1 },
            { unique: true, name: "market_data_source_bar_unique" },
          ),
          collection.createIndex(
            { instrumentId: 1, interval: 1, timestamp: 1 },
            { name: "market_data_series_lookup" },
          ),
        ]);
      } catch {
        throw new MarketDataStoreError("MARKET_DATA_INDEX_UNAVAILABLE");
      }
    },

    async upsertBatch(input = {}) {
      const { bars } = readOwnDataRecord(input, "Market-data batch", new Set(["bars"]));
      if (!Array.isArray(bars) || bars.length < 1 || bars.length > MAX_BATCH) {
        throw new RangeError(`bars must contain between 1 and ${MAX_BATCH} observations.`);
      }
      const descriptors = Object.getOwnPropertyDescriptors(bars);
      const keys = Reflect.ownKeys(descriptors);
      if (
        keys.length !== bars.length + 1 ||
        keys.some(
          (key) =>
            key !== "length" &&
            (typeof key !== "string" ||
              !/^(0|[1-9]\\d*)$/.test(key) ||
              Number(key) >= bars.length ||
              !Object.hasOwn(descriptors[key], "value") ||
              !descriptors[key].enumerable),
        )
      ) {
        throw new TypeError("bars must be a dense array of own data entries without extra properties.");
      }
      const normalized = [];
      for (let index = 0; index < bars.length; index += 1) {
        const descriptor = descriptors[String(index)];
        if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
          throw new TypeError("bars cannot contain sparse entries or accessors.");
        }
        normalized.push(normalizeOhlcvBar(descriptor.value));
      }
      const first = normalized[0];
      if (
        normalized.some(
          (bar) =>
            bar.providerId !== first.providerId ||
            bar.instrumentId !== first.instrumentId ||
            bar.interval !== first.interval,
        )
      ) {
        throw new TypeError("A stored batch must contain one provider, instrument and interval.");
      }
      for (let index = 1; index < normalized.length; index += 1) {
        if (Date.parse(normalized[index].timestamp) <= Date.parse(normalized[index - 1].timestamp)) {
          throw new RangeError("Stored batch timestamps must be strictly increasing.");
        }
      }

      const timestamps = normalized.map((bar) => bar.timestamp);
      const filter = {
        providerId: first.providerId,
        instrumentId: first.instrumentId,
        interval: first.interval,
        timestamp: { $in: timestamps },
      };
      let existing;
      try {
        existing = await collection.find(filter).toArray();
      } catch {
        throw new MarketDataStoreError("MARKET_DATA_READ_FAILED");
      }
      const existingByTimestamp = new Map(
        existing.map((row) => [row.timestamp, validateStoredRow(row)]),
      );
      for (const bar of normalized) {
        const prior = existingByTimestamp.get(bar.timestamp);
        if (prior && fingerprint(prior) !== fingerprint(bar)) {
          throw new MarketDataStoreError("MARKET_DATA_CONFLICT");
        }
      }

      const operations = normalized.map((bar) => ({
        updateOne: {
          filter: {
            providerId: bar.providerId,
            instrumentId: bar.instrumentId,
            interval: bar.interval,
            timestamp: bar.timestamp,
          },
          update: {
            $setOnInsert: {
              ...bar,
              contentHash: fingerprint(bar),
            },
          },
          upsert: true,
        },
      }));
      let writeResult;
      try {
        writeResult = await collection.bulkWrite(operations, { ordered: false });
      } catch (error) {
        if (error?.code !== 11000 && error?.code !== 11001) {
          throw new MarketDataStoreError("MARKET_DATA_WRITE_FAILED");
        }
        // A concurrent writer may have won the unique-key race. Verify the
        // persisted identity below; never replace the first provider value.
      }

      let persisted;
      try {
        persisted = await collection.find(filter).toArray();
      } catch {
        throw new MarketDataStoreError("MARKET_DATA_READ_FAILED");
      }
      const persistedByTimestamp = new Map(
        persisted.map((row) => [row.timestamp, validateStoredRow(row)]),
      );
      for (const bar of normalized) {
        const saved = persistedByTimestamp.get(bar.timestamp);
        if (!saved) throw new MarketDataStoreError("MARKET_DATA_WRITE_INCOMPLETE");
        if (fingerprint(saved) !== fingerprint(bar)) {
          throw new MarketDataStoreError("MARKET_DATA_CONFLICT");
        }
      }
      const insertedCount = Number.isSafeInteger(writeResult?.upsertedCount)
        ? writeResult.upsertedCount
        : null;
      return Object.freeze({
        providerId: first.providerId,
        instrumentId: first.instrumentId,
        interval: first.interval,
        barCount: normalized.length,
        insertedCount,
        replayedCount: insertedCount === null ? null : normalized.length - insertedCount,
      });
    },

    async readSeries(input = {}) {
      const {
        providerId,
        instrumentId,
        interval,
        from,
        to,
        limit = 10_000,
      } = readOwnDataRecord(
        input,
        "Market-data series query",
        new Set(["providerId", "instrumentId", "interval", "from", "to", "limit"]),
      );
      if (
        typeof providerId !== "string" ||
        !IDENTIFIER.test(providerId) ||
        typeof instrumentId !== "string" ||
        !IDENTIFIER.test(instrumentId) ||
        !INTERVALS.has(interval)
      ) {
        throw new TypeError("Market-data series identity is invalid.");
      }
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_READ) {
        throw new RangeError(`limit must be an integer from 1 to ${MAX_READ}.`);
      }
      const filter = { providerId, instrumentId, interval };
      if (from !== undefined || to !== undefined) {
        filter.timestamp = {};
        if (from !== undefined) filter.timestamp.$gte = canonicalTimestamp(from, "from");
        if (to !== undefined) filter.timestamp.$lte = canonicalTimestamp(to, "to");
        if (
          filter.timestamp.$gte &&
          filter.timestamp.$lte &&
          filter.timestamp.$gte > filter.timestamp.$lte
        ) {
          throw new RangeError("from must not be later than to.");
        }
      }
      let rows;
      try {
        rows = await readCursor(collection, filter, limit);
      } catch (error) {
        if (error instanceof MarketDataStoreError) throw error;
        throw new MarketDataStoreError("MARKET_DATA_READ_FAILED");
      }
      if (!Array.isArray(rows) || rows.length > limit) {
        throw new MarketDataStoreError("MARKET_DATA_CORRUPT");
      }
      const normalized = rows.map(validateStoredRow);
      for (let index = 1; index < normalized.length; index += 1) {
        if (normalized[index].timestamp <= normalized[index - 1].timestamp) {
          throw new MarketDataStoreError("MARKET_DATA_CORRUPT");
        }
      }
      return Object.freeze(normalized);
    },
  });
}
