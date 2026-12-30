import { describe, expect, it, vi } from "vitest";
import { createMongoWorkerLeaseStore } from "./mongodb-worker-leases.mjs";

function makeCollection() {
  const records = new Map();
  return {
    records,
    createIndex: vi.fn(async () => "created"),
    async findOneAndUpdate(filter, update, options = {}) {
      const existing = records.get(filter.leaseKey);
      const now = filter.$or?.[0]?.leaseExpiresAt?.$lte;
      const owner = filter.$or?.[1]?.leaseOwner;
      const eligible = filter.$or
        ? existing &&
          existing.fence < filter.fence.$lt &&
          (existing.leaseExpiresAt <= now || existing.leaseOwner === owner)
        : existing &&
          existing.leaseOwner === filter.leaseOwner &&
          existing.fence === filter.fence &&
          existing.leaseExpiresAt > filter.leaseExpiresAt.$gt;
      if (existing && !eligible) {
        if (options.upsert) {
          const error = new Error("duplicate lease key");
          error.code = 11000;
          throw error;
        }
        return { value: null };
      }
      if (!existing && !options.upsert) return { value: null };
      const record = existing ? structuredClone(existing) : { leaseKey: filter.leaseKey };
      Object.assign(record, update.$setOnInsert ?? {}, update.$set ?? {});
      if (update.$inc?.fence) record.fence = (record.fence ?? 0) + update.$inc.fence;
      records.set(filter.leaseKey, record);
      return { value: structuredClone(record) };
    },
    async updateOne(filter, update) {
      const record = records.get(filter.leaseKey);
      if (
        !record ||
        record.leaseOwner !== filter.leaseOwner ||
        record.fence !== filter.fence ||
        !(record.leaseExpiresAt > filter.leaseExpiresAt.$gt)
      ) {
        return { matchedCount: 0 };
      }
      Object.assign(record, update.$set);
      return { matchedCount: 1 };
    },
  };
}

const leaseKey =
  "settlement-ledger:00000000-0000-4000-8000-000000000001:00000000-0000-4000-8000-000000000002";

describe("MongoDB distributed worker leases", () => {
  it("creates a unique lease key index and expiry lookup index", async () => {
    const db = makeCollection();
    await createMongoWorkerLeaseStore({ collection: db }).ensureIndexes();
    expect(db.createIndex).toHaveBeenCalledTimes(2);
    expect(db.createIndex).toHaveBeenCalledWith(
      { leaseKey: 1 },
      { unique: true, name: "uq_worker_lease_key" },
    );
  });

  it("allows only one owner and supports lease renewal and release", async () => {
    const db = makeCollection();
    const store = createMongoWorkerLeaseStore({ collection: db });
    const first = await store.acquire({ leaseKey, ownerId: "worker-a", nowMs: 10_000 });
    expect(first).toMatchObject({ status: "acquired", lease: { ownerId: "worker-a", fence: 1 } });
    await expect(store.acquire({ leaseKey, ownerId: "worker-b", nowMs: 10_001 })).resolves.toEqual({
      status: "busy",
      lease: null,
    });
    const renewed = await store.renew({ lease: first.lease, nowMs: 20_000 });
    expect(renewed).toMatchObject({ status: "renewed", lease: first.lease });
    await expect(store.release({ lease: first.lease, nowMs: 20_001 })).resolves.toEqual({
      status: "released",
    });
    await expect(store.acquire({ leaseKey, ownerId: "worker-b", nowMs: 20_002 })).resolves.toMatchObject({
      status: "acquired",
      lease: { ownerId: "worker-b", fence: 2 },
    });
  });

  it("rejects stale fencing tokens after an expired lease is taken over", async () => {
    const db = makeCollection();
    const store = createMongoWorkerLeaseStore({ collection: db, defaultLeaseMs: 1_000 });
    const first = await store.acquire({ leaseKey, ownerId: "worker-a", nowMs: 10_000 });
    const second = await store.acquire({ leaseKey, ownerId: "worker-b", nowMs: 11_001 });
    expect(second).toMatchObject({ status: "acquired", lease: { ownerId: "worker-b", fence: 2 } });
    await expect(store.renew({ lease: first.lease, nowMs: 11_002 })).resolves.toEqual({
      status: "lease_lost",
      lease: null,
    });
    await expect(store.release({ lease: first.lease, nowMs: 11_002 })).resolves.toEqual({
      status: "lease_lost",
    });
  });

  it("uses intrinsic Date validation for persisted lease expiries during acquire and renewal", async () => {
    const db = makeCollection();
    const originalFindOneAndUpdate = db.findOneAndUpdate.bind(db);
    let getterCalls = 0;
    db.findOneAndUpdate = async (...args) => {
      const result = await originalFindOneAndUpdate(...args);
      if (result?.value?.leaseExpiresAt instanceof Date) {
        Object.defineProperty(result.value.leaseExpiresAt, "getTime", {
          configurable: true,
          get() {
            getterCalls += 1;
            throw new Error("must not execute");
          },
        });
      }
      return result;
    };
    const store = createMongoWorkerLeaseStore({ collection: db });
    const acquired = await store.acquire({ leaseKey, ownerId: "worker-a", nowMs: 10_000 });
    expect(acquired.status).toBe("acquired");
    expect(acquired.leaseExpiresAt).toEqual(new Date(130_000));

    const renewed = await store.renew({ lease: acquired.lease, nowMs: 20_000 });
    expect(renewed.status).toBe("renewed");
    expect(renewed.leaseExpiresAt).toEqual(new Date(140_000));
    expect(getterCalls).toBe(0);
  });

  it("validates hostile inputs and refuses invalid durations without executing getters", async () => {
    const store = createMongoWorkerLeaseStore({ collection: makeCollection() });
    let getterCalled = false;
    const unsafe = {};
    Object.defineProperty(unsafe, "ownerId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "worker-a";
      },
    });
    await expect(store.acquire(unsafe)).rejects.toThrow(/accessor/);
    await expect(store.acquire({ leaseKey, ownerId: "worker-a", leaseMs: 999 })).rejects.toThrow(/leaseMs/);
    await expect(store.acquire({ leaseKey, ownerId: "worker-a", nowMs: Number.NaN })).rejects.toThrow(
      /timestamp/,
    );
    expect(getterCalled).toBe(false);
  });
});
