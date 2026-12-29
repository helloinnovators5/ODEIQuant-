import { createExecutionIntent } from "./algorithmic-trading.mjs";
import { resolveExecutionMode } from "./broker-gateway.mjs";
import { createSimulatedOrder, transitionSimulatedOrder } from "./order-state-machine.mjs";
import { applyFill } from "./paper-trading.mjs";
import { evaluateAutonomousRiskGate } from "./risk-engine.mjs";

function requireObject(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} is required.`);
  }
  return value;
}

function transitionEventId(orderId, version) {
  if (!Number.isSafeInteger(version) || version < 1 || version > 0xffffffffffff) {
    throw new RangeError("Order transition version is outside the supported event ID range.");
  }
  return `${orderId.slice(0, -12)}${version.toString(16).padStart(12, "0")}`;
}

function requireAdapter(adapter, method, label) {
  if (typeof adapter?.[method] !== "function") {
    throw new TypeError(`${label} must implement ${method}().`);
  }
}

async function loadOrCreateDurablePortfolio(store, scope, initialPortfolio) {
  let current = await store.get(scope);
  if (current) return current;
  const created = await store.create({
    ...scope,
    startingCashMinor: initialPortfolio.startingCashMinor,
  });
  if (!created || !["created", "replay"].includes(created.status)) {
    throw new Error("Durable paper portfolio creation conflicted.");
  }
  current = await store.get(scope);
  if (current) return current;
  if (!Number.isSafeInteger(created.version) || !created.portfolio) {
    throw new Error("Durable paper portfolio creation returned an invalid state.");
  }
  return Object.freeze({
    ...scope,
    version: created.version,
    portfolio: created.portfolio,
  });
}

async function applyDurablePortfolioFill(store, scope, initialPortfolio, fillId, fill) {
  let current = await loadOrCreateDurablePortfolio(store, scope, initialPortfolio);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const result = await store.applyFill({
      ...scope,
      fillId,
      expectedVersion: current.version,
      fill,
    });
    if (result && ["applied", "replay"].includes(result.status) && result.portfolio) {
      return result;
    }
    if (!result || result.status !== "version_conflict") return result;
    current = await store.get(scope);
    if (!current) throw new Error("Durable paper portfolio disappeared during fill reconciliation.");
  }
  return Object.freeze({ status: "version_conflict" });
}

function readPersistedOrderFill(order) {
  if (!order || !Array.isArray(order.fillEvents) || order.version < 2) return null;
  const eventId = transitionEventId(order.orderId, order.version);
  const event = order.fillEvents.find((item) => item?.eventId === eventId);
  if (!event) return null;
  return Object.freeze({
    eventId,
    fill: Object.freeze({
      instrument: order.instrumentId,
      side: order.side,
      quantity: event.quantity,
      priceMinor: event.priceMinor,
      feeMinor: event.feeMinor ?? 0,
    }),
  });
}

/**
 * Run one isolated simulation execution across OQ-11, OQ-18, OQ-15 and OQ-14.
 *
 * idempotencyStore.reserve must atomically return {status:"created"|"replay"|"conflict"}.
 * Production implementations must persist this reservation durably and scope it by
 * tenant/workspace/account; this function intentionally does not pretend an in-memory map is durable.
 *
 * This workflow never calls OQ-16 provider order methods. The gateway is consulted only
 * to prove that live mode remains unavailable; the resulting order is always synthetic.
 */
export async function executePaperWorkflow({
  tenantId,
  workspaceId,
  orderId,
  strategyVersion,
  instrument,
  side,
  quantity,
  limitPriceMinor,
  feeMinor = 0,
  idempotencyKey,
  riskPolicy,
  portfolio,
  idempotencyStore,
  emergencyStopStore,
  orderStore,
  paperPortfolioStore,
  accountReservations,
  accountId,
  nowMs = Date.now(),
} = {}) {
  requireObject(riskPolicy, "A complete OQ-18 risk policy");
  requireObject(portfolio, "An OQ-14 virtual portfolio");
  requireAdapter(idempotencyStore, "reserve", "The idempotency store");
  if (
    typeof accountId !== "string" ||
    accountId.length < 1 ||
    accountId.length > 64 ||
    accountId.trim() !== accountId
  ) {
    throw new TypeError("A bounded accountId is required for account-scoped execution idempotency.");
  }
  if (orderStore !== undefined) {
    requireAdapter(orderStore, "create", "The durable simulation order store");
    requireAdapter(orderStore, "transition", "The durable simulation order store");
    requireAdapter(orderStore, "get", "The durable simulation order store");
    requireAdapter(orderStore, "recordFill", "The durable simulation order store");
  }
  if (paperPortfolioStore !== undefined) {
    requireAdapter(paperPortfolioStore, "get", "The durable paper portfolio store");
    requireAdapter(paperPortfolioStore, "create", "The durable paper portfolio store");
    requireAdapter(paperPortfolioStore, "applyFill", "The durable paper portfolio store");
    if (orderStore === undefined) {
      throw new TypeError("Durable paper portfolio persistence requires the durable simulation order store.");
    }
  }

  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(limitPriceMinor) || limitPriceMinor <= 0) {
    throw new RangeError("limitPriceMinor must be a positive safe integer.");
  }
  if (!Number.isSafeInteger(feeMinor) || feeMinor < 0) {
    throw new RangeError("feeMinor must be a non-negative safe integer.");
  }

  const notionalMinor = quantity * limitPriceMinor;
  if (!Number.isSafeInteger(notionalMinor)) {
    throw new RangeError("Execution notional exceeds the safe integer range.");
  }

  if (
    accountReservations === undefined &&
    (typeof riskPolicy.currentExposure !== "number" || !Number.isFinite(riskPolicy.currentExposure))
  ) {
    throw new TypeError("riskPolicy.currentExposure must be a finite number.");
  }
  const signedNotional = side === "sell" ? -notionalMinor : notionalMinor;
  const proposedExposure =
    accountReservations === undefined ? riskPolicy.currentExposure + signedNotional : null;
  if (proposedExposure !== null && !Number.isFinite(proposedExposure)) {
    throw new RangeError("Projected exposure exceeds the finite numeric range.");
  }
  if (emergencyStopStore !== undefined) {
    requireAdapter(emergencyStopStore, "observe", "The durable emergency-stop store");
    if (typeof accountId !== "string" || accountId.length < 1 || accountId.length > 64) {
      throw new TypeError(
        "A bounded accountId is required when the durable emergency-stop store is configured.",
      );
    }
  }

  let effectiveRiskPolicy = riskPolicy;
  let accountSnapshot = null;
  if (accountReservations !== undefined) {
    requireAdapter(accountReservations, "getAccount", "The authoritative account reservation store");
    requireAdapter(accountReservations, "reserveEntry", "The authoritative account reservation store");
    requireAdapter(accountReservations, "commitEntry", "The authoritative account reservation store");
    requireAdapter(accountReservations, "release", "The authoritative account reservation store");
    if (side !== "buy") {
      throw new Error(
        "Authoritative account reservations currently support buy-side paper entries only; sell execution is blocked.",
      );
    }
    accountSnapshot = await accountReservations.getAccount({ tenantId, workspaceId, accountId });
    if (!accountSnapshot || accountSnapshot.status !== "active") {
      throw new Error("Authoritative account snapshot is missing or inactive; paper execution is blocked.");
    }
    effectiveRiskPolicy = {
      ...riskPolicy,
      currentExposure: accountSnapshot.exposureMinor + accountSnapshot.reservedExposureMinor,
      maxAbsoluteExposure: accountSnapshot.maxExposureMinor,
      openPositions: accountSnapshot.openPositions + accountSnapshot.reservedOpenPositions,
      maxOpenPositions: accountSnapshot.maxOpenPositions,
      dailyLossFraction: accountSnapshot.dailyLossFraction,
      drawdown: accountSnapshot.drawdown,
      emergencyStopLatched: accountSnapshot.emergencyStopLatched,
    };
  }
  const authoritativeNotional = effectiveRiskPolicy.currentExposure + notionalMinor;
  if (!Number.isSafeInteger(authoritativeNotional)) {
    throw new RangeError("Authoritative projected exposure exceeds the finite numeric range.");
  }
  const riskInput = {
    ...effectiveRiskPolicy,
    proposedExposure: accountReservations ? authoritativeNotional : proposedExposure,
  };
  const evaluateRisk = async () => {
    let emergencyStopLatched = effectiveRiskPolicy.emergencyStopLatched;
    if (emergencyStopStore) {
      const persisted = await emergencyStopStore.observe({
        tenantId,
        workspaceId,
        accountId,
        drawdown: effectiveRiskPolicy.drawdown,
        dailyLossFraction: effectiveRiskPolicy.dailyLossFraction,
        maxDrawdown: riskPolicy.policy?.maxDrawdown ?? riskPolicy.maxDrawdown ?? 0.15,
        maxDailyLossFraction: riskPolicy.policy?.maxDailyLossFraction ?? 0.03,
      });
      if (!persisted || typeof persisted.latched !== "boolean") {
        throw new Error("The durable emergency-stop store returned an invalid state; execution is blocked.");
      }
      emergencyStopLatched = persisted.latched;
    }
    return evaluateAutonomousRiskGate({ ...riskInput, emergencyStopLatched });
  };
  const initialRisk = await evaluateRisk();
  const intentResult = createExecutionIntent({
    strategyVersion,
    instrument,
    side,
    quantity,
    limitPriceMinor,
    riskEvaluation: initialRisk,
    idempotencyKey,
    mode: "simulation",
    nowMs,
  });

  const order = createSimulatedOrder({
    orderId,
    tenantId,
    workspaceId,
    side,
    instrumentId: instrument,
    orderType: "limit",
    quantity: String(quantity),
    executionMode: "simulation",
  });

  const persistCreatedOrder = async (createdOrder) => {
    if (!orderStore) return;
    const result = await orderStore.create(createdOrder);
    if (
      !result ||
      !["created", "replay"].includes(result.status) ||
      result.order?.orderId !== createdOrder.orderId ||
      result.order?.version !== createdOrder.version ||
      result.order?.status !== createdOrder.status
    ) {
      throw new Error("Durable simulation order creation conflicted; execution is blocked.");
    }
  };
  const advanceOrder = async (transition) => {
    const nextOrder = await transitionSimulatedOrder(transition);
    if (orderStore) {
      const result = await orderStore.transition({
        tenantId: nextOrder.tenantId,
        workspaceId: nextOrder.workspaceId,
        orderId: nextOrder.orderId,
        expectedVersion: transition.order.version,
        eventId: transitionEventId(nextOrder.orderId, nextOrder.version),
        nextOrder,
      });
      if (
        !result ||
        !["updated", "replay"].includes(result.status) ||
        result.order?.version !== nextOrder.version ||
        result.order?.status !== nextOrder.status
      ) {
        throw new Error("Durable simulation order transition conflicted; execution is blocked.");
      }
    }
    return nextOrder;
  };

  if (!intentResult.accepted) {
    await persistCreatedOrder(order);
    const pending = await advanceOrder({ order, nextStatus: "pending_risk" });
    const rejected = await advanceOrder({ order: pending, nextStatus: "rejected" });
    return Object.freeze({
      outcome: "risk_rejected",
      intent: intentResult.intent,
      risk: initialRisk,
      order: rejected,
      portfolio,
      fill: null,
      liveExecutionAllowed: false,
      reasons: initialRisk.reasons,
    });
  }

  let accountReservation = null;
  let accountReservationCreated = false;
  if (accountReservations) {
    const reservationResult = await accountReservations.reserveEntry({
      tenantId,
      workspaceId,
      accountId,
      reservationId: orderId,
      idempotencyKey,
      instrument,
      side,
      quantity,
      notionalMinor,
      feeMinor,
      opensPosition: true,
      expectedAccountVersion: accountSnapshot.version,
      now: new Date(nowMs),
      expiresAt: new Date(nowMs + 60_000),
    });
    if (!reservationResult || !["created", "replay"].includes(reservationResult.status)) {
      throw new Error(
        `Authoritative account reservation was not granted (${reservationResult?.status ?? "invalid_result"}); execution is blocked.`,
      );
    }
    accountReservation = reservationResult.reservation;
    accountReservationCreated = reservationResult.status === "created";
    if (!accountReservation || !Number.isSafeInteger(accountReservation.accountVersion)) {
      throw new Error("Authoritative account reservation returned an invalid version; execution is blocked.");
    }
  }

  const releaseAccountReservation = async () => {
    if (!accountReservationCreated || !accountReservation) return;
    const currentAccount = await accountReservations.getAccount({ tenantId, workspaceId, accountId });
    if (!currentAccount) {
      throw new Error("Account snapshot unavailable while releasing an unused paper reservation.");
    }
    const released = await accountReservations.release({
      tenantId,
      workspaceId,
      accountId,
      reservationId: orderId,
      expectedAccountVersion: currentAccount.version,
      now: new Date(nowMs),
    });
    if (!released || !["released", "replay"].includes(released.status)) {
      throw new Error("Unused paper order reservation could not be released; recovery is required.");
    }
    accountReservationCreated = false;
  };

  let reservation;
  try {
    reservation = await idempotencyStore.reserve({
      tenantId,
      workspaceId,
      accountId,
      idempotencyKey,
      intent: intentResult.intent,
    });
  } catch (error) {
    await releaseAccountReservation();
    throw error;
  }
  if (!reservation || !["created", "replay", "conflict"].includes(reservation.status)) {
    await releaseAccountReservation();
    throw new Error("The idempotency store returned an invalid reservation result.");
  }
  if (reservation.status === "conflict") {
    await releaseAccountReservation();
    throw new Error("Idempotency conflict: the key is already bound to a different execution intent.");
  }
  if (reservation.status === "replay") {
    await releaseAccountReservation();
    const existingOrder = orderStore ? await orderStore.get({ tenantId, workspaceId, orderId }) : null;
    // A durable idempotency reservation can survive a process crash before the
    // order write. Never report a successful replay when its order is missing.
    if (orderStore && !existingOrder) {
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: initialRisk,
        order: null,
        portfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "durable_order_missing_after_idempotency_reservation",
        reasons: Object.freeze(["durable_order_missing"]),
      });
    }
    // An in-flight durable order needs reconciliation before another attempt.
    // A filled order also needs its portfolio projection reconciled because the
    // virtual portfolio is not persisted by this workflow's order store.
    if (orderStore && existingOrder && existingOrder.status === "filled" && paperPortfolioStore) {
      const persistedFill = readPersistedOrderFill(existingOrder);
      if (persistedFill) {
        try {
          const reconciled = await applyDurablePortfolioFill(
            paperPortfolioStore,
            { tenantId, workspaceId, portfolioId: portfolio.portfolioId },
            portfolio,
            persistedFill.eventId,
            persistedFill.fill,
          );
          if (reconciled && ["applied", "replay"].includes(reconciled.status) && reconciled.portfolio) {
            return Object.freeze({
              outcome: "idempotent_replay",
              intent: intentResult.intent,
              risk: initialRisk,
              order: existingOrder,
              portfolio: reconciled.portfolio,
              fill: persistedFill.fill,
              liveExecutionAllowed: false,
              reasons: Object.freeze([]),
            });
          }
        } catch {
          // A filled durable order without a reconciled portfolio must remain an explicit recovery state.
        }
      }
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: initialRisk,
        order: existingOrder,
        portfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "filled_order_portfolio_reconciliation_failed",
        reasons: Object.freeze(["reconciliation_required"]),
      });
    }
    if (
      orderStore &&
      existingOrder &&
      (existingOrder.status === "filled" ||
        !["rejected", "cancelled", "expired", "failed"].includes(existingOrder.status))
    ) {
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: initialRisk,
        order: existingOrder,
        portfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason:
          existingOrder.status === "filled"
            ? "filled_order_requires_portfolio_reconciliation"
            : "durable_order_requires_lifecycle_reconciliation",
        reasons: Object.freeze(["reconciliation_required"]),
      });
    }
    return Object.freeze({
      outcome: "idempotent_replay",
      intent: intentResult.intent,
      risk: initialRisk,
      order: existingOrder,
      portfolio,
      fill: null,
      liveExecutionAllowed: false,
      reasons: Object.freeze([]),
    });
  }

  await persistCreatedOrder(order);
  const authorizeRisk = evaluateRisk;
  const pending = await advanceOrder({ order, nextStatus: "pending_risk" });
  const approved = await advanceOrder({
    order: pending,
    nextStatus: "risk_approved",
    authorizeRisk,
  });
  const submitted = await advanceOrder({
    order: approved,
    nextStatus: "submitted",
    authorizeRisk,
  });

  const fillRisk = await authorizeRisk();
  if (!fillRisk.allowed) {
    await releaseAccountReservation();
    const rejected = await advanceOrder({ order: submitted, nextStatus: "rejected" });
    return Object.freeze({
      outcome: "risk_rejected_at_fill",
      intent: intentResult.intent,
      risk: fillRisk,
      order: rejected,
      portfolio,
      fill: null,
      liveExecutionAllowed: false,
      reasons: fillRisk.reasons,
    });
  }

  let portfolioBeforeFill = portfolio;
  if (paperPortfolioStore) {
    try {
      const current = await loadOrCreateDurablePortfolio(
        paperPortfolioStore,
        { tenantId, workspaceId, portfolioId: portfolio.portfolioId },
        portfolio,
      );
      portfolioBeforeFill = current.portfolio;
    } catch {
      await releaseAccountReservation();
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: fillRisk,
        order: submitted,
        portfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "durable_paper_portfolio_unavailable",
        reasons: Object.freeze(["portfolio_unavailable"]),
      });
    }
  }
  const normalizedFill = {
    instrument,
    side,
    quantity,
    priceMinor: limitPriceMinor,
    feeMinor,
  };
  const fillResult = applyFill({ portfolio: portfolioBeforeFill, fill: normalizedFill });
  if (fillResult.rejected) {
    await releaseAccountReservation();
    const rejected = await advanceOrder({ order: submitted, nextStatus: "rejected" });
    return Object.freeze({
      outcome: "paper_fill_rejected",
      intent: intentResult.intent,
      risk: initialRisk,
      order: rejected,
      portfolio,
      fill: fillResult.rejected,
      liveExecutionAllowed: false,
      reasons: Object.freeze([fillResult.rejected.reason]),
    });
  }

  if (accountReservation) {
    const committed = await accountReservations.commitEntry({
      tenantId,
      workspaceId,
      accountId,
      reservationId: orderId,
      expectedAccountVersion: accountReservation.accountVersion,
      now: new Date(nowMs),
    });
    if (!committed || !["committed", "replay"].includes(committed.status)) {
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: fillRisk,
        order: submitted,
        portfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "account_reservation_commit_failed",
        reasons: Object.freeze(["account_reservation_commit_failed"]),
      });
    }
  }

  let filled;
  let finalPortfolio = fillResult;
  if (orderStore) {
    const fillEventId = transitionEventId(submitted.orderId, submitted.version + 1);
    const persistedFill = await orderStore.recordFill({
      tenantId,
      workspaceId,
      orderId: submitted.orderId,
      expectedVersion: submitted.version,
      eventId: fillEventId,
      fill: {
        quantity,
        priceMinor: limitPriceMinor,
        feeMinor,
      },
    });
    if (
      !persistedFill ||
      !["recorded", "replay"].includes(persistedFill.status) ||
      persistedFill.order?.status !== "filled" ||
      persistedFill.order?.version !== submitted.version + 1
    ) {
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: fillRisk,
        order: persistedFill?.order ?? submitted,
        portfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "durable_fill_recording_failed",
        reasons: Object.freeze(["durable_fill_recording_failed"]),
      });
    }
    filled = persistedFill.order;
    if (paperPortfolioStore) {
      try {
        const reconciled = await applyDurablePortfolioFill(
          paperPortfolioStore,
          { tenantId, workspaceId, portfolioId: portfolio.portfolioId },
          portfolio,
          fillEventId,
          normalizedFill,
        );
        if (!reconciled || !["applied", "replay"].includes(reconciled.status) || !reconciled.portfolio) {
          return Object.freeze({
            outcome: "recovery_required",
            intent: intentResult.intent,
            risk: fillRisk,
            order: filled,
            portfolio: portfolioBeforeFill,
            fill: null,
            liveExecutionAllowed: false,
            recoveryReason: "durable_paper_portfolio_fill_failed",
            reasons: Object.freeze(["portfolio_fill_failed"]),
          });
        }
        finalPortfolio = reconciled.portfolio;
      } catch {
        return Object.freeze({
          outcome: "recovery_required",
          intent: intentResult.intent,
          risk: fillRisk,
          order: filled,
          portfolio: portfolioBeforeFill,
          fill: null,
          liveExecutionAllowed: false,
          recoveryReason: "durable_paper_portfolio_fill_failed",
          reasons: Object.freeze(["portfolio_fill_failed"]),
        });
      }
    }
  } else {
    filled = await advanceOrder({
      order: submitted,
      nextStatus: "filled",
      authorizeRisk,
      simulateOutcome: async () => Object.freeze({ accepted: true }),
    });
  }
  const liveGate = resolveExecutionMode({ mode: "live", nowMs });
  if (liveGate.allowed || liveGate.settlesLiveFunds) {
    throw new Error("Safety invariant violated: live execution became available in the paper workflow.");
  }

  return Object.freeze({
    outcome: "paper_filled",
    intent: intentResult.intent,
    risk: initialRisk,
    order: filled,
    portfolio: finalPortfolio,
    fill: Object.freeze({
      instrument,
      side,
      quantity,
      priceMinor: limitPriceMinor,
      feeMinor,
      notionalMinor,
    }),
    liveExecutionAllowed: false,
    reasons: Object.freeze([]),
  });
}
