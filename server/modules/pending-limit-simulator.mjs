/**
 * OQ-15 deterministic pending-limit simulator for OQ-14 paper trading.
 * Pure/in-memory: callers must persist each returned order version atomically
 * before production use. No broker or live execution path exists here.
 */
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYMBOL = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;

function positive(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive safe integer.`);
  }
}

function nonNegative(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
}

function validOrder(order) {
  return (
    order &&
    order.synthetic === true &&
    order.executionMode === "simulation" &&
    UUID.test(order.orderId ?? "") &&
    UUID.test(order.tenantId ?? "") &&
    UUID.test(order.workspaceId ?? "") &&
    SYMBOL.test(order.instrumentId ?? "") &&
    ["buy", "sell"].includes(order.side) &&
    Number.isSafeInteger(order.quantity) &&
    order.quantity > 0 &&
    Number.isSafeInteger(order.limitPriceMinor) &&
    order.limitPriceMinor > 0 &&
    Number.isSafeInteger(order.createdAtBarIndex) &&
    order.createdAtBarIndex >= 0 &&
    Number.isSafeInteger(order.expiresAtBarIndex) &&
    order.expiresAtBarIndex > order.createdAtBarIndex &&
    Number.isSafeInteger(order.filledQuantity) &&
    order.filledQuantity >= 0 &&
    order.filledQuantity <= order.quantity &&
    Number.isSafeInteger(order.lastProcessedBarIndex) &&
    ["open", "partially_filled", "filled", "cancelled", "expired"].includes(order.status)
  );
}

/** Expiry counts subsequent bars; the creation bar is never executable. */
export function createPendingLimitOrder(input = {}) {
  if (
    !input ||
    typeof input !== "object" ||
    !UUID.test(input.orderId ?? "") ||
    !UUID.test(input.tenantId ?? "") ||
    !UUID.test(input.workspaceId ?? "") ||
    !SYMBOL.test(input.instrumentId ?? "") ||
    !["buy", "sell"].includes(input.side)
  ) {
    throw new TypeError("Pending limit order identity or side is invalid.");
  }

  positive(input.quantity, "quantity");
  positive(input.limitPriceMinor, "limitPriceMinor");
  nonNegative(input.createdAtBarIndex, "createdAtBarIndex");
  if (!Number.isSafeInteger(input.expiryBars) || input.expiryBars < 1 || input.expiryBars > 10_000) {
    throw new RangeError("expiryBars must be an integer from 1 to 10000.");
  }

  const expiresAtBarIndex = input.createdAtBarIndex + input.expiryBars;
  if (!Number.isSafeInteger(expiresAtBarIndex)) {
    throw new RangeError("Order expiry index is unsafe.");
  }

  return Object.freeze({
    orderId: input.orderId.toLowerCase(),
    tenantId: input.tenantId.toLowerCase(),
    workspaceId: input.workspaceId.toLowerCase(),
    instrumentId: input.instrumentId,
    side: input.side,
    quantity: input.quantity,
    limitPriceMinor: input.limitPriceMinor,
    createdAtBarIndex: input.createdAtBarIndex,
    expiresAtBarIndex,
    filledQuantity: 0,
    lastProcessedBarIndex: input.createdAtBarIndex,
    status: "open",
    synthetic: true,
    executionMode: "simulation",
    version: 1,
  });
}

/**
 * Process one later completed OHLCV bar. A touched limit fills at its limit
 * price, capped by floor(volume * participationRate). Missing volume means no fill.
 */
export function processPendingLimitOrderBar({
  order,
  barIndex,
  candle,
  participationRate = 0.1,
} = {}) {
  if (!validOrder(order)) {
    throw new TypeError("A valid pending simulation limit order is required.");
  }
  if (order.status !== "open" && order.status !== "partially_filled") {
    throw new Error("Only an active pending limit order can be processed.");
  }
  if (!Number.isSafeInteger(barIndex) || barIndex <= order.lastProcessedBarIndex) {
    throw new RangeError("barIndex must be strictly later than the last processed bar.");
  }
  if (!Number.isFinite(participationRate) || participationRate <= 0 || participationRate > 1) {
    throw new RangeError("participationRate must be greater than 0 and at most 1.");
  }
  if (
    !candle ||
    typeof candle !== "object" ||
    !Number.isFinite(candle.open) ||
    !Number.isFinite(candle.high) ||
    !Number.isFinite(candle.low) ||
    !Number.isFinite(candle.close) ||
    candle.low <= 0 ||
    candle.high < Math.max(candle.open, candle.close) ||
    candle.low > Math.min(candle.open, candle.close)
  ) {
    throw new TypeError("A valid completed OHLC candle is required.");
  }

  if (barIndex > order.expiresAtBarIndex) {
    return Object.freeze({
      order: Object.freeze({
        ...order,
        status: "expired",
        lastProcessedBarIndex: barIndex,
        version: order.version + 1,
      }),
      fill: null,
      outcome: "expired",
    });
  }

  if (candle.volume !== undefined && (!Number.isFinite(candle.volume) || candle.volume < 0)) {
    throw new RangeError("candle.volume must be finite and non-negative.");
  }

  const touched =
    order.side === "buy"
      ? candle.low <= order.limitPriceMinor
      : candle.high >= order.limitPriceMinor;
  const available = candle.volume === undefined ? 0 : Math.floor(candle.volume * participationRate);
  if (!Number.isSafeInteger(available)) {
    throw new RangeError("Bar executable volume exceeds the safe integer range.");
  }

  const fillQuantity = touched ? Math.min(order.quantity - order.filledQuantity, available) : 0;
  const notionalMinor = fillQuantity * order.limitPriceMinor;
  if (!Number.isSafeInteger(notionalMinor)) {
    throw new RangeError("Limit fill notional exceeds the safe integer range.");
  }

  const filledQuantity = order.filledQuantity + fillQuantity;
  const status =
    filledQuantity === order.quantity
      ? "filled"
      : fillQuantity > 0
        ? "partially_filled"
        : order.status;
  const nextOrder = Object.freeze({
    ...order,
    filledQuantity,
    status,
    lastProcessedBarIndex: barIndex,
    version: order.version + 1,
  });
  const fill =
    fillQuantity > 0
      ? Object.freeze({
          orderId: order.orderId,
          instrument: order.instrumentId,
          side: order.side,
          quantity: fillQuantity,
          priceMinor: order.limitPriceMinor,
          notionalMinor,
          barIndex,
          executionMode: "simulation",
        })
      : null;

  return Object.freeze({
    order: nextOrder,
    fill,
    outcome:
      status === "filled"
        ? "filled"
        : fill
          ? "partially_filled"
          : touched
            ? "touched_no_liquidity"
            : "not_touched",
  });
}

/** Cancel an active paper limit order without erasing already executed quantity. */
export function cancelPendingLimitOrder(order) {
  if (!validOrder(order)) {
    throw new TypeError("A valid pending simulation limit order is required.");
  }
  if (order.status !== "open" && order.status !== "partially_filled") {
    throw new Error("Only an active pending limit order can be cancelled.");
  }
  return Object.freeze({ ...order, status: "cancelled", version: order.version + 1 });
}
