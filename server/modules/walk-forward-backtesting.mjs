import { runCandleBacktest } from "./candle-backtesting.mjs";

const DAY_MS = 86_400_000;
const MINIMUM_HISTORY_YEARS = 5;
const MAXIMUM_FOLDS = 100;
const MAXIMUM_CANDLES = 100_000;
const MAXIMUM_DRAWDOWN = 0.15;

function readRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some(
      (key) =>
        typeof key !== "string" ||
        !Object.hasOwn(descriptors[key], "value") ||
        (allowedKeys && !allowedKeys.includes(key)),
    )
  ) {
    throw new TypeError(`${label} contains an accessor, symbol or unsupported field.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

function readDenseArray(value, label, maximumLength) {
  if (!Array.isArray(value) || value.length < 2 || value.length > maximumLength) {
    throw new TypeError(`${label} must be a bounded array with at least two entries.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain only own data entries.`);
  }
  return Array.from({ length: value.length }, (_, index) => descriptors[String(index)].value);
}

function timestampMs(value, label) {
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Date.parse(value) : NaN;
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 8_640_000_000_000_000) {
    throw new TypeError(`${label} must be a valid epoch-millisecond timestamp.`);
  }
  return parsed;
}

function safeProductReturn(folds, field) {
  return folds.reduce((compound, fold) => (1 + compound) * (1 + fold[field]) - 1, 0);
}

/**
 * Evaluate a precomputed, causally generated exposure series on rolling
 * out-of-sample windows. This is a validation gate, not a strategy trainer.
 */
export function evaluateWalkForwardBacktest(input = {}) {
  const options = readRecord(input, "Walk-forward options", [
    "candles",
    "targetPositions",
    "strategyId",
    "strategyVersion",
    "signalSource",
    "causalSignalsAttested",
    "trainingWindowDays",
    "testWindowDays",
    "initialCapital",
    "feeBps",
    "spreadBps",
    "slippageBps",
  ]);
  if (
    typeof options.strategyId !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/.test(options.strategyId)
  ) {
    throw new TypeError("strategyId is invalid.");
  }
  if (
    typeof options.strategyVersion !== "string" ||
    options.strategyVersion.trim() === "" ||
    options.strategyVersion.length > 128
  ) {
    throw new TypeError("strategyVersion is invalid.");
  }
  if (
    typeof options.signalSource !== "string" ||
    options.signalSource.trim() === "" ||
    options.signalSource.length > 256
  ) {
    throw new TypeError("signalSource is invalid.");
  }
  if (typeof options.causalSignalsAttested !== "boolean") {
    throw new TypeError("causalSignalsAttested must be a boolean attestation.");
  }

  const trainingWindowDays = options.trainingWindowDays ?? 365 * 3;
  const testWindowDays = options.testWindowDays ?? 365;
  if (!Number.isSafeInteger(trainingWindowDays) || trainingWindowDays < 365 || trainingWindowDays > 1_825) {
    throw new RangeError("trainingWindowDays must be between 365 and 1825.");
  }
  if (!Number.isSafeInteger(testWindowDays) || testWindowDays < 30 || testWindowDays > 730) {
    throw new RangeError("testWindowDays must be between 30 and 730.");
  }

  const suppliedCandles = readDenseArray(options.candles, "candles", MAXIMUM_CANDLES);
  const suppliedPositions = readDenseArray(options.targetPositions, "targetPositions", MAXIMUM_CANDLES);
  if (suppliedCandles.length !== suppliedPositions.length) {
    throw new TypeError("candles and targetPositions must have the same length.");
  }

  const candles = suppliedCandles.map((entry, index) => {
    const candle = readRecord(entry, `candles[${index}]`, null);
    return {
      timestamp: timestampMs(candle.timestamp, `candles[${index}].timestamp`),
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      ...(candle.volume === undefined ? {} : { volume: candle.volume }),
    };
  });
  const targetPositions = suppliedPositions.map((position, index) => {
    if (typeof position !== "number" || !Number.isFinite(position) || position < -1 || position > 1) {
      throw new TypeError(`targetPositions[${index}] must be finite exposure between -1 and 1.`);
    }
    return position;
  });

  // Validate the full OHLC series and cost inputs without simulating in-sample strategy P&L.
  runCandleBacktest({
    candles,
    targetPositions: Array.from({ length: targetPositions.length }, () => 0),
    initialCapital: options.initialCapital,
    feeBps: options.feeBps,
    spreadBps: options.spreadBps,
    slippageBps: options.slippageBps,
  });

  const timestamps = candles.map((candle) => candle.timestamp);
  const startMs = timestamps[0];
  const endMs = timestamps[timestamps.length - 1];
  const fiveYearBoundary = new Date(startMs);
  fiveYearBoundary.setUTCFullYear(fiveYearBoundary.getUTCFullYear() + MINIMUM_HISTORY_YEARS);
  const minimumHistoryMet = endMs >= fiveYearBoundary.getTime();
  const reasons = [];
  if (!minimumHistoryMet) reasons.push("minimum_five_year_history_not_met");
  if (!options.causalSignalsAttested) reasons.push("causal_signal_provenance_not_attested");

  const folds = [];
  const trainingWindowMs = trainingWindowDays * DAY_MS;
  const testWindowMs = testWindowDays * DAY_MS;
  let foldStartMs = startMs + trainingWindowMs;

  while (minimumHistoryMet && foldStartMs + testWindowMs <= endMs && folds.length < MAXIMUM_FOLDS) {
    const startIndex = timestamps.findIndex((timestamp) => timestamp >= foldStartMs);
    if (startIndex < 0) break;
    const foldEndMs = foldStartMs + testWindowMs;
    let endIndex = timestamps.findIndex((timestamp) => timestamp >= foldEndMs);
    if (endIndex < 0) endIndex = candles.length;
    if (endIndex - startIndex < 2) break;

    // Include one pre-test candle so close-to-next-open execution semantics are preserved.
    const sliceStart = Math.max(0, startIndex - 1);
    const foldCandles = candles.slice(sliceStart, endIndex);
    const foldPositions = targetPositions.slice(sliceStart, endIndex);
    const benchmarkPositions = Array.from({ length: foldCandles.length }, () => 1);
    const backtestOptions = {
      initialCapital: options.initialCapital,
      feeBps: options.feeBps,
      spreadBps: options.spreadBps,
      slippageBps: options.slippageBps,
    };
    let strategy;
    let benchmark;
    try {
      strategy = runCandleBacktest({
        ...backtestOptions,
        candles: foldCandles,
        targetPositions: foldPositions,
      });
      benchmark = runCandleBacktest({
        ...backtestOptions,
        candles: foldCandles,
        targetPositions: benchmarkPositions,
      });
    } catch {
      reasons.push("out_of_sample_fold_backtest_failed");
      break;
    }
    folds.push(
      Object.freeze({
        index: folds.length,
        trainingStart: new Date(foldStartMs - trainingWindowMs).toISOString(),
        trainingEnd: new Date(foldStartMs).toISOString(),
        testStart: new Date(timestamps[startIndex]).toISOString(),
        testEnd: new Date(timestamps[endIndex - 1]).toISOString(),
        candleCount: endIndex - startIndex,
        strategyReturn: strategy.totalReturn,
        benchmarkReturn: benchmark.totalReturn,
        strategyMaxDrawdown: strategy.maxDrawdown,
        strategyCosts: strategy.totalCosts,
        benchmarkCosts: benchmark.totalCosts,
      }),
    );
    foldStartMs = foldEndMs;
  }

  if (folds.length < 2) reasons.push("minimum_two_out_of_sample_folds_not_met");
  const strategyReturn = safeProductReturn(folds, "strategyReturn");
  const benchmarkReturn = safeProductReturn(folds, "benchmarkReturn");
  const maxDrawdown = folds.length ? Math.min(...folds.map((fold) => fold.strategyMaxDrawdown)) : 0;
  const beatsBuyAndHold = folds.length >= 2 && strategyReturn > benchmarkReturn;
  const positiveNetReturn = folds.length >= 2 && strategyReturn > 0;
  const drawdownWithinLimit = folds.length >= 2 && maxDrawdown >= -MAXIMUM_DRAWDOWN;

  if (folds.length >= 2 && !beatsBuyAndHold) reasons.push("out_of_sample_did_not_beat_buy_and_hold");
  if (folds.length >= 2 && !positiveNetReturn) {
    reasons.push("out_of_sample_net_return_not_positive_after_costs");
  }
  if (folds.length >= 2 && !drawdownWithinLimit) {
    reasons.push("out_of_sample_drawdown_exceeded_fifteen_percent");
  }

  const eligibleForReview =
    minimumHistoryMet &&
    folds.length >= 2 &&
    options.causalSignalsAttested &&
    beatsBuyAndHold &&
    positiveNetReturn &&
    drawdownWithinLimit;

  return Object.freeze({
    strategyId: options.strategyId,
    strategyVersion: options.strategyVersion,
    signalSource: options.signalSource,
    causalSignalsAttested: options.causalSignalsAttested,
    historyStart: new Date(startMs).toISOString(),
    historyEnd: new Date(endMs).toISOString(),
    candleCount: candles.length,
    trainingWindowDays,
    testWindowDays,
    minimumHistoryYears: MINIMUM_HISTORY_YEARS,
    foldCount: folds.length,
    strategyOutOfSampleReturn: strategyReturn,
    buyAndHoldOutOfSampleReturn: benchmarkReturn,
    outOfSampleExcessReturn: strategyReturn - benchmarkReturn,
    outOfSampleMaxDrawdown: maxDrawdown,
    beatsBuyAndHold,
    positiveNetReturnAfterCosts: positiveNetReturn,
    drawdownWithinFifteenPercent: drawdownWithinLimit,
    eligibleForReview,
    status: eligibleForReview ? "eligible_for_review" : "not_eligible",
    reasons: Object.freeze(reasons),
    folds: Object.freeze(folds),
  });
}
