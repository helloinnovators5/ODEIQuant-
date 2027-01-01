import { describe, expect, it, vi } from "vitest";
import { executePaperWorkflow } from "./execution-workflow.mjs";
import { applyFill as applyPaperFill, createVirtualPortfolio } from "./paper-trading.mjs";

const base = {
  tenantId: "00000000-0000-4000-8000-000000000301",
  workspaceId: "00000000-0000-4000-8000-000000000302",
  accountId: "00000000-0000-4000-8000-000000000399",
  orderId: "00000000-0000-4000-8000-000000000303",
  strategyVersion: "trend-1.0.0",
  instrument: "AAPL",
  side: "buy",
  quantity: 10,
  limitPriceMinor: 1_000,
  feeMinor: 5,
  idempotencyKey: "paper_flow_0001",
  riskPolicy: {
    policyVersion: "risk-v1",
    accountEnabled: true,
    strategyEnabled: true,
    killSwitchActive: false,
    currentExposure: 0,
    maxAbsoluteExposure: 100_000,
    dailyLoss: 0,
    maxDailyLoss: 10_000,
    dailyLossFraction: 0,
    drawdown: 0,
    maxDrawdown: 0.15,
    openPositions: 0,
    maxOpenPositions: 3,
    stopAttached: true,
    emergencyStopLatched: false,
    marketDataAgeMs: 100,
    maxMarketDataAgeMs: 2_000,
  },
  portfolio: createVirtualPortfolio({ portfolioId: "paper-flow", startingCashMinor: 100_000 }),
  nowMs: 1_000,
};

function createIdempotencyStore() {
  const records = new Map();
  return {
    reserve: vi.fn(async ({ tenantId, workspaceId, accountId, idempotencyKey, intent }) => {
      const key = [tenantId, workspaceId, accountId, idempotencyKey].join(":");
      const existing = records.get(key);
      if (existing) {
        return {
          status: JSON.stringify(existing) === JSON.stringify(intent) ? "replay" : "conflict",
        };
      }
      records.set(key, intent);
      return { status: "created" };
    }),
  };
}

function createOrderStore() {
  const records = new Map();
  const events = new Map();
  return {
    records,
    create: vi.fn(async (order) => {
      const existing = records.get(order.orderId);
      if (existing) {
        return {
          status: JSON.stringify(existing) === JSON.stringify(order) ? "replay" : "conflict",
          order: existing,
        };
      }
      records.set(order.orderId, structuredClone(order));
      return { status: "created", order: structuredClone(order) };
    }),
    get: vi.fn(async ({ orderId }) => {
      const order = records.get(orderId);
      return order ? Object.freeze(structuredClone(order)) : null;
    }),
    transition: vi.fn(async ({ orderId, expectedVersion, eventId, nextOrder }) => {
      const existing = records.get(orderId);
      if (!existing) return { status: "not_found" };
      if (events.has(eventId)) return { status: "replay", order: structuredClone(existing) };
      if (existing.version !== expectedVersion) {
        return { status: "version_conflict", order: structuredClone(existing) };
      }
      records.set(orderId, structuredClone(nextOrder));
      events.set(eventId, true);
      return { status: "updated", order: structuredClone(nextOrder) };
    }),
    recordFill: vi.fn(async ({ orderId, expectedVersion, eventId, fill }) => {
      const existing = records.get(orderId);
      if (!existing) return { status: "not_found" };
      const prior = (existing.fillEvents ?? []).find((item) => item.eventId === eventId);
      if (prior) return { status: "replay", order: structuredClone(existing) };
      if (existing.version !== expectedVersion) {
        return { status: "version_conflict", order: structuredClone(existing) };
      }
      const nextOrder = {
        ...existing,
        status: fill.quantity === Number(existing.quantity) ? "filled" : "partially_filled",
        version: expectedVersion + 1,
        fillEvents: [
          ...(existing.fillEvents ?? []),
          {
            eventId,
            ...fill,
            notionalMinor: fill.quantity * fill.priceMinor,
          },
        ],
      };
      records.set(orderId, structuredClone(nextOrder));
      events.set(eventId, true);
      return { status: "recorded", order: structuredClone(nextOrder) };
    }),
  };
}

function createPaperPortfolioStore({ failFirstApply = false } = {}) {
  let snapshot = null;
  const fills = new Map();
  return {
    fills,
    get: vi.fn(async () => (snapshot ? structuredClone(snapshot) : null)),
    create: vi.fn(async ({ tenantId, workspaceId, portfolioId, startingCashMinor }) => {
      if (snapshot) return { status: "replay" };
      snapshot = {
        tenantId,
        workspaceId,
        portfolioId,
        version: 1,
        portfolio: createVirtualPortfolio({ portfolioId, startingCashMinor }),
      };
      return { status: "created" };
    }),
    applyFill: vi.fn(async ({ fillId, expectedVersion, fill }) => {
      if (failFirstApply) {
        failFirstApply = false;
        throw new Error("simulated portfolio persistence interruption");
      }
      const fingerprint = JSON.stringify(fill);
      if (fills.has(fillId)) {
        return {
          status: fills.get(fillId) === fingerprint ? "replay" : "conflict",
          version: snapshot.version,
          portfolio: structuredClone(snapshot.portfolio),
        };
      }
      if (!snapshot || snapshot.version !== expectedVersion) {
        return { status: "version_conflict" };
      }
      const next = applyPaperFill({ portfolio: snapshot.portfolio, fill });
      if (next.rejected) {
        return { status: "rejected", rejection: next.rejected };
      }
      snapshot = { ...snapshot, version: snapshot.version + 1, portfolio: next };
      fills.set(fillId, fingerprint);
      return {
        status: "applied",
        version: snapshot.version,
        portfolio: structuredClone(snapshot.portfolio),
      };
    }),
  };
}

const durablePortfolio = createVirtualPortfolio({
  portfolioId: "00000000-0000-4000-8000-000000000398",
  startingCashMinor: 100_000,
});

describe("OQ-11/OQ-14/OQ-15/OQ-16 cross-module paper execution workflow", () => {
  it("persists every paper order transition and returns the durable order on replay", async () => {
    const idempotencyStore = createIdempotencyStore();
    const orderStore = createOrderStore();
    const first = await executePaperWorkflow({ ...base, idempotencyStore, orderStore });

    expect(first.outcome).toBe("paper_filled");
    expect(first.order).toMatchObject({ status: "filled", version: 5 });
    expect(orderStore.create).toHaveBeenCalledTimes(1);
    expect(orderStore.transition).toHaveBeenCalledTimes(3);
    expect(orderStore.records.get(base.orderId)).toMatchObject({
      status: "filled",
      version: 5,
      synthetic: true,
      executionMode: "simulation",
    });

    const replay = await executePaperWorkflow({
      ...base,
      idempotencyStore,
      orderStore,
      portfolio: first.portfolio,
    });
    expect(replay.outcome).toBe("recovery_required");
    expect(replay.recoveryReason).toBe("filled_order_requires_portfolio_reconciliation");
    expect(replay.order).toMatchObject({ orderId: base.orderId, status: "filled", version: 5 });
    expect(orderStore.create).toHaveBeenCalledTimes(1);
    expect(orderStore.transition).toHaveBeenCalledTimes(3);
    expect(replay.portfolio.fillCount).toBe(1);
  });

  it("requires recovery when an idempotency reservation exists but the durable order write is missing", async () => {
    const idempotencyStore = createIdempotencyStore();
    await executePaperWorkflow({ ...base, idempotencyStore });

    const orderStore = createOrderStore();
    const replay = await executePaperWorkflow({
      ...base,
      idempotencyStore,
      orderStore,
    });

    expect(replay.outcome).toBe("recovery_required");
    expect(replay.recoveryReason).toBe("durable_order_missing_after_idempotency_reservation");
    expect(replay.order).toBeNull();
    expect(orderStore.create).not.toHaveBeenCalled();
    expect(orderStore.transition).not.toHaveBeenCalled();
    expect(replay.liveExecutionAllowed).toBe(false);
  });

  it("fails closed when a durable order transition conflicts", async () => {
    const orderStore = createOrderStore();
    orderStore.transition.mockResolvedValue({
      status: "version_conflict",
      order: { ...base, status: "draft", version: 1 },
    });
    await expect(
      executePaperWorkflow({
        ...base,
        idempotencyStore: createIdempotencyStore(),
        orderStore,
      }),
    ).rejects.toThrow(/Durable simulation order transition conflicted/);
  });

  it("runs risk, intent, order lifecycle and virtual fill as one simulation path", async () => {
    const idempotencyStore = createIdempotencyStore();
    const result = await executePaperWorkflow({ ...base, idempotencyStore });

    expect(result.outcome).toBe("paper_filled");
    expect(result.intent.notionalMinor).toBe(10_000);
    expect(result.risk.allowed).toBe(true);
    expect(result.order).toMatchObject({
      status: "filled",
      executionMode: "simulation",
      synthetic: true,
      version: 5,
      riskPolicyVersion: "risk-v1",
    });
    expect(result.portfolio).toMatchObject({
      cashMinor: 89_995,
      fillCount: 1,
      positions: [{ instrument: "AAPL", quantity: 10, averageCostMinor: 1_000 }],
    });
    expect(result.liveExecutionAllowed).toBe(false);
    expect(idempotencyStore.reserve).toHaveBeenCalledTimes(1);
  });

  it("rejects risk breaches before reserving an intent or submitting an order", async () => {
    const idempotencyStore = createIdempotencyStore();
    const result = await executePaperWorkflow({
      ...base,
      riskPolicy: { ...base.riskPolicy, killSwitchActive: true },
      idempotencyStore,
    });
    expect(result.outcome).toBe("risk_rejected");
    expect(result.order.status).toBe("rejected");
    expect(result.reasons).toContain("kill_switch_active");
    expect(idempotencyStore.reserve).not.toHaveBeenCalled();
    expect(result.portfolio).toBe(base.portfolio);
  });

  it("rejects autonomous daily-loss, position, stop and latched-emergency breaches before reservation", async () => {
    const scenarios = [
      [{ dailyLossFraction: 0.03 }, "autonomous_daily_loss_limit"],
      [{ openPositions: 3 }, "open_position_limit"],
      [{ stopAttached: false }, "protective_stop_missing"],
      [{ emergencyStopLatched: true }, "emergency_stop_latched"],
    ];
    for (const [overrides, reason] of scenarios) {
      const idempotencyStore = createIdempotencyStore();
      const result = await executePaperWorkflow({
        ...base,
        riskPolicy: { ...base.riskPolicy, ...overrides },
        idempotencyStore,
      });
      expect(result.outcome).toBe("risk_rejected");
      expect(result.reasons).toContain(reason);
      expect(idempotencyStore.reserve).not.toHaveBeenCalled();
      expect(result.portfolio).toBe(base.portfolio);
    }
  });

  it("returns a replay without creating a second order or applying a second fill", async () => {
    const idempotencyStore = createIdempotencyStore();
    const first = await executePaperWorkflow({ ...base, idempotencyStore });
    const replay = await executePaperWorkflow({
      ...base,
      orderId: "00000000-0000-4000-8000-000000000304",
      idempotencyStore,
      portfolio: first.portfolio,
    });
    expect(first.outcome).toBe("paper_filled");
    expect(replay.outcome).toBe("idempotent_replay");
    expect(replay.order).toBeNull();
    expect(replay.portfolio).toBe(first.portfolio);
    expect(replay.portfolio.fillCount).toBe(1);
  });

  it("rejects reuse of an idempotency key for a different intent", async () => {
    const idempotencyStore = createIdempotencyStore();
    await executePaperWorkflow({ ...base, idempotencyStore });
    await expect(
      executePaperWorkflow({
        ...base,
        quantity: 11,
        orderId: "00000000-0000-4000-8000-000000000305",
        idempotencyStore,
      }),
    ).rejects.toThrow(/Idempotency conflict/);
  });

  it("records insufficient virtual cash as a rejected order without changing the portfolio", async () => {
    const idempotencyStore = createIdempotencyStore();
    const poorPortfolio = createVirtualPortfolio({ portfolioId: "poor-paper", startingCashMinor: 1 });
    const result = await executePaperWorkflow({
      ...base,
      portfolio: poorPortfolio,
      idempotencyStore,
    });
    expect(result.outcome).toBe("paper_fill_rejected");
    expect(result.order.status).toBe("rejected");
    expect(result.fill.reason).toBe("insufficient_virtual_cash");
    expect(result.portfolio).toBe(poorPortfolio);
  });

  it("requires the durable idempotency boundary and rejects unsafe notionals", async () => {
    await expect(executePaperWorkflow({ ...base })).rejects.toThrow(/idempotency store/);
    await expect(
      executePaperWorkflow({
        ...base,
        quantity: Number.MAX_SAFE_INTEGER,
        limitPriceMinor: 2,
        idempotencyStore: createIdempotencyStore(),
      }),
    ).rejects.toThrow(/safe integer range/);
  });
  it("uses the persisted emergency-stop latch instead of a caller-supplied false value", async () => {
    const idempotencyStore = createIdempotencyStore();
    const emergencyStopStore = {
      observe: vi.fn(async () => ({ latched: true, reason: "daily_loss_limit", revision: 1 })),
    };
    const result = await executePaperWorkflow({
      ...base,
      accountId: "paper-account-1",
      emergencyStopStore,
      idempotencyStore,
    });

    expect(result.outcome).toBe("risk_rejected");
    expect(result.reasons).toContain("emergency_stop_latched");
    expect(emergencyStopStore.observe).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: base.tenantId,
        workspaceId: base.workspaceId,
        accountId: "paper-account-1",
        drawdown: 0,
        dailyLossFraction: 0,
      }),
    );
    expect(idempotencyStore.reserve).not.toHaveBeenCalled();
  });

  it("fails closed when durable emergency-stop persistence is unavailable", async () => {
    const idempotencyStore = createIdempotencyStore();
    const emergencyStopStore = {
      observe: vi.fn(async () => {
        throw new Error("emergency-stop database unavailable");
      }),
    };

    await expect(
      executePaperWorkflow({
        ...base,
        accountId: "paper-account-1",
        emergencyStopStore,
        idempotencyStore,
      }),
    ).rejects.toThrow("emergency-stop database unavailable");
    expect(idempotencyStore.reserve).not.toHaveBeenCalled();
  });

  it("rejects missing account scope before observing durable emergency-stop state", async () => {
    await expect(
      executePaperWorkflow({
        ...base,
        accountId: undefined,
        emergencyStopStore: { observe: vi.fn() },
        idempotencyStore: createIdempotencyStore(),
      }),
    ).rejects.toThrow(/accountId/);
  });
  it("uses a signed exposure projection for sell-side paper risk evaluation", async () => {
    const result = await executePaperWorkflow({
      tenantId: "00000000-0000-4000-8000-000000000001",
      workspaceId: "00000000-0000-4000-8000-000000000002",
      accountId: "account-a",
      orderId: "00000000-0000-4000-8000-000000000796",
      strategyVersion: "strategy-v1",
      instrument: "TEST",
      side: "sell",
      quantity: 1,
      limitPriceMinor: 10,
      idempotencyKey: "sell-projection-idempotency-001",
      riskPolicy: {
        policyVersion: "policy-v1",
        accountEnabled: false,
        strategyEnabled: true,
        killSwitchActive: false,
        currentExposure: Number.MAX_SAFE_INTEGER - 5,
        maxAbsoluteExposure: Number.MAX_SAFE_INTEGER,
        dailyLoss: 0,
        maxDailyLoss: 1,
        drawdown: 0,
        maxDrawdown: 0.15,
        marketDataAgeMs: 0,
        maxMarketDataAgeMs: 60_000,
        dailyLossFraction: 0,
        openPositions: 1,
        maxOpenPositions: 3,
        stopAttached: true,
        emergencyStopLatched: false,
      },
      portfolio: {
        portfolioId: "paper-sell-projection",
        startingCashMinor: 1_000,
        cashMinor: 1_000,
        positions: [],
        fillCount: 0,
      },
      idempotencyStore: { reserve: async () => ({ status: "created" }) },
    });
    expect(result.outcome).toBe("risk_rejected");
    expect(result.risk.reasons).toContain("account_disabled");
    expect(result.risk.observed.proposedExposure).toBe(Number.MAX_SAFE_INTEGER - 15);
  });

  it("blocks sell-side account execution before reading or reserving buy-side capacity", async () => {
    const accountReservations = {
      getAccount: vi.fn(),
      reserveEntry: vi.fn(),
      commitEntry: vi.fn(),
      release: vi.fn(),
    };
    await expect(
      executePaperWorkflow({
        ...base,
        side: "sell",
        idempotencyStore: createIdempotencyStore(),
        accountReservations,
      }),
    ).rejects.toThrow(/buy-side paper entries only; sell execution is blocked/);
    expect(accountReservations.getAccount).not.toHaveBeenCalled();
    expect(accountReservations.reserveEntry).not.toHaveBeenCalled();
    expect(accountReservations.commitEntry).not.toHaveBeenCalled();
  });

  it("reserves and commits a paper entry against authoritative account capacity", async () => {
    const accountReservations = {
      getAccount: vi.fn(async () => ({
        status: "active",
        version: 7,
        availableCashMinor: 100_000,
        reservedCashMinor: 0,
        exposureMinor: 0,
        reservedExposureMinor: 0,
        maxExposureMinor: 100_000,
        openPositions: 0,
        reservedOpenPositions: 0,
        maxOpenPositions: 3,
        dailyLossFraction: 0,
        drawdown: 0,
        emergencyStopLatched: false,
      })),
      reserveEntry: vi.fn(async () => ({
        status: "created",
        reservation: { reservationId: base.orderId, accountVersion: 8 },
      })),
      commitEntry: vi.fn(async () => ({ status: "committed" })),
      release: vi.fn(async () => ({ status: "released" })),
    };
    const result = await executePaperWorkflow({
      ...base,
      idempotencyStore: createIdempotencyStore(),
      accountReservations,
    });
    expect(result.outcome).toBe("paper_filled");
    expect(accountReservations.reserveEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: base.tenantId,
        workspaceId: base.workspaceId,
        accountId: base.accountId,
        reservationId: base.orderId,
        expectedAccountVersion: 7,
        notionalMinor: 10_000,
      }),
    );
    expect(accountReservations.commitEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        reservationId: base.orderId,
        expectedAccountVersion: 8,
      }),
    );
    expect(accountReservations.release).not.toHaveBeenCalled();
  });

  it("rejects caller-understated exposure using the authoritative account snapshot", async () => {
    const accountReservations = {
      getAccount: vi.fn(async () => ({
        status: "active",
        version: 7,
        availableCashMinor: 100_000,
        reservedCashMinor: 0,
        exposureMinor: 95_000,
        reservedExposureMinor: 0,
        maxExposureMinor: 100_000,
        openPositions: 1,
        reservedOpenPositions: 0,
        maxOpenPositions: 3,
        dailyLossFraction: 0,
        drawdown: 0,
        emergencyStopLatched: false,
      })),
      reserveEntry: vi.fn(),
      commitEntry: vi.fn(),
      release: vi.fn(),
    };
    const result = await executePaperWorkflow({
      ...base,
      riskPolicy: { ...base.riskPolicy, currentExposure: 0 },
      idempotencyStore: createIdempotencyStore(),
      accountReservations,
    });
    expect(result.outcome).toBe("risk_rejected");
    expect(result.reasons).toContain("absolute_exposure_limit");
    expect(accountReservations.reserveEntry).not.toHaveBeenCalled();
  });

  it("fails closed when authoritative account capacity cannot be reserved", async () => {
    const accountReservations = {
      getAccount: vi.fn(async () => ({
        status: "active",
        version: 7,
        availableCashMinor: 100_000,
        reservedCashMinor: 0,
        exposureMinor: 0,
        reservedExposureMinor: 0,
        maxExposureMinor: 100_000,
        openPositions: 0,
        reservedOpenPositions: 0,
        maxOpenPositions: 3,
        dailyLossFraction: 0,
        drawdown: 0,
        emergencyStopLatched: false,
      })),
      reserveEntry: vi.fn(async () => ({ status: "insufficient_cash" })),
      commitEntry: vi.fn(),
      release: vi.fn(),
    };
    const idempotencyStore = createIdempotencyStore();
    await expect(
      executePaperWorkflow({
        ...base,
        idempotencyStore,
        accountReservations,
      }),
    ).rejects.toThrow(/account reservation was not granted/);
    expect(idempotencyStore.reserve).not.toHaveBeenCalled();
    expect(accountReservations.commitEntry).not.toHaveBeenCalled();
  });
  it("releases a newly-created account reservation when execution idempotency conflicts", async () => {
    const getAccount = vi
      .fn()
      .mockResolvedValueOnce({
        status: "active",
        version: 7,
        availableCashMinor: 100_000,
        reservedCashMinor: 0,
        exposureMinor: 0,
        reservedExposureMinor: 0,
        maxExposureMinor: 100_000,
        openPositions: 0,
        reservedOpenPositions: 0,
        maxOpenPositions: 3,
        dailyLossFraction: 0,
        drawdown: 0,
        emergencyStopLatched: false,
      })
      .mockResolvedValueOnce({
        status: "active",
        version: 8,
        availableCashMinor: 100_000,
        reservedCashMinor: 10_005,
        exposureMinor: 0,
        reservedExposureMinor: 10_000,
        maxExposureMinor: 100_000,
        openPositions: 0,
        reservedOpenPositions: 1,
        maxOpenPositions: 3,
        dailyLossFraction: 0,
        drawdown: 0,
        emergencyStopLatched: false,
      });
    const accountReservations = {
      getAccount,
      reserveEntry: vi.fn(async () => ({
        status: "created",
        reservation: { reservationId: base.orderId, accountVersion: 8 },
      })),
      commitEntry: vi.fn(),
      release: vi.fn(async () => ({ status: "released" })),
    };
    const idempotencyStore = { reserve: vi.fn(async () => ({ status: "conflict" })) };
    await expect(executePaperWorkflow({ ...base, idempotencyStore, accountReservations })).rejects.toThrow(
      /Idempotency conflict/,
    );
    expect(accountReservations.release).toHaveBeenCalledWith(
      expect.objectContaining({
        reservationId: base.orderId,
        expectedAccountVersion: 8,
      }),
    );
  });
  it("requires reconciliation when durable fill recording does not commit", async () => {
    const idempotencyStore = createIdempotencyStore();
    const orderStore = createOrderStore();
    orderStore.recordFill.mockImplementation(async ({ orderId }) => ({
      status: "version_conflict",
      order: structuredClone(orderStore.records.get(orderId)),
    }));
    const result = await executePaperWorkflow({ ...base, idempotencyStore, orderStore });
    expect(result.outcome).toBe("recovery_required");
    expect(result.recoveryReason).toBe("durable_fill_recording_failed");
    expect(result.order).toMatchObject({ status: "submitted", version: 4 });
    expect(orderStore.recordFill).toHaveBeenCalledOnce();
    expect(orderStore.records.get(base.orderId)).toMatchObject({ status: "submitted", version: 4 });
  });

  it("persists the paper portfolio projection and reconciles it on idempotent replay", async () => {
    const idempotencyStore = createIdempotencyStore();
    const orderStore = createOrderStore();
    const paperPortfolioStore = createPaperPortfolioStore();
    const durableBase = { ...base, portfolio: durablePortfolio };
    const first = await executePaperWorkflow({
      ...durableBase,
      idempotencyStore,
      orderStore,
      paperPortfolioStore,
    });
    expect(first.outcome).toBe("paper_filled");
    expect(first.portfolio.fillCount).toBe(1);
    expect(paperPortfolioStore.create).toHaveBeenCalledOnce();
    expect(paperPortfolioStore.applyFill).toHaveBeenCalledOnce();

    const replay = await executePaperWorkflow({
      ...durableBase,
      idempotencyStore,
      orderStore,
      paperPortfolioStore,
    });
    expect(replay.outcome).toBe("paper_reconciled");
    expect(replay.portfolio.fillCount).toBe(1);
    expect(paperPortfolioStore.applyFill).toHaveBeenCalledTimes(2);
  });

  it("reports recovery-required after a durable order fill if portfolio projection fails, then reconciles on replay", async () => {
    const idempotencyStore = createIdempotencyStore();
    const orderStore = createOrderStore();
    const paperPortfolioStore = createPaperPortfolioStore({ failFirstApply: true });
    const durableBase = { ...base, portfolio: durablePortfolio };
    const first = await executePaperWorkflow({
      ...durableBase,
      idempotencyStore,
      orderStore,
      paperPortfolioStore,
    });
    expect(first.outcome).toBe("recovery_required");
    expect(first.recoveryReason).toBe("durable_paper_portfolio_reconciliation_failed");
    expect(orderStore.records.get(base.orderId)).toMatchObject({ status: "filled" });

    const replay = await executePaperWorkflow({
      ...durableBase,
      idempotencyStore,
      orderStore,
      paperPortfolioStore,
    });
    expect(replay.outcome).toBe("paper_reconciled");
    expect(replay.portfolio.fillCount).toBe(1);
  });
});
