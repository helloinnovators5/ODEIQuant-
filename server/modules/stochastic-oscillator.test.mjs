import { describe, expect, it } from "vitest";
import { stochasticOscillator } from "./stochastic-oscillator.mjs";
const candles = [
  { high: 10, low: 8, close: 9 },
  { high: 12, low: 9, close: 11 },
  { high: 13, low: 10, close: 12 },
  { high: 14, low: 11, close: 13 },
  { high: 15, low: 12, close: 14 },
];
describe("OQ-07 stochastic oscillator", () => {
  it("calculates raw %K and smoothed %K/%D with aligned warm-up", () => {
    const result = stochasticOscillator(candles, { period: 3, smoothK: 2, smoothD: 2 });
    expect(result.rawK).toEqual([null, null, 80, 80, 80]);
    expect(result.k).toEqual([null, null, null, 80, 80]);
    expect(result.d).toEqual([null, null, null, null, 80]);
    expect(result.rawK).toHaveLength(candles.length);
    expect(result.k).toHaveLength(candles.length);
    expect(result.d).toHaveLength(candles.length);
    expect(Object.isFrozen(result)).toBe(true);
  });
  it("maps a zero-width rolling range to neutral 50", () => {
    const flat = Array.from({ length: 4 }, () => ({ high: 10, low: 10, close: 10 }));
    expect(stochasticOscillator(flat, { period: 2, smoothK: 1, smoothD: 1 }).rawK).toEqual([\n      null,\n      50,\n      50,\n      50,\n    ]);
  });
  it("does not use future candles", () => {
    const prefix = stochasticOscillator(candles.slice(0, 4), { period: 3, smoothK: 1, smoothD: 1 });
    const extended = stochasticOscillator([...candles.slice(0, 4), { high: 100, low: 1, close: 50 }], {\n      period: 3,\n      smoothK: 1,\n      smoothD: 1,\n    });
    expect(extended.rawK.slice(0, 4)).toEqual(prefix.rawK);
    expect(extended.k.slice(0, 4)).toEqual(prefix.k);
    expect(extended.d.slice(0, 4)).toEqual(prefix.d);
  });
  it("rejects accessor-backed candles and options without invoking getters", () => {
    let getterCalled = false;
    const candle = { high: 10, low: 8 };
    Object.defineProperty(candle, "close", {\n      enumerable: true,\n      get() {\n        getterCalled = true;\n        return 9;\n      },\n    });
    expect(() => stochasticOscillator([candle], { period: 1, smoothK: 1, smoothD: 1 })).toThrow(/accessor/);
    const options = {};
    Object.defineProperty(options, "period", {\n      enumerable: true,\n      get() {\n        getterCalled = true;\n        return 1;\n      },\n    });
    expect(() => stochasticOscillator(candles, options)).toThrow(/accessor/);
    expect(getterCalled).toBe(false);
  });
  it("rejects malformed, sparse, inconsistent and insufficient candle series", () => {
    expect(() => stochasticOscillator([], { period: 1 })).toThrow(/non-empty/);
    expect(() => stochasticOscillator(Array(2), { period: 1 })).toThrow(/sparse/);
    expect(() =>\n      stochasticOscillator([{ high: 8, low: 9, close: 8 }], { period: 1, smoothK: 1, smoothD: 1 }),\n    ).toThrow(/inconsistent/);
    expect(() => stochasticOscillator(candles, { period: 8 })).toThrow(/cannot exceed/);
    expect(() => stochasticOscillator(candles, { period: 3, smoothK: 3, smoothD: 4 })).toThrow(/smoothD/);
    expect(() => stochasticOscillator(candles, { period: 2, unknown: true })).toThrow(/unsupported/);
  });
});
