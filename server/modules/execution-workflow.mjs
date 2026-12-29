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
  portfolioId,
  paperPortfolioStore,
  idempotencyStore,
  emergencyStopStore,
  orderStore,
  accountReservations,
  accountId,
  nowMs = Date.now(),
} = {}) {
  requireObject(riskPolicy, "A complete OQ-18 risk policy");
  requireAdapter(idempotencyStore, "reserve", "The idempotency store");
  let effectivePortfolio = portfolio;
  let durablePortfolioVersion = null;
  if (paperPortfolioStore !== undefined) {
    requireAdapter(paperPortfolioStore, "get", "The durable paper portfolio store");
    requireAdapter(paperPortfolioStore, "applyFill", "The durable paper portfolio store");
    if (typeof portfolioId !== "string" || portfolioId.length < 1 || portfolioId.length > 64) {
      throw new TypeError("A bounded portfolioId is required with the durable paper portfolio store.");
    }
    const storedPortfolio = await paperPortfolioStore.get({ tenantId, workspaceId, portfolioId });
    if (!storedPortfolio || !Number.isSafeInteger(storedPortfolio.version) || !storedPortfolio.portfolio) {
      throw new Error("The durable paper portfolio is missing or invalid; execution is blocked.");
    }
    effectivePortfolio = storedPortfolio.portfolio;
    durablePortfolioVersion = storedPortfolio.version;
  } else {
    requireObject(effectivePortfolio, "An OQ-14 virtual portfolio");
  }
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
      portfolio: effectivePortfolio,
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
        portfolio: effectivePortfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "durable_order_missing_after_idempotency_reservation",
        reasons: Object.freeze(["durable_order_missing"]),
      });
    }
    // When the durable paper portfolio is configured, recover the cross-store
    // fill boundary idempotently. The portfolio fill ID and OMS event ID are
    // derived from the order UUID/version, so a crash between the two commits
    // cannot apply the same virtual fill twice.
    if (
      paperPortfolioStore &&
      orderStore &&
      existingOrder &&
      ["submitted", "filled"].includes(existingOrder.status)
    ) {
      const currentPortfolio = await paperPortfolioStore.get({ tenantId, workspaceId, portfolioId });
      if (!currentPortfolio || !Number.isSafeInteger(currentPortfolio.version)) {
        return Object.freeze({
          outcome: "recovery_required",
          intent: intentResult.intent,
          risk: initialRisk,
          order: existingOrder,
          portfolio: effectivePortfolio,
          fill: null,
          liveExecutionAllowed: false,
          recoveryReason: "durable_portfolio_missing_during_fill_recovery",
          reasons: Object.freeze(["reconciliation_required"]),
        });
      }
      let recoveredPortfolio;
      try {
        recoveredPortfolio = await paperPortfolioStore.applyFill({
          tenantId,
          workspaceId,
          portfolioId,
          fillId: orderId,
          expectedVersion: currentPortfolio.version,
          fill: { instrument, side, quantity, priceMinor: limitPriceMinor, feeMinor },
        });
      } catch {
        recoveredPortfolio = null;
      }
      if (!recoveredPortfolio || !["applied", "replay"].includes(recoveredPortfolio.status)) {
        return Object.freeze({
          outcome: "recovery_required",
          intent: intentResult.intent,
          risk: initialRisk,
          order: existingOrder,
          portfolio: effectivePortfolio,
          fill: null,
          liveExecutionAllowed: false,
          recoveryReason: "durable_portfolio_fill_recovery_failed",
          reasons: Object.freeze(["reconciliation_required"]),
        });
      }
      const filledVersion = existingOrder.status === "filled" ? existingOrder.version : existingOrder.version + 1;
      const expectedVersion = existingOrder.status === "filled" ? existingOrder.version - 1 : existingOrder.version;
      let recoveredOrder;
      try {
        recoveredOrder = await orderStore.recordFill({
          tenantId,
          workspaceId,
          orderId: existingOrder.orderId,
          expectedVersion,
          eventId: transitionEventId(existingOrder.orderId, filledVersion),
          fill: { quantity, priceMinor: limitPriceMinor, feeMinor },
        });
      } catch {
        recoveredOrder = null;
      }
      if (
        !recoveredOrder ||
        !["recorded", "replay"].includes(recoveredOrder.status) ||
        recoveredOrder.order?.status !== "filled"
      ) {
        return Object.freeze({
          outcome: "recovery_required",
          intent: intentResult.intent,
          risk: initialRisk,
          order: recoveredOrder?.order ?? existingOrder,
          portfolio: recoveredPortfolio.portfolio,
          fill: null,
          liveExecutionAllowed: false,
          recoveryReason: "durable_order_fill_recovery_failed",
          reasons: Object.freeze(["reconciliation_required"]),
        });
      }
      return Object.freeze({
        outcome: "idempotent_replay",
        intent: intentResult.intent,
        risk: initialRisk,
        order: recoveredOrder.order,
        portfolio: recoveredPortfolio.portfolio,
        fill: null,
        liveExecutionAllowed: false,
        reasons: Object.freeze([]),
      });
    }
    // Without a durable portfolio projection, an in-flight or filled order
    // remains a manual recovery case rather than being reported as complete.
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
        portfolio: effectivePortfolio,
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
      portfolio: effectivePortfolio,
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
      portfolio: effectivePortfolio,
      fill: null,
      liveExecutionAllowed: false,
      reasons: fillRisk.reasons,
    });
  }

  let fillResult;
  if (paperPortfolioStore) {
    try {
      fillResult = await paperPortfolioStore.applyFill({
        tenantId,
        workspaceId,
        portfolioId,
        fillId: orderId,
        expectedVersion: durablePortfolioVersion,
        fill: { instrument, side, quantity, priceMinor: limitPriceMinor, feeMinor },
      });
    } catch {
      fillResult = null;
    }
    if (!fillResult || !["applied", "replay", "rejected"].includes(fillResult.status)) {
      return Object.freeze({
        outcome: "recovery_required",
        intent: intentResult.intent,
        risk: fillRisk,
        order: submitted,
        portfolio: effectivePortfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "durable_portfolio_fill_failed",
        reasons: Object.freeze(["durable_portfolio_fill_failed"]),
      });
    }
  } else {
    fillResult = applyFill({
      portfolio: effectivePortfolio,
      fill: { instrument, side, quantity, priceMinor: limitPriceMinor, feeMinor },
    });
  }
  const updatedPortfolio = paperPortfolioStore ? fillResult.portfolio : fillResult;
  if (fillResult.rejected || fillResult.status === "rejected") {
    await releaseAccountReservation();
    const rejected = await advanceOrder({ order: submitted, nextStatus: "rejected" });
    return Object.freeze({
      outcome: "paper_fill_rejected",
      intent: intentResult.intent,
      risk: initialRisk,
      order: rejected,
      portfolio: effectivePortfolio,
      fill: fillResult.rejection ?? fillResult.rejected,
      liveExecutionAllowed: false,
      reasons: Object.freeze([(fillResult.rejection ?? fillResult.rejected).reason]),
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
        portfolio: updatedPortfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "account_reservation_commit_failed",
        reasons: Object.freeze(["account_reservation_commit_failed"]),
      });
    }
  }

  let filled;
  if (orderStore) {
    let persistedFill;
    try {
      persistedFill = await orderStore.recordFill({
        tenantId,
        workspaceId,
        orderId: submitted.orderId,
        expectedVersion: submitted.version,
        eventId: transitionEventId(submitted.orderId, submitted.version + 1),
        fill: { quantity, priceMinor: limitPriceMinor, feeMinor },
      });
    } catch {
      persistedFill = null;
    }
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
        portfolio: updatedPortfolio,
        fill: null,
        liveExecutionAllowed: false,
        recoveryReason: "durable_fill_recording_failed",
        reasons: Object.freeze(["durable_fill_recording_failed"]),
      });
    }
    filled = persistedFill.order;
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
    portfolio: updatedPortfolio,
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
