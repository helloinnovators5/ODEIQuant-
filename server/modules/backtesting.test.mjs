import { describe, expect, it } from "vitest";
import { runSignalBacktest } from "./backtesting.mjs";

describe("OQ-13 deterministic signal backtesting", () => {
  it("applies signals one full period later to prevent look-ahead", () => {
    const result = runSignalBacktest({
      periodReturns: [0.1, 0.1],
      targetPositions: [1, 0],
      initialCapital: 1_000,
    });
    expect(result.equityCurve.map((point) => point.appliedPosition)).toEqual([0, 1]);
    expect(result.equityCurve[0].equity).toBe(1_000);
    expect(result.finalEquity).toBeCloseTo(1_100, 10);
    expect(result.totalReturn).toBeCloseTo(0.1, 10);
  });

  it("charges fee and slippage on exposure turnover, including reversals", () => {
    const result = runSignalBacktest({
      periodReturns: [0, 0, 0],
      targetPositions: [1, -1, 0],
      initialCapital: 10_000,
      feeBps: 10,
      slippageBps: 5,
    });
    expect(result.equityCurve.map((point) => point.turnover)).toEqual([0, 1, 2]);
    expect(result.turnoverEvents).toBe(2);
    expect(result.finalEquity).toBeLessThan(10_000);
    expect(result.totalCosts).toBeGreaterThan(0);
  });

  it("reports drawdown and leaves zero-volatility Sharpe undefined", () => {
    const result = runSignalBacktest({
      periodReturns: [0.1, -0.2, 0.05],
      targetPositions: [1, 1, 1],
      initialCapital: 100,
    });
    expect(result.maxDrawdown).toBeLessThan(0);
    expect(result.annualizedSharpeRatio).not.toBeNull();
    expect(Number.isFinite(result.annualizedSortinoRatio)).toBe(true);
    expect(Number.isFinite(result.annualizedReturn)).toBe(true);
    expect(Number.isFinite(result.calmarRatio)).toBe(true);
    expect(result.valueAtRisk95).toBeGreaterThanOrEqual(0);
    expect(result.expectedShortfall95).toBeGreaterThanOrEqual(result.valueAtRisk95);
    expect(result.meanAbsoluteExposure).toBeCloseTo(2 / 3, 12);
    expect(result.maximumAbsoluteExposure).toBe(1);
    expect(Number.isFinite(result.buyAndHoldReturn)).toBe(true);
    expect(Number.isFinite(result.excessReturnVsBuyAndHold)).toBe(true);
    const flat = runSignalBacktest({
      periodReturns: [0, 0],
      targetPositions: [0, 0],
      initialCapital: 100,
    });
    expect(flat.annualizedSharpeRatio).toBeNull();
  });

  it("rejects accessor-backed inputs and sparse or accessor-backed data arrays", () => {
    let getterCalled = false;
    const unsafeInput = {
      periodReturns: [0.1],
      targetPositions: [0],
    };
    Object.defineProperty(unsafeInput, "feeBps", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted backtest getter executed");
      },
    });
    expect(() => runSignalBacktest(unsafeInput)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);

    const unsafeReturns = [0.1];
    Object.defineProperty(unsafeReturns, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted return getter executed");
      },
    });
    expect(() =>
      runSignalBacktest({
        periodReturns: unsafeReturns,
        targetPositions: [0],
      }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() => runSignalBacktest({ periodReturns: Array(1), targetPositions: [0] })).toThrow(/sparse/);
  });

  it("validates lengths, finite values, exposures, costs and non-positive equity paths", () => {
    expect(() => runSignalBacktest({ periodReturns: [0.1], targetPositions: [] })).toThrow();
    expect(() => runSignalBacktest({ periodReturns: [Number.NaN], targetPositions: [0] })).toThrow();
    expect(() => runSignalBacktest({ periodReturns: [-1], targetPositions: [0] })).toThrow();
    expect(() => runSignalBacktest({ periodReturns: [0.1], targetPositions: [2] })).toThrow();
    expect(() => runSignalBacktest({ periodReturns: [0.1], targetPositions: [0], feeBps: -1 })).toThrow();
    expect(() =>
      runSignalBacktest({
        periodReturns: [0, 10],
        targetPositions: [-1, -1],
        initialCapital: 100,
      }),
    ).toThrow(/non-positive/);
  });
});
