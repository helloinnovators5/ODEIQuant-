import { describe, expect, it } from "vitest";
import { runCandleBacktest } from "./candle-backtesting.mjs";

const candles = [
  { timestamp: 1, open: 100, high: 110, low: 99, close: 105 },
  { timestamp: 2, open: 110, high: 121, low: 109, close: 120 },
  { timestamp: 3, open: 100, high: 105, low: 95, close: 100 },
];

describe("OQ-13 OHLC candle backtesting", () => {
  it("applies close-generated targets only at the next candle open", () => {
    const result = runCandleBacktest({ candles, targetPositions: [1, 0, 0], initialCapital: 1_000 });
    expect(result.equityCurve.map((point) => point.appliedPosition)).toEqual([0, 1, 0]);
    expect(result.equityCurve[0].equity).toBe(1_000);
    // The long position earns only candle 2 open-to-close (110 -> 120).
    expect(result.equityCurve[1].equity).toBeCloseTo(1_090.909090909, 8);
    // The held position earns the overnight gap from 120 down to 100 before closing at the open.
    expect(result.finalEquity).toBeCloseTo(909.0909090909, 8);
  });
  it("attributes overnight gaps to the exposure held before the open", () => {
    const result = runCandleBacktest({ candles, targetPositions: [1, 1, 1], initialCapital: 1_000 });
    expect(result.equityCurve[2].gapReturn).toBeCloseTo(100 / 120 - 1, 10);
    expect(result.equityCurve[2].appliedPosition).toBe(1);
  });
  it("charges fee, spread and slippage on exposure turnover", () => {
    const result = runCandleBacktest({
      candles,
      targetPositions: [1, -1, 0],
      initialCapital: 1_000,
      feeBps: 5,
      spreadBps: 3,
      slippageBps: 2,
    });
    expect(result.turnoverEvents).toBe(2);
    expect(result.totalCosts).toBeGreaterThan(0);
    expect(result.finalEquity).toBeLessThan(1_000);
  });
  it("rejects look-ahead-prone shape errors, bad candles and unsafe inputs", () => {
    expect(() => runCandleBacktest({ candles, targetPositions: [1] })).toThrow();
    expect(() =>
      runCandleBacktest({ candles: [...candles, candles[2]], targetPositions: [0, 0, 0, 0] }),
    ).toThrow(/timestamps/);
    expect(() =>
      runCandleBacktest({ candles: [{ ...candles[0], low: 120 }, candles[1]], targetPositions: [0, 0] }),
    ).toThrow(/inconsistent/);
    expect(() => runCandleBacktest({ candles, targetPositions: [0, 2, 0] })).toThrow(/between -1 and 1/);
    expect(() => runCandleBacktest({ candles, targetPositions: [0, 0, 0], feeBps: 10_001 })).toThrow();
  });

  it("rejects accessor-backed options, candle fields and arrays without invoking getters", () => {
    let getterCalled = false;
    const unsafeOptions = { candles, targetPositions: [0, 0, 0] };
    Object.defineProperty(unsafeOptions, "feeBps", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted options getter executed");
      },
    });
    expect(() => runCandleBacktest(unsafeOptions)).toThrow(/own data properties/);

    const unsafeCandle = { ...candles[0] };
    Object.defineProperty(unsafeCandle, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted candle getter executed");
      },
    });
    expect(() =>
      runCandleBacktest({ candles: [unsafeCandle, candles[1]], targetPositions: [0, 0] }),
    ).toThrow(/own data properties/);

    const unsafePositions = [0, 0, 0];
    Object.defineProperty(unsafePositions, "1", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted position getter executed");
      },
    });
    expect(() => runCandleBacktest({ candles, targetPositions: unsafePositions })).toThrow(/data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects sparse arrays, custom array properties and coercible timestamp objects", () => {
    const sparse = [...candles];
    delete sparse[1];
    expect(() => runCandleBacktest({ candles: sparse, targetPositions: [0, 0, 0] })).toThrow(/dense/);

    const extended = [0, 0, 0];
    extended.metadata = "unexpected";
    expect(() => runCandleBacktest({ candles, targetPositions: extended })).toThrow(/dense/);

    let coercionCalled = false;
    const unsafeTimestamp = {
      valueOf() {
        coercionCalled = true;
        throw new Error("timestamp coercion executed");
      },
    };
    expect(() =>
      runCandleBacktest({
        candles: [{ ...candles[0], timestamp: unsafeTimestamp }, candles[1]],
        targetPositions: [0, 0],
      }),
    ).toThrow(/string or numeric timestamp/);
    expect(coercionCalled).toBe(false);
  });

});
