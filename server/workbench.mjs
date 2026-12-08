/**
 * Stateless workbench for the eight modules that need no external provider.
 *
 * This is a calculation surface, not a mutation surface: nothing is persisted,
 * no tenant record is read, and every result is a pure function of the query
 * string. That is why it can be public and read-only like the module reports,
 * while every write in the platform still requires an approval path.
 *
 * Bounded inputs (a point cap and a parameter budget) keep a single request
 * from turning into an unbounded computation.
 */
import { createExecutionIntent } from "./modules/algorithmic-trading.mjs";
import { runSignalBacktest } from "./modules/backtesting.mjs";
import { createSimulatedOrder, transitionSimulatedOrder } from "./modules/order-state-machine.mjs";
import { applyFill, createVirtualPortfolio, valueVirtualPortfolio } from "./modules/paper-trading.mjs";
import { describeExposure, valuePortfolio } from "./modules/portfolio.mjs";
import {
  arithmeticMean,
  covariance,
  ordinaryLeastSquares,
  pearsonCorrelation,
  variance,
} from "./modules/research-statistics.mjs";
import { evaluateRiskProposal } from "./modules/risk-engine.mjs";
import {
  exponentialMovingAverage,
  movingAverageConvergenceDivergence,
  relativeStrengthIndex,
  simpleMovingAverage,
} from "./modules/technical-analysis.mjs";

const MAX_POINTS = 512;
const MAX_PARAMETERS = 24;
const MAX_PARAMETER_LENGTH = 4_096;

function requireParam(params, name) {
  const value = params.get(name);
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TypeError(`${name} is required.`);
  }
  return value.trim();
}

function integerParam(params, name, fallback, { positive = false } = {}) {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") {
    if (fallback === undefined) throw new TypeError(`${name} is required.`);
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 0 || (positive && value === 0)) {
    throw new RangeError(`${name} must be a ${positive ? "positive" : "non-negative"} integer.`);
  }
  return value;
}

function numberParam(params, name, fallback) {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") {
    if (fallback === undefined) throw new TypeError(`${name} is required.`);
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value)) throw new TypeError(`${name} must be a finite number.`);
  return value;
}

function booleanParam(params, name, fallback) {
  const raw = params.get(name);
  if (raw === null || raw.trim() === "") return fallback;
  if (raw.trim() === "true") return true;
  if (raw.trim() === "false") return false;
  throw new TypeError(`${name} must be true or false.`);
}

function choiceParam(params, name, allowed, fallback) {
  const raw = params.get(name);
  const value = raw === null || raw.trim() === "" ? fallback : raw.trim();
  if (!allowed.includes(value)) {
    throw new TypeError(`${name} must be one of ${allowed.join(", ")}.`);
  }
  return value;
}

/** Upper-case market symbol, matching the engines' own instrument rule. */
function symbolParam(params, name) {
  const value = requireParam(params, name).toUpperCase();
  if (!/^[A-Z0-9.:-]{2,32}$/.test(value)) {
    throw new TypeError(`${name} must be an upper-case market symbol.`);
  }
  return value;
}

function listParam(params, name) {
  const parts = requireParam(params, name).split(",");
  if (parts.length > MAX_POINTS) {
    throw new RangeError(`${name} may contain at most ${MAX_POINTS} values.`);
  }
  return parts.map((part) => {
    const text = part.trim();
    const value = Number(text);
    if (text.length === 0 || !Number.isFinite(value)) {
      throw new TypeError(`${name} must be a comma-separated list of numbers.`);
    }
    return value;
  });
}

/** Colon-and-comma encoded rows, used where an object list is the natural input. */
function rowsParam(params, name, columns) {
  const entries = requireParam(params, name).split(",");
  if (entries.length > MAX_POINTS) {
    throw new RangeError(`${name} may contain at most ${MAX_POINTS} rows.`);
  }
  return entries.map((entry) => {
    const parts = entry.trim().split(":");
    if (parts.length !== columns || parts.some((part) => part.trim().length === 0)) {
      throw new TypeError(`${name} rows must have ${columns} colon-separated fields.`);
    }
    return parts.map((part) => part.trim());
  });
}

/** Last non-null value of a warm-up-padded indicator series. */
function lastValue(series) {
  for (let index = series.length - 1; index >= 0; index -= 1) {
    if (series[index] !== null) return series[index];
  }
  return null;
}

const SIMULATED_ORDER_ID = "3f2b8c1e-5a4d-4c6b-9e7f-1a2b3c4d5e6f";
const SIMULATED_TENANT_ID = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SIMULATED_WORKSPACE_ID = "7c8d9e0f-1a2b-4c3d-9e4f-5a6b7c8d9e0f";

/**
 * Every path below is a legal walk of the OMS state machine from `draft`.
 * The module itself still refuses an illegal transition; these are the only
 * destinations the workbench offers.
 */
const ORDER_PATHS = Object.freeze({
  pending_risk: Object.freeze(["pending_risk"]),
  risk_approved: Object.freeze(["pending_risk", "risk_approved"]),
  submitted: Object.freeze(["pending_risk", "risk_approved", "submitted"]),
  filled: Object.freeze(["pending_risk", "risk_approved", "submitted", "filled"]),
  cancelled: Object.freeze(["pending_risk", "risk_approved", "submitted", "cancelled"]),
  rejected: Object.freeze(["pending_risk", "rejected"]),
});

const WORKBENCH = Object.freeze({
  "OQ-07": {
    summary: "SMA, EMA, RSI and MACD over a supplied price series.",
    compute(params) {
      const prices = listParam(params, "prices");
      if (prices.length < 2) throw new RangeError("prices needs at least two observations.");
      const period = Math.min(integerParam(params, "period", 5), prices.length);
      const rsiPeriod = integerParam(params, "rsiPeriod", 14);
      const macdReady = prices.length >= 35;
      const macd = macdReady ? movingAverageConvergenceDivergence(prices) : null;
      const rsi = prices.length > rsiPeriod ? relativeStrengthIndex(prices, rsiPeriod) : null;
      return {
        points: prices.length,
        lastPrice: prices[prices.length - 1],
        sma: lastValue(simpleMovingAverage(prices, period)),
        ema: lastValue(exponentialMovingAverage(prices, period)),
        rsi: rsi === null ? null : lastValue(rsi),
        macd:
          macd === null
            ? null
            : {
                line: lastValue(macd.macd),
                signal: lastValue(macd.signal),
                histogram: lastValue(macd.histogram),
              },
        macdNote: macd === null ? "MACD needs at least 35 prices with the 12/26/9 default windows." : null,
      };
    },
  },
  "OQ-08": {
    summary: "Descriptive statistics and an ordinary least-squares fit for two paired samples.",
    compute(params) {
      const x = listParam(params, "x");
      const y = listParam(params, "y");
      const fit = ordinaryLeastSquares(x, y);
      return {
        observations: x.length,
        meanX: arithmeticMean(x),
        meanY: arithmeticMean(y),
        varianceX: variance(x),
        varianceY: variance(y),
        covariance: covariance(x, y),
        correlation: pearsonCorrelation(x, y),
        slope: fit.slope,
        intercept: fit.intercept,
        rSquared: fit.rSquared,
      };
    },
  },
  "OQ-11": {
    summary: "Builds an execution intent; live mode is refused without a separate approval.",
    compute(params) {
      const riskAllowed = booleanParam(params, "riskAllowed", true);
      return createExecutionIntent({
        strategyVersion: requireParam(params, "strategyVersion"),
        instrument: symbolParam(params, "instrument"),
        side: choiceParam(params, "side", ["buy", "sell"], "buy"),
        quantity: integerParam(params, "quantity", 10, { positive: true }),
        limitPriceMinor: integerParam(params, "limitPriceMinor", 100_000, { positive: true }),
        riskEvaluation: {
          allowed: riskAllowed,
          reasons: riskAllowed ? [] : ["workbench_risk_denied"],
        },
        idempotencyKey: requireParam(params, "idempotencyKey"),
        mode: choiceParam(params, "mode", ["simulation", "live"], "simulation"),
      });
    },
  },
  "OQ-13": {
    summary: "Deterministic signal backtest with costs, lagged exposure and an equity path.",
    compute(params) {
      const backtest = runSignalBacktest({
        periodReturns: listParam(params, "returns"),
        targetPositions: listParam(params, "positions"),
        initialCapital: numberParam(params, "initialCapital", 100_000),
        feeBps: numberParam(params, "feeBps", 0),
        slippageBps: numberParam(params, "slippageBps", 0),
        periodsPerYear: integerParam(params, "periodsPerYear", 252),
      });
      const equities = backtest.equityCurve.map((point) => point.equity);
      return {
        periods: backtest.periods,
        initialCapital: backtest.initialCapital,
        finalEquity: backtest.finalEquity,
        totalReturn: backtest.totalReturn,
        maxDrawdown: backtest.maxDrawdown,
        annualizedSharpeRatio: backtest.annualizedSharpeRatio,
        totalCosts: backtest.totalCosts,
        turnoverEvents: backtest.turnoverEvents,
        peakEquity: Math.max(...equities),
        troughEquity: Math.min(...equities),
      };
    },
  },
  "OQ-14": {
    summary: "Applies one simulated fill to a fresh virtual portfolio and values the book.",
    compute(params) {
      const portfolio = createVirtualPortfolio({
        portfolioId: "workbench",
        startingCashMinor: integerParam(params, "startingCashMinor", 1_000_000),
      });
      const instrument = symbolParam(params, "instrument");
      const priceMinor = integerParam(params, "priceMinor", 10_000, { positive: true });
      const filled = applyFill({
        portfolio,
        fill: {
          instrument,
          side: choiceParam(params, "side", ["buy", "sell"], "buy"),
          quantity: integerParam(params, "quantity", 10, { positive: true }),
          priceMinor,
        },
      });
      if (filled.rejected) {
        return { rejected: filled.rejected, cashMinor: filled.cashMinor, fillCount: filled.fillCount };
      }
      return {
        cashMinor: filled.cashMinor,
        fillCount: filled.fillCount,
        positions: filled.positions,
        valuation: valueVirtualPortfolio({ portfolio: filled, pricesMinor: { [instrument]: priceMinor } }),
      };
    },
  },
  "OQ-15": {
    summary: "Walks a simulation-only order through the OMS state machine to a chosen status.",
    async compute(params) {
      const path = ORDER_PATHS[choiceParam(params, "nextStatus", Object.keys(ORDER_PATHS), "filled")];
      let order = createSimulatedOrder({
        orderId: SIMULATED_ORDER_ID,
        tenantId: SIMULATED_TENANT_ID,
        workspaceId: SIMULATED_WORKSPACE_ID,
        side: choiceParam(params, "side", ["buy", "sell"], "buy"),
        instrumentId: symbolParam(params, "instrument"),
        orderType: choiceParam(params, "orderType", ["market", "limit"], "market"),
        quantity: String(integerParam(params, "quantity", 10, { positive: true })),
      });
      for (const nextStatus of path) {
        order = await transitionSimulatedOrder({
          order,
          nextStatus,
          authorizeRisk: () => ({ allowed: true, policyVersion: "workbench-policy-v1" }),
          simulateOutcome: () => ({ accepted: true }),
        });
      }
      return {
        orderId: order.orderId,
        status: order.status,
        version: order.version,
        synthetic: order.synthetic,
        executionMode: order.executionMode,
        riskPolicyVersion: order.riskPolicyVersion ?? null,
        steps: path.length,
      };
    },
  },
  "OQ-17": {
    summary: "Valuation, cost basis and long/short exposure for a supplied book.",
    compute(params) {
      const positions = rowsParam(params, "positions", 3).map(([instrument, quantity, averageCostMinor]) => ({
        instrument: instrument.toUpperCase(),
        quantity: Number(quantity),
        averageCostMinor: Number(averageCostMinor),
      }));
      const pricesMinor = Object.fromEntries(
        rowsParam(params, "prices", 2).map(([instrument, price]) => [
          instrument.toUpperCase(),
          Number(price),
        ]),
      );
      const valuation = valuePortfolio({
        positions,
        pricesMinor,
        cashMinor: integerParam(params, "cashMinor", 0),
      });
      const exposure = describeExposure({ positions, pricesMinor });
      return {
        valuation,
        exposure: {
          longMinor: exposure.longMinor,
          shortMinor: exposure.shortMinor,
          grossMinor: exposure.grossMinor,
          netMinor: exposure.netMinor,
          weights: exposure.weights,
        },
      };
    },
  },
  "OQ-18": {
    summary: "Independent pre-trade policy evaluation against explicit limits.",
    compute(params) {
      return evaluateRiskProposal({
        policyVersion: requireParam(params, "policyVersion"),
        accountEnabled: booleanParam(params, "accountEnabled", true),
        strategyEnabled: booleanParam(params, "strategyEnabled", true),
        killSwitchActive: booleanParam(params, "killSwitchActive", false),
        currentExposure: numberParam(params, "currentExposure", 0),
        proposedExposure: numberParam(params, "proposedExposure", 250_000),
        maxAbsoluteExposure: numberParam(params, "maxAbsoluteExposure", 1_000_000),
        dailyLoss: numberParam(params, "dailyLoss", 0),
        maxDailyLoss: numberParam(params, "maxDailyLoss", 50_000),
        drawdown: numberParam(params, "drawdown", 0.02),
        maxDrawdown: numberParam(params, "maxDrawdown", 0.2),
        marketDataAgeMs: integerParam(params, "marketDataAgeMs", 1_000),
        maxMarketDataAgeMs: integerParam(params, "maxMarketDataAgeMs", 60_000),
      });
    },
  },
});

export const WORKBENCH_MODULE_IDS = Object.freeze(Object.keys(WORKBENCH));

export function isWorkbenchModule(moduleId) {
  return typeof moduleId === "string" && Object.hasOwn(WORKBENCH, moduleId);
}

export function describeWorkbench(moduleId) {
  return isWorkbenchModule(moduleId) ? WORKBENCH[moduleId].summary : null;
}

/**
 * Run one module calculation. Returns null for a module this surface does not
 * serve, so the caller can answer 404 rather than invent a result.
 */
export async function runWorkbench(moduleId, params) {
  if (!isWorkbenchModule(moduleId)) return null;
  if (!params || typeof params.entries !== "function") {
    throw new TypeError("Workbench parameters are required.");
  }
  let budget = 0;
  let count = 0;
  for (const [key, value] of params.entries()) {
    budget += key.length + value.length;
    count += 1;
  }
  if (count > MAX_PARAMETERS || budget > MAX_PARAMETER_LENGTH) {
    throw new RangeError("Workbench parameters exceed the request budget.");
  }
  const result = await WORKBENCH[moduleId].compute(params);
  return { module: moduleId, summary: WORKBENCH[moduleId].summary, result };
}
