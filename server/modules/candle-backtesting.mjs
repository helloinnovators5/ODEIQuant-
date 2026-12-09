function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label} must be finite.`);
}
function validateCandleSeries(candles, targetPositions) {
  if (
    !Array.isArray(candles) ||
    candles.length < 2 ||
    candles.length > 100_000 ||
    !Array.isArray(targetPositions) ||
    targetPositions.length !== candles.length
  ) {
    throw new TypeError("At least two candles and an equal-length target-position series are required.");
  }
  let previous = -Infinity;
  candles.forEach((candle, index) => {
    if (!candle || typeof candle !== "object") throw new TypeError(`candles[${index}] is invalid.`);
    const timestamp = typeof candle.timestamp === "number" ? candle.timestamp : Date.parse(candle.timestamp);
    if (!Number.isFinite(timestamp) || timestamp <= previous)
      throw new RangeError("Candle timestamps must be strictly increasing.");
    previous = timestamp;
    for (const field of ["open", "high", "low", "close"]) {
      finite(candle[field], `candles[${index}].${field}`);
      if (candle[field] <= 0) throw new RangeError("OHLC prices must be positive.");
    }
    if (
      candle.high < Math.max(candle.open, candle.close) ||
      candle.low > Math.min(candle.open, candle.close) ||
      candle.low > candle.high
    ) {
      throw new RangeError(`candles[${index}] has inconsistent OHLC values.`);
    }
  });
  targetPositions.forEach((position, index) => {
    finite(position, `targetPositions[${index}]`);
    if (position < -1 || position > 1) throw new RangeError("Target exposures must be between -1 and 1.");
  });
}

/**
 * OHLC event backtest with close-of-bar signal / next-open execution semantics.
 *
 * targetPositions[i] is known only after candle i closes and is applied at the
 * next candle's open. Existing exposure earns the close-to-next-open gap;
 * the new exposure earns next-open-to-close movement. Turnover costs are
 * charged at the execution open. This is a fractional-exposure model, not an
 * order-book/partial-fill simulator; use OQ-14/OQ-15 for order lifecycle tests.
 */
export function runCandleBacktest({
  candles,
  targetPositions,
  initialCapital = 100_000,
  feeBps = 0,
  spreadBps = 0,
  slippageBps = 0,
} = {}) {
  validateCandleSeries(candles, targetPositions);
  for (const [value, label] of [
    [initialCapital, "initialCapital"],
    [feeBps, "feeBps"],
    [spreadBps, "spreadBps"],
    [slippageBps, "slippageBps"],
  ])
    finite(value, label);
  if (initialCapital <= 0 || [feeBps, spreadBps, slippageBps].some((value) => value < 0 || value > 10_000)) {
    throw new RangeError(
      "Capital must be positive and each cost basis-point value must be between 0 and 10000.",
    );
  }
  const costRate = (feeBps + spreadBps + slippageBps) / 10_000;
  const curve = [];
  let equity = initialCapital;
  let peak = initialCapital;
  let position = 0;
  let totalCosts = 0;
  let turnoverEvents = 0;

  for (let index = 0; index < candles.length; index += 1) {
    const candle = candles[index];
    const previousClose = index === 0 ? candle.open : candles[index - 1].close;
    const gapReturn = candle.open / previousClose - 1;
    const gapPnl = position * gapReturn;
    const equityBeforeExecution = equity * (1 + gapPnl);
    if (!Number.isFinite(equityBeforeExecution) || equityBeforeExecution <= 0) {
      throw new RangeError("Gap movement would make simulated equity non-positive.");
    }

    const nextPosition = index === 0 ? 0 : targetPositions[index - 1];
    const turnover = Math.abs(nextPosition - position);
    const costAmount = equityBeforeExecution * costRate * turnover;
    equity = equityBeforeExecution - costAmount;
    if (!Number.isFinite(equity) || equity <= 0)
      throw new RangeError("Execution costs would make equity non-positive.");
    if (turnover > 0) turnoverEvents += 1;
    totalCosts += costAmount;

    const intradayReturn = candle.close / candle.open - 1;
    const intradayPnl = nextPosition * intradayReturn;
    equity *= 1 + intradayPnl;
    if (!Number.isFinite(equity) || equity <= 0)
      throw new RangeError("Intraday movement would make simulated equity non-positive.");
    position = nextPosition;
    peak = Math.max(peak, equity);
    curve.push(
      Object.freeze({
        candleIndex: index,
        timestamp: candle.timestamp,
        appliedPosition: position,
        pendingTargetPosition: targetPositions[index],
        gapReturn,
        intradayReturn,
        turnover,
        costAmount,
        equity,
        drawdown: equity / peak - 1,
      }),
    );
  }

  return Object.freeze({
    initialCapital,
    finalEquity: equity,
    totalReturn: equity / initialCapital - 1,
    maxDrawdown: curve.reduce((minimum, point) => Math.min(minimum, point.drawdown), 0),
    totalCosts,
    turnoverEvents,
    candles: candles.length,
    executionSemantics:
      "close signal -> next candle open; carried exposure earns overnight gap; new exposure earns open-to-close",
    equityCurve: Object.freeze(curve),
  });
}
