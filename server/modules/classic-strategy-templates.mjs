/**
 * OQ-10/OQ-11 native classic strategy templates.
 *
 * Evaluates completed OHLCV candles only. A signal emitted for candle i is
 * an intent for a later execution step; it is never filled on candle i.
 * No exchange, broker, wallet, clock, network or live-order capability exists
 * in this module. RSI uses a documented simple rolling-gain/loss calculation.
 */
const DEFAULTS = Object.freeze({
  sma_crossover: Object.freeze({ fastPeriod: 20, slowPeriod: 50 }),
  rsi_reversion: Object.freeze({ period: 14, entryBelow: 35, exitAbove: 60 }),
  rsi_dip_limit: Object.freeze({ period: 14, weakBelow: 35, limitDiscount: 0.01, expiryBars: 3 }),
  trend_pullback: Object.freeze({ fastPeriod: 20, trendPeriod: 50, pullbackFraction: 0.01 }),
  breakout: Object.freeze({ entryLookback: 20, exitLookback: 10 }),
  stop_loss_trend: Object.freeze({ trendPeriod: 50, stopFraction: 0.05 }),
});

export const CLASSIC_STRATEGY_TEMPLATES = Object.freeze([
  Object.freeze({
    version: 1,
    id: "sma_crossover",
    name: "SMA Crossover",
    description: "Enter on fast SMA crossing above slow SMA; exit on reverse cross.",
    defaults: DEFAULTS.sma_crossover,
  }),
  Object.freeze({
    version: 1,
    id: "rsi_reversion",
    name: "RSI Reversion",
    description: "Enter below RSI 35 and exit above RSI 60.",
    defaults: DEFAULTS.rsi_reversion,
  }),
  Object.freeze({
    version: 1,
    id: "rsi_dip_limit",
    name: "RSI Dip Limit",
    description: "When RSI is weak, submit a limit-buy intent below the completed close.",
    defaults: DEFAULTS.rsi_dip_limit,
  }),
  Object.freeze({
    version: 1,
    id: "trend_pullback",
    name: "Trend Pullback",
    description: "In a rising SMA trend, enter after a 1% pullback; exit when trend filter fails.",
    defaults: DEFAULTS.trend_pullback,
  }),
  Object.freeze({
    version: 1,
    id: "breakout",
    name: "20/10 Breakout",
    description: "Enter above the prior 20-bar high; exit below the prior 10-bar low.",
    defaults: DEFAULTS.breakout,
  }),
  Object.freeze({
    version: 1,
    id: "stop_loss_trend",
    name: "5% Stop-Loss Trend",
    description: "Enter in an SMA uptrend and exit at a 5% trailing close-based stop.",
    defaults: DEFAULTS.stop_loss_trend,
  }),
]);

const STRATEGY_IDS = new Set(CLASSIC_STRATEGY_TEMPLATES.map((template) => template.id));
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

function readDenseDataArray(value, label) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 100_000) {
    throw new TypeError(`${label} must be a bounded plain array.`);
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length)),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain no custom properties.`);
  }
  const entries = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain accessors or sparse entries.`);
    }
    entries.push(descriptor.value);
  }
  return entries;
}

const finite = (value) => typeof value === "number" && Number.isFinite(value);

function positiveInteger(value, label, maximum = 500) {
  if (!Number.isSafeInteger(value) || value < 2 || value > maximum) {
    throw new RangeError(`${label} must be an integer from 2 to ${maximum}.`);
  }
}
function fraction(value, label, maximum = 1) {
  if (!finite(value) || value <= 0 || value > maximum) throw new RangeError(`${label} is out of range.`);
}
function normalizeCandles(input) {
  const candles = readDenseDataArray(input, "candles");
  if (candles.length < 2) {
    throw new RangeError("candles must contain between 2 and 100000 completed bars.");
  }
  let previousTime = -Infinity;
  return candles.map((inputCandle, index) => {
    const candle = readOwnDataRecord(
      inputCandle,
      `candle[${index}]`,
      new Set(["timestamp", "open", "high", "low", "close", "volume"]),
    );
    const time = typeof candle.timestamp === "number" ? candle.timestamp : Date.parse(candle.timestamp);
    if (!finite(time) || time <= previousTime)
      throw new RangeError("Candle timestamps must be valid and strictly increasing.");
    previousTime = time;
    for (const field of ["open", "high", "low", "close"]) {
      if (!finite(candle[field]) || candle[field] <= 0)
        throw new RangeError(`candle[${index}].${field} must be positive and finite.`);
    }
    if (
      candle.high < Math.max(candle.open, candle.close) ||
      candle.low > Math.min(candle.open, candle.close) ||
      candle.low > candle.high
    ) {
      throw new RangeError(`candle[${index}] has inconsistent OHLC values.`);
    }
    if (candle.volume !== undefined && (!finite(candle.volume) || candle.volume < 0)) {
      throw new RangeError(`candle[${index}].volume must be finite and non-negative.`);
    }
    return Object.freeze({
      timestamp: candle.timestamp,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume ?? null,
    });
  });
}
function sma(values, period) {
  const out = Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}
function rsi(values, period) {
  const out = Array(values.length).fill(null);
  for (let i = period; i < values.length; i += 1) {
    let gains = 0,
      losses = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const change = values[j] - values[j - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }
    const averageGain = gains / period,
      averageLoss = losses / period;
    out[i] = averageLoss === 0 ? (averageGain === 0 ? 50 : 100) : 100 - 100 / (1 + averageGain / averageLoss);
  }
  return out;
}
function priorExtreme(candles, index, lookback, field, direction) {
  if (index < lookback) return null;
  let value = direction === "max" ? -Infinity : Infinity;
  for (let i = index - lookback; i < index; i += 1) {
    value = direction === "max" ? Math.max(value, candles[i][field]) : Math.min(value, candles[i][field]);
  }
  return value;
}
function paramsFor(strategyId, supplied) {
  const defaults = DEFAULTS[strategyId];
  const allowedKeys = new Set(Object.keys(defaults));
  const suppliedParams =
    supplied === undefined
      ? {}
      : readOwnDataRecord(supplied, "params", allowedKeys);
  const params = { ...defaults, ...suppliedParams };
  if (strategyId === "sma_crossover") {
    positiveInteger(params.fastPeriod, "fastPeriod");
    positiveInteger(params.slowPeriod, "slowPeriod");
    if (params.fastPeriod >= params.slowPeriod)
      throw new RangeError("fastPeriod must be less than slowPeriod.");
  } else if (strategyId === "rsi_reversion") {
    positiveInteger(params.period, "period");
    fraction(params.entryBelow, "entryBelow", 99);
    fraction(params.exitAbove, "exitAbove", 100);
    if (params.entryBelow >= params.exitAbove)
      throw new RangeError("RSI entry threshold must be below exit threshold.");
  } else if (strategyId === "rsi_dip_limit") {
    positiveInteger(params.period, "period");
    fraction(params.weakBelow, "weakBelow", 99);
    fraction(params.limitDiscount, "limitDiscount", 0.5);
    if (!Number.isSafeInteger(params.expiryBars) || params.expiryBars < 1 || params.expiryBars > 100)
      throw new RangeError("expiryBars must be from 1 to 100.");
  } else if (strategyId === "trend_pullback") {
    positiveInteger(params.fastPeriod, "fastPeriod");
    positiveInteger(params.trendPeriod, "trendPeriod");
    if (params.fastPeriod >= params.trendPeriod)
      throw new RangeError("fastPeriod must be less than trendPeriod.");
    fraction(params.pullbackFraction, "pullbackFraction", 0.5);
  } else if (strategyId === "breakout") {
    positiveInteger(params.entryLookback, "entryLookback");
    positiveInteger(params.exitLookback, "exitLookback");
  } else if (strategyId === "stop_loss_trend") {
    positiveInteger(params.trendPeriod, "trendPeriod");
    fraction(params.stopFraction, "stopFraction", 0.5);
  }
  return Object.freeze(params);
}

/**
 * Returns immutable candle-indexed signals. Signals are emitted only on
 * state transitions. Limit intents expire after the configured number of
 * subsequent bars; this evaluator does not simulate fills or reserve cash.
 */
export function evaluateClassicStrategy({ strategyId, candles: inputCandles, params: suppliedParams } = {}) {
  if (!STRATEGY_IDS.has(strategyId)) throw new TypeError("Unknown native classic strategy template.");
  const candles = normalizeCandles(inputCandles);
  const params = paramsFor(strategyId, suppliedParams);
  const closes = candles.map((candle) => candle.close);
  const signals = [];
  let inPosition = false;
  let entryPrice = null;
  let peakClose = null;
  let pendingLimitAt = null;
  const emit = (index, action, reason, extra = {}) =>
    signals.push(
      Object.freeze({
        strategyId,
        candleIndex: index,
        timestamp: candles[index].timestamp,
        action,
        reason,
        ...extra,
      }),
    );
  let fast, slow, oscillator;
  if (strategyId === "sma_crossover") {
    fast = sma(closes, params.fastPeriod);
    slow = sma(closes, params.slowPeriod);
  }
  if (strategyId === "rsi_reversion" || strategyId === "rsi_dip_limit")
    oscillator = rsi(closes, params.period);
  if (strategyId === "trend_pullback") {
    fast = sma(closes, params.fastPeriod);
    slow = sma(closes, params.trendPeriod);
  }
  if (strategyId === "stop_loss_trend") slow = sma(closes, params.trendPeriod);

  for (let i = 1; i < candles.length; i += 1) {
    const close = closes[i];
    if (strategyId === "sma_crossover") {
      if (fast[i - 1] !== null && slow[i - 1] !== null && fast[i] !== null && slow[i] !== null) {
        const crossedUp = fast[i - 1] <= slow[i - 1] && fast[i] > slow[i];
        const crossedDown = fast[i - 1] >= slow[i - 1] && fast[i] < slow[i];
        if (!inPosition && crossedUp) {
          inPosition = true;
          entryPrice = close;
          emit(i, "enter_long", "sma_fast_crossed_above_slow", { referencePrice: close });
        } else if (inPosition && crossedDown) {
          inPosition = false;
          emit(i, "exit_long", "sma_fast_crossed_below_slow", { referencePrice: close });
          entryPrice = null;
        }
      }
    } else if (strategyId === "rsi_reversion") {
      const value = oscillator[i];
      if (value !== null && !inPosition && value < params.entryBelow) {
        inPosition = true;
        entryPrice = close;
        emit(i, "enter_long", "rsi_below_entry_threshold", { rsi: value, referencePrice: close });
      } else if (value !== null && inPosition && value > params.exitAbove) {
        inPosition = false;
        emit(i, "exit_long", "rsi_above_exit_threshold", { rsi: value, referencePrice: close });
        entryPrice = null;
      }
    } else if (strategyId === "rsi_dip_limit") {
      const value = oscillator[i];
      if (pendingLimitAt !== null && i - pendingLimitAt > params.expiryBars) pendingLimitAt = null;
      if (value !== null && value < params.weakBelow && !inPosition && pendingLimitAt === null) {
        const limitPrice = close * (1 - params.limitDiscount);
        pendingLimitAt = i;
        emit(i, "place_limit_buy", "rsi_weakness_limit_entry", {
          rsi: value,
          referenceClose: close,
          limitPrice,
          expiresAfterBars: params.expiryBars,
        });
      }
    } else if (strategyId === "trend_pullback") {
      const uptrend = fast[i] !== null && slow[i] !== null && fast[i] > slow[i] && close > slow[i];
      const pullback = close <= candles[i - 1].close * (1 - params.pullbackFraction);
      if (!inPosition && uptrend && pullback) {
        inPosition = true;
        entryPrice = close;
        emit(i, "enter_long", "uptrend_pullback", { referencePrice: close });
      } else if (inPosition && slow[i] !== null && close < slow[i]) {
        inPosition = false;
        emit(i, "exit_long", "trend_filter_lost", { referencePrice: close });
        entryPrice = null;
      }
    } else if (strategyId === "breakout") {
      const priorHigh = priorExtreme(candles, i, params.entryLookback, "high", "max");
      const priorLow = priorExtreme(candles, i, params.exitLookback, "low", "min");
      if (!inPosition && priorHigh !== null && close > priorHigh) {
        inPosition = true;
        entryPrice = close;
        emit(i, "enter_long", "close_broke_prior_high", { breakoutLevel: priorHigh, referencePrice: close });
      } else if (inPosition && priorLow !== null && close < priorLow) {
        inPosition = false;
        emit(i, "exit_long", "close_broke_prior_exit_low", { exitLevel: priorLow, referencePrice: close });
        entryPrice = null;
      }
    } else if (strategyId === "stop_loss_trend") {
      const uptrend = slow[i] !== null && close > slow[i];
      if (!inPosition && uptrend) {
        inPosition = true;
        entryPrice = close;
        peakClose = close;
        emit(i, "enter_long", "close_above_trend_average", {
          referencePrice: close,
          stopPrice: close * (1 - params.stopFraction),
        });
      } else if (inPosition) {
        peakClose = Math.max(peakClose, close);
        const stopPrice = peakClose * (1 - params.stopFraction);
        if (close <= stopPrice) {
          inPosition = false;
          emit(i, "exit_long", "trailing_close_stop_triggered", {
            referencePrice: close,
            stopPrice,
            peakClose,
          });
          entryPrice = null;
          peakClose = null;
        }
      }
    }
  }
  return Object.freeze({
    strategyId,
    params,
    candlesEvaluated: candles.length,
    warmupBars:
      strategyId === "sma_crossover"
        ? params.slowPeriod
        : strategyId === "rsi_reversion" || strategyId === "rsi_dip_limit"
          ? params.period + 1
          : strategyId === "trend_pullback"
            ? params.trendPeriod
            : strategyId === "breakout"
              ? Math.max(params.entryLookback, params.exitLookback) + 1
              : params.trendPeriod,
    signals: Object.freeze(signals),
    finalState: Object.freeze({ inPosition, entryPrice, peakClose, pendingLimitAt }),
    executionSemantics: "signal-after-completed-candle; earliest fill is a subsequent event",
  });
}
