const KEY = /^[a-z0-9][a-z0-9._:-]{0,255}$/;
const OWNER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_DATE_MS = 8_640_000_000_000_000;
const MAX_FENCE = Number.MAX_SAFE_INTEGER;

function ownDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain own-data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some(
      (key) =>
        typeof key !== "string" ||
        !Object.hasOwn(descriptors[key], "value") ||
        (allowedKeys && !allowedKeys.includes(key)),
    )
  ) {
    throw new TypeError(`${label} contains an accessor, symbol or unsupported field.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

function readLeaseKey(value) {
  if (typeof value !== "string" || !KEY.test(value)) {
    throw new TypeError("leaseKey must be a normalized bounded identifier.");
  }
  return value;
}

function readOwner(value) {
  if (typeof value !== "string" || !OWNER.test(value)) {
    throw new TypeError("ownerId must be a normalized bounded identifier.");
  }
  return value;
}

function readNow(value, leaseMs) {
  const nowMs = value ?? Date.now();
  if (!Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > MAX_DATE_MS - leaseMs) {
    throw new RangeError("nowMs is outside the supported lease timestamp range.");
  }
  return nowMs;
}

function readLease(value) {
  const lease = ownDataRecord(value, "Worker lease", ["leaseKey", "ownerId", "fence"]);
  if (
    Object.keys(lease).length !== 3 ||
    typeof lease.leaseKey !== "string" ||
    !KEY.test(lease.leaseKey) ||
    typeof lease.ownerId !== "string" ||
    !OWNER.test(lease.ownerId) ||
    !Number.isSafeInteger(lease.fence) ||
    lease.fence < 1
  ) {
    throw new TypeError("Worker lease token is invalid.");
  }
  return lease;
}

function unwrap(result) {
  return result && Object.hasOwn(result, "value") ? result.value : result;
}

/**
 * MongoDB-backed distributed worker lease with a monotonically increasing
 * fencing token. Lease documents are retained (not TTL-deleted) so a new
 * owner can never reset the fencing counter after expiry.
 */
export function createMongoWorkerLeaseStore({ collection, defaultLeaseMs = 120_000 } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.findOneAndUpdate !== "function" ||
    typeof collection.updateOne !== "function"
  ) {
    throw new TypeError("A MongoDB collection with atomic worker-lease operations is required.");
  }
  if (!Number.isSafeInteger(defaultLeaseMs) || defaultLeaseMs < 1_000 || defaultLeaseMs > 900_000) {
    throw new RangeError("defaultLeaseMs must be between 1000 and 900000.");
  }

  async function ensureIndexes() {
    return Promise.all([
      collection.createIndex({ leaseKey: 1 }, { unique: true, name: "uq_worker_lease_key" }),
      collection.createIndex({ leaseExpiresAt: 1 }, { name: "ix_worker_lease_expiry" }),
    ]);
  }

  async function acquire(input = {}) {
    const options = ownDataRecord(input, "Worker lease acquisition options", [
      "leaseKey",
      "ownerId",
      "nowMs",
      "leaseMs",
    ]);
    const leaseKey = readLeaseKey(options.leaseKey);
    const ownerId = readOwner(options.ownerId);
    const leaseMs = options.leaseMs ?? defaultLeaseMs;
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > 900_000) {
      throw new RangeError("leaseMs must be between 1000 and 900000.");
    }
    const nowMs = readNow(options.nowMs, leaseMs);
    const now = new Date(nowMs);
    const leaseExpiresAt = new Date(nowMs + leaseMs);
    try {
      const result = await collection.findOneAndUpdate(
        {
          leaseKey,
          fence: { $lt: MAX_FENCE },
          $or: [{ leaseExpiresAt: { $lte: now } }, { leaseOwner: ownerId }],
        },
        {
          $set: { leaseOwner: ownerId, leaseExpiresAt, updatedAt: now },
          $inc: { fence: 1 },
          $setOnInsert: { leaseKey, createdAt: now },
        },
        { upsert: true, returnDocument: "after" },
      );
      const record = unwrap(result);
      if (
        !record ||
        record.leaseKey !== leaseKey ||
        record.leaseOwner !== ownerId ||
        !Number.isSafeInteger(record.fence) ||
        record.fence < 1 ||
        !(record.leaseExpiresAt instanceof Date) ||
        !Number.isFinite(Date.prototype.getTime.call(record.leaseExpiresAt))
      ) {
        throw new Error("Worker lease acquisition returned an invalid record.");
      }
      const leaseExpiresAtMs = Date.prototype.getTime.call(record.leaseExpiresAt);
      return Object.freeze({
        status: "acquired",
        lease: Object.freeze({ leaseKey, ownerId, fence: record.fence }),
        leaseExpiresAt: new Date(leaseExpiresAtMs),
      });
    } catch (error) {
      if (error?.code === 11000) return Object.freeze({ status: "busy", lease: null });
      throw new Error("Worker lease acquisition failed.");
    }
  }

  async function renew(input = {}) {
    const options = ownDataRecord(input, "Worker lease renewal options", ["lease", "nowMs", "leaseMs"]);
    const lease = readLease(options.lease);
    const leaseMs = options.leaseMs ?? defaultLeaseMs;
    if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > 900_000) {
      throw new RangeError("leaseMs must be between 1000 and 900000.");
    }
    const nowMs = readNow(options.nowMs, leaseMs);
    const now = new Date(nowMs);
    try {
      const result = await collection.findOneAndUpdate(
        {
          leaseKey: lease.leaseKey,
          leaseOwner: lease.ownerId,
          fence: lease.fence,
          leaseExpiresAt: { $gt: now },
        },
        { $set: { leaseExpiresAt: new Date(nowMs + leaseMs), updatedAt: now } },
        { returnDocument: "after" },
      );
      const record = unwrap(result);
      if (!record) return Object.freeze({ status: "lease_lost", lease: null });
      if (
        !(record.leaseExpiresAt instanceof Date) ||
        !Number.isFinite(Date.prototype.getTime.call(record.leaseExpiresAt))
      ) {
        throw new Error("Worker lease renewal returned an invalid expiry timestamp.");
      }
      const leaseExpiresAtMs = Date.prototype.getTime.call(record.leaseExpiresAt);
      return Object.freeze({
        status: "renewed",
        lease: Object.freeze({ ...lease }),
        leaseExpiresAt: new Date(leaseExpiresAtMs),
      });
    } catch {
      throw new Error("Worker lease renewal failed.");
    }
  }

  async function release(input = {}) {
    const options = ownDataRecord(input, "Worker lease release options", ["lease", "nowMs"]);
    const lease = readLease(options.lease);
    const nowMs = readNow(options.nowMs, 0);
    try {
      const result = await collection.updateOne(
        {
          leaseKey: lease.leaseKey,
          leaseOwner: lease.ownerId,
          fence: lease.fence,
          leaseExpiresAt: { $gt: new Date(nowMs) },
        },
        { $set: { leaseOwner: null, leaseExpiresAt: new Date(nowMs), updatedAt: new Date(nowMs) } },
      );
      return Object.freeze({ status: result.matchedCount === 1 ? "released" : "lease_lost" });
    } catch {
      throw new Error("Worker lease release failed.");
    }
  }

  return Object.freeze({ ensureIndexes, acquire, renew, release });
}
