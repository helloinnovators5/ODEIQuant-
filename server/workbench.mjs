/**
 * Stateless workbench for all twenty-four modules.
 *
 * This is a calculation surface, not a mutation surface: nothing is persisted,
 * no tenant record is read, and every result is a pure function of the query
 * string. That is why it can be public and read-only like the module reports,
 * while every write in the platform still requires an approval path.
 *
 * Bounded inputs (a point cap and a parameter budget) keep a single request
 * from turning into an unbounded computation.
 */
import { ACCESS_ROLES, evaluateAccess, permissionsFor } from "./modules/access-control.mjs";
import { listWorkspaceStates, planWorkspaceTransition } from "./modules/administration.mjs";
import { evaluateAiProposal, listAdvisoryActions } from "./modules/ai-quant.mjs";
import { createExecutionIntent } from "./modules/algorithmic-trading.mjs";
import { detectBasisOpportunity } from "./modules/arbitrage.mjs";
import { runSignalBacktest } from "./modules/backtesting.mjs";
import { advanceSubscription, prorateMinor } from "./modules/billing.mjs";
import { resolveExecutionMode, retrySchedule } from "./modules/broker-gateway.mjs";
import { evaluateJurisdiction, listJurisdictionProfiles, screenCounterparty } from "./modules/compliance.mjs";
import {
  createCoreDomainEvent,
  createCoreRequestContext,
  dispatchTenantScopedEvent,
} from "./modules/core-context.mjs";
import { authorizeApiKey, checkApiVersion, webhookRetryDelays } from "./modules/developer-platform.mjs";
import { assertDeskIsolation, evaluateMandate } from "./modules/institutional.mjs";
import { assertBalancedJournal, createJournalEntry, reverseJournalEntry } from "./modules/ledger.mjs";
import { assessMarketDataFreshness, normalizeOhlcvBar } from "./modules/market-data.mjs";
import { classifyEvent, scoreSentiment } from "./modules/market-intelligence.mjs";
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
import { validateStrategyDefinition } from "./modules/strategy-definition.mjs";
import { checkEntitlement, classifyStrategyRisk } from "./modules/strategy-marketplace.mjs";
import {
  exponentialMovingAverage,
  movingAverageConvergenceDivergence,
  relativeStrengthIndex,
  simpleMovingAverage,
} from "./modules/technical-analysis.mjs";
import { advanceSettlement, listSettlementStates, reconcileSettlement } from "./modules/treasury.mjs";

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

/** Trimmed free text with a fallback; used where an empty value is meaningful. */
function textParam(params, name) {
  const raw = params.get(name);
  return raw === null ? "" : raw.trim();
}

/** Comma-separated free text; the literal "none" asks for an empty list. */
function textListParam(params, name, fallback) {
  const text = textParam(params, name);
  if (text === "none") return [];
  const resolved = text || fallback;
  if (resolved === undefined || resolved === "") return [];
  const parts = resolved.split(",").map((part) => part.trim());
  if (parts.length > MAX_POINTS) {
    throw new RangeError(`${name} may contain at most ${MAX_POINTS} values.`);
  }
  if (parts.some((part) => part.length === 0)) {
    throw new TypeError(`${name} must be a comma-separated list of values.`);
  }
  return parts;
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

/** Fixed clock so every approval window and horizon below is reproducible. */
const WORKBENCH_NOW_MS = 1_800_000_000_000;
const WORKBENCH_ACTOR_ID = SIMULATED_ORDER_ID;
const FOREIGN_TENANT_ID = "5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d";
const DAY_MS = 86_400_000;
const INTERVALS = Object.freeze(["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"]);
const JURISDICTIONS = Object.freeze(listJurisdictionProfiles().map((profile) => profile.code));
const INSTRUMENT_CLASSES = Object.freeze(["equity", "fx-spot", "derivative", "crypto"]);
const ENTITY_TYPES = Object.freeze(["individual", "company", "fund"]);
const EXECUTION_MODES = Object.freeze(["read-only", "sandbox", "live"]);
const APPROVAL_SCOPES = Object.freeze(["live:execute", "read:account", "settlement:approve"]);
const LICENCE_STATES = Object.freeze(["active", "expired", "suspended", "revoked"]);
const SUBSCRIPTION_EVENTS = Object.freeze(["trialing", "active", "past_due", "suspended", "cancelled"]);
const KEY_ENVIRONMENTS = Object.freeze(["sandbox", "production"]);
const STRATEGY_METRICS = Object.freeze([
  "close",
  "volume",
  "sma",
  "ema",
  "rsi",
  "macd",
  "macd_signal",
  "macd_histogram",
]);
const PERIOD_METRICS = Object.freeze(["sma", "ema", "rsi"]);
const COMPARISONS = Object.freeze(["gt", "gte", "lt", "lte", "eq", "crosses_above", "crosses_below"]);
/** Every permission the access model grants, offered as one allowlist. */
const WORKBENCH_ACTIONS = Object.freeze([
  "module:read",
  "research:run",
  "paper:submit",
  "risk:evaluate",
  "config:write",
  "member:manage",
  "approval:decide",
  "billing:manage",
]);

const WORKBENCH = Object.freeze({
  "OQ-01": {
    summary: "Binds a domain event to the tenant context and proves cross-tenant dispatch is refused.",
    async compute(params) {
      const context = createCoreRequestContext({
        principal: {
          adminUserId: WORKBENCH_ACTOR_ID,
          tenantId: SIMULATED_TENANT_ID,
          workspaceId: SIMULATED_WORKSPACE_ID,
        },
      });
      const event = createCoreDomainEvent({
        context,
        type: requireParam(params, "type"),
        aggregateType: requireParam(params, "aggregateType"),
        aggregateId: requireParam(params, "aggregateId"),
        payload: { source: "workbench" },
      });
      await dispatchTenantScopedEvent({ context, event, handler: () => "delivered" });
      const foreign = createCoreRequestContext({
        principal: {
          adminUserId: WORKBENCH_ACTOR_ID,
          tenantId: FOREIGN_TENANT_ID,
          workspaceId: SIMULATED_WORKSPACE_ID,
        },
      });
      let crossTenantDispatch = "delivered";
      try {
        await dispatchTenantScopedEvent({ context: foreign, event, handler: () => "delivered" });
      } catch {
        crossTenantDispatch = "refused";
      }
      return {
        eventType: event.type,
        envelopeVersion: event.version,
        tenantBound: event.tenantId === context.tenantId,
        scopedDispatch: "delivered",
        crossTenantDispatch,
        payloadBytes: Buffer.byteLength(JSON.stringify(event.payload), "utf8"),
      };
    },
  },
  "OQ-02": {
    summary: "Evaluates one permission against the role model, including the cross-tenant check.",
    compute(params) {
      const role = choiceParam(params, "role", ACCESS_ROLES, "tenant_owner");
      const action = choiceParam(params, "action", WORKBENCH_ACTIONS, "module:read");
      const crossTenant = booleanParam(params, "crossTenant", false);
      const decision = evaluateAccess({
        role,
        action,
        actorTenantId: SIMULATED_TENANT_ID,
        resourceTenantId: crossTenant ? FOREIGN_TENANT_ID : SIMULATED_TENANT_ID,
      });
      return {
        allowed: decision.allowed,
        role,
        action,
        reasons: decision.reasons,
        grantedPermissions: permissionsFor(role).length,
      };
    },
  },
  "OQ-03": {
    summary: "Plans a workspace lifecycle move and names the approval it still needs.",
    compute(params) {
      const states = [...listWorkspaceStates()];
      const plan = planWorkspaceTransition({
        from: choiceParam(params, "from", states, "active"),
        to: choiceParam(params, "to", states, "suspended"),
        actorRole: choiceParam(params, "actorRole", ACCESS_ROLES, "tenant_admin"),
      });
      return {
        allowed: plan.allowed,
        from: plan.from,
        to: plan.to,
        requiresApproval: plan.requiresApproval,
        reasons: plan.reasons,
        knownStates: states,
      };
    },
  },
  "OQ-04": {
    summary: "Jurisdiction admissibility for one entity, plus counterparty screening of the same name.",
    compute(params) {
      const decision = evaluateJurisdiction({
        jurisdiction: choiceParam(params, "jurisdiction", JURISDICTIONS, "UG"),
        instrumentClass: choiceParam(params, "instrumentClass", INSTRUMENT_CLASSES, "equity"),
        kycTier: integerParam(params, "kycTier", 2),
        entityType: choiceParam(params, "entityType", ENTITY_TYPES, "company"),
      });
      const screening = screenCounterparty({ name: requireParam(params, "counterparty") });
      return { decision, screening };
    },
  },
  "OQ-05": {
    summary: "Normalizes a provider OHLCV bar without floats and judges its freshness.",
    compute(params) {
      const bar = normalizeOhlcvBar({
        providerId: requireParam(params, "providerId"),
        instrumentId: requireParam(params, "instrumentId"),
        interval: choiceParam(params, "interval", INTERVALS, "1d"),
        timestamp: requireParam(params, "timestamp"),
        receivedAt: requireParam(params, "receivedAt"),
        open: requireParam(params, "open"),
        high: requireParam(params, "high"),
        low: requireParam(params, "low"),
        close: requireParam(params, "close"),
        volume: requireParam(params, "volume"),
      });
      const freshness = assessMarketDataFreshness({
        bar,
        now: new Date(bar.receivedAt),
        maxAgeMs: integerParam(params, "maxAgeMs", 60_000),
      });
      return { bar, freshness };
    },
  },
  "OQ-06": {
    summary: "Classifies a headline against the event lexicon and scores its sentiment.",
    compute(params) {
      const headline = requireParam(params, "headline");
      return { classification: classifyEvent(headline), sentiment: scoreSentiment(headline) };
    },
  },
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
  "OQ-09": {
    summary: "Runs an AI proposal through policy; a clean proposal still stops at human review.",
    compute(params) {
      const advisoryActions = [...listAdvisoryActions()];
      return evaluateAiProposal({
        proposal: {
          modelId: requireParam(params, "modelId"),
          confidence: numberParam(params, "confidence", 0.72),
          proposedAction: choiceParam(params, "proposedAction", advisoryActions, "analysis"),
          notionalMinor: integerParam(params, "notionalMinor", 250_000),
          citations: textListParam(params, "citations", "filings/workbench-10q"),
        },
        policy: {
          version: "workbench-policy-v1",
          minConfidence: numberParam(params, "minConfidence", 0.6),
          maxNotionalMinor: integerParam(params, "maxNotionalMinor", 500_000),
          allowedActions: advisoryActions,
        },
      });
    },
  },
  "OQ-10": {
    summary: "Statically validates a one-rule declarative strategy against the allowlisted AST.",
    compute(params) {
      const metric = choiceParam(params, "metric", STRATEGY_METRICS, "rsi");
      const definition = validateStrategyDefinition({
        strategyId: requireParam(params, "strategyId"),
        version: integerParam(params, "version", 1, { positive: true }),
        name: requireParam(params, "name"),
        instrumentId: requireParam(params, "instrumentId"),
        interval: choiceParam(params, "interval", INTERVALS, "1d"),
        rules: [
          {
            id: requireParam(params, "ruleId"),
            action: "entry",
            expression: {
              op: choiceParam(params, "comparison", COMPARISONS, "gt"),
              left: PERIOD_METRICS.includes(metric)
                ? { metric, period: integerParam(params, "period", 14, { positive: true }) }
                : { metric },
              right: { value: numberParam(params, "threshold", 70) },
            },
          },
        ],
        risk: {
          maxPositionFraction: numberParam(params, "maxPositionFraction", 0.1),
          stopLossFraction: numberParam(params, "stopLossFraction", 0.02),
          takeProfitFraction: numberParam(params, "takeProfitFraction", 0.06),
        },
      });
      return {
        strategyId: definition.strategyId,
        version: definition.version,
        name: definition.name,
        instrumentId: definition.instrumentId,
        interval: definition.interval,
        language: definition.language,
        ruleCount: definition.rules.length,
        expression: definition.rules[0].expression,
        risk: definition.risk,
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
  "OQ-12": {
    summary: "Cross-venue basis after fees, slippage, latency, staleness and depth.",
    compute(params) {
      const legs = rowsParam(params, "legs", 7).map(
        ([venue, side, priceMinor, feeBps, latencyMs, depthUnits, quoteAgeMs]) => ({
          venue,
          side,
          priceMinor: Number(priceMinor),
          feeBps: Number(feeBps),
          latencyMs: Number(latencyMs),
          depthUnits: Number(depthUnits),
          quoteAgeMs: Number(quoteAgeMs),
        }),
      );
      return detectBasisOpportunity({
        legs,
        maxLatencyMs: integerParam(params, "maxLatencyMs", 200),
        maxQuoteAgeMs: integerParam(params, "maxQuoteAgeMs", 5_000),
        minDepthUnits: integerParam(params, "minDepthUnits", 100),
        slippageBps: integerParam(params, "slippageBps", 1),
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
  "OQ-16": {
    summary: "Resolves an adapter mode and the deterministic retry ladder it would use.",
    compute(params) {
      const baseDelayMs = integerParam(params, "baseDelayMs", 250, { positive: true });
      return {
        execution: resolveExecutionMode({
          mode: choiceParam(params, "mode", EXECUTION_MODES, "sandbox"),
          approval: {
            scope: choiceParam(params, "approvalScope", APPROVAL_SCOPES, "live:execute"),
            expiresAtMs: WORKBENCH_NOW_MS + integerParam(params, "approvalMinutes", 30) * 60_000,
            approvedBy: "workbench-approver",
          },
          nowMs: WORKBENCH_NOW_MS,
        }),
        retryDelaysMs: retrySchedule({
          attempts: integerParam(params, "attempts", 4, { positive: true }),
          baseDelayMs,
          maxDelayMs: Math.min(600_000, baseDelayMs * 8),
        }),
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
  "OQ-19": {
    summary: "Builds a balanced double-entry journal entry, reverses it and reconciles the journal.",
    compute(params) {
      const postedAt = requireParam(params, "postedAt");
      const entry = createJournalEntry({
        entryId: requireParam(params, "entryId"),
        postedAt,
        reason: requireParam(params, "reason"),
        postings: rowsParam(params, "postings", 2).map(([account, amountMinor]) => ({
          account,
          amountMinor: Number(amountMinor),
        })),
      });
      const reversal = reverseJournalEntry({
        entry,
        entryId: `${entry.entryId}-rev`,
        postedAt,
        reason: "workbench reversal",
      });
      return {
        entry,
        reversal,
        journal: assertBalancedJournal({ entries: [entry, reversal] }),
      };
    },
  },
  "OQ-20": {
    summary: "Plans a settlement transition and reconciles the provider-confirmed amount.",
    compute(params) {
      const states = [...listSettlementStates()];
      const transition = advanceSettlement({
        settlement: { state: choiceParam(params, "state", states, "confirmed") },
        event: choiceParam(params, "event", states, "settled"),
        approval: {
          scope: choiceParam(params, "approvalScope", APPROVAL_SCOPES, "settlement:approve"),
          expiresAtMs: WORKBENCH_NOW_MS + integerParam(params, "approvalMinutes", 15) * 60_000,
          approvedBy: "workbench-approver",
        },
        evidence: {
          providerReference: "workbench-provider-confirmation",
          confirmedAmountMinor: integerParam(params, "confirmedMinor", 1_249_800),
          valueTimestamp: "2026-12-20T12:00:00.000Z",
          approvalReference: "workbench-approval-1",
          reconciliationReference: "workbench-reconciliation-1",
        },
        nowMs: WORKBENCH_NOW_MS,
      });
      const reconciliation = reconcileSettlement({
        expectedMinor: integerParam(params, "expectedMinor", 1_250_000),
        confirmedMinor: integerParam(params, "confirmedMinor", 1_249_800),
        toleranceMinor: integerParam(params, "toleranceMinor", 500),
      });
      return { transition, reconciliation };
    },
  },
  "OQ-21": {
    summary: "Labels disclosed performance and checks whether the licence still covers the version.",
    compute(params) {
      return {
        risk: classifyStrategyRisk({
          maxDrawdownPct: numberParam(params, "maxDrawdownPct", 8),
          annualisedVolatilityPct: numberParam(params, "annualisedVolatilityPct", 12),
          leverage: numberParam(params, "leverage", 1),
        }),
        entitlement: checkEntitlement({
          licence: {
            status: choiceParam(params, "licenceStatus", LICENCE_STATES, "active"),
            versions: textListParam(params, "licensedVersions", "smoke-1.0.0,smoke-2.0.0"),
            seats: integerParam(params, "seats", 5),
            seatsUsed: integerParam(params, "seatsUsed", 3),
            expiresAtMs: WORKBENCH_NOW_MS + 30 * DAY_MS,
          },
          strategyVersion: requireParam(params, "strategyVersion"),
          nowMs: WORKBENCH_NOW_MS,
        }),
      };
    },
  },
  "OQ-22": {
    summary: "Negotiates an API version, authorizes a scoped key and builds the retry ladder.",
    compute(params) {
      return {
        version: checkApiVersion({
          requested: textParam(params, "requested") || "2026-07-01",
        }),
        key: authorizeApiKey({
          key: {
            id: "workbench-key",
            environment: choiceParam(params, "keyEnvironment", KEY_ENVIRONMENTS, "sandbox"),
            scopes: textListParam(params, "keyScopes", "read:market,read:account"),
            revoked: booleanParam(params, "keyRevoked", false),
          },
          requiredScope: requireParam(params, "requiredScope"),
        }),
        retryDelaysMs: webhookRetryDelays({
          attempts: integerParam(params, "attempts", 5, { positive: true }),
        }),
      };
    },
  },
  "OQ-23": {
    summary: "Integer-exact proration for a mid-period change, plus the subscription move it implies.",
    compute(params) {
      const periodDays = integerParam(params, "periodDays", 30, { positive: true });
      const proration = prorateMinor({
        priceMinor: integerParam(params, "priceMinor", 1_200_000),
        periodStartMs: 0,
        periodEndMs: periodDays * DAY_MS,
        changeAtMs: integerParam(params, "changeAfterDays", 12) * DAY_MS,
      });
      const subscription = advanceSubscription({
        subscription: { state: choiceParam(params, "state", SUBSCRIPTION_EVENTS, "active") },
        event: choiceParam(params, "event", SUBSCRIPTION_EVENTS, "past_due"),
        approval: booleanParam(params, "billingApproved", true)
          ? {
              scope: "billing:approve",
              expiresAtMs: WORKBENCH_NOW_MS + 3_600_000,
              approvedBy: "workbench-approver",
            }
          : undefined,
        nowMs: WORKBENCH_NOW_MS,
      });
      return { proration, subscription };
    },
  },
  "OQ-24": {
    summary: "Checks an order against a desk mandate and proves cross-desk reads are refused.",
    compute(params) {
      const deskId = requireParam(params, "deskId");
      const mandate = evaluateMandate({
        mandate: {
          maxNotionalMinor: integerParam(params, "maxNotionalMinor", 500_000),
          secondApprovalAboveMinor: integerParam(params, "secondApprovalAboveMinor", 100_000),
          allowedInstruments: textListParam(params, "allowedInstruments", "AAPL,MSFT"),
          allowedDesks: textListParam(params, "allowedDesks", "main-desk,hedge-desk"),
        },
        order: {
          instrument: symbolParam(params, "instrument"),
          notionalMinor: integerParam(params, "notionalMinor", 250_000, { positive: true }),
          deskId,
        },
      });
      let isolation;
      try {
        isolation = assertDeskIsolation({
          actorDeskId: deskId,
          resourceDeskId: requireParam(params, "resourceDeskId"),
        });
      } catch {
        isolation = { isolated: false, reason: "cross_desk_forbidden" };
      }
      return { mandate, isolation };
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
