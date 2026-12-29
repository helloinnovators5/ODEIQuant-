import { createHash } from "node:crypto";
import { applyFill as applyPaperFill, createVirtualPortfolio } from "../modules/paper-trading.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INSTRUMENT = /^[A-Z0-9.:-]{2,32}$/;
const MAX_POSITIONS = 1_000;

export class PaperPortfolioStoreError extends Error {
  constructor(code) {
    super("Durable paper portfolio operation failed.");
    this.name = "PaperPortfolioStoreError";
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
  const result = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
    result[key] = descriptor.value;
  }
  return result;
}

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function integer(value, label, { minimum = Number.MIN_SAFE_INTEGER } = {}) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new RangeError(`${label} must be a safe integer not below ${minimum}.`);
  }
  return value;
}

function densePositions(value) {
  if (!Array.isArray(value) || value.length > MAX_POSITIONS) {
    throw new TypeError("Portfolio positions must be a bounded array.");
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
    throw new TypeError("Portfolio positions must be a dense array of own data entries.");
  }
  const positions = [];
  const seen = new Set();
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Portfolio positions cannot contain sparse entries or accessors.");
    }
    const position = readOwnDataRecord(
      descriptor.value,
      "Portfolio position",
      new Set(["instrument", "quantity", "averageCostMinor"]),
    );
    if (typeof position.instrument !== "string" || !INSTRUMENT.test(position.instrument)) {
      throw new TypeError("Portfolio position instrument is invalid.");
    }
    if (seen.has(position.instrument)) throw new TypeError("Portfolio positions cannot contain duplicates.");
    seen.add(position.instrument);
    positions.push(
      Object.freeze({
        instrument: position.instrument,
        quantity: integer(position.quantity, "Position quantity", { minimum: 1 }),
        averageCostMinor: integer(position.averageCostMinor, "Position average cost", { minimum: 1 }),
      }),
    );
  }
  return Object.freeze(positions.sort((left, right) => left.instrument.localeCompare(right.instrument)));
}

function normalizePortfolio(input, scope) {
  const value = readOwnDataRecord(
    input,
    "Paper portfolio",
    new Set([
      "portfolioId",
      "startingCashMinor",
      "cashMinor",
      "realizedPnlMinor",
      "fillCount",
      "positions",
    ]),
  );
  const portfolioId = uuid(value.portfolioId, "portfolioId");
  if (portfolioId !== scope.portfolioId) throw new PaperPortfolioStoreError("PORTFOLIO_SCOPE_MISMATCH");
  const startingCashMinor = integer(value.startingCashMinor, "startingCashMinor", { minimum: 0 });
  const cashMinor = integer(value.cashMinor, "cashMinor");
  const realizedPnlMinor = integer(value.realizedPnlMinor, "realizedPnlMinor");
  const fillCount = integer(value.fillCount, "fillCount", { minimum: 0 });
  const positions = densePositions(value.positions);
  return Object.freeze({
    portfolioId,
    startingCashMinor,
    cashMinor,
    realizedPnlMinor,
    fillCount,
    positions,
  });
}

function readStored(record, scope) {
  const value = readOwnDataRecord(
    record,
    "Stored paper portfolio document",
    new Set(["tenantId", "workspaceId", "portfolioId", "version", "portfolio", "createdAt", "updatedAt", "_id"]),
  );
  if (
    value.tenantId !== scope.tenantId ||
    value.workspaceId !== scope.workspaceId ||
    value.portfolioId !== scope.portfolioId
  ) {
    throw new PaperPortfolioStoreError("PORTFOLIO_SCOPE_MISMATCH");
  }
  const version = integer(value.version, "Stored portfolio version", { minimum: 1 });
  const portfolio = normalizePortfolio(value.portfolio, scope);
  if (version !== portfolio.fillCount + 1) {
    throw new PaperPortfolioStoreError("PORTFOLIO_VERSION_FILL_COUNT_MISMATCH");
  }
  if (
    !(value.createdAt instanceof Date) ||
    !Number.isFinite(value.createdAt.getTime()) ||
    !(value.updatedAt instanceof Date) ||
    !Number.isFinite(value.updatedAt.getTime()) ||
    value.updatedAt.getTime() < value.createdAt.getTime()
  ) {
    throw new PaperPortfolioStoreError("PORTFOLIO_CORRUPT");
  }
  return Object.freeze({
    tenantId: scope.tenantId,
    workspaceId: scope.workspaceId,
    portfolioId: scope.portfolioId,
    version,
    portfolio,
    createdAt: new Date(value.createdAt.getTime()),
    updatedAt: new Date(value.updatedAt.getTime()),
  });
}

function fillFingerprint(fill) {
  return createHash("sha256").update(JSON.stringify(fill)).digest("hex");
}

function scopeInput(input, label = "Paper portfolio scope") {
  const value = readOwnDataRecord(
    input,
    label,
    new Set(["tenantId", "workspaceId", "portfolioId"]),
  );
  return Object.freeze({
    tenantId: uuid(value.tenantId, "tenantId"),
    workspaceId: uuid(value.workspaceId, "workspaceId"),
    portfolioId: uuid(value.portfolioId, "portfolioId"),
  });
}

/**
 * Durable paper portfolio state with transactional, idempotent fill application.
 * A fill event and its portfolio projection are committed in the same MongoDB
 * transaction; the adapter requires a replica-set or sharded deployment.
 */
export function createMongoPaperPortfolioStore({
  client,
  portfoliosCollection,
  fillsCollection,
  now = () => new Date(),
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !portfoliosCollection ||
    typeof portfoliosCollection.createIndex !== "function" ||
    typeof portfoliosCollection.findOne !== "function" ||
    typeof portfoliosCollection.insertOne !== "function" ||
    typeof portfoliosCollection.updateOne !== "function" ||
    !fillsCollection ||
    typeof fillsCollection.createIndex !== "function" ||
    typeof fillsCollection.findOne !== "function" ||
    typeof fillsCollection.insertOne !== "function"
  ) {
    throw new TypeError("MongoDB client and portfolio/fill collections are required.");
  }
  if (typeof now !== "function") throw new TypeError("now must be a function.");

  async function ensureIndexes() {
    await Promise.all([
      portfoliosCollection.createIndex(
        { tenantId: 1, workspaceId: 1, portfolioId: 1 },
        { unique: true, name: "uq_paper_portfolio_scope" },
      ),
      fillsCollection.createIndex(
        { tenantId: 1, workspaceId: 1, portfolioId: 1, fillId: 1 },
        { unique: true, name: "uq_paper_portfolio_fill" },
      ),
      fillsCollection.createIndex(
        { tenantId: 1, workspaceId: 1, portfolioId: 1, createdAt: 1 },
        { name: "ix_paper_portfolio_fill_history" },
      ),
    ]);
  }

  async function get(input = {}) {
    const scope = scopeInput(input);
    const record = await portfoliosCollection.findOne(scope);
    return record ? readStored(record, scope) : null;
  }

  async function create(input = {}) {
    const value = readOwnDataRecord(
      input,
      "Paper portfolio creation",
      new Set(["tenantId", "workspaceId", "portfolioId", "startingCashMinor"]),
    );
    const scope = scopeInput({
      tenantId: value.tenantId,
      workspaceId: value.workspaceId,
      portfolioId: value.portfolioId,
    });
    const startingCashMinor = integer(value.startingCashMinor, "startingCashMinor", { minimum: 0 });
    const portfolio = createVirtualPortfolio({ portfolioId: scope.portfolioId, startingCashMinor });
    const createdAt = now();
    if (!(createdAt instanceof Date) || !Number.isFinite(createdAt.getTime())) {
      throw new TypeError("Paper portfolio clock must return a valid Date.");
    }
    try {
      await portfoliosCollection.insertOne({
        ...scope,
        version: 1,
        portfolio,
        createdAt,
        updatedAt: createdAt,
      });
      return Object.freeze({ status: "created", ...scope, version: 1, portfolio });
    } catch (error) {
      if (error?.code !== 11000) throw new PaperPortfolioStoreError("PORTFOLIO_CREATE_FAILED");
      const existing = await get(scope);
      if (!existing) throw new PaperPortfolioStoreError("PORTFOLIO_DUPLICATE_UNREADABLE");
      const same = existing.portfolio.startingCashMinor === startingCashMinor;
      return Object.freeze({
        status: same ? "replay" : "conflict",
        ...scope,
        version: existing.version,
        portfolio: existing.portfolio,
      });
    }
  }

  async function applyFill(input = {}) {
    const value = readOwnDataRecord(
      input,
      "Paper portfolio fill",
      new Set(["tenantId", "workspaceId", "portfolioId", "fillId", "expectedVersion", "fill"]),
    );
    const scope = scopeInput({
      tenantId: value.tenantId,
      workspaceId: value.workspaceId,
      portfolioId: value.portfolioId,
    });
    const fillId = uuid(value.fillId, "fillId");
    const expectedVersion = integer(value.expectedVersion, "expectedVersion", { minimum: 1 });
    const fill = readOwnDataRecord(
      value.fill,
      "Paper fill",
      new Set(["instrument", "side", "quantity", "priceMinor", "feeMinor"]),
    );
    if (typeof fill.instrument !== "string" || !INSTRUMENT.test(fill.instrument)) {
      throw new TypeError("Paper fill instrument is invalid.");
    }
    if (!["buy", "sell"].includes(fill.side)) throw new TypeError("Paper fill side is invalid.");
    integer(fill.quantity, "fill.quantity", { minimum: 1 });
    integer(fill.priceMinor, "fill.priceMinor", { minimum: 1 });
    if (fill.feeMinor !== undefined) integer(fill.feeMinor, "fill.feeMinor", { minimum: 0 });
    const normalizedFill = Object.freeze({
      instrument: fill.instrument,
      side: fill.side,
      quantity: fill.quantity,
      priceMinor: fill.priceMinor,
      feeMinor: fill.feeMinor ?? 0,
    });
    const fingerprint = fillFingerprint(normalizedFill);
    const session = client.startSession();
    let result;
    try {
      result = await session.withTransaction(async () => {
        const existingFill = await fillsCollection.findOne({ ...scope, fillId }, { session });
        if (existingFill) {
          if (existingFill.fillFingerprint !== fingerprint) {
            return Object.freeze({ status: "conflict", reason: "fill_id_reused_with_different_payload" });
          }
          const current = await portfoliosCollection.findOne(scope, { session });
          if (!current) throw new PaperPortfolioStoreError("PORTFOLIO_MISSING");
          const stored = readStored(current, scope);
          return Object.freeze({
            status: "replay",
            ...scope,
            version: stored.version,
            portfolio: stored.portfolio,
          });
        }

        const current = await portfoliosCollection.findOne(scope, { session });
        if (!current) throw new PaperPortfolioStoreError("PORTFOLIO_MISSING");
        const stored = readStored(current, scope);
        if (stored.version !== expectedVersion) {
          return Object.freeze({
            status: "version_conflict",
            ...scope,
            version: stored.version,
            portfolio: stored.portfolio,
          });
        }
        const nextPortfolio = applyPaperFill({ portfolio: stored.portfolio, fill: normalizedFill });
        if (nextPortfolio.rejected) {
          return Object.freeze({
            status: "rejected",
            ...scope,
            version: stored.version,
            portfolio: stored.portfolio,
            rejection: nextPortfolio.rejected,
          });
        }
        const updatedAt = now();
        if (!(updatedAt instanceof Date) || !Number.isFinite(updatedAt.getTime())) {
          throw new PaperPortfolioStoreError("PORTFOLIO_CLOCK_INVALID");
        }
        const update = await portfoliosCollection.updateOne(
          { ...scope, version: expectedVersion },
          { $set: { portfolio: nextPortfolio, updatedAt }, $inc: { version: 1 } },
          { session },
        );
        if (update?.modifiedCount !== 1) {
          throw new PaperPortfolioStoreError("PORTFOLIO_VERSION_CONFLICT");
        }
        await fillsCollection.insertOne(
          {
            ...scope,
            fillId,
            fill: normalizedFill,
            fillFingerprint: fingerprint,
            appliedVersion: expectedVersion + 1,
            createdAt: updatedAt,
          },
          { session },
        );
        return Object.freeze({
          status: "applied",
          ...scope,
          version: expectedVersion + 1,
          portfolio: nextPortfolio,
        });
      });
    } catch (error) {
      if (error instanceof PaperPortfolioStoreError) throw error;
      if (error?.code === 11000) {
        const existingFill = await fillsCollection.findOne({ ...scope, fillId });
        if (!existingFill) throw new PaperPortfolioStoreError("PAPER_FILL_DUPLICATE_UNREADABLE");
        if (existingFill.fillFingerprint !== fingerprint) {
          return Object.freeze({ status: "conflict", reason: "fill_id_reused_with_different_payload" });
        }
        const current = await get(scope);
        if (!current) throw new PaperPortfolioStoreError("PORTFOLIO_MISSING");
        return Object.freeze({
          status: "replay",
          ...scope,
          version: current.version,
          portfolio: current.portfolio,
        });
      }
      throw new PaperPortfolioStoreError("PAPER_PORTFOLIO_TRANSACTION_FAILED");
    } finally {
      await session.endSession();
    }
    return result;
  }

  return Object.freeze({ ensureIndexes, create, get, applyFill });
}
