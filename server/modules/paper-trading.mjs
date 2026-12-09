/**
 * OQ-14 Paper Trading: a virtual portfolio that is numerically exact (integer
 * minor units), immutable on every fill, and structurally unable to reach a
 * live connector.
 */
function requireInteger(value, label, { positive = false } = {}) {
  if (!Number.isSafeInteger(value) || value < 0 || (positive && value === 0)) {
    throw new RangeError(`${label} must be a ${positive ? "positive" : "non-negative"} safe integer.`);
  }
  return value;
}

function safeInteger(value, label) {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${label} exceeds the safe integer range.`);
  return value;
}

export function createVirtualPortfolio({ portfolioId, startingCashMinor } = {}) {
  if (typeof portfolioId !== "string" || portfolioId.length === 0 || portfolioId.length > 64) {
    throw new TypeError("A bounded portfolio identifier is required.");
  }
  requireInteger(startingCashMinor, "startingCashMinor");
  return Object.freeze({
    portfolioId,
    startingCashMinor,
    cashMinor: startingCashMinor,
    realizedPnlMinor: 0,
    fillCount: 0,
    positions: Object.freeze([]),
  });
}

/**
 * Apply a simulated fill and return a new portfolio. The input portfolio is
 * never mutated, so a reset is always available from the caller's reference.
 */
export function applyFill({ portfolio, fill } = {}) {
  if (!portfolio || typeof portfolio !== "object" || !Array.isArray(portfolio.positions)) {
    throw new TypeError("A virtual portfolio is required.");
  }
  if (!fill || typeof fill !== "object") throw new TypeError("A simulated fill is required.");
  const { instrument, side, quantity, priceMinor } = fill;
  if (typeof instrument !== "string" || !/^[A-Z0-9.:-]{2,32}$/.test(instrument)) {
    throw new TypeError("fill.instrument must be an upper-case market symbol.");
  }
  if (!["buy", "sell"].includes(side)) throw new TypeError("fill.side must be buy or sell.");
  requireInteger(quantity, "fill.quantity", { positive: true });
  requireInteger(priceMinor, "fill.priceMinor", { positive: true });
  const feeMinor = fill.feeMinor === undefined ? 0 : requireInteger(fill.feeMinor, "fill.feeMinor");

  const existing = portfolio.positions.find((position) => position.instrument === instrument);
  const held = existing?.quantity ?? 0;
  const averageCostMinor = existing?.averageCostMinor ?? 0;

  if (side === "sell" && quantity > held) {
    return Object.freeze({
      ...portfolio,
      rejected: Object.freeze({ reason: "insufficient_virtual_position", instrument, held }),
    });
  }

  const notionalMinor = safeInteger(quantity * priceMinor, "Fill notional");
  let cashMinor = portfolio.cashMinor;
  let realizedPnlMinor = portfolio.realizedPnlMinor;
  let nextQuantity = held;
  let nextAverageCostMinor = averageCostMinor;

  if (side === "buy") {
    const costMinor = safeInteger(notionalMinor + feeMinor, "Fill cost");
    if (costMinor > cashMinor) {
      return Object.freeze({
        ...portfolio,
        rejected: Object.freeze({ reason: "insufficient_virtual_cash", instrument, cashMinor }),
      });
    }
    cashMinor -= costMinor;
    nextQuantity = safeInteger(held + quantity, "Position quantity");
    const weightedCostMinor = safeInteger(
      safeInteger(held * averageCostMinor, "Existing position cost") + notionalMinor,
      "Combined position cost",
    );
    nextAverageCostMinor = Math.round(weightedCostMinor / nextQuantity);
  } else {
    cashMinor = safeInteger(cashMinor + notionalMinor - feeMinor, "Virtual cash balance");
    realizedPnlMinor = safeInteger(
      realizedPnlMinor +
        notionalMinor -
        safeInteger(quantity * averageCostMinor, "Realized cost basis") -
        feeMinor,
      "Realized P&L",
    );
    nextQuantity = held - quantity;
    if (nextQuantity === 0) nextAverageCostMinor = 0;
  }

  const positions = portfolio.positions
    .filter((position) => position.instrument !== instrument)
    .concat(
      nextQuantity === 0
        ? []
        : [
            Object.freeze({
              instrument,
              quantity: nextQuantity,
              averageCostMinor: nextAverageCostMinor,
            }),
          ],
    )
    .sort((left, right) => left.instrument.localeCompare(right.instrument));

  return Object.freeze({
    portfolioId: portfolio.portfolioId,
    startingCashMinor: portfolio.startingCashMinor,
    cashMinor,
    realizedPnlMinor,
    fillCount: portfolio.fillCount + 1,
    positions: Object.freeze(positions),
  });
}

/** Deterministic reset back to the opening state of the same portfolio. */
export function resetPortfolio({ portfolio } = {}) {
  if (!portfolio || typeof portfolio !== "object" || typeof portfolio.portfolioId !== "string") {
    throw new TypeError("A virtual portfolio is required.");
  }
  return createVirtualPortfolio({
    portfolioId: portfolio.portfolioId,
    startingCashMinor: portfolio.startingCashMinor,
  });
}

/** Valuation helper used by the screen and by reconciliation tests. */
export function valueVirtualPortfolio({ portfolio, pricesMinor } = {}) {
  if (!portfolio || !Array.isArray(portfolio.positions)) {
    throw new TypeError("A virtual portfolio is required.");
  }
  if (!pricesMinor || typeof pricesMinor !== "object" || Array.isArray(pricesMinor)) {
    throw new TypeError("A price table is required.");
  }
  let marketValueMinor = 0;
  for (const position of portfolio.positions) {
    const price = pricesMinor[position.instrument];
    if (!Number.isSafeInteger(price) || price <= 0) {
      throw new RangeError(`Missing or invalid price for ${position.instrument}.`);
    }
    marketValueMinor = safeInteger(
      marketValueMinor + safeInteger(position.quantity * price, "Position market value"),
      "Portfolio market value",
    );
  }
  const costBasisMinor = portfolio.positions.reduce(
    (total, position) =>
      safeInteger(
        total + safeInteger(position.quantity * position.averageCostMinor, "Position cost basis"),
        "Portfolio cost basis",
      ),
    0,
  );
  const unrealizedPnlMinor = safeInteger(marketValueMinor - costBasisMinor, "Unrealized P&L");
  const equityMinor = safeInteger(portfolio.cashMinor + marketValueMinor, "Portfolio equity");
  return Object.freeze({
    marketValueMinor,
    unrealizedPnlMinor,
    equityMinor,
  });
}

/** Hard isolation: a paper portfolio may never hold a live connector. */
export function assertLiveIsolation({ connector } = {}) {
  if (!connector || typeof connector !== "object") {
    return Object.freeze({ isolated: true, connectorId: null });
  }
  if (connector.environment !== "simulation") {
    throw new Error("Paper trading may not bind a non-simulation connector.");
  }
  return Object.freeze({ isolated: true, connectorId: connector.connectorId ?? null });
}
