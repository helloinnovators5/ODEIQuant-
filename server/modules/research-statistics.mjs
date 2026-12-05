function validateSample(values, label) {
  if (!Array.isArray(values) || values.length < 2) {
    throw new TypeError(`${label} must contain at least two observations.`);
  }
  if (values.some((value) => typeof value !== "number" || !Number.isFinite(value))) {
    throw new TypeError(`${label} must contain only finite numbers.`);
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

export function variance(values, { sample = true } = {}) {
  if (typeof sample !== "boolean") throw new TypeError("sample must be a boolean.");
  validateSample(values, "values");
  const divisor = values.length - (sample ? 1 : 0);
  if (divisor <= 0) throw new RangeError("Sample variance requires at least two observations.");
  const mean = arithmeticMean(values);
  let sumSquaredDeviation = 0;
  for (const value of values) sumSquaredDeviation += (value - mean) ** 2;
  return sumSquaredDeviation / divisor;
}

export function covariance(x, y, { sample = true } = {}) {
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
  const intercept = arithmeticMean(y) - (slope * arithmeticMean(x));
  const correlation = pearsonCorrelation(x, y);
  return Object.freeze({
    intercept,
    slope,
    rSquared: correlation === null ? null : correlation ** 2,
  });
}
