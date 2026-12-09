function finiteNumber(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${label} must be a finite number.`);
  }
}

function validateInputs({
  periodReturns,
  targetPositions,
  initialCapital,
  feeBps,
  slippageBps,
  periodsPerYear,
}) {
  if (
    !Array.isArray(periodReturns) ||
    periodReturns.length === 0 ||
    !Array.isArray(targetPositions) ||
    targetPositions.length !== periodReturns.length
  ) {
    throw new TypeError("Returns and target positions must be non-empty arrays of equal length.");
  }
  finiteNumber(initialCapital, "initialCapital");
  finiteNumber(feeBps, "feeBps");
  finiteNumber(slippageBps, "slippageBps");
  if (initialCapital <= 0 || feeBps < 0 || feeBps > 10_000 || slippageBps < 0 || slippageBps > 10_000) {
    throw new RangeError("Capital must be positive and cost basis points must be between 0 and 10000.");
  }
  if (!Number.isSafeInteger(periodsPerYear) || periodsPerYear < 1 || periodsPerYear > 1_000_000) {
    throw new RangeError("periodsPerYear must be a positive safe integer.");
  }
  periodReturns.forEach((value, index) => {
    finiteNumber(value, `periodReturns[${index}]`);
    if (value <= -1) throw new RangeError("A simple market return cannot be less than or equal to -100%.");
  });
  targetPositions.forEach((value, index) => {
    finiteNumber(value, `targetPositions[${index}]`);
    if (value < -1 || value > 1) {
      throw new RangeError("Target positions must be between -1 (fully short) and 1 (fully long).");
    }
  });
}

/**
 * Deterministic signal backtest using lagged target exposures.
 *
 * targetPositions[i] is observed at the end of period i and can only affect
 * period i+1. Costs are charged on exposure turnover at the start of that
 * next period. No broker, exchange, wallet or order-management adapter exists
 * in this module; it is a pure mathematical simulation.
 */
export function runSignalBacktest({
  periodReturns,
  targetPositions,
  initialCapital = 100_000,
  feeBps = 0,
  slippageBps = 0,
  periodsPerYear = 252,
}) {
  validateInputs({ periodReturns, targetPositions, initialCapital, feeBps, slippageBps, periodsPerYear });

  const costRate = (feeBps + slippageBps) / 10_000;
  const equityCurve = [];
  let equity = initialCapital;
  let peak = initialCapital;
  let currentPosition = 0;
  let totalCosts = 0;
  let trades = 0;
  const periodStrategyReturns = [];

  for (let index = 0; index < periodReturns.length; index += 1) {
    const nextPosition = index === 0 ? 0 : targetPositions[index - 1];
    const turnover = Math.abs(nextPosition - currentPosition);
    const transactionCostRate = turnover * costRate;
    const strategyReturn = nextPosition * periodReturns[index] - transactionCostRate;
    const growthFactor = 1 + strategyReturn;
    if (!Number.isFinite(growthFactor) || growthFactor <= 0) {
      throw new RangeError("Simulated equity would become non-positive; backtest path rejected.");
    }

    const costAmount = equity * transactionCostRate;
    equity *= growthFactor;
    if (!Number.isFinite(equity) || equity <= 0) {
      throw new RangeError("Simulated equity became invalid; backtest path rejected.");
    }
    totalCosts += costAmount;
    if (turnover > 0) trades += 1;
    currentPosition = nextPosition;
    peak = Math.max(peak, equity);
    const drawdown = equity / peak - 1;
    periodStrategyReturns.push(strategyReturn);
    equityCurve.push(
      Object.freeze({
        period: index,
        appliedPosition: nextPosition,
        turnover,
        costAmount,
        strategyReturn,
        equity,
        drawdown,
      }),
    );
  }

  const meanReturn =
    periodStrategyReturns.reduce((sum, value) => sum + value, 0) / periodStrategyReturns.length;
  const variance =
    periodStrategyReturns.reduce((sum, value) => sum + (value - meanReturn) ** 2, 0) /
    periodStrategyReturns.length;
  const volatility = Math.sqrt(variance);
  const sharpeRatio = volatility === 0 ? null : (meanReturn / volatility) * Math.sqrt(periodsPerYear);
  const maxDrawdown = equityCurve.reduce((minimum, point) => Math.min(minimum, point.drawdown), 0);
  const downsideDeviation = Math.sqrt(
    periodStrategyReturns.reduce((sum, value) => sum + Math.min(0, value) ** 2, 0) /
      periodStrategyReturns.length,
  );
  const sortinoRatio =
    downsideDeviation === 0 ? null : (meanReturn / downsideDeviation) * Math.sqrt(periodsPerYear);
  const annualizedReturn = (equity / initialCapital) ** (periodsPerYear / periodReturns.length) - 1;
  const calmarRatio = maxDrawdown === 0 ? null : annualizedReturn / Math.abs(maxDrawdown);
  const sortedReturns = [...periodStrategyReturns].sort((a, b) => a - b);
  const tailIndex = Math.max(0, Math.ceil(sortedReturns.length * 0.05) - 1);
  const tailThreshold = sortedReturns[tailIndex];
  const valueAtRisk95 = Math.max(0, -tailThreshold);
  const tailReturns = sortedReturns.filter((value) => value <= tailThreshold);
  const expectedShortfall95 = Math.max(
    0,
    -tailReturns.reduce((sum, value) => sum + value, 0) / tailReturns.length,
  );
  const buyAndHoldReturn = periodReturns.reduce((growth, value) => growth * (1 + value), 1) - 1;
  const meanAbsoluteExposure =
    equityCurve.reduce((sum, point) => sum + Math.abs(point.appliedPosition), 0) / equityCurve.length;
  const maximumAbsoluteExposure = equityCurve.reduce(
    (maximum, point) => Math.max(maximum, Math.abs(point.appliedPosition)),
    0,
  );

  return Object.freeze({
    initialCapital,
    finalEquity: equity,
    totalReturn: equity / initialCapital - 1,
    maxDrawdown,
    meanPeriodReturn: meanReturn,
    periodVolatility: volatility,
    annualizedSharpeRatio: sharpeRatio,
    annualizedSortinoRatio: sortinoRatio,
    annualizedReturn,
    calmarRatio,
    valueAtRisk95,
    expectedShortfall95,
    meanAbsoluteExposure,
    maximumAbsoluteExposure,
    buyAndHoldReturn,
    excessReturnVsBuyAndHold: equity / initialCapital - 1 - buyAndHoldReturn,
    totalCosts,
    turnoverEvents: trades,
    periods: periodReturns.length,
    equityCurve: Object.freeze(equityCurve),
  });
}
