import { describe, expect, it } from "vitest";
import {
  averageTrueRange,
  bollingerBands,
  detectCandlestickPatterns,
  onBalanceVolume,
} from "./technical-analysis.mjs";
import {
  exponentialMovingAverage,
  movingAverageConvergenceDivergence,
  relativeStrengthIndex,
  simpleMovingAverage,
} from "./technical-analysis.mjs";

describe("OQ-07 deterministic technical analysis", () => {
  it("exposes stochastic %K/%D through the shared technical-analysis module", async () => {
    const { stochasticOscillator } = await import("./technical-analysis.mjs");
    const result = stochasticOscillator(
      [
        { high: 10, low: 8, close: 9 },
        { high: 12, low: 9, close: 11 },
        { high: 13, low: 10, close: 12 },
        { high: 14, low: 11, close: 13 },
        { high: 15, low: 12, close: 14 },
      ],
      { period: 3, smoothK: 2, smoothD: 2 },
    );
    expect(result.rawK).toEqual([null, null, 80, 80, 80]);
    expect(result.k).toEqual([null, null, null, 80, 80]);
    expect(result.d).toEqual([null, null, null, null, 80]);
  });

  it("calculates aligned SMA values without look-ahead or forward-filled warm-up", () => {
    expect(simpleMovingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });

  it("seeds EMA with the initial simple average and applies standard smoothing", () => {
    expect(exponentialMovingAverage([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
    expect(exponentialMovingAverage([2, 4, 8, 16], 2)).toEqual([
      null,
      3,
      6.333333333333333,
      12.777777777777777,
    ]);
  });

  it("calculates Wilder RSI and handles gain-only, loss-only and flat windows", () => {
    expect(relativeStrengthIndex([1, 2, 3, 4, 5], 2)).toEqual([null, null, 100, 100, 100]);
    expect(relativeStrengthIndex([5, 4, 3, 2, 1], 2)).toEqual([null, null, 0, 0, 0]);
    expect(relativeStrengthIndex([5, 5, 5, 5], 2)).toEqual([null, null, 50, 50]);
  });

  it("returns aligned MACD, signal and histogram series with null warm-up", () => {
    const result = movingAverageConvergenceDivergence(
      Array.from({ length: 40 }, (_, index) => 100 + index),
      { fastPeriod: 3, slowPeriod: 5, signalPeriod: 2 },
    );
    expect(result.macd).toHaveLength(40);
    expect(result.signal).toHaveLength(40);
    expect(result.histogram).toHaveLength(40);
    expect(result.macd.slice(0, 4)).toEqual([null, null, null, null]);
    expect(result.signal.slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(
      result.histogram.every((value, index) =>
        value === null
          ? result.macd[index] === null || result.signal[index] === null
          : Number.isFinite(value),
      ),
    ).toBe(true);
  });

  it("smooths the signed MACD line for falling prices", () => {
    const result = movingAverageConvergenceDivergence(
      Array.from({ length: 12 }, (_, index) => 200 - index * 5),
      { fastPeriod: 3, slowPeriod: 5, signalPeriod: 2 },
    );
    expect(result.macd).toEqual([null, null, null, null, -5, -5, -5, -5, -5, -5, -5, -5]);
    expect(result.signal).toEqual([null, null, null, null, null, -5, -5, -5, -5, -5, -5, -5]);
    expect(result.histogram).toEqual([null, null, null, null, null, 0, 0, 0, 0, 0, 0, 0]);
  });

  it("keeps MACD finite when the signed line crosses zero", () => {
    const result = movingAverageConvergenceDivergence(
      [100, 102, 99, 103, 98, 104, 97, 105, 96, 106, 95, 107],
      { fastPeriod: 2, slowPeriod: 4, signalPeriod: 3 },
    );
    expect(result.macd.slice(0, 3)).toEqual([null, null, null]);
    expect(result.signal.slice(0, 5)).toEqual([null, null, null, null, null]);
    const definedHistogram = result.histogram.slice(5);
    expect(definedHistogram.length).toBeGreaterThan(0);
    expect(definedHistogram.every((value) => Number.isFinite(value))).toBe(true);
  });

  it("rejects accessor-backed and sparse price series without executing getters", () => {
    let getterCalled = false;
    const unsafePrices = [100, 101, 102];
    Object.defineProperty(unsafePrices, "1", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted price getter executed");
      },
    });
    expect(() => simpleMovingAverage(unsafePrices, 2)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() => exponentialMovingAverage(Array(3), 2)).toThrow(/sparse/);
  });

  it("rejects accessor-backed MACD options without executing getters", () => {
    let getterCalled = false;
    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "fastPeriod", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted MACD option getter executed");
      },
    });
    expect(() => movingAverageConvergenceDivergence([1, 2, 3], unsafeOptions)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("calculates Wilder ATR with true-range gaps and aligned warm-up", () => {
    const result = averageTrueRange(
      [
        { high: 10, low: 8, close: 9 },
        { high: 12, low: 9, close: 11 },
        { high: 13, low: 10, close: 12 },
      ],
      2,
    );
    expect(result[0]).toBeNull();
    expect(result[1]).toBeCloseTo(2.5, 12);
    expect(result[2]).toBeCloseTo(2.75, 12);
  });

  it("calculates aligned Bollinger Bands using population standard deviation", () => {
    const result = bollingerBands([1, 2, 3, 4], 2, 1);
    expect(result.middle).toEqual([null, 1.5, 2.5, 3.5]);
    expect(result.upper).toEqual([null, 2, 3, 4]);
    expect(result.lower).toEqual([null, 1, 2, 3]);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("rejects accessor-backed OHLC records without invoking getters", () => {
    let getterCalled = false;
    const candle = { high: 10, low: 8 };
    Object.defineProperty(candle, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 9;
      },
    });
    expect(() => averageTrueRange([candle], 1)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("detects doji, hammer, inverted hammer and bullish/bearish engulfing without look-ahead", () => {
    const candles = [
      { open: 100, high: 100.2, low: 99.8, close: 100.01 },
      { open: 100, high: 101, low: 96, close: 100.5 },
      { open: 100, high: 105, low: 99.5, close: 100.5 },
      { open: 102, high: 103, low: 98, close: 99 },
      { open: 98, high: 103, low: 97, close: 103 },
      { open: 103, high: 104, low: 97, close: 98 },
    ];
    const result = detectCandlestickPatterns(candles);
    expect(result).toHaveLength(candles.length);
    expect(result[0].patterns).toMatchObject({
      doji: true,
      bullishEngulfing: null,
      bearishEngulfing: null,
    });
    expect(result[1].patterns.hammer).toBe(true);
    expect(result[2].patterns.invertedHammer).toBe(true);
    expect(result[4].patterns.bullishEngulfing).toBe(true);
    expect(result[5].patterns.bearishEngulfing).toBe(true);
  });

  it("preserves candle alignment and rejects unsafe OHLC records and options", () => {
    const accessorCandle = { open: 10, high: 11, low: 9 };
    let getterCalled = false;
    Object.defineProperty(accessorCandle, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    expect(() => detectCandlestickPatterns([accessorCandle])).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() => detectCandlestickPatterns([{ open: 10, high: 9, low: 8, close: 9 }])).toThrow(
      /inconsistent OHLC/,
    );
    expect(() =>
      detectCandlestickPatterns([{ open: 10, high: 11, low: 9, close: 10 }], { unknown: true }),
    ).toThrow(/unsupported property/);
  });

  it("calculates On-Balance Volume from close direction with equal-close carry-forward", () => {
    const result = onBalanceVolume([
      { high: 11, low: 9, close: 10, volume: 5 },
      { high: 12, low: 10, close: 11, volume: 7 },
      { high: 12, low: 10, close: 11, volume: 3 },
      { high: 11, low: 8, close: 9, volume: 4 },
      { high: 13, low: 9, close: 12, volume: 6 },
    ]);
    expect(result).toEqual([0, 7, 7, 3, 9]);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("requires volume on every candle and rejects unsafe volume records", () => {
    expect(() => onBalanceVolume([{ high: 11, low: 9, close: 10 }])).toThrow(/volume/);
    let getterCalled = false;
    const candle = { high: 11, low: 9, close: 10 };
    Object.defineProperty(candle, "volume", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 5;
      },
    });
    expect(() => onBalanceVolume([candle])).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects invalid, non-finite, non-positive and insufficient input", () => {
    expect(() => simpleMovingAverage([], 2)).toThrow();
    expect(() => simpleMovingAverage([1, 2, Number.NaN], 2)).toThrow();
    expect(() => simpleMovingAverage([1, 0, 2], 2)).toThrow();
    expect(() => exponentialMovingAverage([1, -1, 2], 2)).toThrow();
    expect(() => simpleMovingAverage([1, 2], 3)).toThrow();
    expect(() => relativeStrengthIndex([1, 2], 2)).toThrow();
    expect(() =>
      movingAverageConvergenceDivergence([1, 2, 3], {
        fastPeriod: 2,
        slowPeriod: 2,
        signalPeriod: 1,
      }),
    ).toThrow(/fastPeriod/);
  });

  it("calculates aligned Money Flow Index with neutral and one-sided windows", async () => {
    const { moneyFlowIndex } = await import("./technical-analysis.mjs");
    const rising = [
      { high: 10, low: 8, close: 9, volume: 10 },
      { high: 11, low: 9, close: 10, volume: 10 },
      { high: 12, low: 10, close: 11, volume: 10 },
      { high: 13, low: 11, close: 12, volume: 10 },
    ];
    expect(moneyFlowIndex(rising, 2)).toEqual([null, null, 100, 100]);
    const falling = rising.map((candle, index) => ({
      ...candle,
      high: 13 - index,
      low: 11 - index,
      close: 12 - index,
    }));
    expect(moneyFlowIndex(falling, 2)).toEqual([null, null, 0, 0]);
    const flat = rising.map((candle) => ({ ...candle, high: 10, low: 8, close: 9 }));
    expect(moneyFlowIndex(flat, 2)).toEqual([null, null, 50, 50]);
  });

  it("requires complete volume data and rejects unsafe MFI values", async () => {
    const { moneyFlowIndex } = await import("./technical-analysis.mjs");
    expect(() =>
      moneyFlowIndex(
        [
          { high: 10, low: 8, close: 9, volume: 1 },
          { high: 11, low: 9, close: 10 },
        ],
        1,
      ),
    ).toThrow(/volume/);
    expect(() =>
      moneyFlowIndex(
        [
          { high: 10, low: 8, close: 9, volume: Number.MAX_VALUE },
          { high: 11, low: 9, close: 10, volume: Number.MAX_VALUE },
        ],
        1,
      ),
    ).toThrow(/raw money flow|rolling money flow/);
    let getterCalled = false;
    const unsafe = { high: 10, low: 8, close: 9 };
    Object.defineProperty(unsafe, "volume", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 1;
      },
    });
    expect(() => moneyFlowIndex([unsafe, { high: 11, low: 9, close: 10, volume: 1 }], 1)).toThrow(
      /accessors/,
    );
    expect(getterCalled).toBe(false);
  });

});
