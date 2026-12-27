function assertDenseArray(values, label) {
  if (!Array.isArray(values) || values.length === 0 || values.length > 1_000_000) {
    throw new TypeError(`${label} must be a non-empty bounded array.`);
  }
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
      throw new TypeError(`${label} cannot contain accessors, symbols or custom properties.`);
    }
  }
  for (let index = 0; index < values.length; index += 1) {
    if (!Object.hasOwn(values, index)) throw new TypeError(`${label} cannot contain sparse entries.`);
  }
}

function validatePeriod(value, label) {
  if (!Number.isSafeInteger(value) || value < 1 || value > 10_000) {
    throw new RangeError(`${label} must be an integer between 1 and 10000.`);
  }
}

function validateCandles(candles) {
  assertDenseArray(candles, "Candles");
  return candles.map((input, index) => {
    if (
      !input ||
      typeof input !== "object" ||
      Array.isArray(input) ||
      Object.getPrototypeOf(input) !== Object.prototype
    ) {
      throw new TypeError(`candles[${index}] must be a plain data object.`);
    }
    const allowed = new Set(["high", "low", "close"]);
    for (const key of Reflect.ownKeys(input)) {
      const descriptor = Object.getOwnPropertyDescriptor(input, key);
      if (typeof key !== "string" || !allowed.has(key) || !descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError(`candles[${index}] contains an unsupported field or accessor.`);
      }
    }
    const { high, low, close } = input;
    for (const [field, value] of Object.entries({ high, low, close })) {
      if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
        throw new TypeError(`candles[${index}].${field} must be a finite positive price.`);
      }
    }
    if (high < low || close < low || close > high) {
      throw new RangeError(`candles[${index}] has inconsistent OHLC values.`);
    }
    return Object.freeze({ high, low, close });
  });
}

function rollingAverage(values, period) {
  const result = Array(values.length).fill(null);
  for (let index = period - 1; index < values.length; index += 1) {
    const window = values.slice(index - period + 1, index + 1);
    if (window.every((value) => value !== null)) {
      result[index] = window.reduce((sum, value) => sum + value, 0) / period;
    }
  }
  return result;
}

/**
 * Stochastic oscillator with aligned %K and %D outputs.
 * Raw %K uses the rolling high/low range; a zero-width range maps to neutral 50.
 * %K and %D are simple moving-average smoothings. Warm-up positions remain null.
 */
export function stochasticOscillator(candles, options = {}) {
  if (
    !options ||
    typeof options !== "object" ||
    Array.isArray(options) ||
    Object.getPrototypeOf(options) !== Object.prototype
  ) {
    throw new TypeError("Stochastic options must be a plain data object.");
  }
  const allowed = new Set(["period", "smoothK", "smoothD"]);
  for (const key of Reflect.ownKeys(options)) {
    const descriptor = Object.getOwnPropertyDescriptor(options, key);
    if (typeof key !== "string" || !allowed.has(key) || !descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Stochastic options contain an unsupported property or accessor.");
    }
  }
  const period = options.period ?? 14;
  const smoothK = options.smoothK ?? 3;
  const smoothD = options.smoothD ?? 3;
  validatePeriod(period, "period");
  validatePeriod(smoothK, "smoothK");
  validatePeriod(smoothD, "smoothD");
  const normalized = validateCandles(candles);
  if (period > normalized.length) throw new RangeError("period cannot exceed the candle series length.");
  if (smoothK > normalized.length - period + 1) {
    throw new RangeError("smoothK exceeds the available raw %K observations.");
  }
  const rawK = Array(normalized.length).fill(null);
  for (let index = period - 1; index < normalized.length; index += 1) {
    const window = normalized.slice(index - period + 1, index + 1);
    const highestHigh = Math.max(...window.map((candle) => candle.high));
    const lowestLow = Math.min(...window.map((candle) => candle.low));
    const range = highestHigh - lowestLow;
    rawK[index] = range === 0 ? 50 : ((normalized[index].close - lowestLow) / range) * 100;
  }
  const k = rollingAverage(rawK, smoothK);
  const firstK = k.findIndex((value) => value !== null);
  const availableK = firstK < 0 ? 0 : k.length - firstK;
  if (smoothD > availableK) throw new RangeError("smoothD exceeds the available smoothed %K observations.");
  const d = rollingAverage(k, smoothD);
  return Object.freeze({
    rawK: Object.freeze(rawK),
    k: Object.freeze(k),
    d: Object.freeze(d),
  });
}
