import { createHash } from "node:crypto";
import { assessOhlcvSeriesIntegrity } from "../modules/market-data.mjs";

const IDENTIFIER = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const MAX_BATCH = 1_000;
const MAX_QUERY = 50_000;

function requiredIdentifier(value, label) {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) {
    throw new TypeError(`${label} must be a valid market-data identifier.`);
  }
  return value;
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

function readDenseBars(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_BATCH) {
    throw new RangeError(`bars must contain between 1 and ${MAX_BATCH} observations.`);
  }
  if (Object.getPrototypeOf(value) !== Array.prototype) {
    throw new TypeError("bars must use the standard Array prototype.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    !keys.includes("length") ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors, key) ||
          !Object.hasOwn(descriptors[key], "value") ||
          !descriptors[key].enumerable),
    )
  ) {
    throw new TypeError("bars must be a dense array of own data entries without extra properties.");
  }
  const normalized = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError("bars cannot contain sparse entries or accessors.");
    }
    normalized.push(descriptor.value);
  }
  return normalized;
}

function digest(bar) {
  const marketObservation = {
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
  return createHash("sha256").update(JSON.stringify(marketObservation)).digest("hex");
}

function provenanceDigest(bar) {
  return createHash("sha256")
    .update(JSON.stringify({ receivedAt: bar.receivedAt, provenance: bar.provenance }))
    .digest("hex");
}

function readDenseRows(value, maximum) {
  if (!Array.isArray(value) || value.length > maximum || Object.getPrototypeOf(value) !== Array.prototype) {
    throw new TypeError("Market-data query must return a bounded plain array.");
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
          !Object.hasOwn(descriptors[key], "value") ||
          !descriptors[key].enumerable),
    )
  ) {
    throw new TypeError("Market-data query results must be dense own-data arrays without extra properties.");
  }
  const rows = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError("Market-data query results cannot contain sparse entries or accessors.");
    }
    rows.push(descriptor.value);
  }
  return rows;
}

function dateMilliseconds(value) {
  try {
    return Date.prototype.getTime.call(value);
  } catch {
    return Number.NaN;
  }
}

function readStored(record, scope) {
  if (!record || typeof record !== "object" || Array.isArray(record)) {
    throw new Error("Stored market-data record is invalid.");
  }
  const allowed = new Set([
    "providerId",
    "instrumentId",
    "interval",
    "timestamp",
    "receivedAt",
    "open",
    "high",
    "low",
    "close",
    "volume",
    "provenance",
    "recordDigest",
    "provenanceDigest",
    "createdAt",
    "_id",
  ]);
  if (![Object.prototype, null].includes(Object.getPrototypeOf(record))) {
    throw new Error("Stored market-data record prototype is invalid.");
  }
  const keys = Reflect.ownKeys(record);
  if (keys.some((key) => typeof key !== "string" || !allowed.has(key))) {
    throw new Error("Stored market-data record contains unsupported fields.");
  }
  const copy = {};
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new Error("Stored market-data record must contain data properties only.");
    }
    if (key !== "recordDigest" && key !== "createdAt" && key !== "_id") copy[key] = descriptor.value;
  }
  const createdAtMs = dateMilliseconds(record.createdAt);
  const normalized = assessOhlcvSeriesIntegrity({ bars: [copy] }).bars[0];
  const provenance = readOwnDataRecord(
    record.provenance,
    "Stored market-data provenance",
    new Set(["providerId", "sourceTimestamp", "receivedAt"]),
  );
  if (
    provenance.providerId !== normalized.providerId ||
    provenance.sourceTimestamp !== normalized.timestamp ||
    provenance.receivedAt !== normalized.receivedAt ||
    normalized.providerId !== scope.providerId ||
    normalized.instrumentId !== scope.instrumentId ||
    normalized.interval !== scope.interval ||
    typeof record.recordDigest !== "string" ||
    record.recordDigest !== digest(normalized) ||
    typeof record.provenanceDigest !== "string" ||
    record.provenanceDigest !== provenanceDigest(normalized) ||
    !Number.isFinite(createdAtMs)
  ) {
    throw new Error("Stored market-data scope or digest is invalid.");
  }
  return Object.freeze({
    ...normalized,
    recordDigest: record.recordDigest,
    createdAt: new Date(createdAtMs),
  });
}

/**
 * Append-only market-data observation ledger for OQ-05.
 * Unique source identity prevents a later provider response from silently
 * overwriting an earlier candle. Exact replays are idempotent; changed payloads
 * for an existing source timestamp are reported as conflicts.
 */
export function createMongoMarketDataStore({ collection, now = () => new Date() } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError("A MongoDB collection with createIndex, insertOne, findOne and find is required.");
  }
  if (typeof now !== "function") throw new TypeError("now must be a function.");

  async function ensureIndexes() {
    return collection.createIndex(
      { providerId: 1, instrumentId: 1, interval: 1, timestamp: 1 },
      { unique: true, name: "uq_market_data_source_observation" },
    );
  }

  async function appendBars(input = {}) {
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.getPrototypeOf(input) !== Object.prototype
    ) {
      throw new TypeError("Market-data append request must be a plain data record.");
    }
    const keys = Reflect.ownKeys(input);
    if (keys.some((key) => typeof key !== "string" || !["bars"].includes(key))) {
      throw new TypeError("Market-data append request contains unsupported fields.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(input, "bars");
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Market-data append request must contain own data properties.");
    }
    const bars = assessOhlcvSeriesIntegrity({ bars: readDenseBars(descriptor.value) }).bars;
    const identities = new Set();
    for (const bar of bars) {
      const identity = [bar.providerId, bar.instrumentId, bar.interval, bar.timestamp].join("|");
      if (identities.has(identity)) throw new Error("A batch cannot contain duplicate source observations.");
      identities.add(identity);
    }
    const results = [];
    for (const bar of bars) {
      const recordDigest = digest(bar);
      const clockValue = now();
      const createdAtMs = dateMilliseconds(clockValue);
      if (!Number.isFinite(createdAtMs)) {
        throw new TypeError("Market-data ledger clock must return a valid Date.");
      }
      const createdAt = new Date(createdAtMs);
      try {
        await collection.insertOne({
          ...bar,
          recordDigest,
          provenanceDigest: provenanceDigest(bar),
          createdAt,
        });
        results.push({ status: "created", timestamp: bar.timestamp });
      } catch (error) {
        if (error?.code !== 11000) throw new Error("Market-data persistence failed.");
        const existing = await collection.findOne({
          providerId: bar.providerId,
          instrumentId: bar.instrumentId,
          interval: bar.interval,
          timestamp: bar.timestamp,
        });
        if (!existing) throw new Error("Duplicate market-data winner could not be read.");
        const stored = readStored(existing, bar);
        results.push({
          status: stored.recordDigest === recordDigest ? "replay" : "conflict",
          timestamp: bar.timestamp,
        });
      }
    }
    return Object.freeze({
      created: results.filter((item) => item.status === "created").length,
      replayed: results.filter((item) => item.status === "replay").length,
      conflicts: results.filter((item) => item.status === "conflict").length,
      results: Object.freeze(results.map((item) => Object.freeze(item))),
    });
  }

  async function getSeries(input = {}) {
    const {
      providerId,
      instrumentId,
      interval,
      from,
      to,
      limit = 10_000,
    } = readOwnDataRecord(
      input,
      "Market-data series options",
      new Set(["providerId", "instrumentId", "interval", "from", "to", "limit"]),
    );
    const scope = {
      providerId: requiredIdentifier(providerId, "providerId"),
      instrumentId: requiredIdentifier(instrumentId, "instrumentId"),
      interval,
    };
    if (!["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"].includes(interval)) {
      throw new TypeError("interval must be a supported market-data interval.");
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_QUERY) {
      throw new RangeError(`limit must be between 1 and ${MAX_QUERY}.`);
    }
    const query = { ...scope };
    if (from !== undefined || to !== undefined) {
      query.timestamp = {};
      if (from !== undefined) {
        if (typeof from !== "string" || Number.isNaN(Date.parse(from)))
          throw new TypeError("from must be a valid timestamp.");
        query.timestamp.$gte = new Date(from).toISOString();
      }
      if (to !== undefined) {
        if (typeof to !== "string" || Number.isNaN(Date.parse(to)))
          throw new TypeError("to must be a valid timestamp.");
        query.timestamp.$lte = new Date(to).toISOString();
      }
      if (query.timestamp.$gte && query.timestamp.$lte && query.timestamp.$gte > query.timestamp.$lte) {
        throw new RangeError("from must not be later than to.");
      }
    }
    const rows = readDenseRows(
      await collection
        .find(query)
        .sort({ timestamp: 1 })
        .limit(limit + 1)
        .toArray(),
      limit + 1,
    );
    if (rows.length > limit) {
      throw new RangeError("Market-data series exceeds the requested result limit.");
    }
    return Object.freeze(rows.map((row) => readStored(row, scope)));
  }

  return Object.freeze({ ensureIndexes, appendBars, getSeries });
}
