import { describe, expect, it } from "vitest";
import { CLASSIC_STRATEGY_TEMPLATES, evaluateClassicStrategy } from "./classic-strategy-templates.mjs";

function candles(closes) {
  return closes.map((close, index) => ({
    timestamp: Date.UTC(2024, 0, index + 1),
    open: close,
    high: close * 1.01,
    low: close * 0.99,
    close,
    volume: 100,
  }));
}
describe("OQ-10/OQ-11 native classic strategy templates", () => {
  it("publishes all six versioned native strategy identifiers", () => {
    expect(CLASSIC_STRATEGY_TEMPLATES.every((item) => item.version === 1)).toBe(true);
    expect(CLASSIC_STRATEGY_TEMPLATES.map((item) => item.id)).toEqual([
      "sma_crossover",
      "rsi_reversion",
      "rsi_dip_limit",
      "trend_pullback",
      "breakout",
      "stop_loss_trend",
    ]);
  });
  it("evaluates an SMA cross without emitting repeated entry signals", () => {
    const result = evaluateClassicStrategy({
      strategyId: "sma_crossover",
      candles: candles([
        ...Array(55).fill(100),
        99,
        98,
        97,
        96,
        95,
        94,
        93,
        92,
        91,
        90,
        89,
        88,
        87,
        86,
        85,
        84,
        83,
        82,
        81,
        80,
        79,
        78,
        77,
        76,
        75,
        74,
        73,
        72,
        71,
        70,
        69,
        68,
        67,
        66,
        65,
        64,
        63,
        62,
        61,
        60,
        59,
        58,
        57,
        56,
        55,
        54,
        53,
        52,
        51,
        50,
        49,
        48,
        47,
        46,
        45,
        44,
        43,
        42,
        41,
        40,
        39,
        38,
        37,
        36,
        35,
        34,
        33,
        32,
        31,
        30,
        29,
        28,
        27,
        26,
        25,
        24,
        23,
        22,
        21,
        20,
        19,
        18,
        17,
        16,
        15,
        14,
        13,
        12,
        11,
        10,
        9,
        8,
        7,
        6,
        5,
        4,
        3,
        2,
        1,
      ]),
    });
    expect(result.strategyId).toBe("sma_crossover");
    expect(result.signals.length).toBeLessThanOrEqual(1);
  });
  it("places an RSI dip limit intent at the configured discount without pretending it filled", () => {
    const result = evaluateClassicStrategy({
      strategyId: "rsi_dip_limit",
      candles: candles([...Array(20).fill(100), ...Array.from({ length: 20 }, (_, i) => 100 - (i + 1) * 2)]),
    });
    const order = result.signals.find((signal) => signal.action === "place_limit_buy");
    expect(order).toBeDefined();
    expect(order.limitPrice).toBeCloseTo(order.referenceClose * 0.99, 10);
    expect(order.expiresAfterBars).toBe(3);
    expect(result.finalState.inPosition).toBe(false);
  });
  it("does not use the current candle in breakout lookback levels", () => {
    const data = candles([...Array(25).fill(100), 110]);
    data[data.length - 1].high = 111;
    const result = evaluateClassicStrategy({ strategyId: "breakout", candles: data });
    expect(result.signals[0].breakoutLevel).toBe(101);
  });
  it("rejects malformed candles, unordered timestamps and unknown strategies", () => {
    expect(() =>
      evaluateClassicStrategy({ strategyId: "not_a_strategy", candles: candles([1, 2]) }),
    ).toThrow();
    const invalid = candles([1, 2, 3]);
    invalid[2].timestamp = invalid[0].timestamp;
    expect(() => evaluateClassicStrategy({ strategyId: "rsi_reversion", candles: invalid })).toThrow(
      /strictly increasing/,
    );
    expect(() =>
      evaluateClassicStrategy({
        strategyId: "rsi_reversion",
        candles: [
          { timestamp: 1, open: 1, high: 1, low: 1, close: 1 },
          { timestamp: 2, open: 1, high: 1, low: 2, close: 1 },
        ],
      }),
    ).toThrow(/OHLC/);
  });
  it("rejects accessor-backed candle and strategy parameter records without invoking getters", () => {
    let getterCalled = false;
    const unsafeCandle = {
      timestamp: 1,
      open: 10,
      high: 11,
      low: 9,
    };
    Object.defineProperty(unsafeCandle, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    expect(() =>
      evaluateClassicStrategy({ strategyId: "sma_crossover", candles: [unsafeCandle, ...candles([10])] }),
    ).toThrow(/own data properties/);

    const unsafeParams = {};
    Object.defineProperty(unsafeParams, "fastPeriod", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    expect(() =>
      evaluateClassicStrategy({
        strategyId: "sma_crossover",
        candles: candles([10, 11, 12]),
        params: unsafeParams,
      }),
    ).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects inherited, unsupported and sparse strategy input records", () => {
    const inherited = Object.create({ fastPeriod: 10 });
    inherited.slowPeriod = 20;
    expect(() =>
      evaluateClassicStrategy({
        strategyId: "sma_crossover",
        candles: candles([10, 11, 12]),
        params: inherited,
      }),
    ).toThrow(/plain data record/);
    expect(() =>
      evaluateClassicStrategy({
        strategyId: "sma_crossover",
        candles: candles([10, 11, 12]),
        params: { fastPeriod: 10, slowPeriod: 20, surprise: true },
      }),
    ).toThrow(/supported own data properties/);
    const sparse = [];
    sparse.length = 2;
    expect(() => evaluateClassicStrategy({ strategyId: "sma_crossover", candles: sparse })).toThrow(
      /dense/,
    );
  });

  it("rejects unsafe parameters and enforces the RSI threshold order", () => {
    expect(() =>
      evaluateClassicStrategy({
        strategyId: "sma_crossover",
        candles: candles([1, 2]),
        params: { fastPeriod: 60, slowPeriod: 20 },
      }),
    ).toThrow(/less than/);
    expect(() =>
      evaluateClassicStrategy({
        strategyId: "rsi_reversion",
        candles: candles([1, 2]),
        params: { entryBelow: 70, exitAbove: 60 },
      }),
    ).toThrow(/below/);
  });

  it("emits SMA crossover entry only after the fast average crosses the slow average", () => {
    const result = evaluateClassicStrategy({
      strategyId: "sma_crossover",
      candles: candles([...Array(60).fill(100), ...Array.from({ length: 20 }, (_, i) => 101 + i * 2)]),
    });
    expect(result.signals.some((signal) => signal.action === "enter_long")).toBe(true);
  });
  it("enters and exits RSI reversion using the configured 35/60 thresholds", () => {
    const result = evaluateClassicStrategy({
      strategyId: "rsi_reversion",
      candles: candles([
        ...Array(20).fill(100),
        ...Array.from({ length: 20 }, (_, i) => 98 - i * 2),
        ...Array.from({ length: 25 }, (_, i) => 62 + i * 3),
      ]),
    });
    expect(result.signals.some((signal) => signal.action === "enter_long" && signal.rsi < 35)).toBe(true);
    expect(result.signals.some((signal) => signal.action === "exit_long" && signal.rsi > 60)).toBe(true);
  });
  it("enters a trend pullback only while the moving-average trend remains positive", () => {
    const result = evaluateClassicStrategy({
      strategyId: "trend_pullback",
      candles: candles([...Array.from({ length: 65 }, (_, i) => 100 + i), 162]),
    });
    expect(result.signals.some((signal) => signal.reason === "uptrend_pullback")).toBe(true);
  });
  it("enters a prior-high breakout and exits below the prior ten-bar low", () => {
    const result = evaluateClassicStrategy({
      strategyId: "breakout",
      candles: candles([...Array(25).fill(100), 103, ...Array(10).fill(100), 98]),
    });
    expect(result.signals.map((signal) => signal.action)).toEqual(["enter_long", "exit_long"]);
  });
  it("applies the five-percent trailing close stop after entering an uptrend", () => {
    const result = evaluateClassicStrategy({
      strategyId: "stop_loss_trend",
      candles: candles([...Array.from({ length: 60 }, (_, i) => 100 + i), 180, 160]),
    });
    expect(result.signals.some((signal) => signal.action === "enter_long")).toBe(true);
    expect(
      result.signals.some(
        (signal) => signal.action === "exit_long" && signal.reason === "trailing_close_stop_triggered",
      ),
    ).toBe(true);
  });
});
