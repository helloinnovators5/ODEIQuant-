import { describe, expect, it, vi } from "vitest";
import { createMongoSettlementStore } from "./mongodb-settlements.mjs";

const ids = {
  tenantId: "00000000-0000-4000-8000-000000000201",
  workspaceId: "00000000-0000-4000-8000-000000000202",
  accountId: "00000000-0000-4000-8000-000000000203",
  settlementId: "00000000-0000-4000-8000-000000000204",
  eventId: "00000000-0000-4000-8000-000000000205",
};

const instructed = {
  ...ids,
  providerId: "bank-connector",
  requestedBy: "requesting-operator",
  currency: "USD",
  expectedMinor: 10_000,
  state: "instructed",
  version: 1,
};

const confirmation = {
  providerId: "bank-connector",
  providerReference: "provider-ref-001",
  confirmedAmountMinor: 10_000,
  valueTimestamp: "2026-12-21T10:00:00.000Z",
};

const approval = {
  scope: "settlement:approve",
  expiresAtMs: Date.parse("2026-12-21T12:00:00.000Z"),
  approvedBy: "independent-approver",
};

const settledEvidence = {
  ...confirmation,
  approvalReference: "approval-ref-001",
  reconciliationReference: "reconciliation-ref-001",
};

function fakeCollection() {
  const records = new Map();
  const keyOf = ({ tenantId, workspaceId, accountId, settlementId }) =>
    [tenantId, workspaceId, accountId, settlementId].join("|");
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
    find: vi.fn((filter) => ({
      sort: () => ({
        limit: (limit) => ({
          toArray: async () =>
            [...records.values()]
              .filter(
                (record) =>
                  record.tenantId === filter.tenantId &&
                  record.workspaceId === filter.workspaceId &&
                  record.state === filter.state &&
                  filter["ledgerPosting.status"]?.$ne !== record.ledgerPosting?.status,
              )
              .sort(
                (left, right) =>
                  left.updatedAt.getTime() - right.updatedAt.getTime() ||
                  left.settlementId.localeCompare(right.settlementId),
              )
              .slice(0, limit),
        }),
      }),
    })),
    updateOne: vi.fn(async (scope, update) => {
      const key = keyOf(scope);
      const record = records.get(key);
      if (
        !record ||
        (scope.version !== undefined && record.version !== scope.version) ||
        (scope.state !== undefined && record.state !== scope.state) ||
        (scope.transitionEventIds?.$ne &&
          (record.transitionEventIds ?? []).includes(scope.transitionEventIds.$ne)) ||
        (scope["ledgerPosting.status"]?.$ne &&
          record.ledgerPosting?.status === scope["ledgerPosting.status"].$ne)
      ) {
        return { matchedCount: 0 };
      }
      Object.assign(record, structuredClone(update.$set));
      for (const [field, value] of Object.entries(update.$addToSet ?? {})) {
        record[field] ??= [];
        if (!record[field].includes(value)) record[field].push(value);
      }
      for (const [field, operation] of Object.entries(update.$push ?? {})) {
        record[field] ??= [];
        record[field].push(...structuredClone(operation.$each));
        if (Number.isSafeInteger(operation.$slice)) {
          record[field] = record[field].slice(operation.$slice);
        }
      }
      records.set(key, record);
      return { matchedCount: 1 };
    }),
  };
}

describe("MongoDB durable settlement lifecycle", () => {
  it("creates scoped unique identity and state/time indexes", async () => {
    const collection = fakeCollection();
    await createMongoSettlementStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      1,
      { tenantId: 1, workspaceId: 1, accountId: 1, settlementId: 1 },
      { unique: true, name: "uq_settlement_scope_id" },
    );
    expect(collection.createIndex).toHaveBeenNthCalledWith(
      2,
      { tenantId: 1, workspaceId: 1, accountId: 1, state: 1, updatedAt: -1 },
      { name: "ix_settlement_scope_state_time" },
    );
  });

  it("rejects accessor-backed persisted settlement documents without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(record, "state", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return "instructed";
      },
    });
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);
  });

  it("rejects accessor-backed nested settlement and transition action records", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    Object.defineProperty(record.settlement, "requestedBy", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return instructed.requestedBy;
      },
    });
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);

    const actionRecord = {
      ...record,
      settlement: { ...instructed },
      transitionEventIds: [ids.eventId],
      transitionEventActions: [{}],
    };
    Object.defineProperty(actionRecord.transitionEventActions[0], "eventId", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return ids.eventId;
      },
    });
    collection.records.set(key, actionRecord);
    await expect(store.get(ids)).rejects.toThrow(/accessors/);
    expect(getterCalls).toBe(0);
  });

  it("rejects sparse or accessor-backed persisted transition history arrays", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    let getterCalls = 0;
    const unsafeHistory = [];
    Object.defineProperty(unsafeHistory, "0", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return ids.eventId;
      },
    });
    unsafeHistory.length = 1;
    record.transitionEventIds = unsafeHistory;
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/accessor-backed/);
    expect(getterCalls).toBe(0);

    const customPrototypeCollection = fakeCollection();
    const customPrototypeStore = createMongoSettlementStore({ collection: customPrototypeCollection });
    await customPrototypeStore.create(instructed);
    const customKey = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const customRecord = customPrototypeCollection.records.get(customKey);
    const customHistory = [ids.eventId];
    Object.setPrototypeOf(customHistory, { map: () => [] });
    customRecord.transitionEventIds = customHistory;
    customPrototypeCollection.records.set(customKey, customRecord);
    await expect(customPrototypeStore.get(ids)).rejects.toThrow(/standard Array prototype/);
  });

  it("rejects accessor-backed reconciliation and ledger-posting metadata without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    Object.setPrototypeOf(record.settlement.reconciliation, null);
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/plain data object/);

    const secondCollection = fakeCollection();
    const secondStore = createMongoSettlementStore({ collection: secondCollection });
    await secondStore.create(instructed);
    await secondStore.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    await secondStore.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000206",
      nextState: "settled",
      evidence: settledEvidence,
      approval,
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    await secondStore.markLedgerPosted({ ...ids, entryId: "d".repeat(64) });
    const secondRecord = secondCollection.records.get(key);
    Object.setPrototypeOf(secondRecord.ledgerPosting, null);
    secondCollection.records.set(key, secondRecord);
    await expect(secondStore.get(ids)).rejects.toThrow(/plain data object/);
  });

  it("rejects ledger-posting markers on unsettled records", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    record.ledgerPosting = {
      status: "posted",
      entryId: "e".repeat(64),
      postedAt: new Date("2026-12-21T11:00:00.000Z"),
    };
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/scope or lifecycle invariants/);
  });

  it("validates persisted ledger posting Dates without invoking overridden instance methods", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000206",
      nextState: "settled",
      evidence: settledEvidence,
      approval,
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    await store.markLedgerPosted({ ...ids, entryId: "f".repeat(64) });

    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    let getterCalled = false;
    Object.defineProperty(record.ledgerPosting.postedAt, "getTime", {
      configurable: true,
      get() {
        getterCalled = true;
        throw new Error("overridden Date getTime getter executed");
      },
    });
    collection.records.set(key, record);

    const result = await store.get(ids);
    expect(result.state).toBe("settled");
    expect(getterCalled).toBe(false);
  });

  it("rejects persisted reconciliation flags that disagree with the amount tolerance", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
      toleranceMinor: 0,
    });
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    record.settlement.reconciliation = {
      ...record.settlement.reconciliation,
      reconciled: false,
      withinTolerance: false,
    };
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/reconciliation evidence is invalid/);
  });

  it("rejects malformed nested settlement reconciliation and transition event metadata", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const record = collection.records.get(key);
    record.settlement.reconciliation = {
      ...record.settlement.reconciliation,
      reconciled: false,
    };
    collection.records.set(key, record);
    await expect(store.get(ids)).rejects.toThrow(/reconciliation evidence is invalid/);

    const secondCollection = fakeCollection();
    const secondStore = createMongoSettlementStore({ collection: secondCollection });
    await secondStore.create(instructed);
    await secondStore.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "failed",
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    const secondRecord = secondCollection.records.get(key);
    secondRecord.transitionEvents[0].to = "settled";
    secondCollection.records.set(key, secondRecord);
    await expect(secondStore.get(ids)).rejects.toThrow(/transition event history is invalid/);
  });

  it("rejects illegal persisted transitions and event/action mismatches", async () => {
    const illegalCollection = fakeCollection();
    const illegalStore = createMongoSettlementStore({ collection: illegalCollection });
    await illegalStore.create(instructed);
    await illegalStore.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "failed",
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    const key = [ids.tenantId, ids.workspaceId, ids.accountId, ids.settlementId].join("|");
    const illegalRecord = illegalCollection.records.get(key);
    illegalRecord.transitionEvents[0].from = "settled";
    illegalCollection.records.set(key, illegalRecord);
    await expect(illegalStore.get(ids)).rejects.toThrow(/transition event history is invalid/);

    const mismatchCollection = fakeCollection();
    const mismatchStore = createMongoSettlementStore({ collection: mismatchCollection });
    await mismatchStore.create(instructed);
    await mismatchStore.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "failed",
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    const mismatchRecord = mismatchCollection.records.get(key);
    mismatchRecord.transitionEventActions[0].nextState = "cancelled";
    mismatchCollection.records.set(key, mismatchRecord);
    await expect(mismatchStore.get(ids)).rejects.toThrow(/event\/action history is inconsistent/);
  });

  it("persists instructed settlements and distinguishes retries from conflicting IDs", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    expect((await store.create(instructed)).status).toBe("created");
    expect((await store.create(instructed)).status).toBe("replay");
    expect((await store.create({ ...instructed, expectedMinor: 11_000 })).status).toBe("conflict");
    const expectedSettlement = { ...instructed };
    delete expectedSettlement.eventId;
    expect(await store.get(ids)).toEqual(expectedSettlement);
  });

  it("requires matching provider evidence and reconciles before confirmation", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    await expect(
      store.transition({
        ...ids,
        expectedVersion: 1,
        eventId: ids.eventId,
        nextState: "confirmed",
        evidence: { ...confirmation, providerId: "different-provider" },
      }),
    ).rejects.toThrow(/match the instructed/);
    const result = await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: { ...confirmation, confirmedAmountMinor: 9_000 },
      toleranceMinor: 0,
    });
    expect(result.status).toBe("updated");
    expect(result.settlement.reconciliation).toMatchObject({
      reconciled: false,
      differenceMinor: -1_000,
    });
  });

  it("requires independent approval and reconciled confirmation before settlement", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    const rejected = await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000206",
      nextState: "settled",
      evidence: settledEvidence,
      approval: { ...approval, scope: "settlement:view" },
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    expect(rejected.status).toBe("rejected");
    expect(rejected.reasons).toContain("settlement_approval_missing");
    const sameActor = await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000210",
      nextState: "settled",
      evidence: settledEvidence,
      approval: { ...approval, approvedBy: "requesting-operator" },
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    expect(sameActor.status).toBe("rejected");
    expect(sameActor.reasons).toContain("independent_settlement_approver_required");
    const result = await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000207",
      nextState: "settled",
      evidence: settledEvidence,
      approval,
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    expect(result.status).toBe("updated");
    expect(result.settlement.state).toBe("settled");
    expect(result.settlement.version).toBe(3);
  });

  it("rejects final settlement when provider confirmation does not reconcile", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: { ...confirmation, confirmedAmountMinor: 9_000 },
    });
    const result = await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000208",
      nextState: "settled",
      evidence: { ...settledEvidence, confirmedAmountMinor: 9_000 },
      approval,
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    expect(result.status).toBe("rejected");
    expect(result.reasons).toContain("settlement_confirmation_or_reconciliation_mismatch");
  });

  it("uses optimistic versions and idempotent transition event IDs", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    const args = {
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "failed",
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    };
    expect((await store.transition(args)).status).toBe("updated");
    expect((await store.transition(args)).status).toBe("replay");
    const reusedEvent = await store.transition({
      ...args,
      nextState: "cancelled",
    });
    expect(reusedEvent.status).toBe("event_conflict");
    expect(reusedEvent.settlement.state).toBe("failed");
    const stale = await store.transition({
      ...args,
      eventId: "00000000-0000-4000-8000-000000000209",
      nextState: "cancelled",
    });
    expect(stale.status).toBe("version_conflict");
    expect(stale.settlement.state).toBe("failed");
  });

  it("isolates settlements by account, workspace and tenant", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    expect(await store.get({ ...ids, accountId: "00000000-0000-4000-8000-000000000299" })).toBeNull();
    expect(await store.get({ ...ids, tenantId: "00000000-0000-4000-8000-000000000298" })).toBeNull();
  });

  it("rejects accessor-backed provider evidence without executing getters", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    const unsafeEvidence = { ...confirmation };
    Object.defineProperty(unsafeEvidence, "providerReference", {
      enumerable: true,
      get() {
        throw new Error("getter must not execute");
      },
    });
    await expect(
      store.transition({
        ...ids,
        expectedVersion: 1,
        eventId: ids.eventId,
        nextState: "confirmed",
        evidence: unsafeEvidence,
      }),
    ).rejects.toThrow(/accessors/);
  });

  it("lists only settled records awaiting durable ledger reconciliation", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000207",
      nextState: "settled",
      evidence: settledEvidence,
      approval,
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    const pending = await store.listSettledUnposted({
      tenantId: ids.tenantId,
      workspaceId: ids.workspaceId,
    });
    expect(pending).toHaveLength(1);
    expect(pending[0].settlementId).toBe(ids.settlementId);
    await store.markLedgerPosted({ ...ids, entryId: "a".repeat(64) });
    expect(
      await store.listSettledUnposted({
        tenantId: ids.tenantId,
        workspaceId: ids.workspaceId,
      }),
    ).toHaveLength(0);
  });

  it("marks a deterministic ledger identity idempotently and rejects conflicting identities", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await store.create(instructed);
    await store.transition({
      ...ids,
      expectedVersion: 1,
      eventId: ids.eventId,
      nextState: "confirmed",
      evidence: confirmation,
    });
    await store.transition({
      ...ids,
      expectedVersion: 2,
      eventId: "00000000-0000-4000-8000-000000000207",
      nextState: "settled",
      evidence: settledEvidence,
      approval,
      nowMs: Date.parse("2026-12-21T11:00:00.000Z"),
    });
    const first = await store.markLedgerPosted({ ...ids, entryId: "b".repeat(64) });
    const replay = await store.markLedgerPosted({ ...ids, entryId: "b".repeat(64) });
    const conflict = await store.markLedgerPosted({ ...ids, entryId: "c".repeat(64) });
    expect(first.status).toBe("marked");
    expect(replay.status).toBe("already_marked");
    expect(conflict.status).toBe("conflict");
  });

  it("rejects invalid reconciliation scope, limits and ledger entry identities", async () => {
    const store = createMongoSettlementStore({ collection: fakeCollection() });
    await expect(store.listSettledUnposted({ ...ids, limit: 501 })).rejects.toThrow(/between 1 and 500/);
    await expect(store.markLedgerPosted({ ...ids, entryId: "not-a-hash" })).rejects.toThrow(/SHA-256/);
  });

  it("rejects unsafe initial records and sanitizes persistence failures", async () => {
    const collection = fakeCollection();
    const store = createMongoSettlementStore({ collection });
    await expect(store.create({ ...instructed, expectedMinor: 0 })).rejects.toThrow(/positive safe integer/);
    collection.insertOne.mockRejectedValue(new Error("private database detail"));
    await expect(store.create(instructed)).rejects.toThrow("Settlement persistence failed.");
  });
});
