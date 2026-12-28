import { describe, expect, it, vi } from "vitest";
import { createMongoEmergencyStopStore } from "./mongodb-emergency-stop.mjs";

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, accountId }) => [tenantId, workspaceId, accountId].join("|");
  return {
    records,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    updateOne: vi.fn(async (filter, update, options = {}) => {
      const key = keyOf(filter);
      const current = records.get(key);
      if (!current && options.upsert === false) return { matchedCount: 0, modifiedCount: 0 };
      if (!current) {
        records.set(key, {
          ...(update.$setOnInsert ?? {}),
          ...(update.$set ?? {}),
          revision: (update.$setOnInsert?.revision ?? 0) + (update.$inc?.revision ?? 0),
        });
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
      }
      if (filter.latched !== undefined && current.latched !== filter.latched) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      if (filter.revision !== undefined && current.revision !== filter.revision) {
        return { matchedCount: 0, modifiedCount: 0 };
      }
      Object.assign(current, update.$set ?? {});
      if (update.$inc?.revision) current.revision += update.$inc.revision;
      return { matchedCount: 1, modifiedCount: 1 };
    }),
    findOne: vi.fn(async (filter) => records.get(keyOf(filter)) ?? null),
  };
}

const scope = { tenantId: "tenant-a", workspaceId: "workspace-a", accountId: "account-a" };

describe("MongoDB emergency-stop store", () => {
  it("creates a unique tenant/workspace/account index", async () => {
    const collection = fakeCollection();
    await createMongoEmergencyStopStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, accountId: 1 },
      { unique: true, name: "uq_emergency_stop_account_scope" },
    );
  });

  it("starts unlatched and persists a breach with a monotonically increasing revision", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    expect(await store.status(scope)).toMatchObject({ latched: false, revision: 0 });
    expect(await store.observe({ ...scope, drawdown: 0.15, dailyLossFraction: 0 })).toMatchObject({
      latched: true,
      reason: "drawdown_limit",
      revision: 1,
    });
    expect(await store.status(scope)).toMatchObject({ latched: true, reason: "drawdown_limit" });
  });

  it("prioritizes the daily loss breach and does not clear an existing latch on recovery observations", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    await store.observe({ ...scope, drawdown: 0, dailyLossFraction: 0.03 });
    expect(await store.observe({ ...scope, drawdown: 0.01, dailyLossFraction: 0 })).toMatchObject({
      latched: true,
      reason: "daily_loss_limit",
      revision: 1,
    });
  });

  it("requires manual confirmation, recovered metrics and a current revision to restart", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    await store.observe({ ...scope, drawdown: 0.15, dailyLossFraction: 0 });
    expect(
      await store.restart({
        ...scope,
        manualConfirmation: false,
        drawdown: 0,
        dailyLossFraction: 0,
        expectedRevision: 1,
      }),
    ).toMatchObject({ restarted: false, reason: "manual_confirmation_required" });
    expect(
      await store.restart({
        ...scope,
        manualConfirmation: true,
        drawdown: 0.15,
        dailyLossFraction: 0,
        expectedRevision: 1,
      }),
    ).toMatchObject({ restarted: false, reason: "risk_limits_still_breached" });
    expect(
      await store.restart({
        ...scope,
        manualConfirmation: true,
        drawdown: 0.01,
        dailyLossFraction: 0,
        expectedRevision: 1,
      }),
    ).toMatchObject({ restarted: true, revision: 2 });
    expect(await store.status(scope)).toMatchObject({ latched: false, revision: 2 });
  });

  it("rejects a stale restart revision so a newer breach cannot be cleared", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    await store.observe({ ...scope, drawdown: 0.15, dailyLossFraction: 0 });
    await store.observe({ ...scope, drawdown: 0, dailyLossFraction: 0.03 });
    expect(
      await store.restart({
        ...scope,
        manualConfirmation: true,
        drawdown: 0,
        dailyLossFraction: 0,
        expectedRevision: 1,
      }),
    ).toMatchObject({ restarted: false, reason: "emergency_stop_state_changed" });
    expect(await store.status(scope)).toMatchObject({ latched: true, revision: 2 });
  });

  it("isolates state by account and tenant/workspace scope", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    await store.observe({ ...scope, drawdown: 0.15, dailyLossFraction: 0 });
    expect(await store.status({ ...scope, accountId: "account-b" })).toMatchObject({
      latched: false,
      revision: 0,
    });
  });

  it("rejects invalid metrics, weakened hard limits and missing restart revisions", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    await expect(store.observe({ ...scope, drawdown: -0.1, dailyLossFraction: 0 })).rejects.toThrow(
      /fraction/,
    );
    await expect(
      store.observe({
        ...scope,
        drawdown: 0,
        dailyLossFraction: 0,
        maxDrawdown: 0.2,
      }),
    ).rejects.toThrow(/may not exceed/);
    await expect(
      store.restart({
        ...scope,
        manualConfirmation: true,
        drawdown: 0,
        dailyLossFraction: 0,
      }),
    ).rejects.toThrow(/expectedRevision/);
  });

  it("rejects accessor-backed and inherited persisted latch records without invoking getters", async () => {
    const collection = fakeCollection();
    const record = {
      ...scope,
      latched: false,
      reason: null,
      revision: 0,
    };
    let getterCalls = 0;
    Object.defineProperty(record, "latched", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return false;
      },
    });
    collection.records.set("tenant-a|workspace-a|account-a", record);
    const store = createMongoEmergencyStopStore({ collection });
    await expect(store.status(scope)).rejects.toThrow(/accessor/);
    expect(getterCalls).toBe(0);

    const inherited = Object.assign(Object.create({ latched: false }), {
      ...scope,
      reason: null,
      revision: 0,
    });
    collection.records.set("tenant-a|workspace-a|account-a", inherited);
    await expect(store.status(scope)).rejects.toThrow(/plain own-data record/);
  });

  it("rejects accessor-backed operation options without invoking getters", async () => {
    const store = createMongoEmergencyStopStore({ collection: fakeCollection() });
    let getterCalls = 0;
    const unsafe = { ...scope };
    Object.defineProperty(unsafe, "drawdown", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return 0;
      },
    });
    await expect(store.observe(unsafe)).rejects.toThrow(/accessor/);
    expect(getterCalls).toBe(0);
  });

  it("fails closed when persisted latch state is malformed", async () => {
    const collection = fakeCollection();
    collection.records.set("tenant-a|workspace-a|account-a", {
      ...scope,
      latched: "false",
      revision: 0,
      reason: null,
    });
    const store = createMongoEmergencyStopStore({ collection });
    await expect(store.status(scope)).rejects.toThrow(/malformed/);
  });

  it("fails closed when persistence is unavailable", async () => {
    const collection = fakeCollection();
    collection.updateOne.mockRejectedValue(new Error("database unavailable"));
    const store = createMongoEmergencyStopStore({ collection });
    await expect(store.observe({ ...scope, drawdown: 0.15, dailyLossFraction: 0 })).rejects.toThrow(
      "database unavailable",
    );
  });
});
