import { describe, expect, it, vi } from "vitest";
import { createMongoDeveloperQuotaStore } from "./mongodb-developer-quota.mjs";

function quotaDocument({ used = 1, windowStartMs = 1_000 } = {}) {
  return {
    _id: JSON.stringify(["tenant-a", "key-a", 10_000]),
    tenantId: "tenant-a",
    keyId: "key-a",
    limit: 3,
    windowDurationMs: 10_000,
    used,
    windowStartMs,
    lastRequestAllowed: true,
    updatedAtMs: 1_000,
  };
}

describe("MongoDB developer quota store", () => {
  it("uses a single atomic update pipeline and returns a bounded quota decision", async () => {
    const document = quotaDocument();
    const findOneAndUpdate = vi.fn(async () => document);
    const store = createMongoDeveloperQuotaStore({
      collection: { findOneAndUpdate },
    });

    await expect(
      store.consume({
        tenantId: "tenant-a",
        keyId: "key-a",
        limit: 3,
        windowDurationMs: 10_000,
        nowMs: 1_000,
      }),
    ).resolves.toEqual({
      allowed: true,
      used: 1,
      limit: 3,
      remaining: 2,
      windowStartMs: 1_000,
      resetAtMs: 11_000,
      retryAfterMs: 0,
    });
    expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
    const [filter, pipeline, options] = findOneAndUpdate.mock.calls[0];
    expect(filter._id).toBe(JSON.stringify(["tenant-a", "key-a", 10_000]));
    expect(pipeline).toHaveLength(1);
    expect(pipeline[0].$set.used.$cond[2].$cond[0].$lt).toEqual(["$used", 3]);
    expect(pipeline[0].$set.lastRequestAllowed.$cond[2].$lt).toEqual(["$used", 3]);
    expect(options).toEqual({ upsert: true, returnDocument: "after" });
  });

  it("admits the request consuming the final slot with zero remaining and no retry delay", async () => {
    const store = createMongoDeveloperQuotaStore({
      collection: {
        findOneAndUpdate: vi.fn(async () => quotaDocument({ used: 3 })),
      },
    });

    await expect(
      store.consume({
        tenantId: "tenant-a",
        keyId: "key-a",
        limit: 3,
        windowDurationMs: 10_000,
        nowMs: 1_000,
      }),
    ).resolves.toMatchObject({
      allowed: true,
      used: 3,
      limit: 3,
      remaining: 0,
      retryAfterMs: 0,
    });
  });

  it("distinguishes the request that consumes the final slot from later denied requests", async () => {
    const store = createMongoDeveloperQuotaStore({
      collection: {
        findOneAndUpdate: vi.fn(async () => ({
          ...quotaDocument({ used: 3 }),
          lastRequestAllowed: false,
        })),
      },
    });
    await expect(
      store.consume({
        tenantId: "tenant-a",
        keyId: "key-a",
        limit: 3,
        windowDurationMs: 10_000,
        nowMs: 1_000,
      }),
    ).resolves.toMatchObject({ allowed: false, used: 3, remaining: 0 });
  });

  it("fails closed when a reduced entitlement is below usage already consumed in the active window", async () => {
    const store = createMongoDeveloperQuotaStore({
      collection: {
        findOneAndUpdate: vi.fn(async () => ({
          ...quotaDocument({ used: 5 }),
          lastRequestAllowed: false,
        })),
      },
    });

    await expect(
      store.consume({
        tenantId: "tenant-a",
        keyId: "key-a",
        limit: 3,
        windowDurationMs: 10_000,
        nowMs: 1_000,
      }),
    ).resolves.toMatchObject({ allowed: false, used: 5, limit: 3, remaining: 0 });
  });

  it("preserves usage when an entitlement changes the limit within the same window", async () => {
    const findOneAndUpdate = vi.fn(async () => quotaDocument({ used: 2 }));
    const store = createMongoDeveloperQuotaStore({
      collection: { findOneAndUpdate },
    });

    const result = await store.consume({
      tenantId: "tenant-a",
      keyId: "key-a",
      limit: 5,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    });

    expect(result).toMatchObject({ allowed: true, used: 2, limit: 5, remaining: 3 });
    expect(findOneAndUpdate.mock.calls[0][0]._id).toBe(JSON.stringify(["tenant-a", "key-a", 10_000]));
  });

  it("retries a concurrent first-write duplicate-key race without another upsert", async () => {
    const findOneAndUpdate = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error("duplicate key"), { code: 11000 }))
      .mockResolvedValueOnce(quotaDocument({ used: 2 }));
    const store = createMongoDeveloperQuotaStore({
      collection: { findOneAndUpdate },
    });

    const result = await store.consume({
      tenantId: "tenant-a",
      keyId: "key-a",
      limit: 3,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    });
    expect(result).toMatchObject({ allowed: true, used: 2, remaining: 1 });
    expect(findOneAndUpdate).toHaveBeenCalledTimes(2);
    expect(findOneAndUpdate.mock.calls[0][2]).toEqual({
      upsert: true,
      returnDocument: "after",
    });
    expect(findOneAndUpdate.mock.calls[1][2]).toEqual({
      upsert: false,
      returnDocument: "after",
    });
  });

  it("fails closed when the durable counter is missing or malformed", async () => {
    const store = createMongoDeveloperQuotaStore({
      collection: { findOneAndUpdate: vi.fn(async () => null) },
    });
    await expect(
      store.consume({
        tenantId: "tenant-a",
        keyId: "key-a",
        limit: 3,
        windowDurationMs: 10_000,
        nowMs: 1_000,
      }),
    ).rejects.toThrow(/did not return/);
  });

  it("rejects malformed, inherited and accessor-backed options without invoking getters", async () => {
    const store = createMongoDeveloperQuotaStore({
      collection: { findOneAndUpdate: vi.fn() },
    });
    let getterCalled = false;
    const accessor = {
      tenantId: "tenant-a",
      keyId: "key-a",
      limit: 3,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    };
    Object.defineProperty(accessor, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "tenant-a";
      },
    });
    await expect(store.consume(accessor)).rejects.toThrow(/data properties/);
    expect(getterCalled).toBe(false);
    await expect(
      store.consume(
        Object.assign(Object.create({ tenantId: "tenant-a" }), {
          keyId: "key-a",
          limit: 3,
          windowDurationMs: 10_000,
          nowMs: 1_000,
        }),
      ),
    ).rejects.toThrow(/plain data record/);
    await expect(
      store.consume({
        tenantId: "tenant-a",
        keyId: "key-a",
        limit: 3,
        windowDurationMs: 10_000,
        nowMs: 1_000,
        extra: true,
      }),
    ).rejects.toThrow(/unsupported field/);
  });

  it("rejects unsafe limits, windows and timestamps", async () => {
    const store = createMongoDeveloperQuotaStore({
      collection: { findOneAndUpdate: vi.fn() },
    });
    const base = {
      tenantId: "tenant-a",
      keyId: "key-a",
      limit: 3,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    };
    await expect(store.consume({ ...base, tenantId: " " })).rejects.toThrow(/bounded identifier/);
    await expect(store.consume({ ...base, tenantId: " tenant-a" })).rejects.toThrow(/bounded identifier/);
    await expect(store.consume({ ...base, keyId: "key-a " })).rejects.toThrow(/bounded identifier/);
    await expect(store.consume({ ...base, limit: 0 })).rejects.toThrow(/limit/);
    await expect(store.consume({ ...base, windowDurationMs: 999 })).rejects.toThrow(/windowDurationMs/);
    await expect(store.consume({ ...base, nowMs: -1 })).rejects.toThrow(/nowMs/);
    await expect(
      store.consume({
        ...base,
        nowMs: Number.MAX_SAFE_INTEGER,
        windowDurationMs: 10_000,
      }),
    ).rejects.toThrow(/safe timestamp/);
  });
});
