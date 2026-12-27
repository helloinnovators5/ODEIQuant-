/**
 * OQ-17 Portfolio Management: exact valuation, exposure and attribution in
 * integer minor units. Positions are accepted only when every price is present,
 * because a silently missing price would misstate the book.
 */
const INSTRUMENT = /^[A-Z0-9.:-]{2,32}$/;

function plainDataObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain symbols or accessors.`);
    }
  }
  return value;
}

function readOptions(value, allowed, label) {
  plainDataObject(value, label);
  const unsupported = Reflect.ownKeys(value).filter((key) => !allowed.includes(key));
  if (unsupported.length > 0) {
    throw new TypeError(`${label} contains unsupported fields: ${unsupported.join(", ")}.`);
  }
  return value;
}

function denseDataArray(value, label, maximum = 500) {
  if (!Array.isArray(value)) {
    throw new TypeError(`${label} must be an array.`);
  }
  if (value.length === 0) {
    throw new TypeError("At least one position is required.");
  }
  if (value.length > maximum) {
    throw new RangeError(`${label} cannot exceed ${maximum} entries.`);
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!Number.isSafeInteger(Number(key)) ||
            Number(key) < 0 ||
            Number(key) >= value.length ||
            String(Number(key)) !== key ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError(`${label} must be a dense data array without accessors or custom properties.`);
  }
  return value;
}

function requirePosition(position) {
  plainDataObject(position, "Every position");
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
  const descriptor = Object.getOwnPropertyDescriptor(pricesMinor, instrument);
  const price = descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
  if (!Number.isSafeInteger(price) || price <= 0) {
    throw new RangeError(`A positive integer price is required for ${instrument}.`);
  }
  return price;
}

function requirePositions(positions) {
  denseDataArray(positions, "Portfolio positions");
  const seen = new Set();
  for (let index = 0; index < positions.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(positions, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Portfolio positions cannot contain sparse entries or accessors.");
    }
    const position = descriptor.value;
    requirePosition(position);
    if (seen.has(position.instrument)) {
      throw new RangeError(`Duplicate position for ${position.instrument}.`);
    }
    seen.add(position.instrument);
  }
  return positions;
}

/** Market value, cost basis and unrealised P&L for the whole book. */
export function valuePortfolio(input = {}) {
  const options = readOptions(
    input,
    ["positions", "pricesMinor", "cashMinor"],
    "Portfolio valuation options",
  );
  const { positions, pricesMinor, cashMinor = 0 } = options;
  requirePositions(positions);
  plainDataObject(pricesMinor, "A price table");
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
export function describeExposure(input = {}) {
  const options = readOptions(input, ["positions", "pricesMinor"], "Portfolio exposure options");
  const { positions, pricesMinor } = options;
  requirePositions(positions);
  plainDataObject(pricesMinor, "A price table");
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
export function attributePerformance(input = {}) {
  const options = readOptions(
    input,
    ["positions", "pricesMinor", "previousPricesMinor"],
    "Portfolio attribution options",
  );
  const { positions, pricesMinor, previousPricesMinor } = options;
  requirePositions(positions);
  plainDataObject(pricesMinor, "A price table");
  plainDataObject(previousPricesMinor, "A previous price table");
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
export function calculatePortfolioConcentration(input = {}) {
  const options = readOptions(input, ["positions", "pricesMinor"], "Portfolio concentration options");
  const { positions, pricesMinor } = options;
  const exposure = describeExposure({ positions, pricesMinor });
  const concentration = exposure.weights.reduce((sum, item) => sum + (item.weightBps / 10_000) ** 2, 0);
  return Object.freeze({
    hhi: concentration,
    hhiBps: Math.round(concentration * 10_000),
    largestPositionBps: exposure.weights[0]?.weightBps ?? 0,
    positionCount: exposure.weights.length,
    grossExposureMinor: exposure.grossMinor,
  });
}
