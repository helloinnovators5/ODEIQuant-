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

function assertDenseDataArray(values, label, maximum = 1_000_000) {
  try {
    if (!Array.isArray(values)) throw new TypeError(`${label} must be an array.`);
    if (values.length > maximum) throw new RangeError(`${label} exceeds the maximum supported length.`);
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

function validateSample(values, label) {
  assertDenseDataArray(values, label);
  if (values.length < 2) throw new TypeError(`${label} must contain at least two observations.`);
  for (const value of values) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      throw new TypeError(`${label} must contain only finite numbers.`);
    }
  }
}

function pairedSamples(x, y) {
  validateSample(x, "x");
  validateSample(y, "y");
  if (x.length !== y.length) throw new RangeError("Paired samples must have equal lengths.");
}

export function arithmeticMean(values) {
  validateSample(values, "values");
  let mean = 0;
  for (let index = 0; index < values.length; index += 1) {
    mean += (values[index] - mean) / (index + 1);
  }
  return mean;
}

export function variance(values, options = {}) {
  assertPlainDataRecord(options, "Variance options");
  const { sample = true } = options;
  if (typeof sample !== "boolean") throw new TypeError("sample must be a boolean.");
  validateSample(values, "values");
  const divisor = values.length - (sample ? 1 : 0);
  if (divisor <= 0) throw new RangeError("Sample variance requires at least two observations.");
  const mean = arithmeticMean(values);
  let sumSquaredDeviation = 0;
  for (const value of values) sumSquaredDeviation += (value - mean) ** 2;
  return sumSquaredDeviation / divisor;
}

export function covariance(x, y, options = {}) {
  assertPlainDataRecord(options, "Covariance options");
  const { sample = true } = options;
  if (typeof sample !== "boolean") throw new TypeError("sample must be a boolean.");
  pairedSamples(x, y);
  const divisor = x.length - (sample ? 1 : 0);
  if (divisor <= 0) throw new RangeError("Sample covariance requires at least two observations.");
  const meanX = arithmeticMean(x);
  const meanY = arithmeticMean(y);
  let sum = 0;
  for (let index = 0; index < x.length; index += 1) {
    sum += (x[index] - meanX) * (y[index] - meanY);
  }
  return sum / divisor;
}

/** Returns null when either sample has zero variance. */
export function pearsonCorrelation(x, y) {
  pairedSamples(x, y);
  const varianceX = variance(x, { sample: false });
  const varianceY = variance(y, { sample: false });
  if (varianceX === 0 || varianceY === 0) return null;
  const value = covariance(x, y, { sample: false }) / Math.sqrt(varianceX * varianceY);
  return Math.max(-1, Math.min(1, value));
}

/** Ordinary least-squares fit y = intercept + slope*x. */
export function ordinaryLeastSquares(x, y) {
  pairedSamples(x, y);
  const varianceX = variance(x, { sample: false });
  if (varianceX === 0) throw new RangeError("Regression predictor must have non-zero variance.");
  const slope = covariance(x, y, { sample: false }) / varianceX;
  const intercept = arithmeticMean(y) - slope * arithmeticMean(x);
  const correlation = pearsonCorrelation(x, y);
  return Object.freeze({
    intercept,
    slope,
    rSquared: correlation === null ? null : correlation ** 2,
  });
}

function meanNonEmpty(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function averageRanks(values) {
  const ordered = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
  const ranks = Array(values.length);
  for (let start = 0; start < ordered.length; ) {
    let end = start + 1;
    while (end < ordered.length && ordered[end].value === ordered[start].value) end += 1;
    const rank = (start + 1 + end) / 2;
    for (let index = start; index < end; index += 1) ranks[ordered[index].index] = rank;
    start = end;
  }
  return ranks;
}

/**
 * Cross-sectional factor diagnostics. Each row is one instrument at one
 * observation date and carries a forward return that must have been computed
 * strictly after that date. The caller is responsible for point-in-time
 * universe construction and non-overlapping label horizons.
 */
export function evaluateFactorResearch(input) {
  assertPlainDataRecord(input, "Factor research input");
  const { observations, quantiles = 5 } = input;
  assertDenseDataArray(observations, "Factor observations");
  if (observations.length < 4 || observations.length > 1_000_000) {
    throw new RangeError("Factor observations must contain between 4 and 1,000,000 rows.");
  }
  if (!Number.isSafeInteger(quantiles) || quantiles < 2 || quantiles > 10) {
    throw new RangeError("quantiles must be an integer between 2 and 10.");
  }
  const uniqueKeys = new Set();
  const byDate = new Map();
  for (const row of observations) {
    assertPlainDataRecord(row, "Factor observation");
    if (
      !row ||
      typeof row !== "object" ||
      typeof row.date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.date) ||
      typeof row.instrumentId !== "string" ||
      !/^[A-Z0-9][A-Z0-9._:/-]{0,63}$/.test(row.instrumentId) ||
      !Number.isFinite(row.factorValue) ||
      !Number.isFinite(row.forwardReturn) ||
      row.forwardReturn <= -1
    )
      throw new TypeError(
        "Each factor row requires a date, instrument, finite factor and valid forward return.",
      );
    const key = `${row.date}|${row.instrumentId}`;
    if (uniqueKeys.has(key)) throw new TypeError("Duplicate instrument/date factor observation.");
    uniqueKeys.add(key);
    if (!byDate.has(row.date)) byDate.set(row.date, []);
    byDate.get(row.date).push(row);
  }

  const periods = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));
  const periodResults = [];
  let previousExtremes = null;
  let turnoverTotal = 0;
  let turnoverPeriods = 0;
  for (const [date, rows] of periods) {
    if (rows.length < quantiles) continue;
    const sorted = [...rows].sort(
      (a, b) => a.factorValue - b.factorValue || a.instrumentId.localeCompare(b.instrumentId),
    );
    const factorRanks = averageRanks(rows.map((row) => row.factorValue));
    const returnRanks = averageRanks(rows.map((row) => row.forwardReturn));
    const informationCoefficient = pearsonCorrelation(factorRanks, returnRanks);
    const buckets = Array.from({ length: quantiles }, () => []);
    for (let index = 0; index < sorted.length; index += 1) {
      const bucketIndex = Math.min(quantiles - 1, Math.floor((index * quantiles) / sorted.length));
      buckets[bucketIndex].push(sorted[index]);
    }
    const bucketReturns = buckets.map(
      (bucket) => bucket.reduce((sum, row) => sum + row.forwardReturn, 0) / bucket.length,
    );
    const lower = new Set(buckets[0].map((row) => row.instrumentId));
    const upper = new Set(buckets[quantiles - 1].map((row) => row.instrumentId));
    let turnover = null;
    if (previousExtremes) {
      const changed =
        [...lower].filter((id) => !previousExtremes.lower.has(id)).length +
        [...upper].filter((id) => !previousExtremes.upper.has(id)).length;
      turnover = changed / (lower.size + upper.size);
      turnoverTotal += turnover;
      turnoverPeriods += 1;
    }
    previousExtremes = { lower, upper };
    periodResults.push(
      Object.freeze({
        date,
        observations: rows.length,
        informationCoefficient,
        rankInformationCoefficient: informationCoefficient,
        quantileReturns: Object.freeze(bucketReturns),
        topMinusBottomReturn: bucketReturns[quantiles - 1] - bucketReturns[0],
        extremeBucketTurnover: turnover,
      }),
    );
  }
  if (periodResults.length === 0)
    throw new RangeError("No date has enough instruments to form factor quantiles.");
  const validIcs = periodResults.map((period) => period.rankInformationCoefficient).filter(Number.isFinite);
  return Object.freeze({
    quantiles,
    periods: Object.freeze(periodResults),
    meanRankInformationCoefficient: meanNonEmpty(validIcs),
    meanTopMinusBottomReturn: meanNonEmpty(periodResults.map((period) => period.topMinusBottomReturn)),
    meanExtremeBucketTurnover: turnoverPeriods ? turnoverTotal / turnoverPeriods : null,
    caveats: Object.freeze([
      "Forward-return labels must begin after each factor timestamp.",
      "Use point-in-time constituents and delisted instruments to control survivorship bias.",
      "Overlapping horizons require dependence-aware inference.",
      "Capacity, transaction costs and multiple-testing corrections must be evaluated separately.",
    ]),
  });
}

/** Benjamini-Hochberg false-discovery-rate adjustment for a family of p-values. */
export function benjaminiHochberg(pValues, options = {}) {
  assertDenseDataArray(pValues, "pValues", 100_000);
  assertPlainDataRecord(options, "Benjamini-Hochberg options");
  const { alpha = 0.05 } = options;
  if (
    pValues.length === 0 ||
    pValues.some((value) => !Number.isFinite(value) || value < 0 || value > 1)
  ) {
    throw new TypeError("pValues must be a non-empty array of finite values between zero and one.");
  }
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha >= 1) {
    throw new RangeError("alpha must be strictly between zero and one.");
  }
  const sorted = pValues.map((pValue, index) => ({ pValue, index })).sort((a, b) => a.pValue - b.pValue);
  const adjusted = Array(pValues.length);
  let runningMinimum = 1;
  for (let index = sorted.length - 1; index >= 0; index -= 1) {
    runningMinimum = Math.min(runningMinimum, (sorted[index].pValue * sorted.length) / (index + 1));
    adjusted[sorted[index].index] = Math.min(1, runningMinimum);
  }
  return Object.freeze({
    alpha,
    adjustedPValues: Object.freeze(adjusted),
    rejected: Object.freeze(adjusted.map((pValue) => pValue <= alpha)),
  });
}

/** Forecast accuracy against a same-horizon naive benchmark. */
export function compareForecastToNaive(input) {
  assertPlainDataRecord(input, "Forecast comparison input");
  const { actual, forecast, naive } = input;
  pairedSamples(actual, forecast);
  pairedSamples(actual, naive);
  const metrics = (predicted) => {
    const errors = actual.map((value, index) => predicted[index] - value);
    return Object.freeze({
      mae: arithmeticMean(errors.map(Math.abs)),
      rmse: Math.sqrt(arithmeticMean(errors.map((error) => error ** 2))),
      bias: arithmeticMean(errors),
      directionalAccuracy:
        actual.length < 2
          ? null
          : actual.slice(1).reduce((count, value, index) => {
              const actualDirection = Math.sign(value - actual[index]);
              const predictedDirection = Math.sign(predicted[index + 1] - actual[index]);
              return count + Number(actualDirection === predictedDirection);
            }, 0) /
            (actual.length - 1),
    });
  };
  const model = metrics(forecast);
  const baseline = metrics(naive);
  return Object.freeze({
    model,
    naive: baseline,
    beatsNaiveMae: model.mae < baseline.mae,
    beatsNaiveRmse: model.rmse < baseline.rmse,
    forecastIsUseful: model.mae < baseline.mae && model.rmse < baseline.rmse,
  });
}
