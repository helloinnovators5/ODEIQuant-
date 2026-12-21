import { describe, expect, it, vi } from "vitest";
import { createMongoWebhookReplayGuard } from "./mongodb-webhook-replay.mjs";

function createCollection() {
  const records = new Map();
  return {
    records,
    createIndex: vi.fn(async () => "index-created"),
    async insertOne(record) {
      const key = `${record.providerId}:${record.eventId}`;
      if (records.has(key)) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      records.set(key, record);
      return { acknowledged: true };
    },
    async deleteOne(filter) {
      const key = `${filter.providerId}:${filter.eventId}`;
      const record = records.get(key);
      if (record && record.expiresAt <= filter.expiresAt.$lte) {
        records.delete(key);
        return { deletedCount: 1 };
      }
      return { deletedCount: 0 };
    },
  };
}

describe("OQ-22 durable MongoDB webhook replay guard", () => {
  it("creates a unique provider/event index and an expiry index", async () => {
    const collection = createCollection();
    const guard = createMongoWebhookReplayGuard({ collection });

    await guard.ensureIndexes();

    expect(collection.createIndex).toHaveBeenNthCalledWith(
      1,
      { providerId: 1, eventId: 1 },
      { unique: true, name: "uniq_webhook_provider_event" },
    );
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      2,
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: "ttl_webhook_replay_expiry" },
    );
  });

  it("accepts one event and rejects a duplicate across guard instances", async () => {
    const collection = createCollection();
    const first = createMongoWebhookReplayGuard({ collection });
    const second = createMongoWebhookReplayGuard({ collection });

    await expect(
      first.consume({ providerId: "provider-a", eventId: "event-1", nowMs: 10_000 }),
    ).resolves.toEqual({
      accepted: true,
      reason: null,
    });
    await expect(
      second.consume({ providerId: "provider-a", eventId: "event-1", nowMs: 11_000 }),
    ).resolves.toEqual({
      accepted: false,
      reason: "duplicate_event",
    });
  });

  it("allows a new event after its previous replay identity expires", async () => {
    const collection = createCollection();
    const guard = createMongoWebhookReplayGuard({ collection, ttlMs: 1_000 });

    await guard.consume({ providerId: "provider-a", eventId: "event-1", nowMs: 10_000 });
    await expect(
      guard.consume({ providerId: "provider-a", eventId: "event-1", nowMs: 11_001 }),
    ).resolves.toEqual({
      accepted: true,
      reason: null,
    });
  });

  it("fails closed when the database is unavailable", async () => {
    const collection = createCollection();
    collection.insertOne = vi.fn(async () => {
      throw new Error("database unavailable");
    });
    const guard = createMongoWebhookReplayGuard({ collection });

    await expect(
      guard.consume({ providerId: "provider-a", eventId: "event-1", nowMs: 10_000 }),
    ).rejects.toThrow("database unavailable");
  });

  it("validates identifiers, timestamps and storage dependencies", async () => {
    expect(() => createMongoWebhookReplayGuard()).toThrow(/MongoDB collection/);
    const guard = createMongoWebhookReplayGuard({ collection: createCollection() });

    await expect(guard.consume({ providerId: "bad provider", eventId: "event-1", nowMs: 1 })).rejects.toThrow(
      /providerId/,
    );
    await expect(guard.consume({ providerId: "provider-a", eventId: "event-1", nowMs: -1 })).rejects.toThrow(
      /timestamp/,
    );
  });
});
