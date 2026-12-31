import * as accessControl from "./access-control.mjs";
import * as administration from "./administration.mjs";
import * as aiQuant from "./ai-quant.mjs";
import * as algorithmicTrading from "./algorithmic-trading.mjs";
import * as advancedStrategies from "./advanced-strategy-templates.mjs";
import * as arbitrage from "./arbitrage.mjs";
import * as backtesting from "./backtesting.mjs";
import * as billing from "./billing.mjs";
import * as brokerGateway from "./broker-gateway.mjs";
import * as compliance from "./compliance.mjs";
import * as coreContext from "./core-context.mjs";
import * as developerPlatform from "./developer-platform.mjs";
import * as institutional from "./institutional.mjs";
import * as ledger from "./ledger.mjs";
import * as marketData from "./market-data.mjs";
import * as marketRegime from "./market-regime.mjs";
import * as modelCouncil from "./model-council.mjs";
import * as nightlyResearchReview from "./nightly-research-review.mjs";
import * as marketIntelligence from "./market-intelligence.mjs";
import * as orderStateMachine from "./order-state-machine.mjs";
import * as pendingLimitOrders from "./pending-limit-orders.mjs";
import * as paperTrading from "./paper-trading.mjs";
import * as paperQualification from "./paper-trading-qualification.mjs";
import * as portfolio from "./portfolio.mjs";
import * as researchStatistics from "./research-statistics.mjs";
import * as riskEngine from "./risk-engine.mjs";
import * as strategyDefinition from "./strategy-definition.mjs";
import * as strategyMarketplace from "./strategy-marketplace.mjs";
import * as technicalAnalysis from "./technical-analysis.mjs";
import * as treasury from "./treasury.mjs";
import { OQ_MODULE_CATALOG } from "./catalog.mjs";

/**
 * Every one of the 24 modules below is backed by a real domain engine in this
 * directory. The report runs a deterministic self-check against the engine on
 * every request, so a screen that claims an implementation can prove it.
 *
 * External providers (exchanges, KYC vendors, payment rails, model providers)
 * are listed as seams: the contract exists, the credential does not, and no
 * call is ever attempted.
 */
const UUID_ACTOR = "3f2504e0-4f89-41d3-9a0c-0305e82c3301";
const UUID_TENANT = "3f2504e0-4f89-41d3-9a0c-0305e82c3302";
const UUID_WORKSPACE = "3f2504e0-4f89-41d3-9a0c-0305e82c3303";
const UUID_REQUEST = "3f2504e0-4f89-41d3-9a0c-0305e82c3304";
const SELF_CHECK_KEY = "self-check-fixture-key-not-a-credential";

const MODULE_METADATA = Object.freeze({
  "OQ-01": { division: "Platform foundation", seams: ["event-bus", "feature-flag-service"] },
  "OQ-02": { division: "Platform foundation", seams: ["odei-id-provider", "passkey-provider"] },
  "OQ-03": { division: "Platform foundation", seams: ["directory-sync"] },
  "OQ-04": {
    division: "Platform foundation",
    seams: ["kyc-vendor", "sanctions-list", "jurisdiction-registry"],
  },
  "OQ-05": { division: "Market intelligence", seams: ["licensed-market-data-vendor"] },
  "OQ-06": { division: "Market intelligence", seams: ["news-feed", "economic-calendar-vendor"] },
  "OQ-07": { division: "Research and strategy", seams: [] },
  "OQ-08": { division: "Research and strategy", seams: [] },
  "OQ-09": { division: "Research and strategy", seams: ["model-provider"] },
  "OQ-10": { division: "Research and strategy", seams: ["sandbox-compiler"] },
  "OQ-11": { division: "Execution and simulation", seams: [] },
  "OQ-12": { division: "Execution and simulation", seams: ["venue-quote-feeds"] },
  "OQ-13": { division: "Execution and simulation", seams: [] },
  "OQ-14": { division: "Execution and simulation", seams: [] },
  "OQ-15": { division: "Execution and simulation", seams: [] },
  "OQ-16": { division: "Execution and simulation", seams: ["exchange-rest", "broker-fix"] },
  "OQ-17": { division: "Risk and finance", seams: [] },
  "OQ-18": { division: "Risk and finance", seams: [] },
  "OQ-19": { division: "Risk and finance", seams: ["payment-ledger-adapter"] },
  "OQ-20": { division: "Risk and finance", seams: ["bank-settlement-adapter"] },
  "OQ-21": { division: "Ecosystem and enterprise", seams: ["licence-ledger"] },
  "OQ-22": { division: "Ecosystem and enterprise", seams: ["api-gateway", "webhook-transport"] },
  "OQ-23": { division: "Ecosystem and enterprise", seams: ["payment-processor", "tax-engine"] },
  "OQ-24": { division: "Ecosystem and enterprise", seams: ["branding-asset-store"] },
});

const ENGINES = Object.freeze({
  "OQ-01": coreContext,
  "OQ-02": accessControl,
  "OQ-03": administration,
  "OQ-04": compliance,
  "OQ-05": Object.freeze({ ...marketData, ...marketRegime }),
  "OQ-06": marketIntelligence,
  "OQ-07": technicalAnalysis,
  "OQ-08": researchStatistics,
  "OQ-09": Object.freeze({ ...aiQuant, ...modelCouncil, ...nightlyResearchReview }),
  "OQ-10": Object.freeze({ ...strategyDefinition, ...advancedStrategies }),
  "OQ-11": Object.freeze({ ...algorithmicTrading, ...advancedStrategies }),
  "OQ-12": arbitrage,
  "OQ-13": backtesting,
  "OQ-14": Object.freeze({ ...paperTrading, ...paperQualification }),
  "OQ-15": Object.freeze({ ...orderStateMachine, ...pendingLimitOrders }),
  "OQ-16": brokerGateway,
  "OQ-17": portfolio,
  "OQ-18": riskEngine,
  "OQ-19": ledger,
  "OQ-20": treasury,
  "OQ-21": strategyMarketplace,
  "OQ-22": developerPlatform,
  "OQ-23": billing,
  "OQ-24": institutional,
});

const ENGINE_FILES = Object.freeze({
  "OQ-01": "server/modules/core-context.mjs",
  "OQ-02": "server/modules/access-control.mjs",
  "OQ-03": "server/modules/administration.mjs",
  "OQ-04": "server/modules/compliance.mjs",
  "OQ-05": "server/modules/market-data.mjs",
  "OQ-06": "server/modules/market-intelligence.mjs",
  "OQ-07": "server/modules/technical-analysis.mjs",
  "OQ-08": "server/modules/research-statistics.mjs",
  "OQ-09": "server/modules/ai-quant.mjs",
  "OQ-10": "server/modules/strategy-definition.mjs",
  "OQ-11": "server/modules/algorithmic-trading.mjs",
  "OQ-12": "server/modules/arbitrage.mjs",
  "OQ-13": "server/modules/backtesting.mjs",
  "OQ-14": "server/modules/paper-trading.mjs",
  "OQ-15": "server/modules/order-state-machine.mjs",
  "OQ-16": "server/modules/broker-gateway.mjs",
  "OQ-17": "server/modules/portfolio.mjs",
  "OQ-18": "server/modules/risk-engine.mjs",
  "OQ-19": "server/modules/ledger.mjs",
  "OQ-20": "server/modules/treasury.mjs",
  "OQ-21": "server/modules/strategy-marketplace.mjs",
  "OQ-22": "server/modules/developer-platform.mjs",
  "OQ-23": "server/modules/billing.mjs",
  "OQ-24": "server/modules/institutional.mjs",
});

function accepts(fn) {
  try {
    fn();
    return false;
  } catch {
    return true;
  }
}

/**
 * A self-check must fail, not merely observe, when the property it claims no longer holds. A check
 * that only records a value would keep reporting "pass" after a fail-closed guard regressed, which
 * is exactly the overstatement this evidence surface exists to prevent.
 */
function assertSelfCheck(condition, message) {
  if (!condition) throw new Error(message);
}

const SELF_CHECKS = Object.freeze({
  "OQ-01": () => {
    const context = coreContext.createCoreRequestContext({
      principal: { adminUserId: UUID_ACTOR, tenantId: UUID_TENANT, workspaceId: UUID_WORKSPACE },
      requestId: UUID_REQUEST,
    });
    assertSelfCheck(
      context.correlationId === UUID_REQUEST,
      "the correlation id was not bound to the request",
    );
    assertSelfCheck(context.tenantId === UUID_TENANT, "the tenant was not bound to the request context");
    return {
      correlationIdBound: context.correlationId === UUID_REQUEST,
      tenantBound: context.tenantId === UUID_TENANT,
    };
  },
  "OQ-02": () => {
    const model = accessControl.describeAccessModel();
    const denied = accessControl.evaluateAccess({ role: "workspace_viewer", action: "config:write" });
    assertSelfCheck(model.length > 0, "the access model declares no roles");
    assertSelfCheck(denied.allowed === false, "a workspace viewer was allowed to write configuration");
    return { roles: model.length, viewerDeniedConfigWrite: denied.allowed === false };
  },
  "OQ-03": () => {
    const transition = administration.planWorkspaceTransition({
      from: "draft",
      to: "active",
      actorRole: "tenant_owner",
    });
    const policy = administration.validateAccountPolicy({
      maxOpenPositions: 20,
      maxDailyOrders: 500,
      maxNotionalMinorPerOrder: 1_000_000,
      sessionIdleTimeoutMs: 900_000,
    });
    assertSelfCheck(transition.allowed === true, "a tenant owner could not activate a draft workspace");
    assertSelfCheck(policy.valid === true, "a bounded account policy was rejected");
    return { draftToActiveAllowed: transition.allowed, policyValid: policy.valid };
  },
  "OQ-04": () => {
    const jurisdiction = compliance.evaluateJurisdiction({
      jurisdiction: "UG",
      instrumentClass: "equity",
      kycTier: 2,
      entityType: "company",
    });
    const screening = compliance.screenCounterparty({ name: "Acme Blocked-Entity Holdings" });
    assertSelfCheck(jurisdiction.allowed === true, "a permitted Uganda equity trade was rejected");
    assertSelfCheck(screening.hit === true, "a blocked-entity name was not screened out");
    return { ugandaEquityAllowed: jurisdiction.allowed, screenedHit: screening.hit };
  },
  "OQ-05": () => {
    const bar = marketData.normalizeOhlcvBar({
      providerId: "ODEI",
      instrumentId: "AAPL",
      interval: "1m",
      timestamp: "2026-12-07T09:00:00.000Z",
      receivedAt: "2026-12-07T09:00:01.000Z",
      open: "100",
      high: "101",
      low: "99",
      close: "100.5",
      volume: "1000",
    });
    const freshness = marketData.assessMarketDataFreshness({
      bar,
      now: new Date("2026-12-07T09:00:02.000Z"),
      maxAgeMs: 60_000,
    });
    assertSelfCheck(String(bar.close) === "100.5", "the normalised close did not keep the exact decimal");
    assertSelfCheck(freshness.fresh === true, "a one-second-old bar was reported stale");
    const regime = marketRegime.classifyMarketRegimes({
      candles: Array.from({ length: 24 }, (_, index) => ({
        timestamp: index + 1,
        open: 100,
        high: 101,
        low: 99,
        close: 100,
      })),
    });
    assertSelfCheck(
      regime.latest?.activeRegime === "ranging",
      "three-bar regime confirmation did not activate ranging state",
    );
    assertSelfCheck(
      regime.latest.permittedStrategies.includes("rsi_reversion"),
      "ranging regime did not route to RSI reversion",
    );
    return {
      normalizedClose: bar.close,
      fresh: freshness.fresh,
      ageMs: freshness.ageMs,
      confirmedRegime: regime.latest.activeRegime,
      regimeConfirmed: regime.latest.confirmed,
    };
  },
  "OQ-06": () => {
    const classified = marketIntelligence.classifyEvent("Central bank signals rate hike");
    const sentiment = marketIntelligence.scoreSentiment("Profit surge beats expectations");
    const deduped = marketIntelligence.deduplicateAlerts([
      { id: "a", fingerprint: "fp", receivedAtMs: 1_000 },
      { id: "b", fingerprint: "fp", receivedAtMs: 2_000 },
    ]);
    assertSelfCheck(classified.category.length > 0, "a rate-hike headline was not classified");
    assertSelfCheck(deduped.suppressedCount === 1, "a duplicate alert was not suppressed");
    return {
      category: classified.category,
      sentimentScore: sentiment.score,
      suppressed: deduped.suppressedCount,
    };
  },
  "OQ-07": () => {
    const series = Array.from({ length: 40 }, (_, index) => 100 + index);
    const sma = technicalAnalysis.simpleMovingAverage(series, 5);
    const rsi = technicalAnalysis.relativeStrengthIndex(series, 14);
    const macd = technicalAnalysis.movingAverageConvergenceDivergence(series);
    assertSelfCheck(Number.isFinite(sma[sma.length - 1]), "the SMA produced no finite value");
    assertSelfCheck(Number.isFinite(rsi[rsi.length - 1]), "the RSI produced no finite value");
    return {
      smaLatest: sma[sma.length - 1],
      rsiLatest: Math.round(rsi[rsi.length - 1] * 1e6) / 1e6,
      macdHistogramLatest: Math.round(macd.histogram[macd.histogram.length - 1] * 1e6) / 1e6,
    };
  },
  "OQ-08": () => {
    const fit = researchStatistics.ordinaryLeastSquares([1, 2, 3], [3, 5, 7]);
    assertSelfCheck(
      Number.isFinite(fit.slope) && fit.slope > 0,
      "least squares did not fit the rising series",
    );
    const factorRows = [];
    for (const date of ["2026-12-08", "2026-12-09"]) {
      for (let index = 1; index <= 10; index += 1) {
        factorRows.push({
          date,
          instrumentId: `ASSET${String(index).padStart(2, "0")}`,
          factorValue: index,
          forwardReturn: index / 100,
        });
      }
    }
    const factor = researchStatistics.evaluateFactorResearch({ observations: factorRows });
    const fdr = researchStatistics.benjaminiHochberg([0.01, 0.04, 0.8]);
    const forecast = researchStatistics.compareForecastToNaive({
      actual: [10, 12, 11, 15],
      forecast: [10, 11.8, 11.2, 14.8],
      naive: [10, 10, 10, 10],
    });
    assertSelfCheck(
      factor.meanRankInformationCoefficient === 1 &&
        factor.meanTopMinusBottomReturn > 0 &&
        fdr.rejected[0] === true &&
        forecast.forecastIsUseful === true,
      "factor, multiple-testing or forecast baseline diagnostics regressed",
    );
    return {
      slope: fit.slope,
      rSquared: fit.rSquared,
      mean: researchStatistics.arithmeticMean([1, 2, 3, 4]),
      factorRankIc: factor.meanRankInformationCoefficient,
      factorSpread: factor.meanTopMinusBottomReturn,
      fdrRejected: fdr.rejected[0],
      forecastBeatsNaive: forecast.forecastIsUseful,
    };
  },
  "OQ-09": () => {
    const decision = aiQuant.evaluateAiProposal({
      proposal: {
        modelId: "self-check-model",
        confidence: 0.9,
        citations: ["market-data:OQ-05"],
        proposedAction: "analysis",
        notionalMinor: 0,
      },
      policy: { minConfidence: 0.5, maxNotionalMinor: 1_000, allowedActions: ["analysis"] },
    });
    assertSelfCheck(
      decision.advisoryOnly === true,
      "an AI proposal was treated as executable instead of advisory",
    );
    const supportedModels = modelCouncil.listSupportedCouncilModels();
    assertSelfCheck(
      supportedModels.length >= 6,
      "the model council did not expose its supported provider catalogue",
    );
    const review = nightlyResearchReview.buildNightlyReviewBatch({
      reviewDate: "2026-12-09",
      reviewId: "self-check-nightly",
      candidates: [
        {
          proposalId: "proposal-self-check",
          strategyId: "sma_crossover",
          strategyVersion: "1.0.0",
          fingerprint: "a".repeat(64),
          changeSummary:
            "Tighten a trend confirmation threshold after a reproducible out-of-sample improvement.",
          before: { netReturn: 0.1, sharpe: 0.8, maxDrawdown: 0.12 },
          after: { netReturn: 0.15, sharpe: 1.0, maxDrawdown: 0.1 },
          sameOutOfSampleWindow: true,
          feesIncluded: true,
          spreadIncluded: true,
          slippageIncluded: true,
          fundingIncluded: true,
          leakageAuditPassed: true,
          reproducible: true,
        },
      ],
    });
    assertSelfCheck(
      review.proposals.length === 1 && review.autoApply === false,
      "nightly review did not produce a bounded human-reviewed proposal",
    );
    return {
      decision: decision.decision,
      advisoryOnly: decision.advisoryOnly,
      councilModels: supportedModels.length,
      nightlySuggestions: review.proposals.length,
      liveExecutionAuthorized: false,
    };
  },
  "OQ-10": () => {
    const rejectsMalformed = accepts(() => strategyDefinition.validateStrategyDefinition({}));
    assertSelfCheck(rejectsMalformed === true, "a malformed strategy definition was accepted");
    const maker = advancedStrategies.calculateMarketMakingQuotes({
      bestBidMinor: 9_990,
      bestAskMinor: 10_010,
      inventoryUnits: 0,
      maxInventoryUnits: 100,
      baseOrderUnits: 10,
    });
    const grid = advancedStrategies.buildGridDcaPlan({
      midPriceMinor: 10_000,
      totalBudgetMinor: 1_000_000,
      levels: 5,
      spacingBps: 100,
      stopPriceMinor: 9_000,
    });
    const momentum = advancedStrategies.rankMomentumUniverse({
      universe: [
        {
          instrument: "AAA",
          asOf: "2026-12-09T00:00:00Z",
          closes: Array.from({ length: 21 }, (_, index) => 100 + index * 2),
        },
        {
          instrument: "BBB",
          asOf: "2026-12-09T00:00:00Z",
          closes: Array.from({ length: 21 }, (_, index) => 100 + index),
        },
      ],
    });
    assertSelfCheck(
      maker.status === "quotes_ready" && maker.executionAuthorized === false,
      "market maker quote intent was invalid or executable",
    );
    assertSelfCheck(
      grid.orders.length === 5 && grid.executionAuthorized === false,
      "grid DCA plan was not bounded paper intent",
    );
    assertSelfCheck(
      momentum.selected.length > 0 && momentum.executionAuthorized === false,
      "momentum rotation did not produce advisory ranking",
    );
    return {
      rejectsMalformedDefinition: rejectsMalformed,
      marketMakerQuotesReady: true,
      gridDcaLevels: grid.orders.length,
      momentumSelections: momentum.selected.length,
    };
  },
  "OQ-11": () => {
    const intent = algorithmicTrading.createExecutionIntent({
      strategyVersion: "self-check-1.0.0",
      instrument: "AAPL",
      side: "buy",
      quantity: 10,
      limitPriceMinor: 1_000,
      riskEvaluation: { allowed: true, reasons: [] },
      idempotencyKey: "selfcheck_0001",
    });
    const liveUnapproved = algorithmicTrading.createExecutionIntent({
      strategyVersion: "self-check-1.0.0",
      instrument: "AAPL",
      side: "buy",
      quantity: 10,
      limitPriceMinor: 1_000,
      riskEvaluation: { allowed: true, reasons: [] },
      idempotencyKey: "selfcheck_0002",
      mode: "live",
    });
    assertSelfCheck(intent.accepted === true, "a risk-approved intent was rejected");
    assertSelfCheck(intent.simulationOnly === true, "an execution intent was not simulated");
    assertSelfCheck(liveUnapproved.accepted === false, "a live intent was accepted without an approval");
    return {
      accepted: intent.accepted,
      simulationOnly: intent.simulationOnly,
      notionalMinor: intent.intent.notionalMinor,
      liveBlockedWithoutApproval: liveUnapproved.accepted === false,
    };
  },
  "OQ-12": () => {
    const result = arbitrage.detectBasisOpportunity({
      legs: [
        {
          venue: "ALPHA",
          side: "buy",
          priceMinor: 10_000,
          feeBps: 5,
          latencyMs: 10,
          depthUnits: 500,
          quoteAgeMs: 100,
        },
        {
          venue: "BETA",
          side: "sell",
          priceMinor: 10_200,
          feeBps: 5,
          latencyMs: 10,
          depthUnits: 400,
          quoteAgeMs: 100,
        },
      ],
      maxLatencyMs: 50,
      maxQuoteAgeMs: 500,
      minDepthUnits: 100,
      slippageBps: 2,
    });
    assertSelfCheck(result.opportunity === true, "a positive basis opportunity was not detected");
    assertSelfCheck(
      Number.isFinite(result.netEdgeBps) && result.netEdgeBps > 0,
      "the net edge was not positive",
    );
    return {
      opportunity: result.opportunity,
      netEdgeBps: result.netEdgeBps,
      executableUnits: result.executableUnits,
    };
  },
  "OQ-13": () => {
    const result = backtesting.runSignalBacktest({
      periodReturns: [0.01, -0.02, 0.03, 0.005],
      targetPositions: [1, 0, 1, -1],
      initialCapital: 100_000,
      feeBps: 10,
      slippageBps: 5,
      periodsPerYear: 252,
    });
    const metrics = Object.keys(result).sort();
    for (const required of [
      "annualizedSharpeRatio",
      "annualizedSortinoRatio",
      "annualizedReturn",
      "calmarRatio",
      "valueAtRisk95",
      "expectedShortfall95",
      "meanAbsoluteExposure",
      "maximumAbsoluteExposure",
      "buyAndHoldReturn",
      "excessReturnVsBuyAndHold",
      "equityCurve",
      "finalEquity",
      "maxDrawdown",
    ]) {
      assertSelfCheck(metrics.includes(required), `the backtest omitted ${required}`);
    }
    assertSelfCheck(
      Number.isFinite(result.maxDrawdown) &&
        Number.isFinite(result.annualizedReturn) &&
        Number.isFinite(result.valueAtRisk95) &&
        Number.isFinite(result.expectedShortfall95),
      "the backtest produced invalid performance or tail-risk metrics",
    );
    assertSelfCheck(
      result.expectedShortfall95 >= result.valueAtRisk95,
      "expected shortfall was not at least as adverse as VaR",
    );
    return { metrics, periods: 4, maxDrawdown: result.maxDrawdown };
  },
  "OQ-14": () => {
    const portfolio = paperTrading.createVirtualPortfolio({
      portfolioId: "self-check",
      startingCashMinor: 1_000_000,
    });
    const filled = paperTrading.applyFill({
      portfolio,
      fill: { instrument: "AAPL", side: "buy", quantity: 100, priceMinor: 1_000 },
    });
    const reset = paperTrading.resetPortfolio({ portfolio: filled });
    assertSelfCheck(filled.cashMinor === 900_000, "the fill did not debit the virtual cash");
    assertSelfCheck(reset.cashMinor === 1_000_000, "reset did not restore the starting cash");
    const qualification = paperQualification.evaluatePaperTradingQualification({
      walkForward: {
        yearsOfData: 5,
        testWindows: 5,
        outOfSampleNetReturn: 0.2,
        buyAndHoldNetReturn: 0.1,
        outOfSampleSharpe: 1.2,
        benchmarkSharpe: 0.8,
        maxDrawdown: 0.1,
        maxDailyLossFraction: 0.03,
        maxConcurrentPositions: 3,
        attachedStopsRequired: true,
        feesIncluded: true,
        spreadIncluded: true,
        slippageIncluded: true,
        fundingIncluded: true,
        borrowCostsIncluded: true,
        pointInTimeData: true,
        survivorshipBiasControlled: true,
        leakageAuditPassed: true,
        comparableBenchmark: true,
        regimeResults: [
          {
            regime: "calm",
            netReturn: 0.12,
            benchmarkNetReturn: 0.08,
            sharpe: 1.3,
            benchmarkSharpe: 0.8,
            maxDrawdown: 0.08,
            observations: 120,
            evidenceId: "self-check-calm",
            independentlyReproduced: true,
          },
          {
            regime: "ranging",
            netReturn: 0.08,
            benchmarkNetReturn: 0.03,
            sharpe: 1.1,
            benchmarkSharpe: 0.6,
            maxDrawdown: 0.06,
            observations: 100,
            evidenceId: "self-check-ranging",
            independentlyReproduced: true,
          },
          {
            regime: "nervous",
            netReturn: 0.04,
            benchmarkNetReturn: -0.02,
            sharpe: 0.9,
            benchmarkSharpe: -0.1,
            maxDrawdown: 0.1,
            observations: 80,
            evidenceId: "self-check-nervous",
            independentlyReproduced: true,
          },
          {
            regime: "free_fall",
            netReturn: 0.01,
            benchmarkNetReturn: -0.18,
            sharpe: 0.4,
            benchmarkSharpe: -0.9,
            maxDrawdown: 0.03,
            observations: 40,
            evidenceId: "self-check-free-fall",
            independentlyReproduced: true,
          },
        ],
        forwardTest: {
          durationDays: 30,
          netReturn: 0.03,
          sharpe: 1.2,
          benchmarkSharpe: 0.5,
          maxDrawdown: 0.06,
          mode: "paper",
          feesIncluded: true,
          spreadIncluded: true,
          slippageIncluded: true,
          fundingIncluded: true,
          borrowCostsIncluded: true,
          unseenData: true,
          realisticExecution: true,
          fillsReconciled: true,
          independentlyReproduced: true,
          evidenceId: "self-check-forward",
        },
      },
      paperSessions: Array.from({ length: 30 }, (_, index) => ({
        date: new Date(Date.parse("2026-11-01T00:00:00.000Z") + index * 86_400_000)
          .toISOString()
          .slice(0, 10),
        marketDataHealthy: true,
        paperExecutionHealthy: true,
        dailyLossFraction: 0.02,
        maxConcurrentPositions: 2,
        attachedStopsVerified: true,
        positionInventoryReconciled: true,
        failureRecoveryTestPassed: true,
        emergencyStopTestPassed: true,
        liveOrderPathDisabled: true,
        ledgerReconciled: true,
        killSwitchTestPassed: true,
        notificationsHealthy: true,
        telegramConfigured: true,
        tradeCount: 0,
        tradeAlertsDelivered: 0,
        telegramAlertsDelivered: 0,
        riskChecksRequired: 1,
        riskChecksPassed: 1,
        unresolvedSafetyIncidents: 0,
      })),
    });
    assertSelfCheck(
      qualification.metricsQualified === true,
      "the deterministic paper qualification metrics did not pass screening",
    );
    assertSelfCheck(
      qualification.paperQualified === false &&
        qualification.reasons.includes("independent_evidence_verification_unavailable"),
      "caller-asserted paper evidence bypassed the independent verification gate",
    );
    assertSelfCheck(
      qualification.liveExecutionAuthorized === false,
      "paper qualification enabled live execution",
    );
    return {
      cashMinor: filled.cashMinor,
      positions: filled.positions.length,
      resetDeterministic: reset.cashMinor === 1_000_000,
      qualificationDays: qualification.evidence.paperDays,
      metricsQualified: qualification.metricsQualified,
      paperQualificationReady: qualification.paperQualified,
      independentEvidenceVerifierRequired: qualification.reasons.includes(
        "independent_evidence_verification_unavailable",
      ),
      liveExecutionAuthorized: qualification.liveExecutionAuthorized,
    };
  },
  "OQ-15": () => {
    const order = orderStateMachine.createSimulatedOrder({
      orderId: UUID_ACTOR,
      tenantId: UUID_TENANT,
      workspaceId: UUID_WORKSPACE,
      side: "buy",
      instrumentId: "AAPL",
      orderType: "market",
      quantity: "10",
    });
    const pending = pendingLimitOrders.createPendingLimitOrder({
      orderId: "4f2504e0-4f89-41d3-9a0c-0305e82c3305",
      tenantId: UUID_TENANT,
      workspaceId: UUID_WORKSPACE,
      instrument: "AAPL",
      side: "buy",
      quantity: 2,
      limitPriceMinor: 9900,
      submittedAtBar: 10,
      expiryBars: 3,
      availableCashMinor: 20000,
    });
    const processed = pendingLimitOrders.advancePendingLimitOrder({
      order: pending,
      candle: { open: 10000, high: 10100, low: 9800, close: 9950, volume: 10 },
      barIndex: 11,
      participationRate: 0.5,
    });
    const filledIsTerminal = orderStateMachine.isTerminalOrderStatus("filled");
    assertSelfCheck(order.executionMode === "simulation", "a simulated order was not marked as simulation");
    assertSelfCheck(filledIsTerminal === true, "a filled order was not terminal");
    assertSelfCheck(
      processed.status === "filled" && processed.fillEvents[0]?.quantity === 2,
      "the pending limit OMS did not fill a touched, liquid subsequent bar",
    );
    assertSelfCheck(
      processed.reservedCashMinor === 0,
      "the completed pending buy did not release its cash reservation",
    );
    return {
      status: order.status,
      executionMode: order.executionMode,
      filledIsTerminal,
      pendingLimitStatus: processed.status,
      pendingLimitFillQuantity: processed.fillEvents[0].quantity,
    };
  },
  "OQ-16": () => {
    const adapter = Object.fromEntries(
      brokerGateway.ADAPTER_REQUIRED_METHODS.map((method) => [method, () => undefined]),
    );
    const contract = brokerGateway.validateAdapterContract(adapter);
    const live = brokerGateway.resolveExecutionMode({ mode: "live" });
    assertSelfCheck(contract.valid === true, "a complete adapter contract was rejected");
    assertSelfCheck(live.allowed === false, "live mode was allowed without an approval");
    assertSelfCheck(live.settlesLiveFunds === false, "live funds would settle without an approval");
    return {
      adapterValid: contract.valid,
      liveAllowedWithoutApproval: live.allowed,
      methods: contract.requiredMethodCount,
    };
  },
  "OQ-17": () => {
    const valued = portfolio.valuePortfolio({
      positions: [
        { instrument: "AAPL", quantity: 100, averageCostMinor: 1_000 },
        { instrument: "MSFT", quantity: -50, averageCostMinor: 2_000 },
      ],
      pricesMinor: { AAPL: 1_200, MSFT: 1_800 },
      cashMinor: 500_000,
    });
    const exposure = portfolio.describeExposure({
      positions: [{ instrument: "AAPL", quantity: 100, averageCostMinor: 1_000 }],
      pricesMinor: { AAPL: 1_200 },
    });
    assertSelfCheck(valued.equityMinor === 530_000, "equity did not match cash plus marked positions");
    assertSelfCheck(exposure.netMinor === 120_000, "net exposure did not follow the marked position");
    return { equityMinor: valued.equityMinor, grossMinor: exposure.grossMinor, netMinor: exposure.netMinor };
  },
  "OQ-18": () => {
    const evaluation = riskEngine.evaluateRiskProposal({
      policyVersion: "self-check-1.0.0",
      accountEnabled: true,
      strategyEnabled: true,
      killSwitchActive: false,
      currentExposure: 1_000,
      proposedExposure: 5_000,
      maxAbsoluteExposure: 100_000,
      dailyLoss: 0,
      maxDailyLoss: 5_000,
      drawdown: 0.01,
      maxDrawdown: 0.2,
      marketDataAgeMs: 1_000,
      maxMarketDataAgeMs: 60_000,
    });
    const blocked = riskEngine.evaluateRiskProposal({
      policyVersion: "self-check-1.0.0",
      accountEnabled: true,
      strategyEnabled: true,
      killSwitchActive: true,
      currentExposure: 1_000,
      proposedExposure: 5_000,
      maxAbsoluteExposure: 100_000,
      dailyLoss: 0,
      maxDailyLoss: 5_000,
      drawdown: 0.01,
      maxDrawdown: 0.2,
      marketDataAgeMs: 1_000,
      maxMarketDataAgeMs: 60_000,
    });
    assertSelfCheck(evaluation.allowed === true, "a proposal inside every limit was blocked");
    assertSelfCheck(blocked.allowed === false, "the kill switch did not block a proposal");
    assertSelfCheck(
      blocked.reasons.includes("kill_switch_active"),
      "the kill switch did not report its reason",
    );
    const autonomous = riskEngine.evaluateAutonomousRiskGate({
      policyVersion: "self-check-1.0.0",
      accountEnabled: true,
      strategyEnabled: true,
      killSwitchActive: false,
      currentExposure: 0,
      proposedExposure: 1,
      maxAbsoluteExposure: 100_000,
      dailyLoss: 0,
      maxDailyLoss: 5_000,
      dailyLossFraction: 0.01,
      drawdown: 0.02,
      maxDrawdown: 0.15,
      marketDataAgeMs: 1_000,
      maxMarketDataAgeMs: 60_000,
      openPositions: 0,
      maxOpenPositions: 3,
      stopAttached: true,
      emergencyStopLatched: false,
    });
    assertSelfCheck(autonomous.allowed === true, "a proposal inside autonomous risk limits was blocked");
    const latch = riskEngine.createEmergencyStopLatch();
    const latched = latch.observe({ drawdown: 0.15, dailyLossFraction: 0 });
    assertSelfCheck(latched.latched === true, "15% drawdown did not latch the emergency stop");
    return {
      allowed: evaluation.allowed,
      killSwitchBlocks: blocked.allowed === false,
      autonomousGateAllowsWithinLimits: autonomous.allowed,
      emergencyLatchOn15Pct: latched.latched,
      reasons: blocked.reasons,
    };
  },
  "OQ-19": () => {
    const entry = ledger.createJournalEntry({
      entryId: "self-check-001",
      postedAt: "2026-12-07T09:00:00.000Z",
      reason: "module self check",
      postings: [
        { account: "assets:cash", amountMinor: 100_000 },
        { account: "liabilities:client", amountMinor: -100_000 },
      ],
    });
    const assertion = ledger.assertBalancedJournal({ entries: [entry] });
    assertSelfCheck(entry.debitTotalMinor === entry.creditTotalMinor, "journal debits and credits differ");
    assertSelfCheck(assertion.balanced === true, "a balanced journal was reported unbalanced");
    return {
      debitTotalMinor: entry.debitTotalMinor,
      creditTotalMinor: entry.creditTotalMinor,
      journalBalanced: assertion.balanced,
    };
  },
  "OQ-20": () => {
    const settlement = treasury.advanceSettlement({
      settlement: { state: "confirmed" },
      event: "settled",
      approval: { scope: "settlement:approve", expiresAtMs: 5_000, approvedBy: UUID_ACTOR },
      evidence: {
        providerReference: "provider-self-check",
        confirmedAmountMinor: 100_000,
        valueTimestamp: "2026-12-20T12:00:00.000Z",
        approvalReference: "approval-self-check",
        reconciliationReference: "reconciliation-self-check",
      },
      nowMs: 1_000,
    });
    const unapproved = treasury.advanceSettlement({ settlement: { state: "confirmed" }, event: "settled" });
    const unattributed = treasury.advanceSettlement({
      settlement: { state: "confirmed" },
      event: "settled",
      approval: { scope: "settlement:approve", expiresAtMs: 5_000 },
      nowMs: 1_000,
    });
    const reconciliation = treasury.reconcileSettlement({ expectedMinor: 100_000, confirmedMinor: 100_000 });
    assertSelfCheck(settlement.allowed === true, "an attributed, unexpired approval was not accepted");
    assertSelfCheck(unapproved.allowed === false, "a settlement moved without an approval");
    assertSelfCheck(unattributed.allowed === false, "an approval with no approver moved cash to settled");
    assertSelfCheck(reconciliation.reconciled === true, "matching amounts were reported unreconciled");
    return {
      settleAllowedWithApproval: settlement.allowed,
      blockedWithoutApproval: unapproved.allowed === false,
      blockedWithoutApprover: unattributed.allowed === false,
      reconciled: reconciliation.reconciled,
    };
  },
  "OQ-21": () => {
    const entitlement = strategyMarketplace.checkEntitlement({
      licence: { status: "active", versions: ["1.0.0"], expiresAtMs: 10_000, seats: 5, seatsUsed: 1 },
      strategyVersion: "1.0.0",
      nowMs: 1_000,
    });
    const risk = strategyMarketplace.classifyStrategyRisk({
      maxDrawdownPct: 12,
      annualisedVolatilityPct: 18,
      leverage: 1.5,
    });
    assertSelfCheck(entitlement.allowed === true, "an active entitlement was denied");
    assertSelfCheck(risk.label === "moderate", "a 12%/18%/1.5x strategy was not labelled moderate");
    return { entitlementAllowed: entitlement.allowed, riskLabel: risk.label };
  },
  "OQ-22": () => {
    const signed = developerPlatform.signWebhook({
      body: JSON.stringify({ event: "self.check" }),
      secret: SELF_CHECK_KEY,
      timestampMs: 1_000_000,
    });
    const verified = developerPlatform.verifyWebhook({
      body: JSON.stringify({ event: "self.check" }),
      secret: SELF_CHECK_KEY,
      header: signed.header,
      nowMs: 1_001_000,
    });
    const tampered = developerPlatform.verifyWebhook({
      body: JSON.stringify({ event: "self.check", tampered: true }),
      secret: SELF_CHECK_KEY,
      header: signed.header,
      nowMs: 1_001_000,
    });
    const versionSupported = developerPlatform.checkApiVersion({ requested: "2026-07-01" }).supported;
    assertSelfCheck(verified.valid === true, "a correctly signed webhook did not verify");
    assertSelfCheck(tampered.valid === false, "a tampered webhook body verified");
    assertSelfCheck(versionSupported === true, "the current API version was reported unsupported");
    return {
      signatureValid: verified.valid,
      tamperedRejected: tampered.valid === false,
      versionSupported,
    };
  },
  "OQ-23": () => {
    const prorated = billing.prorateMinor({
      priceMinor: 100_000,
      periodStartMs: 0,
      periodEndMs: 1_000,
      changeAtMs: 500,
    });
    const invoice = billing.reconcileInvoice({
      lineItems: [{ description: "plan", amountMinor: 100_000 }],
      taxBps: 1_800,
      invoiceTotalMinor: 118_000,
    });
    assertSelfCheck(prorated.amountMinor === 50_000, "a half-period proration was not exact");
    assertSelfCheck(invoice.reconciled === true, "an 18% tax invoice did not reconcile");
    return { proratedMinor: prorated.amountMinor, invoiceReconciled: invoice.reconciled };
  },
  "OQ-24": () => {
    const mandate = institutional.evaluateMandate({
      mandate: {
        maxNotionalMinor: 10_000_000,
        allowedInstruments: ["AAPL"],
        allowedDesks: ["desk-north"],
        secondApprovalAboveMinor: 5_000_000,
      },
      order: { instrument: "AAPL", notionalMinor: 1_000_000, deskId: "desk-north" },
    });
    const crossDesk = accepts(() =>
      institutional.assertDeskIsolation({ actorDeskId: "desk-north", resourceDeskId: "desk-south" }),
    );
    assertSelfCheck(mandate.allowed === true, "an order inside the mandate was rejected");
    assertSelfCheck(
      mandate.requiresSecondApproval === false,
      "an order below the threshold demanded a second approval",
    );
    assertSelfCheck(crossDesk === true, "cross-desk access was not refused");
    return { allowed: mandate.allowed, requiresSecondApproval: mandate.requiresSecondApproval };
  },
});

function exportedFunctions(engine) {
  return Object.keys(engine)
    .filter((name) => typeof engine[name] === "function")
    .sort();
}

function runSelfCheck(id) {
  const check = SELF_CHECKS[id];
  if (typeof check !== "function")
    return { status: "missing", observed: {}, detail: "No self-check is registered." };
  try {
    return { status: "pass", observed: check(), detail: null };
  } catch (error) {
    return {
      status: "fail",
      observed: {},
      detail: error instanceof Error ? error.message : "Self-check threw a non-error value.",
    };
  }
}

function buildReport(module) {
  const metadata = MODULE_METADATA[module.id];
  const engine = ENGINES[module.id];
  if (!metadata || !engine) return null;
  const exports = exportedFunctions(engine);
  return Object.freeze({
    id: module.id,
    name: module.name,
    division: metadata.division,
    workstreamState: module.workstreamState,
    deliveryStatus: module.deliveryStatus,
    dependencies: module.dependencies,
    acceptanceScope: module.acceptanceScope,
    implementation: Object.freeze({
      status: exports.length > 0 ? "implemented" : "not-implemented",
      engine: ENGINE_FILES[module.id],
      exports: Object.freeze(exports),
      exportCount: exports.length,
    }),
    integration: Object.freeze({
      mode: metadata.seams.length === 0 ? "self-contained" : "adapter-interface",
      providerSeams: Object.freeze([...metadata.seams]),
      note:
        metadata.seams.length === 0
          ? "Deterministic domain logic only; no external provider required."
          : "Provider contract is implemented; credentials and network access are absent, so no call is attempted.",
    }),
    selfCheck: Object.freeze(runSelfCheck(module.id)),
  });
}

/** Full report for all 24 modules, in catalog order. */
export function listModuleReports() {
  return Object.freeze(OQ_MODULE_CATALOG.map(buildReport).filter(Boolean));
}

/** Detail report for a single module, or null when the id is not in the catalog. */
export function getModuleReport(id) {
  if (typeof id !== "string") return null;
  const module = OQ_MODULE_CATALOG.find((candidate) => candidate.id === id);
  return module ? buildReport(module) : null;
}

/** Aggregate evidence the dashboard and the module screen both display. */
export function summarizeModuleReports() {
  const reports = listModuleReports();
  const implemented = reports.filter((report) => report.implementation.status === "implemented");
  const passing = reports.filter((report) => report.selfCheck.status === "pass");
  return Object.freeze({
    totalModules: reports.length,
    implemented: implemented.length,
    selfChecksPassing: passing.length,
    adapterInterfaces: reports.filter((report) => report.integration.mode === "adapter-interface").length,
    totalExports: reports.reduce((total, report) => total + report.implementation.exportCount, 0),
  });
}
