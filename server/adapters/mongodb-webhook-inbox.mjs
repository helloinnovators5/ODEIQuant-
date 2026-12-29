/**
 * Durable OQ-22 webhook inbox.
 *
 * Ingress stores verified events here; workers claim them with an expiring
 * lease, acknowledge successful idempotent dispatch, or schedule bounded
 * retries. Exhausted events remain inspectable as dead letters.
 */
const PROVIDER = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const EVENT = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
const WORKER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const MAX_PAYLOAD_BYTES = 256 * 1024;
const MAX_DATE_MS = 8_640_000_000_000_000;
const EXPIRED_DEAD_LETTER_SWEEP_LIMIT = 100;

function identifier(value, pattern, label) {
  if (typeof value !== "string" || !pattern.test(value)) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value;
}

function cloneJsonValue(value, ancestors, depth = 0) {
  if (depth > 64) throw new TypeError("Webhook payload exceeds the maximum JSON nesting depth.");
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Webhook payload numbers must be finite.");
    return value;
  }
  if (!value || typeof value !== "object") {
    throw new TypeError("Webhook payload must contain only JSON data values.");
  }
  if (ancestors.has(value)) throw new TypeError("Webhook payload must not contain circular references.");
  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_PAYLOAD_BYTES) {
        throw new TypeError("Webhook payload arrays must be ordinary bounded arrays.");
      }
      const descriptors = Object.getOwnPropertyDescriptors(value);
      const keys = Reflect.ownKeys(descriptors);
      if (keys.some((key) => typeof key !== "string" || (key !== "length" && !/^(0|[1-9]\d*)$/.test(key)))) {
        throw new TypeError("Webhook payload arrays must not contain custom or symbol properties.");
      }
      const result = new Array(value.length);
      let count = 0;
      for (const key of keys) {
        if (key === "length") continue;
        const index = Number(key);
        const descriptor = descriptors[key];
        if (
          !Number.isSafeInteger(index) ||
          index >= value.length ||
          !descriptor.enumerable ||
          !Object.hasOwn(descriptor, "value")
        ) {
          throw new TypeError("Webhook payload arrays must be dense own data arrays.");
        }
        result[index] = cloneJsonValue(descriptor.value, ancestors, depth + 1);
        count += 1;
      }
      if (count !== value.length) throw new TypeError("Webhook payload arrays must not be sparse.");
      return result;
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError("Webhook payload objects must be plain JSON records.");
    }
    const descriptors = Object.getOwnPropertyDescriptors(value);
    const result = Object.create(null);
    for (const key of Reflect.ownKeys(descriptors)) {
      const descriptor = descriptors[key];
      if (typeof key !== "string" || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Webhook payload objects must contain only enumerable own data properties.");
      }
      result[key] = cloneJsonValue(descriptor.value, ancestors, depth + 1);
    }
    return result;
  } finally {
    ancestors.delete(value);
  }
}

function payloadBytes(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("Webhook payload must be a JSON object.");
  }
  const snapshot = cloneJsonValue(payload, new WeakSet());
  let serialized;
  try {
    serialized = JSON.stringify(snapshot);
  } catch {
    throw new TypeError("Webhook payload must be JSON serializable.");
  }
  if (typeof serialized !== "string" || Buffer.byteLength(serialized, "utf8") > MAX_PAYLOAD_BYTES) {
    throw new RangeError("Webhook payload exceeds the 256 KiB limit.");
  }
  return serialized;
}

function unwrap(result) {
  return result && Object.hasOwn(result, "value") ? result.value : result;
}

function backoffMs(attempt, baseMs, maxMs) {
  return Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
}

function validateNowMs(nowMs, maximum = MAX_DATE_MS) {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > maximum) {
    throw new RangeError("nowMs is outside the supported timestamp range.");
  }
  return nowMs;
}

export function createMongoWebhookInbox({
  collection,
  maxAttempts = 8,
  leaseMs = 30_000,
  baseRetryMs = 1_000,
  maxRetryMs = 300_000,
} = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.findOneAndUpdate !== "function" ||
    typeof collection.updateOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection with inbox persistence and atomic update operations is required.",
    );
  }
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 100) {
    throw new RangeError("maxAttempts must be between 1 and 100.");
  }
  if (!Number.isSafeInteger(leaseMs) || leaseMs < 1_000 || leaseMs > 900_000) {
    throw new RangeError("leaseMs must be between 1000 and 900000.");
  }
  if (
    !Number.isSafeInteger(baseRetryMs) ||
    baseRetryMs < 100 ||
    !Number.isSafeInteger(maxRetryMs) ||
    maxRetryMs < baseRetryMs
  ) {
    throw new RangeError("Retry backoff bounds are invalid.");
  }

  async function ensureIndexes() {
    return Promise.all([
      collection.createIndex(
        { providerId: 1, eventId: 1 },
        { unique: true, name: "uq_webhook_inbox_provider_event" },
      ),
      collection.createIndex(
        { status: 1, availableAt: 1, leaseUntil: 1, createdAt: 1 },
        { name: "ix_webhook_inbox_claimable" },
      ),
      collection.createIndex({ status: 1, updatedAt: -1 }, { name: "ix_webhook_inbox_dead_letters" }),
    ]);
  }

  async function enqueue({ providerId, eventId, payload, nowMs = Date.now() } = {}) {
    identifier(providerId, PROVIDER, "providerId");
    identifier(eventId, EVENT, "eventId");
    const serialized = payloadBytes(payload);
    validateNowMs(nowMs);
    const document = {
      providerId,
      eventId,
      payload: JSON.parse(serialized),
      payloadFingerprint: serialized,
      status: "pending",
      attempts: 0,
      availableAt: new Date(nowMs),
      leaseId: null,
      leaseOwner: null,
      leaseUntil: null,
      lastErrorCode: null,
      createdAt: new Date(nowMs),
      updatedAt: new Date(nowMs),
      schemaVersion: 1,
    };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "queued" });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Webhook inbox persistence failed.");
      const existing = await collection.findOne({ providerId, eventId });
      if (!existing) throw new Error("Webhook inbox duplicate winner could not be read.");
      return Object.freeze({
        status: existing.payloadFingerprint === serialized ? "replay" : "conflict",
      });
    }
  }

  async function deadLetterExpiredExhausted(now) {
    // A worker can crash during its final permitted attempt. Once that lease
    // expires, no retry call exists to move the record to dead-letter. Reap
    // those records atomically before looking for another delivery.
    for (let swept = 0; swept < EXPIRED_DEAD_LETTER_SWEEP_LIMIT; swept += 1) {
      const result = await collection.findOneAndUpdate(
        {
          status: "processing",
          attempts: { $gte: maxAttempts },
          leaseUntil: { $lte: now },
        },
        {
          $set: {
            status: "dead_letter",
            deadLetteredAt: now,
            lastErrorCode: "worker_lease_expired",
            updatedAt: now,
          },
          $unset: { leaseId: "", leaseOwner: "", leaseUntil: "" },
        },
        { sort: { leaseUntil: 1, createdAt: 1 }, returnDocument: "after" },
      );
      if (!unwrap(result)) return;
    }
  }

  async function claim({ workerId, leaseId, nowMs = Date.now() } = {}) {
    identifier(workerId, WORKER, "workerId");
    identifier(leaseId, WORKER, "leaseId");
    validateNowMs(nowMs, MAX_DATE_MS - leaseMs);
    const now = new Date(nowMs);
    await deadLetterExpiredExhausted(now);
    const result = await collection.findOneAndUpdate(
      {
        attempts: { $lt: maxAttempts },
        $or: [
          { status: "pending", availableAt: { $lte: now } },
          { status: "processing", leaseUntil: { $lte: now } },
        ],
      },
      {
        $set: {
          status: "processing",
          leaseId,
          leaseOwner: workerId,
          leaseUntil: new Date(nowMs + leaseMs),
          updatedAt: now,
        },
        $inc: { attempts: 1 },
      },
      { sort: { availableAt: 1, createdAt: 1 }, returnDocument: "after" },
    );
    const record = unwrap(result);
    return record ? Object.freeze(record) : null;
  }

  async function renewLease({ providerId, eventId, workerId, leaseId, nowMs = Date.now() } = {}) {
    identifier(providerId, PROVIDER, "providerId");
    identifier(eventId, EVENT, "eventId");
    identifier(workerId, WORKER, "workerId");
    identifier(leaseId, WORKER, "leaseId");
    validateNowMs(nowMs, MAX_DATE_MS - leaseMs);
    const now = new Date(nowMs);
    const result = await collection.updateOne(
      {
        providerId,
        eventId,
        status: "processing",
        leaseOwner: workerId,
        leaseId,
        leaseUntil: { $gt: now },
      },
      {
        $set: {
          leaseUntil: new Date(nowMs + leaseMs),
          updatedAt: now,
        },
      },
    );
    return Object.freeze({ status: result.matchedCount === 1 ? "renewed" : "lease_lost" });
  }

  async function acknowledge({ providerId, eventId, workerId, leaseId, nowMs = Date.now() } = {}) {
    identifier(providerId, PROVIDER, "providerId");
    identifier(eventId, EVENT, "eventId");
    identifier(workerId, WORKER, "workerId");
    identifier(leaseId, WORKER, "leaseId");
    validateNowMs(nowMs);
    const result = await collection.updateOne(
      {
        providerId,
        eventId,
        status: "processing",
        leaseOwner: workerId,
        leaseId,
        leaseUntil: { $gt: new Date(nowMs) },
      },
      {
        $set: { status: "delivered", deliveredAt: new Date(nowMs), updatedAt: new Date(nowMs) },
        $unset: { leaseId: "", leaseOwner: "", leaseUntil: "" },
      },
    );
    return Object.freeze({ status: result.matchedCount === 1 ? "delivered" : "lease_lost" });
  }

  async function retry({
    providerId,
    eventId,
    workerId,
    leaseId,
    errorCode = "dispatch_failed",
    nowMs = Date.now(),
  } = {}) {
    identifier(providerId, PROVIDER, "providerId");
    identifier(eventId, EVENT, "eventId");
    identifier(workerId, WORKER, "workerId");
    identifier(leaseId, WORKER, "leaseId");
    if (typeof errorCode !== "string" || !/^[a-z0-9._-]{1,64}$/.test(errorCode)) {
      throw new TypeError("errorCode must be a bounded normalized code.");
    }
    validateNowMs(nowMs, MAX_DATE_MS - maxRetryMs);
    const current = await collection.findOne({
      providerId,
      eventId,
      status: "processing",
      leaseOwner: workerId,
      leaseId,
      leaseUntil: { $gt: new Date(nowMs) },
    });
    if (!current) return Object.freeze({ status: "lease_lost" });
    const dead = current.attempts >= maxAttempts;
    const nextStatus = dead ? "dead_letter" : "pending";
    const nextAt = new Date(nowMs + backoffMs(current.attempts, baseRetryMs, maxRetryMs));
    const result = await collection.updateOne(
      {
        providerId,
        eventId,
        status: "processing",
        leaseOwner: workerId,
        leaseId,
        leaseUntil: { $gt: new Date(nowMs) },
      },
      {
        $set: {
          status: nextStatus,
          availableAt: nextAt,
          lastErrorCode: errorCode,
          updatedAt: new Date(nowMs),
          ...(dead ? { deadLetteredAt: new Date(nowMs) } : {}),
        },
        $unset: { leaseId: "", leaseOwner: "", leaseUntil: "" },
      },
    );
    return Object.freeze({
      status: result.matchedCount === 1 ? nextStatus : "lease_lost",
      availableAt: nextStatus === "pending" && result.matchedCount === 1 ? nextAt : null,
    });
  }

  async function listDeadLetters({ limit = 100 } = {}) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new RangeError("Dead-letter limit must be between 1 and 500.");
    }
    const records = await collection
      .find({ status: "dead_letter" })
      .sort({ deadLetteredAt: -1, createdAt: 1 })
      .limit(limit)
      .toArray();
    if (!Array.isArray(records) || records.length > limit) {
      throw new Error("Webhook dead-letter query returned an invalid result set.");
    }
    return Object.freeze(records.map((record) => Object.freeze(record)));
  }

  return Object.freeze({
    ensureIndexes,
    enqueue,
    claim,
    renewLease,
    leaseMs,
    acknowledge,
    retry,
    listDeadLetters,
  });
}
