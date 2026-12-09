import { describe, expect, it } from "vitest";
import {
  cancelPendingLimitOrder,
  createPendingLimitOrder,
  processPendingLimitOrderBar,
} from "./pending-limit-simulator.mjs";
const input = {
  orderId: "11111111-1111-4111-8111-111111111111",
  tenantId: "22222222-2222-4222-8222-222222222222",
  workspaceId: "33333333-3333-4333-8333-333333333333",
  instrumentId: "BTC-USD",
  side: "buy",
  quantity: 10,
  limitPriceMinor: 9900,
  createdAtBarIndex: 20,
  expiryBars: 3,
};
const touched = { open: 10000, high: 10100, low: 9800, close: 9950, volume: 20 };
describe("OQ-15 pending limit paper simulator", () => {
  it("creates simulation-only orders and prevents same-bar fills", () => {
    const order = createPendingLimitOrder(input);
    expect(order).toMatchObject({
      status: "open",
      executionMode: "simulation",
      synthetic: true,
      lastProcessedBarIndex: 20,
    });
  });
  it("fills a touched limit at its limit price, capped by bar participation", () => {
    const result = processPendingLimitOrderBar({
      order: createPendingLimitOrder(input),
      barIndex: 21,
      candle: touched,
      participationRate: 0.25,
    });
    expect(result.fill).toMatchObject({ quantity: 5, priceMinor: 9900, notionalMinor: 49500 });
    expect(result.order).toMatchObject({ status: "partially_filled", filledQuantity: 5 });
  });
  it("accumulates partial fills and completes only at the full quantity", () => {
    const first = processPendingLimitOrderBar({
      order: createPendingLimitOrder(input),
      barIndex: 21,
      candle: touched,
      participationRate: 0.25,
    });
    const second = processPendingLimitOrderBar({
      order: first.order,
      barIndex: 22,
      candle: touched,
      participationRate: 0.25,
    });
    expect(second.order).toMatchObject({ status: "filled", filledQuantity: 10 });
    expect(() =>
      processPendingLimitOrderBar({ order: second.order, barIndex: 23, candle: touched }),
    ).toThrow();
  });
  it("does not fill untouched orders or bars without reported volume", () => {
    const order = createPendingLimitOrder(input);
    const untouched = { open: 10000, high: 10100, low: 9950, close: 10000, volume: 100 };
    expect(processPendingLimitOrderBar({ order, barIndex: 21, candle: untouched }).fill).toBeNull();
    expect(
      processPendingLimitOrderBar({ order, barIndex: 21, candle: { ...touched, volume: 0 } }).fill,
    ).toBeNull();
  });
  it("allows expiry bars inclusively and expires remaining quantity on the next bar", () => {
    expect(
      processPendingLimitOrderBar({ order: createPendingLimitOrder(input), barIndex: 23, candle: touched })
        .order.status,
    ).toBe("partially_filled");
    expect(
      processPendingLimitOrderBar({ order: createPendingLimitOrder(input), barIndex: 24, candle: touched }),
    ).toMatchObject({ outcome: "expired", fill: null });
  });
  it("cancels active orders while preserving prior fills", () => {
    const partial = processPendingLimitOrderBar({
      order: createPendingLimitOrder(input),
      barIndex: 21,
      candle: touched,
      participationRate: 0.25,
    });
    expect(cancelPendingLimitOrder(partial.order)).toMatchObject({ status: "cancelled", filledQuantity: 5 });
  });
  it("rejects replayed bars, invalid participation, terms and OHLC", () => {
    const order = createPendingLimitOrder(input);
    expect(() => processPendingLimitOrderBar({ order, barIndex: 20, candle: touched })).toThrow(
      /strictly later/,
    );
    expect(() =>
      processPendingLimitOrderBar({ order, barIndex: 21, candle: touched, participationRate: 2 }),
    ).toThrow(/participationRate/);
    expect(() => createPendingLimitOrder({ ...input, quantity: 0 })).toThrow();
    expect(() =>
      processPendingLimitOrderBar({ order, barIndex: 21, candle: { ...touched, low: 20000 } }),
    ).toThrow();
  });
});
