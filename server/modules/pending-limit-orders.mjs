const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SYMBOL = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const TERMINAL = new Set(["filled", "cancelled", "expired"]);

function integer(value, label, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be a safe integer from ${min} to ${max}.`);
  }
  return value;
}
function safeProduct(a, b, label) {
  const result = a * b;
  if (!Number.isSafeInteger(result)) throw new RangeError(`${label} exceeds the safe integer range.`);
  return result;
}
function validateCandle(candle) {
  if (!candle || typeof candle !== "object") throw new TypeError("A completed OHLC candle is required.");
  for (const field of ["open", "high", "low", "close"]) {
    if (!Number.isSafeInteger(candle[field]) || candle[field] <= 0) {
      throw new RangeError(`candle.${field} must be a positive integer price in minor units.`);
    }
  }
  if (
    candle.high < Math.max(candle.open, candle.close) ||
    candle.low > Math.min(candle.open, candle.close) ||
    candle.low > candle.high
  ) {
    throw new RangeError("The completed candle has inconsistent OHLC values.");
  }
  if (candle.volume !== undefined && (!Number.isFinite(candle.volume) || candle.volume < 0)) {
    throw new RangeError("candle.volume must be finite and non-negative.");
  }
}

function validActiveOrder(order) {
  return (
    order &&
    typeof order === "object" &&
    order.synthetic === true &&
    order.executionMode === "simulation" &&
    order.orderType === "limit" &&
    UUID.test(order.orderId ?? "") &&
    UUID.test(order.tenantId ?? "") &&
    UUID.test(order.workspaceId ?? "") &&
    typeof order.instrument === "string" &&
    SYMBOL.test(order.instrument) &&
    ["buy", "sell"].includes(order.side) &&
    Number.isSafeInteger(order.version) &&
    order.version >= 1 &&
    ["pending", "partially_filled"].includes(order.status) &&
    Number.isSafeInteger(order.quantity) &&
    order.quantity > 0 &&
    Number.isSafeInteger(order.filledQuantity) &&
    order.filledQuantity >= 0 &&
    order.filledQuantity <= order.quantity &&
    Number.isSafeInteger(order.remainingQuantity) &&
    order.remainingQuantity === order.quantity - order.filledQuantity &&
    Number.isSafeInteger(order.limitPriceMinor) &&
    order.limitPriceMinor > 0 &&
    Number.isSafeInteger(order.submittedAtBar) &&
    order.submittedAtBar >= 0 &&
    Number.isSafeInteger(order.expiresAfterBar) &&
    order.expiresAfterBar > order.submittedAtBar &&
    Number.isSafeInteger(order.reservedCashMinor) &&
    order.reservedCashMinor >= 0 &&
    Array.isArray(order.fillEvents)
  );
}

/**
 * Deterministic, simulation-only limit order aggregate for OQ-14/OQ-15.
 * Prices and quantities are integer minor-price units and whole units.
 * A buy fills when candle.low <= limitPriceMinor; a sell fills when
 * candle.high >= limitPriceMinor. Fill price is conservatively the limit.
 * Only bars after submission are eligible. Liquidity is an explicit caller
 * input; no market data, broker, exchange or live execution is contacted.
 */
export function createPendingLimitOrder({
  orderId,
  tenantId,
  workspaceId,
  instrument,
  side,
  quantity,
  limitPriceMinor,
  submittedAtBar,
  expiryBars,
  availableCashMinor = 0,
} = {}) {
  for (const [value, label] of [
    [orderId, "orderId"],
    [tenantId, "tenantId"],
    [workspaceId, "workspaceId"],
  ]) {
    if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  }
  if (typeof instrument !== "string" || !SYMBOL.test(instrument))
    throw new TypeError("instrument is invalid.");
  if (!["buy", "sell"].includes(side)) throw new TypeError("side must be buy or sell.");
  integer(quantity, "quantity", { min: 1 });
  integer(limitPriceMinor, "limitPriceMinor", { min: 1 });
  integer(submittedAtBar, "submittedAtBar");
  integer(expiryBars, "expiryBars", { min: 1, max: 100 });
  integer(availableCashMinor, "availableCashMinor");
  const expiresAfterBar = submittedAtBar + expiryBars;
  if (!Number.isSafeInteger(expiresAfterBar))
    throw new RangeError("Limit-order expiry bar exceeds the safe integer range.");
  const requiredCashMinor = side === "buy" ? safeProduct(quantity, limitPriceMinor, "Buy reservation") : 0;
  if (requiredCashMinor > availableCashMinor)
    throw new RangeError("Insufficient available virtual cash for the limit-order reservation.");
  return Object.freeze({
    orderId: orderId.toLowerCase(),
    tenantId: tenantId.toLowerCase(),
    workspaceId: workspaceId.toLowerCase(),
    instrument,
    side,
    orderType: "limit",
    executionMode: "simulation",
    synthetic: true,
    status: "pending",
    version: 1,
    quantity,
    filledQuantity: 0,
    remainingQuantity: quantity,
    limitPriceMinor,
    submittedAtBar,
    expiresAfterBar,
    reservedCashMinor: requiredCashMinor,
    fillEvents: Object.freeze([]),
  });
}

/** Advance one order by one completed candle. Replaying an already-seen bar is rejected. */
export function advancePendingLimitOrder({
  order,
  candle,
  barIndex,
  maxFillQuantity,
  participationRate = 0.1,
} = {}) {
  if (!validActiveOrder(order)) {
    throw new TypeError("A valid active simulation-only limit order is required.");
  }
  validateCandle(candle);
  integer(barIndex, "barIndex", { min: order.submittedAtBar + 1 });
  const fillCapacity =
    maxFillQuantity === undefined
      ? (() => {
          if (!Number.isFinite(participationRate) || participationRate <= 0 || participationRate > 1) {
            throw new RangeError("participationRate must be greater than 0 and at most 1.");
          }
          const available = Math.floor((candle.volume ?? 0) * participationRate);
          return integer(available, "volume-derived maxFillQuantity");
        })()
      : integer(maxFillQuantity, "maxFillQuantity");
  const lastBar = order.lastEvaluatedBar ?? order.submittedAtBar;
  if (barIndex <= lastBar) throw new RangeError("Limit-order bars must be strictly increasing.");
  if (barIndex > order.expiresAfterBar) {
    return Object.freeze({
      ...order,
      status: "expired",
      version: order.version + 1,
      lastEvaluatedBar: barIndex,
      reservedCashMinor: 0,
    });
  }
  const touched =
    order.side === "buy" ? candle.low <= order.limitPriceMinor : candle.high >= order.limitPriceMinor;
  const fillQuantity = touched ? Math.min(order.remainingQuantity, fillCapacity) : 0;
  if (fillQuantity === 0) {
    return Object.freeze({ ...order, version: order.version + 1, lastEvaluatedBar: barIndex });
  }
  const filledQuantity = order.filledQuantity + fillQuantity;
  const remainingQuantity = order.quantity - filledQuantity;
  const status = remainingQuantity === 0 ? "filled" : "partially_filled";
  const reservedCashMinor =
    order.side === "buy"
      ? safeProduct(remainingQuantity, order.limitPriceMinor, "Remaining buy reservation")
      : 0;
  const fill = Object.freeze({
    barIndex,
    quantity: fillQuantity,
    priceMinor: order.limitPriceMinor,
    notionalMinor: safeProduct(fillQuantity, order.limitPriceMinor, "Fill notional"),
  });
  return Object.freeze({
    ...order,
    status,
    version: order.version + 1,
    lastEvaluatedBar: barIndex,
    filledQuantity,
    remainingQuantity,
    reservedCashMinor,
    fillEvents: Object.freeze([...order.fillEvents, fill]),
  });
}

export function cancelPendingLimitOrder(order) {
  if (!validActiveOrder(order)) {
    throw new TypeError("Only a valid active simulation-only limit order can be cancelled.");
  }
  return Object.freeze({ ...order, status: "cancelled", version: order.version + 1, reservedCashMinor: 0 });
}

export function isPendingLimitOrderTerminal(order) {
  return Boolean(order && TERMINAL.has(order.status));
}
