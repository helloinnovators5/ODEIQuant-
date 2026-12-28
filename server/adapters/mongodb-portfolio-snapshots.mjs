import { calculatePortfolioConcentration, describeExposure, valuePortfolio } from "../modules/portfolio.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROVIDER = /^[a-z0-9][a-z0-9._-]{0,63}$/;

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new TypeError(`${label} must be a UUID.`);
  }
  return value.toLowerCase();
}

function timestamp(value, label) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(`${label} must be a canonical UTC timestamp.`);
  }
  if (new Date(value).toISOString() !== value) {
    throw new TypeError(`${label} must use canonical UTC ISO-8601 format.`);
  }
  return value;
}

function plainDataObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain object.`);
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain symbols or accessors.`);
    }
  }
  return value;
}

function denseDataArray(value, label, maximum) {
  try {
    if (!Array.isArray(value) || value.length < 1 || value.length > maximum) {
      throw new RangeError(`${label} must contain between 1 and ${maximum} entries.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      if (key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        typeof key !== "string" ||
        !Number.isSafeInteger(Number(key)) ||
        String(Number(key)) !== key ||
        Number(key) >= value.length ||
        !descriptor ||
        !Object.hasOwn(descriptor, "value")
      ) {
        throw new TypeError(`${label} cannot contain symbols, accessors or custom properties.`);
      }
    }
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) throw new TypeError(`${label} cannot contain sparse entries.`);
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) throw error;
    throw new TypeError(`${label} must be a safe dense data array.`);
  }
  return value;
}

function readStoredSnapshot(record, scope) {
  const document = plainDataObject(record, "Stored portfolio snapshot document");
  const snapshotId = uuid(document.snapshotId, "stored snapshotId");
  const expectedSnapshotId = scope.snapshotId ?? snapshotId;
  const snapshot = plainDataObject(document.snapshot, "Stored portfolio snapshot aggregate");
  if (
    document.tenantId !== scope.tenantId ||
    document.workspaceId !== scope.workspaceId ||
    document.portfolioId !== scope.portfolioId ||
    snapshotId !== expectedSnapshotId ||
    document.asOf !== snapshot.asOf ||
    snapshot.tenantId !== scope.tenantId ||
    snapshot.workspaceId !== scope.workspaceId ||
    snapshot.portfolioId !== scope.portfolioId ||
    snapshot.snapshotId !== snapshotId
  ) {
    throw new Error("Stored portfolio snapshot scope or identity is invalid.");
  }
  return normalizeSnapshot(snapshot);
}

function readDenseRecords(value, label, maximum) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new Error(`${label} returned an invalid or oversized result set.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be a dense own-data array.`);
  }
  const records = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain sparse entries.`);
    }
    records.push(descriptor.value);
  }
  return records;
}

function normalizeSnapshot(input) {
  plainDataObject(input, "Portfolio snapshot");
  const tenantId = uuid(input.tenantId, "tenantId");
  const workspaceId = uuid(input.workspaceId, "workspaceId");
  const portfolioId = uuid(input.portfolioId, "portfolioId");
  const snapshotId = uuid(input.snapshotId, "snapshotId");
  const asOf = timestamp(input.asOf, "asOf");
  const priceAsOf = timestamp(input.priceAsOf, "priceAsOf");
  if (Date.parse(priceAsOf) > Date.parse(asOf)) {
    throw new RangeError("Price observations cannot be later than the portfolio snapshot.");
  }
  if (typeof input.priceSource !== "string" || !PROVIDER.test(input.priceSource)) {
    throw new TypeError("A normalized priceSource identifier is required.");
  }
  const priceSnapshotId = uuid(input.priceSnapshotId, "priceSnapshotId");
  denseDataArray(input.positions, "Portfolio positions", 500);
  const positions = input.positions.map((position, index) => {
    plainDataObject(position, `Position ${index}`);
    return {
      instrument: position.instrument,
      quantity: position.quantity,
      averageCostMinor: position.averageCostMinor,
    };
  });
  const pricesMinor = plainDataObject(input.pricesMinor, "pricesMinor");
  const priceCopy = {};
  for (const [instrument, price] of Object.entries(pricesMinor)) {
    if (!/^[A-Z0-9.:-]{2,32}$/.test(instrument) || !Number.isSafeInteger(price) || price <= 0) {
      throw new RangeError(
        "Every snapshot price must have a valid instrument and positive safe-integer minor-unit price.",
      );
    }
    Object.defineProperty(priceCopy, instrument, {
      value: price,
      enumerable: true,
      configurable: false,
      writable: false,
    });
  }
  const cashMinor = input.cashMinor ?? 0;
  const valuation = valuePortfolio({ positions, pricesMinor: priceCopy, cashMinor });
  const exposure = describeExposure({ positions, pricesMinor: priceCopy });
  const concentration = calculatePortfolioConcentration({ positions, pricesMinor: priceCopy });
  return Object.freeze({
    tenantId,
    workspaceId,
    portfolioId,
    snapshotId,
    asOf,
    priceAsOf,
    priceSource: input.priceSource,
    priceSnapshotId,
    positions: Object.freeze(positions.map((position) => Object.freeze(position))),
    pricesMinor: Object.freeze(priceCopy),
    cashMinor,
    valuation,
    exposure,
    concentration,
  });
}

/**
 * Immutable, tenant/workspace/portfolio-scoped OQ-17 valuation snapshots.
 * Every accepted snapshot is recalculated with the canonical portfolio domain
 * functions; only append/read operations are exposed.
 */
export function createMongoPortfolioSnapshotStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection implementing createIndex, insertOne, findOne and find is required.",
    );
  }

  async function ensureIndexes() {
    return Promise.all([
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, portfolioId: 1, snapshotId: 1 },
        { unique: true, name: "uq_portfolio_snapshot_scope_id" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, portfolioId: 1, asOf: -1, snapshotId: -1 },
        { name: "ix_portfolio_snapshot_scope_time" },
      ),
    ]);
  }

  async function create(input) {
    const snapshot = normalizeSnapshot(input);
    const document = {
      tenantId: snapshot.tenantId,
      workspaceId: snapshot.workspaceId,
      portfolioId: snapshot.portfolioId,
      snapshotId: snapshot.snapshotId,
      asOf: snapshot.asOf,
      snapshot,
      schemaVersion: 1,
      createdAt: new Date(),
    };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "created", snapshot });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Portfolio snapshot persistence failed.");
      const existing = await collection.findOne({
        tenantId: snapshot.tenantId,
        workspaceId: snapshot.workspaceId,
        portfolioId: snapshot.portfolioId,
        snapshotId: snapshot.snapshotId,
      });
      if (!existing) throw new Error("Duplicate portfolio snapshot winner could not be read.");
      const stored = readStoredSnapshot(existing, {
        tenantId: snapshot.tenantId,
        workspaceId: snapshot.workspaceId,
        portfolioId: snapshot.portfolioId,
        snapshotId: snapshot.snapshotId,
      });
      const same = JSON.stringify(stored) === JSON.stringify(snapshot);
      return Object.freeze({
        status: same ? "replay" : "conflict",
        snapshot: stored,
      });
    }
  }

  async function get({ tenantId, workspaceId, portfolioId, snapshotId } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      portfolioId: uuid(portfolioId, "portfolioId"),
      snapshotId: uuid(snapshotId, "snapshotId"),
    };
    const record = await collection.findOne(scope);
    return record ? readStoredSnapshot(record, scope) : null;
  }

  async function list({ tenantId, workspaceId, portfolioId, limit = 100 } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      portfolioId: uuid(portfolioId, "portfolioId"),
    };
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new RangeError("Portfolio snapshot list limit must be between 1 and 500.");
    }
    const records = await collection.find(scope).sort({ asOf: -1, snapshotId: -1 }).limit(limit).toArray();
    return Object.freeze(
      readDenseRecords(records, "Portfolio snapshot query", limit).map((record) =>
        readStoredSnapshot(record, scope),
      ),
    );
  }

  async function latest({ tenantId, workspaceId, portfolioId } = {}) {
    const snapshots = await list({ tenantId, workspaceId, portfolioId, limit: 1 });
    return snapshots[0] ?? null;
  }

  return Object.freeze({ ensureIndexes, create, get, list, latest });
}
