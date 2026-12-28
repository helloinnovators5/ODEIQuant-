import { describe, expect, it } from "vitest";
import { evaluateWalkForwardBacktest } from "./walk-forward-backtesting.mjs";

function makeCausalMomentumSeries(days = 1_830) {
  const candles = [];
  const targetPositions = [];
  let previousClose = 100;
  const start = Date.UTC(2018, 0, 1);
  for (let index = 0; index < days; index += 1) {
    const direction = index % 10 < 5 ? 1 : -1;
    const open = previousClose;
    const close = open * (1 + direction * 0.001);
    candles.push({
      timestamp: start + index * 86_400_000,
      open,
      high: Math.max(open, close) * 1.0001,
      low: Math.min(open, close) * 0.9999,
      close,
      volume: 100,
      source: "synthetic-causal-test",
    });
    targetPositions.push(direction > 0 ? 1 : 0);
    previousClose = close;
  }
  return { candles, targetPositions };
}

function evaluate(overrides = {}) {
  const series = makeCausalMomentumSeries();
  return evaluateWalkForwardBacktest({
    candles: series.candles,
    targetPositions: series.targetPositions,
    strategyId: "strategy-momentum-01",
    strategyVersion: "v1.2.0",
    signalSource: "prior-close-momentum",
    causalSignalsAttested: true,
    initialCapital: 100_000,
    feeBps: 2,
    spreadBps: 2,
    slippageBps: 2,
    ...overrides,
  });
}

describe("five-year walk-forward backtest promotion gate", () => {
  it("evaluates rolling out-of-sample folds net of costs against buy-and-hold", () => {
    const result = evaluate();
    expect(result).toMatchObject({
      strategyId: "strategy-momentum-01",
      strategyVersion: "v1.2.0",
      causalSignalsAttested: true,
      minimumHistoryYears: 5,
      beatsBuyAndHold: true,
      positiveNetReturnAfterCosts: true,
      drawdownWithinFifteenPercent: true,
      eligibleForReview: true,
      status: "eligible_for_review",
    });
    expect(result.foldCount).toBeGreaterThanOrEqual(2);
    expect(result.strategyOutOfSampleReturn).toBeGreaterThan(result.buyAndHoldOutOfSampleReturn);
    expect(result.folds.every((fold) => fold.testStart >= fold.trainingEnd)).toBe(true);
    expect(result.folds.every((fold) => fold.strategyCosts > 0)).toBe(true);
  });

  it("refuses promotion when the strategy does not beat the buy-and-hold baseline", () => {
    const series = makeCausalMomentumSeries();
    const result = evaluate({
      targetPositions: series.candles.map(() => 1),
    });
    expect(result.eligibleForReview).toBe(false);
    expect(result.reasons).toContain("out_of_sample_did_not_beat_buy_and_hold");
  });

  it("requires at least five calendar years and two out-of-sample folds", () => {
    const series = makeCausalMomentumSeries(365);
    const result = evaluate({
      candles: series.candles,
      targetPositions: series.targetPositions,
    });
    expect(result.eligibleForReview).toBe(false);
    expect(result.foldCount).toBe(0);
    expect(result.reasons).toContain("minimum_five_year_history_not_met");
  });

  it("requires an explicit causal-signal provenance attestation", () => {
    const result = evaluate({ causalSignalsAttested: false });
    expect(result.eligibleForReview).toBe(false);
    expect(result.reasons).toContain("causal_signal_provenance_not_attested");
  });

  it("rejects malformed, sparse and accessor-backed inputs without executing getters", () => {
    const series = makeCausalMomentumSeries();
    let getterCalled = false;
    const hostile = { ...series.candles[0] };
    Object.defineProperty(hostile, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("must not execute");
      },
    });
    const candles = [...series.candles];
    candles[0] = hostile;
    expect(() => evaluate({ candles })).toThrow(/accessor/);
    expect(getterCalled).toBe(false);

    const sparse = [...series.targetPositions];
    delete sparse[10];
    expect(() => evaluate({ targetPositions: sparse })).toThrow(/dense/);
  });

  it("validates the five-year training and test window bounds", () => {
    expect(() => evaluate({ trainingWindowDays: 100 })).toThrow(/trainingWindowDays/);
    expect(() => evaluate({ testWindowDays: 10 })).toThrow(/testWindowDays/);
  });
});
