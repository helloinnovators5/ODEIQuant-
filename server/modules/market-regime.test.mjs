import { describe, expect, it } from "vitest";
import { classifyMarketRegimes, isKnownMarketRegime } from "./market-regime.mjs";
function series(closes) {
  return closes.map((close, index) => ({
    timestamp: index + 1,
    open: close,
    high: close * 1.01,
    low: close * 0.99,
    close,
  }));
}
describe("OQ-05/OQ-11 confirmed market regime routing", () => {
  it("waits for three consecutive observations before enabling routing", () => {
    const closes = Array.from({ length: 30 }, (_, i) => 100 + i * 0.05);
    const result = classifyMarketRegimes({ candles: series(closes), confirmationBars: 3 });
    expect(result.observations[0].confirmed).toBe(false);
    expect(result.latest.confirmed).toBe(true);
    expect(result.latest.candidateBars).toBeGreaterThanOrEqual(3);
  });
  it("routes ranging conditions to mean-reversion strategies only", () => {
    const closes = Array.from({ length: 40 }, (_, i) => 100 + (i % 2 ? 0.2 : -0.2));
    const result = classifyMarketRegimes({
      candles: series(closes),
      thresholds: { rangingTrendAbs: 0.05, rangingRangePct: 0.1, nervousVolatility: 0.1 },
    });
    expect(result.latest.activeRegime).toBe("ranging");
    expect(result.latest.permittedStrategies).toEqual(["rsi_reversion", "rsi_dip_limit"]);
  });
  it("routes a sustained crash to exit-only and no entry strategies", () => {
    const closes = Array.from({ length: 40 }, (_, i) => (i < 22 ? 100 : 100 * 0.94 ** (i - 21)));
    const result = classifyMarketRegimes({ candles: series(closes) });
    expect(result.latest.activeRegime).toBe("free_fall");
    expect(result.latest.entryPolicy).toBe("exit_only");
    expect(result.latest.permittedStrategies).toEqual([]);
  });
  it("rejects accessor-backed candles and options without executing getters", () => {
    let getterCalled = false;
    const unsafeCandle = { timestamp: 1, open: 100, high: 101, low: 99 };
    Object.defineProperty(unsafeCandle, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 100;
      },
    });
    const candles = series(Array.from({ length: 22 }, (_, i) => 100 + i * 0.1));
    candles[0] = unsafeCandle;
    expect(() => classifyMarketRegimes({ candles })).toThrow(/own data properties/);

    const unsafeThresholds = {};
    Object.defineProperty(unsafeThresholds, "freeFallReturn", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 0.08;
      },
    });
    expect(() =>
      classifyMarketRegimes({
        candles: series(Array.from({ length: 22 }, (_, i) => 100 + i * 0.1)),
        thresholds: unsafeThresholds,
      }),
    ).toThrow(/own data properties/);

    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "candles", {
      enumerable: true,
      get() {
        getterCalled = true;
        return series(Array.from({ length: 22 }, (_, i) => 100 + i * 0.1));
      },
    });
    expect(() => classifyMarketRegimes(unsafeOptions)).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects sparse candle arrays and unsupported threshold properties", () => {
    const sparse = series(Array.from({ length: 22 }, (_, i) => 100 + i * 0.1));
    delete sparse[3];
    expect(() => classifyMarketRegimes({ candles: sparse })).toThrow(/dense/);
    expect(() =>
      classifyMarketRegimes({
        candles: series(Array.from({ length: 22 }, (_, i) => 100 + i * 0.1)),
        thresholds: { unknown: 0.1 },
      }),
    ).toThrow(/supported own data properties/);
  });

  it("rejects malformed candles and invalid confirmation settings", () => {
    expect(() => classifyMarketRegimes({ candles: series([100, 101]) })).toThrow(/At least 22/);
    expect(() =>
      classifyMarketRegimes({
        candles: series(Array.from({ length: 25 }, (_, i) => 100 + i)),
        confirmationBars: 0,
      }),
    ).toThrow(/confirmationBars/);
    expect(isKnownMarketRegime("free_fall")).toBe(true);
    expect(isKnownMarketRegime("bullish")).toBe(false);
  });
});
