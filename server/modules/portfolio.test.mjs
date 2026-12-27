import { describe, expect, it } from "vitest";
import { attributePerformance, describeExposure, valuePortfolio } from "./portfolio.mjs";

const positions = [
  { instrument: "AAPL", quantity: 100, averageCostMinor: 1_000 },
  { instrument: "MSFT", quantity: -50, averageCostMinor: 2_000 },
];
const pricesMinor = { AAPL: 1_200, MSFT: 1_800 };

describe("OQ-17 portfolio management", () => {
  it("values long and short positions exactly, including cash", () => {
    expect(valuePortfolio({ positions, pricesMinor, cashMinor: 500_000 })).toEqual({
      marketValueMinor: 30_000,
      costBasisMinor: 0,
      unrealizedPnlMinor: 30_000,
      equityMinor: 530_000,
    });
  });

  it("separates long, short, gross and net exposure with weights", () => {
    const exposure = describeExposure({ positions, pricesMinor });
    expect(exposure.longMinor).toBe(120_000);
    expect(exposure.shortMinor).toBe(90_000);
    expect(exposure.grossMinor).toBe(210_000);
    expect(exposure.netMinor).toBe(30_000);
    expect(exposure.weights.map((weight) => weight.instrument)).toEqual(["AAPL", "MSFT"]);
    expect(exposure.weights[0].weightBps + exposure.weights[1].weightBps).toBe(10_000);
  });

  it("attributes the change in market value per instrument", () => {
    const attribution = attributePerformance({
      positions,
      pricesMinor,
      previousPricesMinor: { AAPL: 1_100, MSFT: 1_700 },
    });
    expect(attribution.totalDeltaMinor).toBe(5_000);
    expect(attribution.contributions).toEqual([
      { instrument: "AAPL", deltaMinor: 10_000 },
      { instrument: "MSFT", deltaMinor: -5_000 },
    ]);
  });

  it("refuses missing prices, duplicate positions and zero quantity", () => {
    expect(() => valuePortfolio({ positions, pricesMinor: { AAPL: 1_200 } })).toThrow(
      /price is required for MSFT/,
    );
    expect(() => valuePortfolio({ positions: [positions[0], positions[0]], pricesMinor })).toThrow(
      /Duplicate position/,
    );
    expect(() => valuePortfolio({ positions: [], pricesMinor })).toThrow(/At least one position/);
    expect(() =>
      valuePortfolio({ positions: [{ instrument: "AAPL", quantity: 0, averageCostMinor: 1 }], pricesMinor }),
    ).toThrow(/non-zero integer/);
  });
  it("rejects accessor-backed and sparse portfolio inputs without executing getters", () => {
    let called = false;
    const unsafePosition = { instrument: "AAPL", quantity: 1, averageCostMinor: 1 };
    Object.defineProperty(unsafePosition, "quantity", {
      enumerable: true,
      get() {
        called = true;
        throw new Error("quantity getter executed");
      },
    });
    expect(() => valuePortfolio({ positions: [unsafePosition], pricesMinor })).toThrow(/accessors/);
    expect(called).toBe(false);

    const sparse = new Array(2);
    sparse[0] = positions[0];
    expect(() => valuePortfolio({ positions: sparse, pricesMinor })).toThrow(/dense data array/);

    const unsafePrices = {};
    Object.defineProperty(unsafePrices, "AAPL", {
      enumerable: true,
      get() {
        called = true;
        throw new Error("price getter executed");
      },
    });
    expect(() => valuePortfolio({ positions: [positions[0]], pricesMinor: unsafePrices })).toThrow(
      /accessors/,
    );
    expect(called).toBe(false);
  });

  it("rejects unsafe integer overflow in valuation, exposure and attribution", () => {
    const oversized = [{ instrument: "AAPL", quantity: Number.MAX_SAFE_INTEGER, averageCostMinor: 1 }];
    expect(() => valuePortfolio({ positions: oversized, pricesMinor: { AAPL: 2 } })).toThrow(
      /safe integer range/,
    );
    expect(() => describeExposure({ positions: oversized, pricesMinor: { AAPL: 2 } })).toThrow(
      /safe integer range/,
    );
    expect(() =>
      attributePerformance({
        positions: oversized,
        pricesMinor: { AAPL: 3 },
        previousPricesMinor: { AAPL: 1 },
      }),
    ).toThrow(/safe integer range/);
  });

  it("rejects unsafe aggregate exposure and equity totals", () => {
    const longAndShort = [
      { instrument: "AAPL", quantity: Number.MAX_SAFE_INTEGER, averageCostMinor: 0 },
      { instrument: "MSFT", quantity: -1, averageCostMinor: 0 },
    ];
    expect(() => describeExposure({ positions: longAndShort, pricesMinor: { AAPL: 1, MSFT: 1 } })).toThrow(
      /safe integer range/,
    );
    expect(() =>
      valuePortfolio({
        positions: [{ instrument: "AAPL", quantity: 1, averageCostMinor: 0 }],
        pricesMinor: { AAPL: 1 },
        cashMinor: Number.MAX_SAFE_INTEGER,
      }),
    ).toThrow(/safe integer range/);
  });
});

import { calculatePortfolioConcentration } from "./portfolio.mjs";

describe("OQ-17 portfolio concentration", () => {
  it("reports bounded HHI and largest position concentration", () => {
    const result = calculatePortfolioConcentration({ positions, pricesMinor });
    expect(result.positionCount).toBe(2);
    expect(result.grossExposureMinor).toBe(210_000);
    expect(result.largestPositionBps).toBe(5_714);
    expect(result.hhi).toBeGreaterThan(0.5);
    expect(result.hhi).toBeLessThanOrEqual(1);
  });

  it("rejects missing prices rather than hiding unpriced exposure", () => {
    expect(() => calculatePortfolioConcentration({ positions, pricesMinor: { AAPL: 1_200 } })).toThrow(
      /price is required/,
    );
  });

  it("rejects accessor-backed and unsupported top-level options before reading them", () => {
    let getterCalled = false;
    const unsafe = { pricesMinor, cashMinor: 0 };
    Object.defineProperty(unsafe, "positions", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted portfolio options getter executed");
      },
    });
    expect(() => valuePortfolio(unsafe)).toThrow(/own data properties/);
    expect(() => describeExposure(unsafe)).toThrow(/own data properties/);
    expect(() => attributePerformance({ ...unsafe, previousPricesMinor: pricesMinor })).toThrow(
      /own data properties/,
    );
    expect(() => calculatePortfolioConcentration(unsafe)).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);

    expect(() => valuePortfolio({ positions, pricesMinor, bypassValuation: true })).toThrow(
      /unsupported fields/,
    );
    expect(() => describeExposure({ positions, pricesMinor, bypassExposure: true })).toThrow(
      /unsupported fields/,
    );
    expect(() =>
      attributePerformance({ positions, pricesMinor, previousPricesMinor: pricesMinor, bypassAttribution: true }),
    ).toThrow(/unsupported fields/);
    expect(() => calculatePortfolioConcentration({ positions, pricesMinor, bypassConcentration: true })).toThrow(
      /unsupported fields/,
    );
  });

  it("validates the current price table before exposure and attribution reads", () => {
    let getterCalled = false;
    const unsafePrices = {};
    Object.defineProperty(unsafePrices, "AAPL", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("price getter executed");
      },
    });
    expect(() => describeExposure({ positions: [positions[0]], pricesMinor: unsafePrices })).toThrow(
      /accessors/,
    );
    expect(() =>
      attributePerformance({
        positions: [positions[0]],
        pricesMinor: unsafePrices,
        previousPricesMinor: { AAPL: 1_000 },
      }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

});
