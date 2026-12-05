const POLICY_VERSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
  return value;
}

/**
 * Evaluate a proposed exposure against independent, explicit risk limits.
 * Missing, malformed or breached controls deny the proposal; this function
 * never places or routes orders.
 */
export function evaluateRiskProposal(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("A risk proposal is required.");
  }
  const policyVersion = input.policyVersion;
  if (typeof policyVersion !== "string" || !POLICY_VERSION.test(policyVersion)) {
    throw new TypeError("A valid risk policy version is required.");
  }
  for (const key of ["accountEnabled", "strategyEnabled", "killSwitchActive"]) {
    if (typeof input[key] !== "boolean") throw new TypeError(`${key} must be explicitly boolean.`);
  }

  const currentExposure = finite(input.currentExposure, "currentExposure");
  const proposedExposure = finite(input.proposedExposure, "proposedExposure");
  const maxAbsoluteExposure = finite(input.maxAbsoluteExposure, "maxAbsoluteExposure");
  const dailyLoss = finite(input.dailyLoss, "dailyLoss");
  const maxDailyLoss = finite(input.maxDailyLoss, "maxDailyLoss");
  const drawdown = finite(input.drawdown, "drawdown");
  const maxDrawdown = finite(input.maxDrawdown, "maxDrawdown");
  const marketDataAgeMs = finite(input.marketDataAgeMs, "marketDataAgeMs");
  const maxMarketDataAgeMs = finite(input.maxMarketDataAgeMs, "maxMarketDataAgeMs");

  if (maxAbsoluteExposure <= 0 || maxDailyLoss <= 0 || maxDrawdown <= 0 || maxDrawdown > 1
    || dailyLoss < 0 || drawdown < 0 || drawdown > 1
    || marketDataAgeMs < 0 || maxMarketDataAgeMs < 0
    || !Number.isSafeInteger(marketDataAgeMs) || !Number.isSafeInteger(maxMarketDataAgeMs)
    || maxMarketDataAgeMs > 86_400_000) {
    throw new RangeError("Risk policy limits or observed risk values are outside valid bounds.");
  }

  const reasons = [];
  if (!input.accountEnabled) reasons.push("account_disabled");
  if (!input.strategyEnabled) reasons.push("strategy_disabled");
  if (input.killSwitchActive) reasons.push("kill_switch_active");
  if (marketDataAgeMs > maxMarketDataAgeMs) reasons.push("market_data_stale");
  if (Math.abs(proposedExposure) > maxAbsoluteExposure) reasons.push("absolute_exposure_limit");
  if (Math.abs(proposedExposure) > Math.abs(currentExposure) + maxAbsoluteExposure) {
    reasons.push("incremental_exposure_limit");
  }
  if (dailyLoss >= maxDailyLoss) reasons.push("daily_loss_limit");
  if (drawdown >= maxDrawdown) reasons.push("drawdown_limit");

  return Object.freeze({
    allowed: reasons.length === 0,
    policyVersion,
    reasons: Object.freeze(reasons),
    observed: Object.freeze({
      currentExposure,
      proposedExposure,
      dailyLoss,
      drawdown,
      marketDataAgeMs,
    }),
    evaluatedAt: new Date().toISOString(),
  });
}
