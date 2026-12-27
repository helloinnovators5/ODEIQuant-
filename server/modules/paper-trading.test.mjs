import { describe, expect, it } from "vitest";
import {
  applyFill,
  assertLiveIsolation,
  createVirtualPortfolio,
  resetPortfolio,
  valueVirtualPortfolio,
} from "./paper-trading.mjs";

describe("OQ-14 paper trading", () => {
  it("applies fills immutably with exact minor-unit arithmetic", () => {
    const opening = createVirtualPortfolio({ portfolioId: "paper-1", startingCashMinor: 1_000_000 });
    const afterFirst = applyFill({
      portfolio: opening,
      fill: { instrument: "AAPL", side: "buy", quantity: 100, priceMinor: 1_000, feeMinor: 50 },
    });
    expect(afterFirst.cashMinor).toBe(899_950);
    expect(afterFirst.positions).toEqual([{ instrument: "AAPL", quantity: 100, averageCostMinor: 1_000 }]);

    const afterSecond = applyFill({
      portfolio: afterFirst,
      fill: { instrument: "AAPL", side: "buy", quantity: 100, priceMinor: 1_200 },
    });
    expect(afterSecond.cashMinor).toBe(779_950);
    expect(afterSecond.positions[0].averageCostMinor).toBe(1_100);

    const afterThird = applyFill({
      portfolio: afterSecond,
      fill: { instrument: "AAPL", side: "sell", quantity: 50, priceMinor: 1_300, feeMinor: 10 },
    });
    expect(afterThird.cashMinor).toBe(844_940);
    expect(afterThird.realizedPnlMinor).toBe(9_990);
    expect(afterThird.positions[0]).toEqual({ instrument: "AAPL", quantity: 150, averageCostMinor: 1_100 });

    expect(opening.cashMinor).toBe(1_000_000);
    expect(opening.fillCount).toBe(0);
  });

  it("refuses overselling and overspending without mutating the portfolio", () => {
    const portfolio = createVirtualPortfolio({ portfolioId: "paper-2", startingCashMinor: 10_000 });
    const oversell = applyFill({
      portfolio,
      fill: { instrument: "MSFT", side: "sell", quantity: 5, priceMinor: 500 },
    });
    expect(oversell.rejected).toEqual({
      reason: "insufficient_virtual_position",
      instrument: "MSFT",
      held: 0,
    });

    const overspend = applyFill({
      portfolio,
      fill: { instrument: "MSFT", side: "buy", quantity: 50, priceMinor: 500 },
    });
    expect(overspend.rejected.reason).toBe("insufficient_virtual_cash");
    expect(overspend.fillCount).toBe(0);
    expect(() =>
      applyFill({
        portfolio: createVirtualPortfolio({
          portfolioId: "paper-overflow",
          startingCashMinor: Number.MAX_SAFE_INTEGER,
        }),
        fill: {
          instrument: "MSFT",
          side: "buy",
          quantity: Number.MAX_SAFE_INTEGER,
          priceMinor: 2,
        },
      }),
    ).toThrow(/safe integer range/);
  });

  it("resets deterministically and values the book from a price table", () => {
    const portfolio = createVirtualPortfolio({ portfolioId: "paper-3", startingCashMinor: 1_000_000 });
    const filled = applyFill({
      portfolio,
      fill: { instrument: "AAPL", side: "buy", quantity: 100, priceMinor: 1_000 },
    });
    expect(resetPortfolio({ portfolio: filled })).toEqual(portfolio);
    expect(valueVirtualPortfolio({ portfolio: filled, pricesMinor: { AAPL: 1_400 } })).toEqual({
      marketValueMinor: 140_000,
      unrealizedPnlMinor: 40_000,
      equityMinor: 1_040_000,
    });
    expect(() => valueVirtualPortfolio({ portfolio: filled, pricesMinor: {} })).toThrow(/price for AAPL/);
  });

  it("rejects unsafe position collections and position accessors without invoking getters", () => {
    const opening = createVirtualPortfolio({ portfolioId: "paper-unsafe", startingCashMinor: 1000 });
    const sparse = [];
    sparse.length = 1;
    expect(() =>
      applyFill({
        portfolio: { ...opening, positions: sparse },
        fill: { instrument: "AAPL", side: "buy", quantity: 1, priceMinor: 1 },
      }),
    ).toThrow(/dense/);
    let getterCalled = false;
    const accessorPosition = {};
    Object.defineProperties(accessorPosition, {
      instrument: {
        enumerable: true,
        get() {
          getterCalled = true;
          return "AAPL";
        },
      },
      quantity: { enumerable: true, value: 1 },
      averageCostMinor: { enumerable: true, value: 1 },
    });
    expect(() =>
      applyFill({
        portfolio: { ...opening, positions: [accessorPosition] },
        fill: { instrument: "AAPL", side: "buy", quantity: 1, priceMinor: 1 },
      }),
    ).toThrow(/contain only/);
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed valuation prices without invoking getters", () => {
    const portfolio = createVirtualPortfolio({ portfolioId: "paper-price", startingCashMinor: 1000 });
    const filled = applyFill({
      portfolio,
      fill: { instrument: "AAPL", side: "buy", quantity: 1, priceMinor: 10 },
    });
    let getterCalled = false;
    const prices = {};
    Object.defineProperty(prices, "AAPL", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 20;
      },
    });
    expect(() => valueVirtualPortfolio({ portfolio: filled, pricesMinor: prices })).toThrow(
      /price for AAPL/,
    );
    expect(getterCalled).toBe(false);
  });

  it("cannot bind a live connector", () => {
    expect(assertLiveIsolation({ connector: { environment: "simulation", connectorId: "sim-1" } })).toEqual({
      isolated: true,
      connectorId: "sim-1",
    });
    expect(() => assertLiveIsolation({ connector: { environment: "live" } })).toThrow(/non-simulation/);
    expect(() =>
      applyFill({ portfolio: {}, fill: { instrument: "AAPL", side: "buy", quantity: 1, priceMinor: 1 } }),
    ).toThrow(/virtual portfolio/);
  });
});
