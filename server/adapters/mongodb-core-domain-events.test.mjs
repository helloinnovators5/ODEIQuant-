import { describe, expect, it, vi } from "vitest";
import { createMongoCoreDomainEventStore } from "./mongodb-core-domain-events.mjs";

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, eventId }) => [tenantId, workspaceId, eventId].join("|");
  return {
    records,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    insertOne: vi.fn(async (document) => {
      const key = keyOf(document);
      if (records.has(key)) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      records.set(key, structuredClone(document));
      return { acknowledged: true };
    }),
    findOne: vi.fn(async (scope) => records.get(keyOf(scope)) ?? null),
    find: vi.fn((scope) => ({
      sort: () => ({
        limit: (limit) => ({
          toArray: async () =>
            [...records.values()]
              .filter((row) => Object.entries(scope).every(([key, value]) => row[key] === value))
              .sort(
                (left, right) =>
                  left.occurredAt.localeCompare(right.occurredAt) ||
                  left.eventId.localeCompare(right.eventId),
              )
              .slice(0, limit),
        }),
      }),
    })),
  };
}

const event = Object.freeze({
  eventId: "00000000-0000-4000-8000-000000000001",
  type: "portfolio.position.updated",
  version: 1,
  aggregateType: "Portfolio",
  aggregateId: "00000000-0000-4000-8000-000000000002",
  tenantId: "00000000-0000-4000-8000-000000000003",
  workspaceId: "00000000-0000-4000-8000-000000000004",
  actorId: "00000000-0000-4000-8000-000000000005",
  membershipId: "00000000-0000-4000-8000-000000000006",
  correlationId: "00000000-0000-4000-8000-000000000007",
  occurredAt: "2026-12-10T00:00:00.000Z",
  payload: Object.freeze({ symbol: "SOL-USD", quantity: "2.5" }),
});

describe("MongoDB core domain event store", () => {
  it("creates unique tenant/workspace event and aggregate-history indexes", async () => {
    const collection = fakeCollection();
    await createMongoCoreDomainEventStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenCalledTimes(2);
    expect(collection.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, eventId: 1 },
      { unique: true, name: "uq_core_domain_event_scope_id" },
    );
  });

  it("appends immutable event envelopes and replays identical event IDs", async () => {
    const collection = fakeCollection();
    const store = createMongoCoreDomainEventStore({ collection });
    const created = await store.append(event);
    const replay = await store.append({ ...event, payload: { quantity: "2.5", symbol: "SOL-USD" } });
    expect(created.status).toBe("created");
    expect(replay.status).toBe("replay");
    expect(collection.records.size).toBe(1);
    expect(collection.records.values().next().value.eventDigest).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects reuse of an event ID with a different payload", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    await store.append(event);
    const result = await store.append({ ...event, payload: { symbol: "BTC-USD" } });
    expect(result.status).toBe("conflict");
  });

  it("scopes identical event IDs by tenant and workspace", async () => {
    const collection = fakeCollection();
    const store = createMongoCoreDomainEventStore({ collection });
    await store.append(event);
    const other = await store.append({
      ...event,
      tenantId: "00000000-0000-4000-8000-000000000008",
    });
    expect(other.status).toBe("created");
    expect(collection.records.size).toBe(2);
  });

  it("reads only events within the requested tenant, workspace and aggregate", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    await store.append(event);
    const rows = await store.listAggregateEvents({
      tenantId: event.tenantId,
      workspaceId: event.workspaceId,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].eventId).toBe(event.eventId);
    await expect(store.listAggregateEvents({ ...event, limit: 501 })).rejects.toThrow(/between one and 500/);
  });

  it("validates stored event digests and strips MongoDB-generated IDs from results", async () => {
    const collection = fakeCollection();
    const store = createMongoCoreDomainEventStore({ collection });
    await store.append(event);
    const key = [event.tenantId, event.workspaceId, event.eventId].join("|");
    const stored = collection.records.get(key);
    stored._id = { driverMetadata: "ignored" };
    collection.records.set(key, stored);
    const result = await store.getEvent({
      tenantId: event.tenantId,
      workspaceId: event.workspaceId,
      eventId: event.eventId,
    });
    expect(result.eventId).toBe(event.eventId);
    expect(result.eventDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(result).not.toHaveProperty("_id");

    stored.eventDigest = "0".repeat(64);
    collection.records.set(key, stored);
    await expect(
      store.getEvent({
        tenantId: event.tenantId,
        workspaceId: event.workspaceId,
        eventId: event.eventId,
      }),
    ).rejects.toThrow(/scope, schema or digest is invalid/);
  });

  it("rejects accessor-backed stored event records without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoCoreDomainEventStore({ collection });
    await store.append(event);
    const key = [event.tenantId, event.workspaceId, event.eventId].join("|");
    const stored = { ...collection.records.get(key) };
    let getterCalled = false;
    Object.defineProperty(stored, "actorId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return event.actorId;
      },
    });
    collection.findOne.mockResolvedValueOnce(stored);
    await expect(
      store.getEvent({
        tenantId: event.tenantId,
        workspaceId: event.workspaceId,
        eventId: event.eventId,
      }),
    ).rejects.toThrow(/enumerable data properties only/);
    expect(getterCalled).toBe(false);
  });

  it("validates every event returned by aggregate history queries", async () => {
    const collection = fakeCollection();
    const store = createMongoCoreDomainEventStore({ collection });
    await store.append(event);
    const key = [event.tenantId, event.workspaceId, event.eventId].join("|");
    collection.records.get(key).eventDigest = "f".repeat(64);
    await expect(
      store.listAggregateEvents({
        tenantId: event.tenantId,
        workspaceId: event.workspaceId,
        aggregateType: event.aggregateType,
        aggregateId: event.aggregateId,
      }),
    ).rejects.toThrow(/scope, schema or digest is invalid/);
  });

  it("rejects malformed identities and non-JSON payload values", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    await expect(store.append({ ...event, tenantId: "tenant-a" })).rejects.toThrow(/tenantId/);
    await expect(store.append({ ...event, payload: { amount: Number.NaN } })).rejects.toThrow(/finite/);
    await expect(store.append({ ...event, version: 0 })).rejects.toThrow(/version/);
  });

  it("rejects event-envelope accessors and unsupported fields without invoking getters", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    const getter = vi.fn(() => event.actorId);
    const unsafe = { ...event };
    Object.defineProperty(unsafe, "actorId", { enumerable: true, get: getter });
    await expect(store.append(unsafe)).rejects.toThrow(/data properties only/);
    expect(getter).not.toHaveBeenCalled();

    await expect(store.append({ ...event, unexpected: true })).rejects.toThrow(/unsupported property/);
    const symbolEvent = { ...event };
    symbolEvent[Symbol("hidden")] = "not JSON";
    await expect(store.append(symbolEvent)).rejects.toThrow(/symbol/);
  });

  it("rejects payload accessors without invoking them", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    const getter = vi.fn(() => "unexpected");
    const payload = {};
    Object.defineProperty(payload, "secret", { enumerable: true, get: getter });
    await expect(store.append({ ...event, payload })).rejects.toThrow(/data properties only/);
    expect(getter).not.toHaveBeenCalled();
  });

  it("rejects sparse and decorated payload arrays", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    const sparse = [];
    sparse.length = 1;
    await expect(store.append({ ...event, payload: { values: sparse } })).rejects.toThrow(/dense/);
    const decorated = ["value"];
    decorated.extra = "not JSON";
    await expect(store.append({ ...event, payload: { values: decorated } })).rejects.toThrow(/extra/);
  });

  it("rejects symbol and non-enumerable payload properties", async () => {
    const store = createMongoCoreDomainEventStore({ collection: fakeCollection() });
    const symbolPayload = { value: "safe" };
    symbolPayload[Symbol("hidden")] = "not JSON";
    await expect(store.append({ ...event, payload: symbolPayload })).rejects.toThrow(/symbol/);
    const hiddenPayload = { value: "safe" };
    Object.defineProperty(hiddenPayload, "hidden", { value: true, enumerable: false });
    await expect(store.append({ ...event, payload: hiddenPayload })).rejects.toThrow(/data properties only/);
  });

  it("does not hide unexpected persistence failures", async () => {
    const collection = fakeCollection();
    collection.insertOne.mockRejectedValue(new Error("database unavailable"));
    const store = createMongoCoreDomainEventStore({ collection });
    await expect(store.append(event)).rejects.toThrow("Core domain event persistence failed.");
  });
});
