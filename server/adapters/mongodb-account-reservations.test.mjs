import { describe, expect, it, vi } from "vitest";
import { createMongoAccountReservationStore } from "./mongodb-account-reservations.mjs";

const scope = { tenantId: "tenant-a", workspaceId: "workspace-a", accountId: "account-a" };
const now = new Date("2026-12-25T10:00:00.000Z");
const input = {
  ...scope,
  reservationId: "reservation-001",
  idempotencyKey: "intent-001",
  instrument: "AAPL",
  side: "buy",
  quantity: 2,
  notionalMinor: 20_000,
  feeMinor: 100,
  opensPosition: true,
  expectedAccountVersion: 7,
  now,
  expiresAt: new Date("2026-12-25T10:05:00.000Z"),
};

function makeHarness(overrides = {}) {
  const account = {
    ...scope,
    status: "active",
    version: 7,
    availableCashMinor: 100_000,
    reservedCashMinor: 0,
    exposureMinor: 0,
    reservedExposureMinor: 0,
    openPositions: 0,
    reservedOpenPositions: 0,
    maxExposureMinor: 80_000,
    maxOpenPositions: 3,
    emergencyStopLatched: false,
    dailyLossFraction: 0,
    drawdown: 0,
    ...overrides,
  };
  const reservations = new Map();
  const key = (value) => [value.tenantId, value.workspaceId, value.accountId, value.idempotencyKey].join("|");
  const accountsCollection = {
    createIndex: vi.fn(async () => "index"),
    findOne: vi.fn(async () => structuredClone(account)),
    updateOne: vi.fn(async (filter, update) => {
      if (filter.version !== account.version) return { matchedCount: 0 };
      if (filter.status && filter.status !== account.status) return { matchedCount: 0 };
      if (filter.emergencyStopLatched === false && account.emergencyStopLatched) return { matchedCount: 0 };
      for (const [field, delta] of Object.entries(update.$inc ?? {})) account[field] += delta;
      Object.assign(account, update.$set ?? {});
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const reservationsCollection = {
    createIndex: vi.fn(async () => "index"),
    findOne: vi.fn(async (filter) => {
      if (filter.idempotencyKey) return structuredClone(reservations.get(key(filter)) ?? null);
      const record = [...reservations.values()].find(
        (entry) =>
          entry.tenantId === filter.tenantId &&
          entry.workspaceId === filter.workspaceId &&
          entry.accountId === filter.accountId &&
          entry.reservationId === filter.reservationId,
      );
      return structuredClone(record ?? null);
    }),
    insertOne: vi.fn(async (record) => {
      reservations.set(key(record), structuredClone(record));
      return { acknowledged: true };
    }),
    updateOne: vi.fn(async (filter, update) => {
      const record = [...reservations.values()].find(
        (entry) =>
          entry.tenantId === filter.tenantId &&
          entry.workspaceId === filter.workspaceId &&
          entry.accountId === filter.accountId &&
          entry.reservationId === filter.reservationId,
      );
      if (!record || record.status !== filter.status) return { matchedCount: 0 };
      Object.assign(record, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }),
    find: vi.fn((filter) => ({
      sort: () => ({
        limit: () => ({
          toArray: async () =>
            [...reservations.values()]
              .filter((record) => record.status === "reserved" && record.expiresAt <= filter.expiresAt.$lte)
              .slice(0, 100),
        }),
      }),
    })),
  };
  const session = { withTransaction: vi.fn(async (work) => work()), endSession: vi.fn(async () => {}) };
  const client = { startSession: vi.fn(() => session) };
  const store = createMongoAccountReservationStore({ client, accountsCollection, reservationsCollection });
  return { store, account, reservations, accountsCollection, reservationsCollection, client, session };
}

describe("MongoDB account-wide OQ-15/OQ-18 entry reservations", () => {
  it("creates the account and reservation indexes", async () => {
    const h = makeHarness();
    await h.store.ensureIndexes();
    expect(h.accountsCollection.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, accountId: 1 },
      { unique: true, name: "uq_execution_account_state_scope" },
    );
    expect(h.reservationsCollection.createIndex).toHaveBeenCalledTimes(3);
  });

  it("reads the authoritative account snapshot within the requested tenant/workspace/account scope", async () => {
    const h = makeHarness();
    const snapshot = await h.store.getAccount(scope);
    expect(snapshot).toMatchObject({
      ...scope,
      status: "active",
      version: 7,
      availableCashMinor: 100_000,
      exposureMinor: 0,
      emergencyStopLatched: false,
    });
    expect(h.accountsCollection.findOne).toHaveBeenCalledWith(scope);
    expect(Object.isFrozen(snapshot)).toBe(true);
  });

  it("rejects accessor-backed authoritative account snapshots without invoking getters", async () => {
    const h = makeHarness();
    let getterCalled = false;
    const unsafeAccount = { ...h.account };
    Object.defineProperty(unsafeAccount, "availableCashMinor", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 100_000;
      },
    });
    h.accountsCollection.findOne.mockResolvedValueOnce(unsafeAccount);
    await expect(h.store.getAccount(scope)).rejects.toThrow(/cannot contain symbols or accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects inherited authoritative account snapshots", async () => {
    const h = makeHarness();
    const inheritedAccount = Object.assign(Object.create({ availableCashMinor: 100_000 }), {
      ...h.account,
    });
    delete inheritedAccount.availableCashMinor;
    h.accountsCollection.findOne.mockResolvedValueOnce(inheritedAccount);
    await expect(h.store.getAccount(scope)).rejects.toThrow(/plain own-data record/);
  });

  it("rejects accessor-backed and inherited account lookup options without invoking getters", async () => {
    const h = makeHarness();
    let getterCalled = false;
    const accessorOptions = { workspaceId: scope.workspaceId, accountId: scope.accountId };
    Object.defineProperty(accessorOptions, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return scope.tenantId;
      },
    });
    await expect(h.store.getAccount(accessorOptions)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(h.accountsCollection.findOne).not.toHaveBeenCalled();

    const inheritedOptions = Object.assign(Object.create({ tenantId: scope.tenantId }), {
      workspaceId: scope.workspaceId,
      accountId: scope.accountId,
    });
    await expect(h.store.getAccount(inheritedOptions)).rejects.toThrow(/plain data record/);
    expect(h.accountsCollection.findOne).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed reservation options before database access", async () => {
    const h = makeHarness();
    let getterCalled = false;
    const unsafe = { ...input };
    Object.defineProperty(unsafe, "notionalMinor", {
      enumerable: true,
      get() {
        getterCalled = true;
        return input.notionalMinor;
      },
    });
    await expect(h.store.reserveEntry(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(h.accountsCollection.findOne).not.toHaveBeenCalled();
    expect(h.session.withTransaction).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed expiry options without invoking getters", async () => {
    const h = makeHarness();
    let getterCalled = false;
    const unsafe = { limit: 10 };
    Object.defineProperty(unsafe, "now", {
      enumerable: true,
      get() {
        getterCalled = true;
        return now;
      },
    });
    await expect(h.store.expireDue(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(h.reservationsCollection.find).not.toHaveBeenCalled();
  });

  it("rejects object-coercive date inputs before any reservation database operation", async () => {
    const h = makeHarness();
    let coercionCalled = false;
    const unsafeDate = {
      valueOf() {
        coercionCalled = true;
        throw new Error("untrusted date coercion executed");
      },
    };

    await expect(h.store.reserveEntry({ ...input, expiresAt: unsafeDate })).rejects.toThrow(
      /Date, string or numeric timestamp/,
    );
    await expect(h.store.expireDue({ now: unsafeDate })).rejects.toThrow(/Date, string or numeric timestamp/);

    expect(coercionCalled).toBe(false);
    expect(h.session.withTransaction).not.toHaveBeenCalled();
    expect(h.reservationsCollection.find).not.toHaveBeenCalled();
  });

  it("returns null when the authoritative account snapshot does not exist", async () => {
    const h = makeHarness();
    h.accountsCollection.findOne.mockResolvedValueOnce(null);
    await expect(h.store.getAccount(scope)).resolves.toBeNull();
  });

  it("rejects incomplete authoritative account snapshots", async () => {
    const h = makeHarness();
    h.accountsCollection.findOne.mockResolvedValueOnce({ ...scope, status: "active", version: 1 });
    await expect(h.store.getAccount(scope)).rejects.toThrow(/invalid availableCashMinor/);
  });

  it("rejects caller-classified adds before reading account state or opening a transaction", async () => {
    const h = makeHarness();
    await expect(h.store.reserveEntry({ ...input, opensPosition: false })).rejects.toThrow(
      /authoritative instrument inventory/,
    );
    expect(h.accountsCollection.findOne).not.toHaveBeenCalled();
    expect(h.session.withTransaction).not.toHaveBeenCalled();
    expect(h.reservationsCollection.insertOne).not.toHaveBeenCalled();
  });

  it("refuses to commit a legacy add reservation without authoritative instrument inventory", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    const stored = [...h.reservations.values()][0];
    stored.opensPosition = false;
    const result = await h.store.commitEntry({
      ...scope,
      reservationId: input.reservationId,
      expectedAccountVersion: 8,
      now,
    });
    expect(result.status).toBe("position_inventory_required");
    expect(h.account).toMatchObject({
      reservedCashMinor: 20_100,
      reservedExposureMinor: 20_000,
      reservedOpenPositions: 1,
      version: 8,
    });
    expect(stored.status).toBe("reserved");
  });

  it("reserves cash, exposure and position capacity in one transaction", async () => {
    const h = makeHarness();
    const result = await h.store.reserveEntry(input);
    expect(result.status).toBe("created");
    expect(h.account).toMatchObject({
      reservedCashMinor: 20_100,
      reservedExposureMinor: 20_000,
      reservedOpenPositions: 1,
      version: 8,
    });
    expect(h.session.withTransaction).toHaveBeenCalledOnce();
    expect(h.session.endSession).toHaveBeenCalledOnce();
  });

  it("returns replay for the same intent and conflict for changed intent", async () => {
    const h = makeHarness();
    const first = await h.store.reserveEntry(input);
    const replay = await h.store.reserveEntry({ ...input, expectedAccountVersion: 8 });
    const conflict = await h.store.reserveEntry({
      ...input,
      expectedAccountVersion: 8,
      quantity: 3,
      notionalMinor: 30_000,
    });
    expect(first.status).toBe("created");
    expect(replay.status).toBe("replay");
    expect(conflict.status).toBe("conflict");
    expect(h.account.reservedCashMinor).toBe(20_100);
  });

  it("fails closed on stale account versions, insufficient cash and position limits", async () => {
    const stale = makeHarness();
    expect((await stale.store.reserveEntry({ ...input, expectedAccountVersion: 6 })).status).toBe(
      "account_version_conflict",
    );

    const cash = makeHarness({ availableCashMinor: 10_000 });
    expect((await cash.store.reserveEntry(input)).status).toBe("insufficient_cash");

    const positions = makeHarness({ openPositions: 3 });
    expect((await positions.store.reserveEntry(input)).status).toBe("open_position_limit");
  });

  it("blocks new reservations when account emergency stop or daily loss is breached", async () => {
    const stopped = makeHarness({ emergencyStopLatched: true });
    await expect(stopped.store.reserveEntry(input)).rejects.toThrow(/risk limits block/);
    const loss = makeHarness({ dailyLossFraction: 0.03 });
    await expect(loss.store.reserveEntry(input)).rejects.toThrow(/risk limits block/);
  });

  it("commits a reservation against account cash and exposure using a version check", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    const result = await h.store.commitEntry({
      ...scope,
      reservationId: input.reservationId,
      expectedAccountVersion: 8,
      now,
    });
    expect(result.status).toBe("committed");
    expect(h.account).toMatchObject({
      availableCashMinor: 79_900,
      reservedCashMinor: 0,
      exposureMinor: 20_000,
      reservedExposureMinor: 0,
      openPositions: 1,
      reservedOpenPositions: 0,
      version: 9,
    });
  });

  it("refuses to commit when account risk has tripped after reservation", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    h.account.emergencyStopLatched = true;
    await expect(
      h.store.commitEntry({
        ...scope,
        reservationId: input.reservationId,
        expectedAccountVersion: 8,
        now,
      }),
    ).rejects.toThrow(/risk limits block/);
    expect(h.account.reservedCashMinor).toBe(20_100);
  });

  it("refuses a commit when reconciled account cash can no longer cover the reservation", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    h.account.availableCashMinor = 10_000;
    expect(
      (
        await h.store.commitEntry({
          ...scope,
          reservationId: input.reservationId,
          expectedAccountVersion: 8,
          now,
        })
      ).status,
    ).toBe("insufficient_cash_at_commit");
    expect(h.account.reservedCashMinor).toBe(20_100);
  });

  it("allows release while the emergency stop is latched", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    h.account.emergencyStopLatched = true;
    const result = await h.store.release({
      ...scope,
      reservationId: input.reservationId,
      expectedAccountVersion: 8,
      now,
    });
    expect(result.status).toBe("released");
    expect(h.account).toMatchObject({
      reservedCashMinor: 0,
      reservedExposureMinor: 0,
      reservedOpenPositions: 0,
      version: 9,
    });
  });

  it("releases capacity even after the account is disabled", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    h.account.status = "disabled";
    const result = await h.store.release({
      ...scope,
      reservationId: input.reservationId,
      expectedAccountVersion: 8,
      now,
    });
    expect(result.status).toBe("released");
    expect(h.account.reservedCashMinor).toBe(0);
    expect(h.account.reservedExposureMinor).toBe(0);
  });

  it("rejects malformed or accessor-backed persisted reservations before account mutation", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    const stored = [...h.reservations.values()][0];
    const unsafe = { ...stored };
    let getterCalled = false;
    Object.defineProperty(unsafe, "cashMinor", {
      enumerable: true,
      get() {
        getterCalled = true;
        return stored.cashMinor;
      },
    });
    h.reservationsCollection.findOne.mockResolvedValueOnce(unsafe);
    await expect(
      h.store.commitEntry({
        ...scope,
        reservationId: input.reservationId,
        expectedAccountVersion: 8,
        now,
      }),
    ).rejects.toThrow(/accessors are forbidden/);
    expect(getterCalled).toBe(false);
    expect(h.account.reservedCashMinor).toBe(20_100);

    const malformed = { ...stored, cashMinor: stored.exposureMinor - 1 };
    h.reservationsCollection.findOne.mockResolvedValueOnce(malformed);
    await expect(
      h.store.commitEntry({
        ...scope,
        reservationId: input.reservationId,
        expectedAccountVersion: 8,
        now,
      }),
    ).rejects.toThrow(/scope or lifecycle fields are invalid/);
    expect(h.account.reservedCashMinor).toBe(20_100);
  });

  it("validates persisted reservation replay records and expiry account snapshots", async () => {
    const replay = makeHarness();
    await replay.store.reserveEntry(input);
    const stored = [...replay.reservations.values()][0];
    replay.reservationsCollection.findOne.mockResolvedValueOnce({ ...stored, injected: true });
    await expect(replay.store.reserveEntry({ ...input, expectedAccountVersion: 8 })).rejects.toThrow(
      /supported own data properties/,
    );
    expect(replay.account.reservedCashMinor).toBe(20_100);

    const expiry = makeHarness();
    await expiry.store.reserveEntry(input);
    const unsafeAccount = { ...expiry.account };
    let getterCalled = false;
    Object.defineProperty(unsafeAccount, "version", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 8;
      },
    });
    expiry.accountsCollection.findOne.mockResolvedValueOnce(unsafeAccount);
    await expect(expiry.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") })).rejects.toThrow(
      /symbols or accessors/,
    );
    expect(getterCalled).toBe(false);
    expect(expiry.account.reservedCashMinor).toBe(20_100);
  });

  it("expires swept reservations and releases their account capacity", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    const result = await h.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") });
    expect(result).toHaveLength(1);
    expect(result[0].status).toBe("expired");
    expect(h.account).toMatchObject({
      reservedCashMinor: 0,
      reservedExposureMinor: 0,
      reservedOpenPositions: 0,
      version: 9,
    });
    expect([...h.reservations.values()][0].status).toBe("expired");
  });

  it("validates the complete expiry batch before reading or changing any account", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    const record = [...h.reservations.values()][0];
    h.accountsCollection.findOne.mockClear();
    const unsafe = { ...record };
    let getterCalled = false;
    Object.defineProperty(unsafe, "cashMinor", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("cash getter executed");
      },
    });
    h.reservationsCollection.find.mockReturnValue({
      sort: () => ({ limit: () => ({ toArray: async () => [record, unsafe] }) }),
    });

    await expect(h.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") })).rejects.toThrow(
      /own data properties|accessors are forbidden/,
    );
    expect(getterCalled).toBe(false);
    expect(h.accountsCollection.findOne).not.toHaveBeenCalled();
    expect(h.account.reservedCashMinor).toBe(20_100);
  });

  it("rejects duplicate and sparse expiry batches before processing", async () => {
    const duplicate = makeHarness();
    await duplicate.store.reserveEntry(input);
    const record = [...duplicate.reservations.values()][0];
    duplicate.accountsCollection.findOne.mockClear();
    duplicate.reservationsCollection.find.mockReturnValue({
      sort: () => ({ limit: () => ({ toArray: async () => [record, record] }) }),
    });
    await expect(duplicate.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") })).rejects.toThrow(
      /duplicate/,
    );
    expect(duplicate.accountsCollection.findOne).not.toHaveBeenCalled();

    const sparse = makeHarness();
    await sparse.store.reserveEntry(input);
    const sparseBatch = new Array(2);
    sparseBatch[0] = [...sparse.reservations.values()][0];
    sparse.accountsCollection.findOne.mockClear();
    sparse.reservationsCollection.find.mockReturnValue({
      sort: () => ({ limit: () => ({ toArray: async () => sparseBatch }) }),
    });
    await expect(sparse.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") })).rejects.toThrow(
      /sparse/,
    );
    expect(sparse.accountsCollection.findOne).not.toHaveBeenCalled();
  });

  it("rejects custom-prototype and extra-property expiry batches before processing", async () => {
    const customPrototype = makeHarness();
    await customPrototype.store.reserveEntry(input);
    const record = [...customPrototype.reservations.values()][0];
    customPrototype.accountsCollection.findOne.mockClear();
    const customBatch = Object.setPrototypeOf([record], { injected: true });
    customPrototype.reservationsCollection.find.mockReturnValue({
      sort: () => ({ limit: () => ({ toArray: async () => customBatch }) }),
    });
    await expect(
      customPrototype.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") }),
    ).rejects.toThrow(/non-standard array/);
    expect(customPrototype.accountsCollection.findOne).not.toHaveBeenCalled();

    const extraProperty = makeHarness();
    await extraProperty.store.reserveEntry(input);
    const extraRecord = [...extraProperty.reservations.values()][0];
    extraProperty.accountsCollection.findOne.mockClear();
    const extraBatch = [extraRecord];
    Object.defineProperty(extraBatch, "unexpected", { value: true, enumerable: true });
    extraProperty.reservationsCollection.find.mockReturnValue({
      sort: () => ({ limit: () => ({ toArray: async () => extraBatch }) }),
    });
    await expect(
      extraProperty.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") }),
    ).rejects.toThrow(/sparse or accessor-backed/);
    expect(extraProperty.accountsCollection.findOne).not.toHaveBeenCalled();
  });

  it("rechecks the current reservation deadline inside the transaction before expiring", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    const staleSweepCandidate = structuredClone([...h.reservations.values()][0]);
    const currentRecord = [...h.reservations.values()][0];
    currentRecord.expiresAt = new Date("2026-12-25T10:10:00.000Z");
    h.reservationsCollection.find.mockReturnValue({
      sort: () => ({ limit: () => ({ toArray: async () => [staleSweepCandidate] }) }),
    });

    const result = await h.store.expireDue({ now: new Date("2026-12-25T10:06:00.000Z") });

    expect(result[0].status).toBe("not_due");
    expect(currentRecord.status).toBe("reserved");
    expect(h.account).toMatchObject({
      reservedCashMinor: 20_100,
      reservedExposureMinor: 20_000,
      reservedOpenPositions: 1,
      version: 8,
    });
  });

  it("does not commit an expired reservation or accept an expired deadline", async () => {
    const h = makeHarness();
    await h.store.reserveEntry(input);
    expect(
      (
        await h.store.commitEntry({
          ...scope,
          reservationId: input.reservationId,
          expectedAccountVersion: 8,
          now: new Date("2026-12-25T10:06:00.000Z"),
        })
      ).status,
    ).toBe("expired");
    expect(h.account).toMatchObject({
      reservedCashMinor: 0,
      reservedExposureMinor: 0,
      reservedOpenPositions: 0,
      version: 9,
    });
    expect([...h.reservations.values()][0].status).toBe("expired");
    await expect(
      h.store.reserveEntry({
        ...input,
        idempotencyKey: "intent-expired",
        reservationId: "reservation-expired",
        expiresAt: now,
      }),
    ).rejects.toThrow(/future/);
  });
  it("normalizes Date inputs using the built-in Date brand method without invoking overrides", async () => {
    const h = makeHarness();
    let getterCalled = false;
    const unsafeNow = new Date(now);
    const unsafeExpiry = new Date(input.expiresAt);
    Object.defineProperty(unsafeNow, "getTime", {
      configurable: true,
      get() {
        getterCalled = true;
        throw new Error("overridden Date getTime getter executed");
      },
    });
    Object.defineProperty(unsafeExpiry, "getTime", {
      configurable: true,
      value() {
        getterCalled = true;
        throw new Error("overridden Date getTime method executed");
      },
    });

    const result = await h.store.reserveEntry({
      ...input,
      now: unsafeNow,
      expiresAt: unsafeExpiry,
    });

    expect(result.status).toBe("created");
    expect(getterCalled).toBe(false);
    expect(h.account.reservedCashMinor).toBe(20_100);
  });
});
