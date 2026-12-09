import { describe, expect, it } from "vitest";
import {
  buildGridDcaPlan,
  calculateMarketMakingQuotes,
  rankMomentumUniverse,
} from "./advanced-strategy-templates.mjs";
describe("OQ-10/OQ-11 advanced native strategy templates", () => {
  it("creates non-crossing inventory-aware maker quotes and stops quoting at inventory limits", () => {
    const quote = calculateMarketMakingQuotes({
      bestBidMinor: 9_990,
      bestAskMinor: 10_010,
      inventoryUnits: 0,
      maxInventoryUnits: 100,
      baseOrderUnits: 10,
    });
    expect(quote.status).toBe("quotes_ready");
    expect(quote.bid.priceMinor).toBeLessThan(quote.ask.priceMinor);
    expect(quote.bid.postOnly).toBe(true);
    const full = calculateMarketMakingQuotes({
      bestBidMinor: 9_990,
      bestAskMinor: 10_010,
      inventoryUnits: 100,
      maxInventoryUnits: 100,
      baseOrderUnits: 10,
    });
    expect(full.bid).toBeNull();
    expect(full.ask.quantity).toBe(10);
    expect(quote.executionAuthorized).toBe(false);
  });
  it("rejects crossed books and unsafe maker parameters", () => {
    expect(() =>
      calculateMarketMakingQuotes({
        bestBidMinor: 10,
        bestAskMinor: 10,
        inventoryUnits: 0,
        maxInventoryUnits: 10,
        baseOrderUnits: 1,
      }),
    ).toThrow(/greater than/);
    expect(() =>
      calculateMarketMakingQuotes({
        bestBidMinor: 10,
        bestAskMinor: 11,
        inventoryUnits: 11,
        maxInventoryUnits: 10,
        baseOrderUnits: 1,
      }),
    ).toThrow(/bounds/);
  });
  it("builds a bounded DCA buy ladder with a protective stop below every level", () => {
    const plan = buildGridDcaPlan({
      midPriceMinor: 10_000,
      totalBudgetMinor: 1_000_000,
      levels: 5,
      spacingBps: 100,
      stopPriceMinor: 9_000,
    });
    expect(plan.orders).toHaveLength(5);
    expect(plan.reservedBudgetMinor).toBeLessThanOrEqual(plan.totalBudgetMinor);
    expect(plan.orders.every((order) => order.priceMinor > plan.stopPriceMinor)).toBe(true);
    expect(plan.status).toBe("paper_intents_only");
    expect(plan.executionAuthorized).toBe(false);
  });
  it("rejects DCA grids with insufficient capital or unsafe stop placement", () => {
    expect(() =>
      buildGridDcaPlan({ midPriceMinor: 10_000, totalBudgetMinor: 10, levels: 5, stopPriceMinor: 1 }),
    ).toThrow(/fund one whole unit/);
    expect(() =>
      buildGridDcaPlan({
        midPriceMinor: 10_000,
        totalBudgetMinor: 1_000_000,
        levels: 5,
        stopPriceMinor: 9_500,
      }),
    ).toThrow(/below every grid/);
  });
  it("ranks synchronised momentum by volatility-adjusted score and caps selected positions", () => {
    const universe = [
      {
        instrument: "AAA",
        asOf: "2026-12-09T00:00:00Z",
        closes: Array.from({ length: 21 }, (_, i) => 100 + i * 2),
      },
      {
        instrument: "BBB",
        asOf: "2026-12-09T00:00:00Z",
        closes: Array.from({ length: 21 }, (_, i) => 100 + i),
      },
      {
        instrument: "CCC",
        asOf: "2026-12-09T00:00:00Z",
        closes: Array.from({ length: 21 }, (_, i) => 120 - i),
      },
    ];
    const result = rankMomentumUniverse({ universe, maxPositions: 2 });
    expect(new Set(result.selected.map((item) => item.instrument))).toEqual(new Set(["AAA", "BBB"]));
    expect(result.selected[0].score).toBeGreaterThanOrEqual(result.selected[1].score);
    expect(result.selected).toHaveLength(2);
    expect(result.executionAuthorized).toBe(false);
  });
  it("rejects asynchronous or mismatched market snapshots", () => {
    const universe = [
      { instrument: "AAA", asOf: "2026-12-09T00:00:00Z", closes: [100, 101, 102, 103, 104, 105] },
      { instrument: "BBB", asOf: "2026-12-08T00:00:00Z", closes: [100, 101, 102, 103, 104, 105] },
    ];
    expect(() => rankMomentumUniverse({ universe, lookbackBars: 5 })).toThrow(/same as-of/);
  });
});
