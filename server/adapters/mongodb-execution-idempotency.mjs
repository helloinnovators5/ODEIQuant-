import { createHash } from "node:crypto";

function requiredString(value, label, maxLength = 128) {
  if (typeof value !== "string" || value.length < 1 || value.length > maxLength || value.trim() !== value) {
    throw new TypeError(`${label} must be a non-empty bounded string.`);
  }
  return value;
}

function canonicalize(value, depth = 0) {
  if (depth > 32) throw new RangeError("Execution intent nesting exceeds 32 levels.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Execution intent numbers must be finite.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new TypeError("Execution intent arrays must use the standard array prototype.");
    }
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.length !== value.length + 1 || ownKeys.some((key) => typeof key !== "string")) {
      throw new TypeError("Execution intent arrays cannot contain extra or symbol properties.");
    }
    const entries = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Execution intent arrays must be dense data arrays without accessors.");
      }
      entries.push(canonicalize(descriptor.value, depth + 1));
    }
    return `[${entries.join(",")}]`;
  }
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError("Execution intent must contain only plain JSON values.");
  }
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.some((key) => typeof key !== "string")) {
    throw new TypeError("Execution intent cannot contain symbol keys.");
  }
  if (ownKeys.some((key) => ["__proto__", "prototype", "constructor"].includes(key))) {
    throw new TypeError("Execution intent contains a forbidden object key.");
  }
  const keys = ownKeys.sort();
  const entries = keys.map((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Execution intent objects must contain enumerable data properties only.");
    }
    return `${JSON.stringify(key)}:${canonicalize(descriptor.value, depth + 1)}`;
  });
  return `{${entries.join(",")}}`;
}

function intentDigest(intent) {
  return createHash("sha256").update(canonicalize(intent)).digest("hex");
}

/**
 * MongoDB-backed OQ-11 idempotency reservation.
 *
 * The caller must create the unique compound index before serving requests.
 * A single upsert against that index arbitrates concurrent requests across
 * processes. A duplicate-key race is resolved by reading the winning record.
 * This adapter reserves intent only; it does not claim atomic order/fill/portfolio
 * persistence, which requires a separate transaction-backed execution aggregate.
 */
export function createMongoExecutionIdempotencyStore({ collection } = {}) {
  if (!collection || typeof collection.updateOne !== "function" || typeof collection.findOne !== "function") {
    throw new TypeError("A MongoDB collection implementing updateOne() and findOne() is required.");
  }

  async function ensureIndexes() {
    if (typeof collection.createIndex !== "function") {
      throw new TypeError("The MongoDB collection must implement createIndex().");
    }
    return collection.createIndex(
      { tenantId: 1, workspaceId: 1, accountId: 1, idempotencyKey: 1 },
      { unique: true, name: "uq_execution_idempotency_account_scope_key" },
    );
  }

  async function reserve({ tenantId, workspaceId, accountId, idempotencyKey, intent } = {}) {
    tenantId = requiredString(tenantId, "tenantId", 64);
    workspaceId = requiredString(workspaceId, "workspaceId", 64);
    accountId = requiredString(accountId, "accountId", 64);
    idempotencyKey = requiredString(idempotencyKey, "idempotencyKey", 200);
    if (!intent || typeof intent !== "object" || Array.isArray(intent)) {
      throw new TypeError("A structured execution intent is required.");
    }

    const scope = { tenantId, workspaceId, accountId, idempotencyKey };
    const digest = intentDigest(intent);
    const record = {
      ...scope,
      intentDigest: digest,
      intent: JSON.parse(canonicalize(intent)),
      createdAt: new Date(),
      schemaVersion: 1,
    };

    try {
      const result = await collection.updateOne(scope, { $setOnInsert: record }, { upsert: true });
      if (result?.upsertedCount === 1 || result?.upsertedId) {
        return Object.freeze({ status: "created" });
      }
      const existing = await collection.findOne(scope);
      if (!existing) throw new Error("MongoDB idempotency reservation could not be read after upsert.");
      return Object.freeze({
        status: existing.intentDigest === digest ? "replay" : "conflict",
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const existing = await collection.findOne(scope);
      if (!existing) throw new Error("Concurrent idempotency reservation winner could not be read.");
      return Object.freeze({
        status: existing.intentDigest === digest ? "replay" : "conflict",
      });
    }
  }

  return Object.freeze({ ensureIndexes, reserve });
}
