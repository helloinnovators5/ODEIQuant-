import { describe, expect, it, vi } from "vitest";
import { createMongoExecutionIdempotencyStore } from "./mongodb-execution-idempotency.mjs";

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, accountId, idempotencyKey }) =>
    [tenantId, workspaceId, accountId, idempotencyKey].join("|");
  return {
    records,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    updateOne: vi.fn(async (scope, update) => {
      const key = keyOf(scope);
      if (records.has(key)) return { matchedCount: 1, upsertedCount: 0 };
      records.set(key, structuredClone(update.$setOnInsert));
      return { matchedCount: 0, upsertedCount: 1, upsertedId: key };
    }),
    findOne: vi.fn(async (scope) => records.get(keyOf(scope)) ?? null),
  };
}

const scope = {
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  accountId: "account-a",
  idempotencyKey: "request-001",
};

describe("MongoDB execution idempotency store", () => {
  it("requires the unique compound scope index", async () => {
    const collection = fakeCollection();
    const store = createMongoExecutionIdempotencyStore({ collection });
    await store.ensureIndexes();
    expect(collection.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, accountId: 1, idempotencyKey: 1 },
      { unique: true, name: "uq_execution_idempotency_account_scope_key" },
    );
  });

  it("creates once and returns replay for the same canonical intent", async () => {
    const collection = fakeCollection();
    const store = createMongoExecutionIdempotencyStore({ collection });
    const first = await store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } });
    const replay = await store.reserve({ ...scope, intent: { quantity: 3, side: "buy" } });
    expect(first.status).toBe("created");
    expect(replay.status).toBe("replay");
    expect(collection.records.size).toBe(1);
  });

  it("rejects a different intent using the same scoped key", async () => {
    const store = createMongoExecutionIdempotencyStore({ collection: fakeCollection() });
    await store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } });
    const result = await store.reserve({ ...scope, intent: { side: "sell", quantity: 3 } });
    expect(result.status).toBe("conflict");
  });

  it("rejects accessor-backed persisted reservations without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoExecutionIdempotencyStore({ collection });
    await store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } });
    const key = [scope.tenantId, scope.workspaceId, scope.accountId, scope.idempotencyKey].join("|");
    const stored = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(stored, "intentDigest", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return "a".repeat(64);
      },
    });
    collection.records.set(key, stored);
    await expect(store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } })).rejects.toThrow(
      /own data properties/,
    );
    expect(getterCalls).toBe(0);
  });

  it("recomputes persisted intent digests and rejects payload or scope tampering", async () => {
    const collection = fakeCollection();
    const store = createMongoExecutionIdempotencyStore({ collection });
    await store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } });
    const key = [scope.tenantId, scope.workspaceId, scope.accountId, scope.idempotencyKey].join("|");
    const stored = collection.records.get(key);
    stored.intent.quantity = 99;
    collection.records.set(key, stored);
    await expect(store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } })).rejects.toThrow(
      /scope or intent digest/,
    );

    const mismatched = { ...stored, intent: { side: "buy", quantity: 3 }, intentDigest: "f".repeat(64) };
    collection.records.set(key, mismatched);
    await expect(store.reserve({ ...scope, intent: { side: "buy", quantity: 3 } })).rejects.toThrow(
      /scope or intent digest/,
    );
  });

  it("rejects values that cannot be represented as canonical JSON", async () => {
    const store = createMongoExecutionIdempotencyStore({ collection: fakeCollection() });
    await expect(store.reserve({ ...scope, intent: { quantity: Number.NaN } })).rejects.toThrow(/finite/);
    await expect(store.reserve({ ...scope, intent: { createdAt: new Date() } })).rejects.toThrow(
      /plain JSON/,
    );
    const unsafe = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}');
    await expect(store.reserve({ ...scope, intent: unsafe })).rejects.toThrow(/forbidden/);
    const sparse = [];
    sparse.length = 1;
    await expect(store.reserve({ ...scope, intent: { values: sparse } })).rejects.toThrow();
  });

  it("rejects accessor properties without executing them", async () => {
    const store = createMongoExecutionIdempotencyStore({ collection: fakeCollection() });
    const getter = vi.fn(() => "unexpected");
    const intent = {};
    Object.defineProperty(intent, "quantity", { enumerable: true, get: getter });
    await expect(store.reserve({ ...scope, intent })).rejects.toThrow(/data properties only/);
    expect(getter).not.toHaveBeenCalled();
  });

  it("rejects decorated arrays and array accessors", async () => {
    const store = createMongoExecutionIdempotencyStore({ collection: fakeCollection() });
    const decorated = [1];
    decorated.extra = "not JSON";
    await expect(store.reserve({ ...scope, intent: { values: decorated } })).rejects.toThrow(/extra/);
    const accessor = [];
    Object.defineProperty(accessor, "0", { enumerable: true, get: () => 1 });
    accessor.length = 1;
    await expect(store.reserve({ ...scope, intent: { values: accessor } })).rejects.toThrow(/accessors/);
  });

  it("rejects excessive intent nesting before reserving an idempotency key", async () => {
    const store = createMongoExecutionIdempotencyStore({ collection: fakeCollection() });
    let nested = "value";
    for (let depth = 0; depth < 34; depth += 1) nested = { child: nested };
    await expect(store.reserve({ ...scope, intent: { nested } })).rejects.toThrow(/32 levels/);
  });

  it("isolates keys by tenant, workspace and account", async () => {
    const collection = fakeCollection();
    const store = createMongoExecutionIdempotencyStore({ collection });
    await store.reserve({ ...scope, intent: { side: "buy" } });
    const otherTenant = await store.reserve({
      ...scope,
      tenantId: "tenant-b",
      intent: { side: "sell" },
    });
    expect(otherTenant.status).toBe("created");
    const otherAccount = await store.reserve({ ...scope, accountId: "account-b", intent: { side: "sell" } });
    expect(otherAccount.status).toBe("created");
    expect(collection.records.size).toBe(3);
  });

  it("does not swallow database errors", async () => {
    const collection = fakeCollection();
    collection.updateOne.mockRejectedValue(new Error("database unavailable"));
    const store = createMongoExecutionIdempotencyStore({ collection });
    await expect(store.reserve({ ...scope, intent: { side: "buy" } })).rejects.toThrow(
      "database unavailable",
    );
  });
});
