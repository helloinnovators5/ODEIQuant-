import { describe, expect, it, vi } from "vitest";
import { createMongoWebhookInbox } from "./mongodb-webhook-inbox.mjs";

function collection() {
  const records = new Map();
  const key = ({ providerId, eventId }) => `${providerId}:${eventId}`;
  return {
    records,
    createIndex: vi.fn(async () => "created"),
    async insertOne(record) {
      if (records.has(key(record))) {
        const error = new Error("duplicate");
        error.code = 11000;
        throw error;
      }
      records.set(key(record), structuredClone(record));
    },
    findOne: vi.fn(async (filter) => {
      const record = records.get(key(filter));
      if (filter.leaseUntil?.$gt && record?.leaseUntil <= filter.leaseUntil.$gt) return null;
      return record ?? null;
    }),
    async findOneAndUpdate(filter, update) {
      if (filter.status === "processing" && filter.attempts?.$gte !== undefined) {
        const record = [...records.values()].find(
          (item) =>
            item.status === "processing" &&
            item.attempts >= filter.attempts.$gte &&
            item.leaseUntil <= filter.leaseUntil.$lte,
        );
        if (!record) return { value: null };
        Object.assign(record, update.$set);
        for (const field of Object.keys(update.$unset ?? {})) delete record[field];
        return { value: structuredClone(record) };
      }
      const record = [...records.values()].find((item) => {
        const pending = item.status === "pending" && item.availableAt <= filter.$or[0].availableAt.$lte;
        const expired = item.status === "processing" && item.leaseUntil <= filter.$or[1].leaseUntil.$lte;
        return item.attempts < filter.attempts.$lt && (pending || expired);
      });
      if (!record) return { value: null };
      Object.assign(record, update.$set);
      record.attempts += update.$inc.attempts;
      return { value: structuredClone(record) };
    },
    async updateOne(filter, update) {
      const record = records.get(key(filter));
      if (
        !record ||
        record.status !== filter.status ||
        record.leaseOwner !== filter.leaseOwner ||
        record.leaseId !== filter.leaseId ||
        (filter.leaseUntil?.$gt && record.leaseUntil <= filter.leaseUntil.$gt)
      ) {
        return { matchedCount: 0 };
      }
      Object.assign(record, update.$set);
      for (const field of Object.keys(update.$unset ?? {})) delete record[field];
      return { matchedCount: 1 };
    },
    find: vi.fn((filter) => ({
      sort: () => ({
        limit: (limit) => ({
          toArray: async () =>
            [...records.values()].filter((item) => item.status === filter.status).slice(0, limit),
        }),
      }),
    })),
  };
}

const event = { providerId: "telegram", eventId: "update-42", payload: { update_id: 42 } };

describe("MongoDB durable webhook inbox", () => {
  it("creates unique identity, claim and dead-letter indexes", async () => {
    const db = collection();
    await createMongoWebhookInbox({ collection: db }).ensureIndexes();
    expect(db.createIndex).toHaveBeenCalledTimes(3);
    expect(db.createIndex).toHaveBeenCalledWith(
      { providerId: 1, eventId: 1 },
      { unique: true, name: "uq_webhook_inbox_provider_event" },
    );
  });

  it("deduplicates identical events and flags event identity payload conflicts", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection() });
    await expect(inbox.enqueue(event)).resolves.toEqual({ status: "queued" });
    await expect(inbox.enqueue(event)).resolves.toEqual({ status: "replay" });
    await expect(inbox.enqueue({ ...event, payload: { update_id: 99 } })).resolves.toEqual({
      status: "conflict",
    });
  });

  it("accepts dense non-empty JSON arrays and preserves nested array values", async () => {
    const db = collection();
    const inbox = createMongoWebhookInbox({ collection: db });
    const payload = {
      events: ["created", "updated"],
      nested: [{ id: 1 }, { id: 2 }],
      matrix: [
        [1, 2],
        [3, 4],
      ],
    };

    await expect(inbox.enqueue({ ...event, payload })).resolves.toEqual({ status: "queued" });
    expect(db.records.get("telegram:update-42").payload).toEqual(payload);
  });

  it("rejects accessor-backed and non-JSON payload values without invoking user code", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection() });
    let getterCalled = false;
    const accessorPayload = { id: 1 };
    Object.defineProperty(accessorPayload, "private", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "must-not-run";
      },
    });
    await expect(inbox.enqueue({ ...event, payload: accessorPayload })).rejects.toThrow(
      /own data properties/,
    );
    expect(getterCalled).toBe(false);

    let toJsonCalled = false;
    const customPayload = {
      id: 2,
      toJSON() {
        toJsonCalled = true;
        return { id: 2 };
      },
    };
    await expect(inbox.enqueue({ ...event, payload: customPayload })).rejects.toThrow(/JSON data values/);
    expect(toJsonCalled).toBe(false);
    await expect(inbox.enqueue({ ...event, payload: { value: Number.NaN } })).rejects.toThrow(/finite/);
    await expect(inbox.enqueue({ ...event, payload: { value: new Date() } })).rejects.toThrow(/plain JSON/);

    const sparse = [];
    sparse.length = 1;
    await expect(inbox.enqueue({ ...event, payload: { values: sparse } })).rejects.toThrow(/sparse/);
  });

  it("claims once, requires the lease owner to acknowledge, then marks delivered", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection() });
    await inbox.enqueue({ ...event, nowMs: 10_000 });
    const claim = await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 10_001 });
    expect(claim).toMatchObject({ status: "processing", attempts: 1, leaseOwner: "worker-a" });
    await expect(
      inbox.acknowledge({ ...event, workerId: "worker-b", leaseId: "lease-a", nowMs: 10_002 }),
    ).resolves.toEqual({
      status: "lease_lost",
    });
    await expect(
      inbox.acknowledge({ ...event, workerId: "worker-a", leaseId: "lease-a", nowMs: 10_002 }),
    ).resolves.toEqual({
      status: "delivered",
    });
  });

  it("rejects acknowledgement and retry after the worker lease expires", async () => {
    const db = collection();
    const inbox = createMongoWebhookInbox({ collection: db, leaseMs: 1_000 });
    await inbox.enqueue({ ...event, nowMs: 50_000 });
    await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 50_001 });

    await expect(
      inbox.acknowledge({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 51_001,
      }),
    ).resolves.toEqual({ status: "lease_lost" });
    await expect(
      inbox.retry({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 51_001,
      }),
    ).resolves.toEqual({ status: "lease_lost" });
    expect(db.records.get("telegram:update-42").status).toBe("processing");
  });

  it("renews only the current unexpired lease owner", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection(), leaseMs: 2_000 });
    await inbox.enqueue({ ...event, nowMs: 40_000 });
    await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 40_001 });
    await expect(
      inbox.renewLease({ ...event, workerId: "worker-a", leaseId: "lease-a", nowMs: 40_500 }),
    ).resolves.toEqual({ status: "renewed" });
    await expect(
      inbox.renewLease({ ...event, workerId: "worker-b", leaseId: "lease-a", nowMs: 40_600 }),
    ).resolves.toEqual({ status: "lease_lost" });
    await expect(
      inbox.renewLease({ ...event, workerId: "worker-a", leaseId: "lease-a", nowMs: 42_502 }),
    ).resolves.toEqual({ status: "lease_lost" });
  });

  it("reclaims expired leases and schedules bounded retry", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection(), leaseMs: 1_000, baseRetryMs: 100 });
    await inbox.enqueue({ ...event, nowMs: 10_000 });
    await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 10_001 });
    const reclaimed = await inbox.claim({ workerId: "worker-b", leaseId: "lease-b", nowMs: 11_002 });
    expect(reclaimed).toMatchObject({ attempts: 2, leaseOwner: "worker-b" });
    await expect(
      inbox.retry({
        ...event,
        workerId: "worker-b",
        leaseId: "lease-b",
        nowMs: 11_003,
        errorCode: "provider_timeout",
      }),
    ).resolves.toMatchObject({ status: "pending", availableAt: new Date(11_203) });
  });

  it("moves exhausted deliveries to an inspectable dead-letter state", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection(), maxAttempts: 1 });
    await inbox.enqueue({ ...event, nowMs: 20_000 });
    await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 20_001 });
    await expect(
      inbox.retry({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 20_002,
      }),
    ).resolves.toMatchObject({ status: "dead_letter" });
    await expect(inbox.listDeadLetters()).resolves.toHaveLength(1);
  });

  it("bounds expired exhausted-record cleanup per claim to avoid unbounded polling work", async () => {
    const db = collection();
    const originalFindOneAndUpdate = db.findOneAndUpdate.bind(db);
    db.findOneAndUpdate = vi.fn(originalFindOneAndUpdate);
    for (let index = 0; index < 101; index += 1) {
      const eventId = `expired-${index}`;
      db.records.set(`provider-a:${eventId}`, {
        providerId: "provider-a",
        eventId,
        status: "processing",
        attempts: 1,
        availableAt: new Date(0),
        leaseUntil: new Date(1),
        createdAt: new Date(0),
        updatedAt: new Date(0),
        leaseId: "lease-a",
        leaseOwner: "worker-a",
      });
    }
    const inbox = createMongoWebhookInbox({ collection: db, maxAttempts: 1, leaseMs: 1_000 });

    await expect(
      inbox.claim({ workerId: "worker-b", leaseId: "lease-b", nowMs: 10_000 }),
    ).resolves.toBeNull();

    const records = [...db.records.values()];
    expect(records.filter((record) => record.status === "dead_letter")).toHaveLength(100);
    expect(records.filter((record) => record.status === "processing")).toHaveLength(1);
    expect(db.findOneAndUpdate).toHaveBeenCalledTimes(101);
  });

  it("dead-letters an expired lease after the final attempt instead of stranding it in processing", async () => {
    const db = collection();
    const inbox = createMongoWebhookInbox({ collection: db, maxAttempts: 1, leaseMs: 1_000 });
    await inbox.enqueue({ ...event, nowMs: 30_000 });
    await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 30_001 });

    // Simulate a process crash: no retry/acknowledge call is made by worker-a.
    await expect(
      inbox.claim({ workerId: "worker-b", leaseId: "lease-b", nowMs: 31_002 }),
    ).resolves.toBeNull();
    await expect(inbox.listDeadLetters()).resolves.toMatchObject([
      {
        status: "dead_letter",
        attempts: 1,
        lastErrorCode: "worker_lease_expired",
      },
    ]);
  });

  it("validates identifiers, payload bounds and limits", async () => {
    const inbox = createMongoWebhookInbox({ collection: collection() });
    await expect(inbox.enqueue({ ...event, providerId: "bad provider" })).rejects.toThrow(/providerId/);
    await expect(inbox.enqueue({ ...event, payload: [] })).rejects.toThrow(/JSON object/);
    await expect(inbox.enqueue({ ...event, nowMs: Number.NaN })).rejects.toThrow(/timestamp range/);
    await expect(
      inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: Number.NaN }),
    ).rejects.toThrow(/timestamp range/);
    await expect(
      inbox.acknowledge({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: Number.NaN,
      }),
    ).rejects.toThrow(/timestamp range/);
    await expect(
      inbox.retry({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: Number.NaN,
      }),
    ).rejects.toThrow(/timestamp range/);
    await expect(
      inbox.claim({
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 8_640_000_000_000_000,
      }),
    ).rejects.toThrow(/timestamp range/);
    await expect(inbox.listDeadLetters({ limit: 501 })).rejects.toThrow(/between 1 and 500/);
  });
});
