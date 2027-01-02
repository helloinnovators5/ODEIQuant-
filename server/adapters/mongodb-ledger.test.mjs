import { describe, expect, it, vi } from "vitest";
import { createMongoLedgerStore } from "./mongodb-ledger.mjs";

const ids = {
  tenantId: "00000000-0000-4000-8000-000000000401",
  workspaceId: "00000000-0000-4000-8000-000000000402",
};
const entry = {
  entryId: "je-2026-12-21-001",
  postedAt: "2026-12-21T09:00:00.000Z",
  reason: "client cash deposit",
  postings: [
    { account: "assets:cash", amountMinor: 100_000 },
    { account: "liabilities:client", amountMinor: -100_000 },
  ],
};

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, entryId }) => [tenantId, workspaceId, entryId].join("|");
  return {
    records,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    updateMany: vi.fn(async (filter, update) => ({ filter, update, modifiedCount: 0 })),
    insertOne: vi.fn(async (document) => {
      const key = keyOf(document);
      if (
        records.has(key) ||
        (document.reversal === true &&
          [...records.values()].some(
            (record) =>
              record.tenantId === document.tenantId &&
              record.workspaceId === document.workspaceId &&
              record.reversal === true &&
              record.reversesEntryId === document.reversesEntryId,
          ))
      ) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      records.set(key, structuredClone(document));
      return { acknowledged: true };
    }),
    findOne: vi.fn(async (scope) => {
      if (scope.reversesEntryId !== undefined) {
        return (
          [...records.values()].find(
            (record) =>
              record.tenantId === scope.tenantId &&
              record.workspaceId === scope.workspaceId &&
              record.reversal === true &&
              record.reversesEntryId === scope.reversesEntryId,
          ) ?? null
        );
      }
      return records.get(keyOf(scope)) ?? null;
    }),
    find: vi.fn((scope) => {
      let limit = Number.MAX_SAFE_INTEGER;
      let sortSpec = null;
      const cursor = {
        sort: (value) => {
          sortSpec = value;
          return cursor;
        },
        limit: (value) => {
          limit = value;
          return cursor;
        },
        toArray: async () => {
          let matches = [...records.values()].filter(
            (record) =>
              record.tenantId === scope.tenantId &&
              record.workspaceId === scope.workspaceId &&
              (scope.entryId === undefined ||
                (typeof scope.entryId === "object"
                  ? scope.entryId.$in.includes(record.entryId)
                  : record.entryId === scope.entryId)),
          );
          if (sortSpec) {
            matches = matches.sort(
              (left, right) =>
                left.postedAt.localeCompare(right.postedAt) || left.entryId.localeCompare(right.entryId),
            );
          }
          return matches.slice(0, limit);
        },
      };
      return cursor;
    }),
  };
}

describe("MongoDB append-only quant ledger", () => {
  it("creates scoped uniqueness and chronological listing indexes", async () => {
    const collection = fakeCollection();
    await createMongoLedgerStore({ collection }).ensureIndexes();
    expect(collection.updateMany).toHaveBeenCalledWith({ "entry.reversal": true, reversal: { $ne: true } }, [
      {
        $set: {
          reversal: true,
          reversesEntryId: "$entry.reversesEntryId",
        },
      },
    ]);
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      1,
      { tenantId: 1, workspaceId: 1, entryId: 1 },
      { unique: true, name: "uq_ledger_entry_scope_id" },
    );
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      2,
      { tenantId: 1, workspaceId: 1, postedAt: 1, entryId: 1 },
      { name: "ix_ledger_scope_posted_entry" },
    );
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      3,
      { tenantId: 1, workspaceId: 1, reversesEntryId: 1 },
      {
        unique: true,
        name: "uq_ledger_single_reversal_per_entry",
        partialFilterExpression: { reversal: true },
      },
    );
  });

  it("persists balanced entries and distinguishes identical retries from conflicting IDs", async () => {
    const store = createMongoLedgerStore({ collection: fakeCollection() });
    expect((await store.create({ ...ids, entry })).status).toBe("created");
    expect((await store.create({ ...ids, entry })).status).toBe("replay");
    expect((await store.create({ ...ids, entry: { ...entry, reason: "different reason" } })).status).toBe(
      "conflict",
    );
    expect((await store.get({ ...ids, entryId: entry.entryId })).postings).toEqual(entry.postings);
  });

  it("rejects unbalanced and unsafe entries before persistence", async () => {
    const collection = fakeCollection();
    const store = createMongoLedgerStore({ collection });
    await expect(
      store.create({
        ...ids,
        entry: {
          ...entry,
          postings: [
            { account: "assets:cash", amountMinor: 100_000 },
            { account: "liabilities:client", amountMinor: -99_999 },
          ],
        },
      }),
    ).rejects.toThrow(/does not balance/);
    expect(collection.insertOne).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed persisted ledger documents without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoLedgerStore({ collection });
    await store.create({ ...ids, entry });
    const key = [ids.tenantId, ids.workspaceId, entry.entryId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(record, "entry", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return entry;
      },
    });
    collection.records.set(key, record);
    await expect(store.get({ ...ids, entryId: entry.entryId })).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);
  });

  it("rejects nested posting accessors and mismatched persisted ledger scope", async () => {
    const collection = fakeCollection();
    const store = createMongoLedgerStore({ collection });
    await store.create({ ...ids, entry });
    const key = [ids.tenantId, ids.workspaceId, entry.entryId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(record.entry.postings[0], "account", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return "assets:cash";
      },
    });
    collection.records.set(key, record);
    await expect(store.get({ ...ids, entryId: entry.entryId })).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);

    const mismatched = { ...record, entry: { ...entry }, tenantId: "00000000-0000-4000-8000-000000000499" };
    collection.records.set(key, mismatched);
    await expect(store.get({ ...ids, entryId: entry.entryId })).rejects.toThrow(/scope or identity/);
  });

  it("isolates get and list by tenant and workspace", async () => {
    const store = createMongoLedgerStore({ collection: fakeCollection() });
    await store.create({ ...ids, entry });
    expect(
      await store.get({ ...ids, tenantId: "00000000-0000-4000-8000-000000000499", entryId: entry.entryId }),
    ).toBeNull();
    expect(await store.list({ ...ids })).toHaveLength(1);
    expect(await store.list({ ...ids, workspaceId: "00000000-0000-4000-8000-000000000498" })).toHaveLength(0);
  });

  it("accepts only exact reversals of an existing original entry", async () => {
    const store = createMongoLedgerStore({ collection: fakeCollection() });
    await expect(
      store.create({
        ...ids,
        entry: {
          entryId: "je-2026-12-21-002",
          postedAt: "2026-12-21T10:00:00.000Z",
          reason: "reversal: je-2026-12-21-001",
          reversal: true,
          reversesEntryId: entry.entryId,
          postings: [
            { account: "assets:cash", amountMinor: -100_000 },
            { account: "liabilities:client", amountMinor: 100_000 },
          ],
        },
      }),
    ).rejects.toThrow(/must exist/);
    await store.create({ ...ids, entry });
    const reversal = {
      entryId: "je-2026-12-21-002",
      postedAt: "2026-12-21T10:00:00.000Z",
      reason: "reversal: je-2026-12-21-001",
      reversal: true,
      reversesEntryId: entry.entryId,
      postings: [
        { account: "assets:cash", amountMinor: -100_000 },
        { account: "liabilities:client", amountMinor: 100_000 },
      ],
    };
    expect((await store.create({ ...ids, entry: reversal })).entry.reversal).toBe(true);
    expect((await store.create({ ...ids, entry: reversal })).status).toBe("replay");
    const secondReversal = {
      ...reversal,
      entryId: "je-2026-12-21-004",
    };
    expect((await store.create({ ...ids, entry: secondReversal })).status).toBe("conflict");
    await expect(
      store.create({
        ...ids,
        entry: {
          ...reversal,
          entryId: "je-2026-12-21-003",
          postings: [
            { account: "assets:cash", amountMinor: -99_999 },
            { account: "liabilities:client", amountMinor: 99_999 },
          ],
        },
      }),
    ).rejects.toThrow(/exactly negate/);
  });

  it("validates reversal originals in one scoped batch query instead of an N+1 lookup", async () => {
    const collection = fakeCollection();
    const store = createMongoLedgerStore({ collection });
    await store.create({ ...ids, entry });
    const reversal = {
      entryId: "je-2026-12-21-002",
      postedAt: "2026-12-21T10:00:00.000Z",
      reason: "reversal: je-2026-12-21-001",
      reversal: true,
      reversesEntryId: entry.entryId,
      postings: [
        { account: "assets:cash", amountMinor: -100_000 },
        { account: "liabilities:client", amountMinor: 100_000 },
      ],
    };
    await store.create({ ...ids, entry: reversal });
    collection.find.mockClear();
    collection.findOne.mockClear();

    const listed = await store.list({ ...ids });
    expect(listed).toHaveLength(2);
    expect(listed[1].reversal).toBe(true);
    expect(collection.find).toHaveBeenCalledTimes(2);
    expect(collection.find).toHaveBeenNthCalledWith(2, {
      ...ids,
      entryId: { $in: [entry.entryId] },
    });
    expect(collection.findOne).not.toHaveBeenCalled();
  });

  it("fails closed when the batched reversal-original query omits a referenced entry", async () => {
    const collection = fakeCollection();
    const store = createMongoLedgerStore({ collection });
    await store.create({ ...ids, entry });
    const reversal = {
      entryId: "je-2026-12-21-002",
      postedAt: "2026-12-21T10:00:00.000Z",
      reason: "reversal: je-2026-12-21-001",
      reversal: true,
      reversesEntryId: entry.entryId,
      postings: [
        { account: "assets:cash", amountMinor: -100_000 },
        { account: "liabilities:client", amountMinor: 100_000 },
      ],
    };
    await store.create({ ...ids, entry: reversal });
    collection.find.mockImplementation((scope) => ({
      sort: () => ({
        limit: () => ({
          toArray: async () =>
            [...collection.records.values()].filter(
              (record) =>
                record.tenantId === scope.tenantId &&
                record.workspaceId === scope.workspaceId &&
                record.entryId !== entry.entryId,
            ),
        }),
      }),
      toArray: async () => [],
    }));
    await expect(store.list({ ...ids })).rejects.toThrow(/missing for a stored reversal/);
  });

  it("exposes no destructive mutation and bounds list requests", async () => {
    const store = createMongoLedgerStore({ collection: fakeCollection() });
    expect(store.update).toBeUndefined();
    expect(store.delete).toBeUndefined();
    await expect(store.list({ ...ids, limit: 1_001 })).rejects.toThrow(/between 1 and 1000/);
  });

  it("sanitizes unexpected database failures", async () => {
    const collection = fakeCollection();
    collection.insertOne.mockRejectedValue(new Error("private database detail"));
    const store = createMongoLedgerStore({ collection });
    await expect(store.create({ ...ids, entry })).rejects.toThrow("Ledger entry persistence failed.");
  });
  it("rejects custom-prototype and overridden-method posting arrays without executing them", async () => {
    const collection = fakeCollection();
    const store = createMongoLedgerStore({ collection });
    let mapCalled = false;
    const customPrototype = Object.create(Array.prototype);
    const hostile = [...entry.postings];
    Object.setPrototypeOf(hostile, customPrototype);
    hostile.map = () => {
      mapCalled = true;
      throw new Error("untrusted map executed");
    };
    await expect(store.create({ ...ids, entry: { ...entry, postings: hostile } })).rejects.toThrow();
    expect(mapCalled).toBe(false);
    expect(collection.insertOne).not.toHaveBeenCalled();

    const overridden = [...entry.postings];
    Object.defineProperty(overridden, "map", {
      enumerable: false,
      value() {
        mapCalled = true;
        throw new Error("untrusted map executed");
      },
    });
    await expect(store.create({ ...ids, entry: { ...entry, postings: overridden } })).rejects.toThrow();
    expect(mapCalled).toBe(false);
    expect(collection.insertOne).not.toHaveBeenCalled();
  });
});
