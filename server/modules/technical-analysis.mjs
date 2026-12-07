function validatePeriod(period, label = "period") {
  if (!Number.isSafeInteger(period) || period < 1 || period > 10_000) {
    throw new RangeError(`${label} must be an integer between 1 and 10000.`);
  }
}

function validateSeries(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError("Price series must be a non-empty array.");
  }
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value) || value <= 0)) {
    throw new TypeError("Price series values must be finite positive numbers.");
  }
}

function validateSignedSeries(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new TypeError("Derived series must be a non-empty array.");
  }
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    throw new TypeError("Derived series values must be finite numbers.");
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
export function movingAverageConvergenceDivergence(
  values,
  { fastPeriod = 12, slowPeriod = 26, signalPeriod = 9 } = {},
) {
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
