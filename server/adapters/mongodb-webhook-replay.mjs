/**
 * Durable OQ-22 webhook replay guard.
 *
 * The in-memory guard in developer-platform.mjs remains useful for local
 * deterministic tests. Production workers should use this adapter so event
 * identity is unique across processes and deployments. Any storage failure
 * rejects processing; callers must not treat an unavailable replay store as
 * permission to deliver an event.
 */
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const PROVIDER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const MAX_DATE_MS = 8_640_000_000_000_000;

function isDuplicateKey(error) {
  return error && typeof error === "object" && error.code === 11000;
}

function validateIdentifier(value, pattern, label) {
  if (typeof value !== "string" || !pattern.test(value)) {
    throw new TypeError(`${label} must be a bounded identifier.`);
  }
}

export function createMongoWebhookReplayGuard({ collection, ttlMs = 900_000 } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.deleteOne !== "function"
  ) {
    throw new TypeError("A MongoDB collection with index, insert and delete operations is required.");
  }
  if (!Number.isSafeInteger(ttlMs) || ttlMs < 1_000 || ttlMs > 86_400_000) {
    throw new RangeError("ttlMs must be an integer between 1000 and 86400000.");
  }

  async function ensureIndexes() {
    await collection.createIndex(
      { providerId: 1, eventId: 1 },
      { unique: true, name: "uniq_webhook_provider_event" },
    );
    await collection.createIndex(
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: "ttl_webhook_replay_expiry" },
    );
  }

  async function insert(record) {
    try {
      await collection.insertOne(record);
      return true;
    } catch (error) {
      if (isDuplicateKey(error)) return false;
      throw error;
    }
  }

  return Object.freeze({
    ensureIndexes,

    async consume({ providerId, eventId, nowMs = Date.now() } = {}) {
      validateIdentifier(providerId, PROVIDER, "providerId");
      validateIdentifier(eventId, IDENTIFIER, "eventId");
      if (!Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > MAX_DATE_MS - ttlMs) {
        throw new RangeError("nowMs must be a valid non-negative timestamp.");
      }

      const record = {
        providerId,
        eventId,
        consumedAt: new Date(nowMs),
        expiresAt: new Date(nowMs + ttlMs),
      };
      if (await insert(record)) return Object.freeze({ accepted: true, reason: null });

      // TTL cleanup is asynchronous in MongoDB. Remove an expired identity
      // explicitly before retrying; the unique index remains the concurrency
      // authority when two workers race to consume the same event.
      await collection.deleteOne({
        providerId,
        eventId,
        expiresAt: { $lte: new Date(nowMs) },
      });
      const accepted = await insert(record);
      return Object.freeze({
        accepted,
        reason: accepted ? null : "duplicate_event",
      });
    },
  });
}
