/**
 * OQ-17 Portfolio Management: exact valuation, exposure and attribution in
 * integer minor units. Positions are accepted only when every price is present,
 * because a silently missing price would misstate the book.
 */
const INSTRUMENT = /^[A-Z0-9.:-]{2,32}$/;

function requirePosition(position) {
  if (!position || typeof position !== "object" || Array.isArray(position)) {
    throw new TypeError("Every position must be an object.");
  }
  if (typeof position.instrument !== "string" || !INSTRUMENT.test(position.instrument)) {
    throw new TypeError("Every position requires an upper-case market symbol.");
  }
  if (!Number.isSafeInteger(position.quantity) || position.quantity === 0) {
    throw new RangeError("Position quantity must be a non-zero integer number of units.");
  }
  if (!Number.isSafeInteger(position.averageCostMinor) || position.averageCostMinor < 0) {
    throw new RangeError("Position averageCostMinor must be a non-negative integer.");
  }
  return position;
}

function safeInteger(value, label) {
  if (!Number.isSafeInteger(value)) throw new RangeError(`${label} exceeds the safe integer range.`);
  return value;
}

function safeAdd(left, right, label) {
  return safeInteger(left + right, label);
}

function safeMultiply(left, right, label) {
  return safeInteger(left * right, label);
}

function priceFor(instrument, pricesMinor) {
  const price = pricesMinor[instrument];
  if (!Number.isSafeInteger(price) || price <= 0) {
    throw new RangeError(`A positive integer price is required for ${instrument}.`);
  }
  return price;
}

function requirePositions(positions) {
  if (!Array.isArray(positions) || positions.length === 0) {
    throw new TypeError("At least one position is required.");
  }
  const seen = new Set();
  for (const position of positions) {
    requirePosition(position);
    if (seen.has(position.instrument)) {
      throw new RangeError(`Duplicate position for ${position.instrument}.`);
    }
    seen.add(position.instrument);
  }
  return positions;
}

/** Market value, cost basis and unrealised P&L for the whole book. */
export function valuePortfolio({ positions, pricesMinor, cashMinor = 0 } = {}) {
  requirePositions(positions);
  if (!pricesMinor || typeof pricesMinor !== "object" || Array.isArray(pricesMinor)) {
    throw new TypeError("A price table is required.");
  }
  if (!Number.isSafeInteger(cashMinor)) throw new RangeError("cashMinor must be an integer.");

  let marketValueMinor = 0;
  let costBasisMinor = 0;
  for (const position of positions) {
    marketValueMinor = safeAdd(
      marketValueMinor,
      safeMultiply(position.quantity, priceFor(position.instrument, pricesMinor), "Position market value"),
      "Portfolio market value",
    );
    costBasisMinor = safeAdd(
      costBasisMinor,
      safeMultiply(position.quantity, position.averageCostMinor, "Position cost basis"),
      "Portfolio cost basis",
    );
  }
  return Object.freeze({
    marketValueMinor,
    costBasisMinor,
    unrealizedPnlMinor: safeInteger(marketValueMinor - costBasisMinor, "Unrealized P&L"),
    equityMinor: safeAdd(cashMinor, marketValueMinor, "Portfolio equity"),
  });
}

/** Long, short, gross and net exposure, separating notional from direction. */
export function describeExposure({ positions, pricesMinor } = {}) {
  requirePositions(positions);
  let longMinor = 0;
  let shortMinor = 0;
  for (const position of positions) {
    const value = safeMultiply(
      Math.abs(position.quantity),
      priceFor(position.instrument, pricesMinor),
      "Position exposure",
    );
    if (position.quantity > 0) longMinor = safeAdd(longMinor, value, "Long exposure");
    else shortMinor = safeAdd(shortMinor, value, "Short exposure");
  }
  const grossMinor = safeAdd(longMinor, shortMinor, "Gross exposure");
  const weights = positions
    .map((position) =>
      Object.freeze({
        instrument: position.instrument,
        weightBps: Math.round(
          (safeMultiply(
            Math.abs(position.quantity),
            priceFor(position.instrument, pricesMinor),
            "Position exposure",
          ) /
            grossMinor) *
            10_000,
        ),
      }),
    )
    .sort((left, right) => right.weightBps - left.weightBps);
  return Object.freeze({
    longMinor,
    shortMinor,
    grossMinor,
    netMinor: longMinor - shortMinor,
    weights: Object.freeze(weights),
  });
}

/** Per-instrument contribution to the change in market value, in basis points. */
export function attributePerformance({ positions, pricesMinor, previousPricesMinor } = {}) {
  requirePositions(positions);
  if (!previousPricesMinor || typeof previousPricesMinor !== "object") {
    throw new TypeError("A previous price table is required.");
  }
  const contributions = positions.map((position) => {
    const priceChangeMinor = safeInteger(
      priceFor(position.instrument, pricesMinor) - priceFor(position.instrument, previousPricesMinor),
      "Price change",
    );
    const deltaMinor = safeMultiply(position.quantity, priceChangeMinor, "Performance contribution");
    return Object.freeze({ instrument: position.instrument, deltaMinor });
  });
  const totalDeltaMinor = contributions.reduce(
    (total, entry) => safeAdd(total, entry.deltaMinor, "Total performance contribution"),
    0,
  );
  return Object.freeze({
    totalDeltaMinor,
    contributions: Object.freeze(contributions),
  });
}


/** Herfindahl concentration and largest-position share from gross exposure. */
export function calculatePortfolioConcentration({ positions, pricesMinor } = {}) {
  const exposure = describeExposure({ positions, pricesMinor });
  const concentration = exposure.weights.reduce(
    (sum, item) => sum + (item.weightBps / 10_000) ** 2,
    0,
  );
  return Object.freeze({
    hhi: concentration,
    hhiBps: Math.round(concentration * 10_000),
    largestPositionBps: exposure.weights[0]?.weightBps ?? 0,
    positionCount: exposure.weights.length,
    grossExposureMinor: exposure.grossMinor,
  });
}
