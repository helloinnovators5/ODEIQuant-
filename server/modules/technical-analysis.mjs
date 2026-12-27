function assertPlainDataRecord(value, label) {
  try {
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
  } catch (error) {
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message))
      throw error;
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
}

function assertDenseDataArray(values, label) {
  try {
    if (!Array.isArray(values)) throw new TypeError(`${label} must be an array.`);
    if (values.length > 1_000_000) throw new RangeError(`${label} exceeds the maximum supported length.`);
    for (const key of Reflect.ownKeys(values)) {
      if (key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(values, key);
      if (
        typeof key !== "string" ||
        !Number.isSafeInteger(Number(key)) ||
        String(Number(key)) !== key ||
        Number(key) >= values.length ||
        !descriptor ||
        !Object.hasOwn(descriptor, "value")
      ) {
        throw new TypeError(`${label} cannot contain symbols, accessors or custom properties.`);
      }
    }
    for (let index = 0; index < values.length; index += 1) {
      if (!Object.hasOwn(values, index)) throw new TypeError(`${label} cannot contain sparse entries.`);
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) throw error;
    throw new TypeError(`${label} must be a safe data array.`);
  }
}

function validatePeriod(period, label = "period") {
  if (!Number.isSafeInteger(period) || period < 1 || period > 10_000) {
    throw new RangeError(`${label} must be an integer between 1 and 10000.`);
  }
}

function validateSeries(values) {
  assertDenseDataArray(values, "Price series");
  if (values.length === 0) throw new TypeError("Price series must be a non-empty array.");
  for (const value of values) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      throw new TypeError("Price series values must be finite positive numbers.");
    }
  }
}

function validateSignedSeries(values) {
  assertDenseDataArray(values, "Derived series");
  if (values.length === 0) throw new TypeError("Derived series must be a non-empty array.");
  for (const value of values) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new TypeError("Derived series values must be finite numbers.");
    }
  }
}

function assertPeriodFits(period, length, label = "period") {
  validatePeriod(period, label);
  if (period > length) throw new RangeError(`${label} cannot exceed the price series length.`);
}

/**
 * SMA-seeded exponential smoothing for any finite numeric series.
 * Unlike the price series, derived indicator series such as the MACD line are
 * signed, so no positivity rule is applied here.
 */
function smoothSeries(values, period) {
  const result = Array(values.length).fill(null);
  let seed = 0;
  for (let index = 0; index < period; index += 1) seed += values[index];
  let previous = seed / period;
  result[period - 1] = previous;
  const alpha = 2 / (period + 1);
  for (let index = period; index < values.length; index += 1) {
    previous = values[index] * alpha + previous * (1 - alpha);
    result[index] = previous;
  }
  return result;
}

/**
 * Simple moving average. Output aligns with input; warm-up positions are null.
 * No forward filling or look-ahead is performed.
 */
export function simpleMovingAverage(values, period) {
  validateSeries(values);
  assertPeriodFits(period, values.length);
  const result = Array(values.length).fill(null);
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) {
    sum += values[index];
    if (index >= period) sum -= values[index - period];
    if (index >= period - 1) result[index] = sum / period;
  }
  return result;
}

/**
 * Exponential moving average seeded with the first period's SMA.
 * Output aligns with input; warm-up positions are null.
 */
export function exponentialMovingAverage(values, period) {
  validateSeries(values);
  assertPeriodFits(period, values.length);
  return smoothSeries(values, period);
}

/**
 * Wilder RSI. The first value is available after 'period' price changes.
 * Flat windows return 50; gain-only windows 100; loss-only windows 0.
 */
export function relativeStrengthIndex(values, period = 14) {
  validateSeries(values);
  validatePeriod(period);
  if (period >= values.length) {
    throw new RangeError("RSI period must be smaller than the price series length.");
  }
  const result = Array(values.length).fill(null);
  let averageGain = 0;
  let averageLoss = 0;
  for (let index = 1; index <= period; index += 1) {
    const change = values[index] - values[index - 1];
    if (change > 0) averageGain += change;
    else averageLoss -= change;
  }
  averageGain /= period;
  averageLoss /= period;

  const toRsi = () => {
    if (averageGain === 0 && averageLoss === 0) return 50;
    if (averageLoss === 0) return 100;
    if (averageGain === 0) return 0;
    const relativeStrength = averageGain / averageLoss;
    return 100 - 100 / (1 + relativeStrength);
  };

  result[period] = toRsi();
  for (let index = period + 1; index < values.length; index += 1) {
    const change = values[index] - values[index - 1];
    const gain = Math.max(change, 0);
    const loss = Math.max(-change, 0);
    averageGain = (averageGain * (period - 1) + gain) / period;
    averageLoss = (averageLoss * (period - 1) + loss) / period;
    result[index] = toRsi();
  }
  return result;
}

/**
 * MACD line, signal line and histogram using EMA(fast)-EMA(slow).
 * Each returned series aligns with input and retains null warm-up periods.
 */
export function movingAverageConvergenceDivergence(values, options = {}) {
  assertPlainDataRecord(options, "MACD options");
  const { fastPeriod = 12, slowPeriod = 26, signalPeriod = 9 } = options;
  validateSeries(values);
  validatePeriod(fastPeriod, "fastPeriod");
  validatePeriod(slowPeriod, "slowPeriod");
  validatePeriod(signalPeriod, "signalPeriod");
  if (fastPeriod >= slowPeriod) {
    throw new RangeError("fastPeriod must be smaller than slowPeriod.");
  }
  if (slowPeriod > values.length) {
    throw new RangeError("slowPeriod cannot exceed the price series length.");
  }

  const fast = exponentialMovingAverage(values, fastPeriod);
  const slow = exponentialMovingAverage(values, slowPeriod);
  const macd = values.map((_, index) =>
    fast[index] === null || slow[index] === null ? null : fast[index] - slow[index],
  );
  const firstValid = slowPeriod - 1;
  const compactMacd = macd.slice(firstValid);
  if (signalPeriod > compactMacd.length) {
    throw new RangeError("signalPeriod cannot exceed the available MACD series length.");
  }
  // The MACD line is signed: smooth it directly rather than reapplying the
  // positive-price rule enforced by exponentialMovingAverage.
  validateSignedSeries(compactMacd);
  const compactSignal = smoothSeries(compactMacd, signalPeriod);
  const signal = Array(firstValid).fill(null).concat(compactSignal);
  const histogram = macd.map((value, index) =>
    value === null || signal[index] === null ? null : value - signal[index],
  );
  return { macd, signal, histogram };
}
/**
 * Detects deterministic single- and two-candle patterns without look-ahead.
 * Single-candle signals are available immediately; engulfing signals are null
 * for the first candle because no prior candle exists.
 */
export function detectCandlestickPatterns(candles, options = {}) {
  assertPlainDataRecord(options, "Candlestick options");
  const allowedOptions = new Set([
    "dojiBodyToRangeRatio",
    "shadowToBodyRatio",
    "maxOppositeShadowToBodyRatio",
  ]);
  for (const key of Reflect.ownKeys(options)) {
    if (typeof key !== "string" || !allowedOptions.has(key)) {
      throw new TypeError("Candlestick options contain an unsupported property.");
    }
  }
  const dojiBodyToRangeRatio = options.dojiBodyToRangeRatio ?? 0.1;
  const shadowToBodyRatio = options.shadowToBodyRatio ?? 2;
  const maxOppositeShadowToBodyRatio = options.maxOppositeShadowToBodyRatio ?? 1;
  for (const [label, value] of Object.entries({
    dojiBodyToRangeRatio,
    shadowToBodyRatio,
    maxOppositeShadowToBodyRatio,
  })) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 10) {
      throw new RangeError(`${label} must be finite and in (0, 10].`);
    }
  }
  assertDenseDataArray(candles, "Candles");
  if (candles.length === 0) throw new TypeError("Candles must be a non-empty array.");
  const normalized = candles.map((candle, index) => {
    assertPlainDataRecord(candle, `candles[${index}]`);
    const allowedFields = new Set(["timestamp", "open", "high", "low", "close"]);
    for (const key of Reflect.ownKeys(candle)) {
      if (typeof key !== "string" || !allowedFields.has(key)) {
        throw new TypeError(`candles[${index}] contains an unsupported field.`);
      }
    }
    const values = {};
    for (const field of ["open", "high", "low", "close"]) {
      const value = candle[field];
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
        throw new TypeError(`candles[${index}].${field} must be a finite positive price.`);
      }
      values[field] = value;
    }
    if (
      values.high < Math.max(values.open, values.close) ||
      values.low > Math.min(values.open, values.close) ||
      values.low > values.high
    ) {
      throw new RangeError(`candles[${index}] has inconsistent OHLC values.`);
    }
    if (
      candle.timestamp !== undefined &&
      !(
        (typeof candle.timestamp === "number" && Number.isFinite(candle.timestamp)) ||
        (typeof candle.timestamp === "string" && Number.isFinite(Date.parse(candle.timestamp)))
      )
    ) {
      throw new TypeError(`candles[${index}].timestamp must be a finite timestamp.`);
    }
    return Object.freeze({ ...values, timestamp: candle.timestamp ?? index });
  });
  return Object.freeze(
    normalized.map((candle, index) => {
      const body = Math.abs(candle.close - candle.open);
      const range = candle.high - candle.low;
      const upperShadow = candle.high - Math.max(candle.open, candle.close);
      const lowerShadow = Math.min(candle.open, candle.close) - candle.low;
      const hasBody = body > 0;
      const previous = normalized[index - 1];
      const bullishEngulfing =
        previous === undefined
          ? null
          : previous.close < previous.open &&
            candle.close > candle.open &&
            candle.open <= previous.close &&
            candle.close >= previous.open;
      const bearishEngulfing =
        previous === undefined
          ? null
          : previous.close > previous.open &&
            candle.close < candle.open &&
            candle.open >= previous.close &&
            candle.close <= previous.open;
      return Object.freeze({
        timestamp: candle.timestamp,
        patterns: Object.freeze({
          doji: range > 0 && body / range <= dojiBodyToRangeRatio,
          hammer:
            hasBody &&
            body / range <= 0.4 &&
            lowerShadow >= body * shadowToBodyRatio &&
            upperShadow <= body * maxOppositeShadowToBodyRatio,
          invertedHammer:
            hasBody &&
            body / range <= 0.4 &&
            upperShadow >= body * shadowToBodyRatio &&
            lowerShadow <= body * maxOppositeShadowToBodyRatio,
          bullishEngulfing,
          bearishEngulfing,
        }),
      });
    }),
  );
}
function validateOhlcSeries(candles) {
  assertDenseDataArray(candles, "OHLC candle series");
  if (candles.length === 0) throw new TypeError("OHLC candle series must be non-empty.");
  return candles.map((input, index) => {
    assertPlainDataRecord(input, `candles[${index}]`);
    const allowed = new Set(["timestamp", "open", "high", "low", "close", "volume"]);
    for (const key of Reflect.ownKeys(input)) {
      if (typeof key !== "string" || !allowed.has(key)) {
        throw new TypeError(`candles[${index}] contains an unsupported field.`);
      }
    }
    const candle = {};
    for (const field of ["high", "low", "close"]) {
      const value = input[field];
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
        throw new TypeError(`candles[${index}].${field} must be a finite positive price.`);
      }
      candle[field] = value;
    }
    if (candle.high < candle.low || candle.close > candle.high || candle.close < candle.low) {
      throw new RangeError(`candles[${index}] has inconsistent OHLC values.`);
    }
    if (input.open !== undefined) {
      if (typeof input.open !== "number" || !Number.isFinite(input.open) || input.open <= 0) {
        throw new TypeError(`candles[${index}].open must be a finite positive price.`);
      }
      if (input.open > candle.high || input.open < candle.low) {
        throw new RangeError(`candles[${index}] has inconsistent OHLC values.`);
      }
    }
    if (
      input.volume !== undefined &&
      (typeof input.volume !== "number" || !Number.isFinite(input.volume) || input.volume < 0)
    ) {
      throw new RangeError(`candles[${index}].volume must be finite and non-negative.`);
    }
    if (input.volume !== undefined) candle.volume = input.volume;
    return candle;
  });
}

/**
 * Wilder Average True Range. Output aligns with candles; the first ATR is
 * available after a full period of true-range observations and earlier values are null.
 */
export function averageTrueRange(candles, period = 14) {
  const normalized = validateOhlcSeries(candles);
  validatePeriod(period);
  assertPeriodFits(period, normalized.length);
  const trueRanges = normalized.map((candle, index) => {
    if (index === 0) return candle.high - candle.low;
    const previousClose = normalized[index - 1].close;
    return Math.max(
      candle.high - candle.low,
      Math.abs(candle.high - previousClose),
      Math.abs(candle.low - previousClose),
    );
  });
  const result = Array(normalized.length).fill(null);
  let atr = trueRanges.slice(0, period).reduce((sum, value) => sum + value, 0) / period;
  result[period - 1] = atr;
  for (let index = period; index < trueRanges.length; index += 1) {
    atr = (atr * (period - 1) + trueRanges[index]) / period;
    result[index] = atr;
  }
  return result;
}

/**
 * Bollinger Bands using a population standard deviation over each completed
 * rolling window. All three series align with input; warm-up positions are null.
 */
export function bollingerBands(values, period = 20, standardDeviations = 2) {
  validateSeries(values);
  assertPeriodFits(period, values.length);
  if (
    typeof standardDeviations !== "number" ||
    !Number.isFinite(standardDeviations) ||
    standardDeviations <= 0 ||
    standardDeviations > 10
  ) {
    throw new RangeError("standardDeviations must be finite and in (0, 10].");
  }
  const middle = simpleMovingAverage(values, period);
  const upper = Array(values.length).fill(null);
  const lower = Array(values.length).fill(null);
  for (let index = period - 1; index < values.length; index += 1) {
    const window = values.slice(index - period + 1, index + 1);
    const mean = middle[index];
    const variance = window.reduce((sum, value) => sum + (value - mean) ** 2, 0) / period;
    const deviation = Math.sqrt(variance) * standardDeviations;
    upper[index] = mean + deviation;
    lower[index] = mean - deviation;
  }
  return Object.freeze({
    middle: Object.freeze(middle),
    upper: Object.freeze(upper),
    lower: Object.freeze(lower),
  });
}

/**
 * On-Balance Volume. The first observation anchors cumulative volume at zero;
 * subsequent bars add volume on a higher close, subtract it on a lower close,
 * and leave the series unchanged on an equal close.
 */
export function onBalanceVolume(candles) {
  const normalized = validateOhlcSeries(candles);
  if (normalized.some((candle) => !Object.hasOwn(candle, "volume"))) {
    throw new TypeError("Every candle must include a finite non-negative volume.");
  }
  const result = Array(normalized.length).fill(0);
  let cumulative = 0;
  for (let index = 1; index < normalized.length; index += 1) {
    if (normalized[index].close > normalized[index - 1].close) {
      cumulative += normalized[index].volume;
    } else if (normalized[index].close < normalized[index - 1].close) {
      cumulative -= normalized[index].volume;
    }
    if (!Number.isFinite(cumulative)) {
      throw new RangeError("On-Balance Volume exceeds the finite numeric range.");
    }
    result[index] = cumulative;
  }
  return Object.freeze(result);
}


/**
 * Money Flow Index (MFI). The first value is available after a complete
 * period of typical-price comparisons; earlier positions remain null.
 * Zero-flow windows are neutral (50), while one-sided windows resolve to
 * the corresponding extreme (100 for positive, 0 for negative flow).
 */
export function moneyFlowIndex(candles, period = 14) {
  const normalized = validateOhlcSeries(candles);
  validatePeriod(period);
  if (period >= normalized.length) {
    throw new RangeError("MFI period must be smaller than the candle series length.");
  }
  if (normalized.some((candle) => !Object.hasOwn(candle, "volume"))) {
    throw new TypeError("Every candle must include a finite non-negative volume.");
  }

  const typicalPrices = normalized.map((candle, index) => {
    const typicalPrice = candle.high / 3 + candle.low / 3 + candle.close / 3;
    if (!Number.isFinite(typicalPrice) || typicalPrice <= 0) {
      throw new RangeError(`candles[${index}] typical price exceeds the finite numeric range.`);
    }
    const rawMoneyFlow = typicalPrice * candle.volume;
    if (!Number.isFinite(rawMoneyFlow)) {
      throw new RangeError(`candles[${index}] raw money flow exceeds the finite numeric range.`);
    }
    return Object.freeze({ typicalPrice, rawMoneyFlow });
  });

  const positiveFlows = Array(normalized.length).fill(0);
  const negativeFlows = Array(normalized.length).fill(0);
  for (let index = 1; index < normalized.length; index += 1) {
    if (typicalPrices[index].typicalPrice > typicalPrices[index - 1].typicalPrice) {
      positiveFlows[index] = typicalPrices[index].rawMoneyFlow;
    } else if (typicalPrices[index].typicalPrice < typicalPrices[index - 1].typicalPrice) {
      negativeFlows[index] = typicalPrices[index].rawMoneyFlow;
    }
  }

  const result = Array(normalized.length).fill(null);
  let positiveWindow = 0;
  let negativeWindow = 0;
  for (let index = 1; index <= period; index += 1) {
    positiveWindow += positiveFlows[index];
    negativeWindow += negativeFlows[index];
  }
  if (!Number.isFinite(positiveWindow) || !Number.isFinite(negativeWindow)) {
    throw new RangeError("MFI rolling money flow exceeds the finite numeric range.");
  }

  const calculateMfi = () => {
    if (positiveWindow === 0 && negativeWindow === 0) return 50;
    if (negativeWindow === 0) return 100;
    if (positiveWindow === 0) return 0;
    const ratio = positiveWindow / negativeWindow;
    return 100 - 100 / (1 + ratio);
  };

  result[period] = calculateMfi();
  for (let index = period + 1; index < normalized.length; index += 1) {
    positiveWindow += positiveFlows[index] - positiveFlows[index - period];
    negativeWindow += negativeFlows[index] - negativeFlows[index - period];
    if (
      !Number.isFinite(positiveWindow) ||
      !Number.isFinite(negativeWindow) ||
      positiveWindow < 0 ||
      negativeWindow < 0
    ) {
      throw new RangeError("MFI rolling money flow exceeds the finite numeric range.");
    }
    result[index] = calculateMfi();
  }
  return Object.freeze(result);
}

export { stochasticOscillator } from "./stochastic-oscillator.mjs";
