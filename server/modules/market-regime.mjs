const REGIMES = new Set(["calm", "ranging", "nervous", "free_fall"]);
const STRATEGY_ROUTING = Object.freeze({
  calm: Object.freeze(["sma_crossover", "trend_pullback", "breakout"]),
  ranging: Object.freeze(["rsi_reversion", "rsi_dip_limit"]),
  nervous: Object.freeze(["stop_loss_trend"]),
  free_fall: Object.freeze([]),
});
function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}
function assertDenseDataArray(values, label, maximum = 100_000) {
  if (!Array.isArray(values) || values.length < 1 || values.length > maximum) {
    throw new TypeError(`${label} must be a non-empty bounded array.`);
  }
  const keys = Reflect.ownKeys(values);
  if (
    keys.length !== values.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= values.length ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(values, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain only indexed data properties.`);
  }
}
function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label} must be finite.`);
  return value;
}
function validateCandles(candles) {
  assertDenseDataArray(candles, "Candles");
  if (candles.length < 22) {
    throw new TypeError("At least 22 completed candles are required.");
  }
  let previous = -Infinity;
  for (let i = 0; i < candles.length; i += 1) {
    const candle = readOwnDataRecord(
      candles[i],
      `candles[${i}]`,
      new Set(["timestamp", "open", "high", "low", "close", "volume"]),
    );
    const timestamp = typeof candle.timestamp === "number" ? candle.timestamp : Date.parse(candle.timestamp);
    if (!Number.isFinite(timestamp) || timestamp <= previous)
      throw new RangeError("Candle timestamps must be strictly increasing.");
    previous = timestamp;
    for (const key of ["open", "high", "low", "close"]) {
      finite(candle[key], `candles[${i}].${key}`);
      if (candle[key] <= 0) throw new RangeError("OHLC prices must be positive.");
    }
    if (
      candle.high < Math.max(candle.open, candle.close) ||
      candle.low > Math.min(candle.open, candle.close) ||
      candle.low > candle.high
    ) {
      throw new RangeError(`candles[${i}] has inconsistent OHLC values.`);
    }
  }
}
function classifyWindow(window, thresholds) {
  const closes = window.map((candle) => candle.close);
  const returns = closes.slice(1).map((close, index) => close / closes[index] - 1);
  const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
  const volatility = Math.sqrt(returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / returns.length);
  const peak = Math.max(...closes);
  const drawdown = closes[closes.length - 1] / peak - 1;
  const trendReturn = closes[closes.length - 1] / closes[0] - 1;
  const rangePct = (Math.max(...closes) - Math.min(...closes)) / closes[0];
  if (trendReturn <= -thresholds.freeFallReturn || drawdown <= -thresholds.freeFallDrawdown)
    return { regime: "free_fall", volatility, drawdown, trendReturn, rangePct };
  if (volatility >= thresholds.nervousVolatility)
    return { regime: "nervous", volatility, drawdown, trendReturn, rangePct };
  if (Math.abs(trendReturn) <= thresholds.rangingTrendAbs && rangePct <= thresholds.rangingRangePct)
    return { regime: "ranging", volatility, drawdown, trendReturn, rangePct };
  return { regime: "calm", volatility, drawdown, trendReturn, rangePct };
}
/**
 * Completed-candle regime detector. A candidate regime must persist for the
 * configured number of consecutive observations before routing changes.
 * It emits routing advice only; it cannot create orders or bypass OQ-18.
 */
export function classifyMarketRegimes(input = {}) {
  const options = readOwnDataRecord(
    input,
    "market regime options",
    new Set(["candles", "confirmationBars", "thresholds"]),
  );
  const candles = options.candles;
  const confirmationBars = options.confirmationBars ?? 3;
  const suppliedThresholds = readOwnDataRecord(
    options.thresholds ?? {},
    "market regime thresholds",
    new Set([
      "freeFallReturn",
      "freeFallDrawdown",
      "nervousVolatility",
      "rangingTrendAbs",
      "rangingRangePct",
    ]),
  );
  validateCandles(candles);
  if (!Number.isSafeInteger(confirmationBars) || confirmationBars < 1 || confirmationBars > 20) {
    throw new RangeError("confirmationBars must be an integer from 1 to 20.");
  }
  const thresholds = Object.freeze({
    freeFallReturn: suppliedThresholds.freeFallReturn ?? 0.08,
    freeFallDrawdown: suppliedThresholds.freeFallDrawdown ?? 0.12,
    nervousVolatility: suppliedThresholds.nervousVolatility ?? 0.025,
    rangingTrendAbs: suppliedThresholds.rangingTrendAbs ?? 0.015,
    rangingRangePct: suppliedThresholds.rangingRangePct ?? 0.08,
  });
  for (const [key, value] of Object.entries(thresholds)) {
    finite(value, `thresholds.${key}`);
    if (value <= 0 || value > 1) throw new RangeError(`thresholds.${key} must be in (0, 1].`);
  }
  let activeRegime = null;
  let candidateRegime = null;
  let candidateBars = 0;
  const observations = [];
  for (let index = 21; index < candles.length; index += 1) {
    const metrics = classifyWindow(candles.slice(index - 20, index + 1), thresholds);
    if (metrics.regime === candidateRegime) candidateBars += 1;
    else {
      candidateRegime = metrics.regime;
      candidateBars = 1;
    }
    const confirmed = candidateBars >= confirmationBars;
    if (confirmed) activeRegime = candidateRegime;
    const routedRegime = activeRegime;
    observations.push(
      Object.freeze({
        candleIndex: index,
        timestamp: candles[index].timestamp,
        rawRegime: metrics.regime,
        activeRegime: routedRegime,
        candidateBars,
        confirmed: routedRegime !== null,
        metrics: Object.freeze({
          volatility: metrics.volatility,
          drawdown: metrics.drawdown,
          trendReturn: metrics.trendReturn,
          rangePct: metrics.rangePct,
        }),
        permittedStrategies: Object.freeze(routedRegime ? [...STRATEGY_ROUTING[routedRegime]] : []),
        entryPolicy:
          routedRegime === "calm" || routedRegime === "ranging"
            ? "strategy_entries_subject_to_risk"
            : routedRegime === "nervous"
              ? "risk_reduction_only"
              : routedRegime === "free_fall"
                ? "exit_only"
                : "no_new_entries",
      }),
    );
  }
  return Object.freeze({
    confirmationBars,
    thresholds,
    observations: Object.freeze(observations),
    latest: observations.at(-1) ?? null,
    routing: STRATEGY_ROUTING,
  });
}
export function isKnownMarketRegime(value) {
  return REGIMES.has(value);
}
