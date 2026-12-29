import { describe, expect, it, vi } from "vitest";
import {
  createMongoPaperPortfolioStore,
  PaperPortfolioStoreError,
} from "./mongodb-paper-portfolios.mjs";

const tenantId = "00000000-0000-4000-8000-000000000101";
const workspaceId = "00000000-0000-4000-8000-000000000102";
const portfolioId = "00000000-0000-4000-8000-000000000103";
const fillId = "00000000-0000-4000-8000-000000000104";
const scope = { tenantId, workspaceId, portfolioId };

function createCollection() {
  const rows = new Map();
  const key = (record) =>
    [record.tenantId, record.workspaceId, record.portfolioId, record.fillId ?? ""].join("|");
  return {
    rows,
    createIndex: vi.fn(async () => "index-created"),
    insertOne: vi.fn(async (record) => {
      const id = key(record);
      if (rows.has(id)) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      rows.set(id, structuredClone(record));
      return { acknowledged: true };
    }),
    findOne: vi.fn(async (query) => {
      if (Object.hasOwn(query, "fillId")) return rows.get(key(query)) ?? null;
      return rows.get(key({ ...query, fillId: "" })) ?? null;
    }),
    updateOne: vi.fn(async (query, update) => {
      const id = key({ ...query, fillId: "" });
      const current = rows.get(id);
      if (!current || current.version !== query.version) return { matchedCount: 0, modifiedCount: 0 };
      rows.set(id, {
        ...current,
        ...structuredClone(update.$set),
        version: current.version + update.$inc.version,
      });
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  };
}

function setup() {
  const portfolios = createCollection();
  const fills = createCollection();
  const session = {
    withTransaction: vi.fn(async (work) => work()),
    endSession: vi.fn(async () => {}),
  };
  const client = { startSession: vi.fn(() => session) };
  const store = createMongoPaperPortfolioStore({
    client,
    portfoliosCollection: portfolios,
    fillsCollection: fills,
    now: () => new Date("2026-12-29T12:00:00.000Z"),
  });
  return { store, portfolios, fills, client, session };
}

describe("MongoDB transactional paper portfolio store", () => {
  it("creates scoped portfolios and prepares unique portfolio/fill indexes", async () => {
    const { store, portfolios, fills } = setup();
    await store.ensureIndexes();
    expect(portfolios.createIndex).toHaveBeenCalledOnce();
    expect(fills.createIndex).toHaveBeenCalledTimes(2);
    await expect(store.create({ ...scope, startingCashMinor: 100_000 })).resolves.toMatchObject({
      status: "created",
      version: 1,
      portfolio: { portfolioId, cashMinor: 100_000, positions: [] },
    });
    await expect(store.get(scope)).resolves.toMatchObject({ version: 1, portfolio: { cashMinor: 100_000 } });
    await expect(store.create({ ...scope, startingCashMinor: 100_000 })).resolves.toMatchObject({
      status: "replay",
      version: 1,
    });
    await expect(store.create({ ...scope, startingCashMinor: 200_000 })).resolves.toMatchObject({
      status: "conflict",
    });
  });

  it("applies a fill atomically and replays the same fill ID without double counting", async () => {
    const { store, portfolios, fills, session } = setup();
    await store.create({ ...scope, startingCashMinor: 100_000 });
    const input = {
      ...scope,
      fillId,
      expectedVersion: 1,
      fill: { instrument: "BTC-USD", side: "buy", quantity: 2, priceMinor: 10_000, feeMinor: 100 },
    };
    await expect(store.applyFill(input)).resolves.toMatchObject({
      status: "applied",
      version: 2,
      portfolio: {
        cashMinor: 79_900,
        fillCount: 1,
        positions: [{ instrument: "BTC-USD", quantity: 2, averageCostMinor: 10_000 }],
      },
    });
    await expect(store.applyFill(input)).resolves.toMatchObject({ status: "replay", version: 2 });
    expect(portfolios.updateOne).toHaveBeenCalledOnce();
    expect(fills.insertOne).toHaveBeenCalledOnce();
    expect(session.withTransaction).toHaveBeenCalledTimes(2);
    expect(session.endSession).toHaveBeenCalledTimes(2);
  });

  it("rejects fill-ID reuse with different payload and stale portfolio versions", async () => {
    const { store } = setup();
    await store.create({ ...scope, startingCashMinor: 100_000 });
    const first = {
      ...scope,
      fillId,
      expectedVersion: 1,
      fill: { instrument: "BTC-USD", side: "buy", quantity: 1, priceMinor: 10_000 },
    };
    await store.applyFill(first);
    await expect(
      store.applyFill({
        ...first,
        fill: { ...first.fill, priceMinor: 11_000 },
      }),
    ).resolves.toMatchObject({ status: "conflict" });
    await expect(
      store.applyFill({
        ...scope,
        fillId: "00000000-0000-4000-8000-000000000105",
        expectedVersion: 1,
        fill: first.fill,
      }),
    ).resolves.toMatchObject({ status: "version_conflict", version: 2 });
  });

  it("does not persist rejected fills or mutate the portfolio", async () => {
    const { store, fills } = setup();
    await store.create({ ...scope, startingCashMinor: 500 });
    await expect(
      store.applyFill({
        ...scope,
        fillId,
        expectedVersion: 1,
        fill: { instrument: "BTC-USD", side: "buy", quantity: 1, priceMinor: 10_000 },
      }),
    ).resolves.toMatchObject({
      status: "rejected",
      version: 1,
      rejection: { reason: "insufficient_virtual_cash" },
    });
    expect(fills.insertOne).not.toHaveBeenCalled();
    await expect(store.get(scope)).resolves.toMatchObject({
      version: 1,
      portfolio: { cashMinor: 500, fillCount: 0, positions: [] },
    });
  });

  it("supports partial and full sells while preserving integer cash and realized P&L", async () => {
    const { store } = setup();
    await store.create({ ...scope, startingCashMinor: 100_000 });
    await store.applyFill({
      ...scope,
      fillId,
      expectedVersion: 1,
      fill: { instrument: "BTC-USD", side: "buy", quantity: 2, priceMinor: 10_000 },
    });
    await expect(
      store.applyFill({
        ...scope,
        fillId: "00000000-0000-4000-8000-000000000105",
        expectedVersion: 2,
        fill: { instrument: "BTC-USD", side: "sell", quantity: 1, priceMinor: 12_000, feeMinor: 100 },
      }),
    ).resolves.toMatchObject({
      status: "applied",
      version: 3,
      portfolio: { cashMinor: 91_800, realizedPnlMinor: 1_900, positions: [{ quantity: 1 }] },
    });
  });

  it("rejects hostile option and fill accessors without invoking getters", async () => {
    const { store } = setup();
    await store.create({ ...scope, startingCashMinor: 100_000 });
    let getterCalled = false;
    const unsafe = { ...scope, fillId, expectedVersion: 1 };
    Object.defineProperty(unsafe, "fill", {
      enumerable: true,
      get() {
        getterCalled = true;
        return { instrument: "BTC-USD", side: "buy", quantity: 1, priceMinor: 10_000 };
      },
    });
    await expect(store.applyFill(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("fails closed when a transactional portfolio dependency is missing", () => {
    expect(() => createMongoPaperPortfolioStore()).toThrow(/MongoDB client/);
    expect(() => createMongoPaperPortfolioStore({ client: {}, portfoliosCollection: {}, fillsCollection: {} })).toThrow(
      /MongoDB client/,
    );
  });

  it("sanitizes persistence failures and always closes sessions", async () => {
    const { store, client, session, portfolios } = setup();
    await store.create({ ...scope, startingCashMinor: 100_000 });
    portfolios.updateOne.mockRejectedValueOnce(new Error("private Mongo error"));
    await expect(
      store.applyFill({
        ...scope,
        fillId,
        expectedVersion: 1,
        fill: { instrument: "BTC-USD", side: "buy", quantity: 1, priceMinor: 10_000 },
      }),
    ).rejects.toBeInstanceOf(PaperPortfolioStoreError);
    expect(client.startSession).toHaveBeenCalledOnce();
    expect(session.endSession).toHaveBeenCalledOnce();
  });
});
