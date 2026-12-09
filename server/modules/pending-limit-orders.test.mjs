import { describe, expect, it } from "vitest";
import {
  advancePendingLimitOrder,
  cancelPendingLimitOrder,
  createPendingLimitOrder,
  isPendingLimitOrderTerminal,
} from "./pending-limit-orders.mjs";

const ids = {
  orderId: "11111111-1111-4111-8111-111111111111",
  tenantId: "22222222-2222-4222-8222-222222222222",
  workspaceId: "33333333-3333-4333-8333-333333333333",
};
const candle = (low, high = 120) => ({ open: 110, high, low, close: 115 });
function order(overrides = {}) {
  return createPendingLimitOrder({
    ...ids,
    instrument: "BTC-USD",
    side: "buy",
    quantity: 10,
    limitPriceMinor: 100,
    submittedAtBar: 5,
    expiryBars: 3,
    availableCashMinor: 2_000,
    ...overrides,
  });
}

describe("OQ-14/OQ-15 pending limit order simulation", () => {
  it("reserves buy cash and never fills on the submission bar", () => {
    const created = order();
    expect(created.reservedCashMinor).toBe(1_000);
    expect(() =>
      advancePendingLimitOrder({ order: created, candle: candle(90), barIndex: 5, maxFillQuantity: 10 }),
    ).toThrow();
  });
  it("fills at the limit on touch and records deterministic fill details", () => {
    const next = advancePendingLimitOrder({
      order: order(),
      candle: candle(99),
      barIndex: 6,
      maxFillQuantity: 10,
    });
    expect(next.status).toBe("filled");
    expect(next.fillEvents).toEqual([{ barIndex: 6, quantity: 10, priceMinor: 100, notionalMinor: 1_000 }]);
    expect(next.reservedCashMinor).toBe(0);
    expect(isPendingLimitOrderTerminal(next)).toBe(true);
  });
  it("supports partial fills and reduces the remaining cash reservation", () => {
    const partial = advancePendingLimitOrder({
      order: order(),
      candle: candle(95),
      barIndex: 6,
      maxFillQuantity: 4,
    });
    expect(partial.status).toBe("partially_filled");
    expect(partial.filledQuantity).toBe(4);
    expect(partial.remainingQuantity).toBe(6);
    expect(partial.reservedCashMinor).toBe(600);
    const filled = advancePendingLimitOrder({
      order: partial,
      candle: candle(95),
      barIndex: 7,
      maxFillQuantity: 6,
    });
    expect(filled.status).toBe("filled");
  });
  it("expires after the last eligible subsequent bar and releases reservation", () => {
    let current = order();
    for (const barIndex of [6, 7, 8])
      current = advancePendingLimitOrder({
        order: current,
        candle: candle(105),
        barIndex,
        maxFillQuantity: 10,
      });
    expect(current.status).toBe("pending");
    const expired = advancePendingLimitOrder({
      order: current,
      candle: candle(105),
      barIndex: 9,
      maxFillQuantity: 10,
    });
    expect(expired.status).toBe("expired");
    expect(expired.reservedCashMinor).toBe(0);
  });
  it("cancels and releases reserved cash", () => {
    const cancelled = cancelPendingLimitOrder(order());
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.reservedCashMinor).toBe(0);
  });
  it("rejects duplicate/out-of-order bars, invalid candles, unsafe terms and insufficient cash", () => {
    const created = order();
    const once = advancePendingLimitOrder({
      order: created,
      candle: candle(105),
      barIndex: 6,
      maxFillQuantity: 10,
    });
    expect(() =>
      advancePendingLimitOrder({ order: once, candle: candle(105), barIndex: 6, maxFillQuantity: 10 }),
    ).toThrow(/strictly increasing/);
    expect(() =>
      advancePendingLimitOrder({
        order: created,
        candle: { open: 110, high: 100, low: 105, close: 115 },
        barIndex: 6,
        maxFillQuantity: 10,
      }),
    ).toThrow(/inconsistent/);
    expect(() => order({ availableCashMinor: 999 })).toThrow(/Insufficient/);
    expect(() =>
      order({
        quantity: Number.MAX_SAFE_INTEGER,
        limitPriceMinor: 2,
        availableCashMinor: Number.MAX_SAFE_INTEGER,
      }),
    ).toThrow(/safe integer/);
  });
  it("rejects unsafe expiry arithmetic and tampered order aggregates", () => {
    expect(() => order({ submittedAtBar: Number.MAX_SAFE_INTEGER, expiryBars: 1 })).toThrow(/expiry bar/);
    const created = order();
    expect(() =>
      advancePendingLimitOrder({
        order: { ...created, tenantId: "invalid" },
        candle: candle(95),
        barIndex: 6,
        maxFillQuantity: 1,
      }),
    ).toThrow(/valid active/);
  });
  it("derives partial-fill capacity from subsequent-bar volume when no override is supplied", () => {
    const created = order();
    const result = advancePendingLimitOrder({
      order: created,
      candle: { ...candle(95), volume: 20 },
      barIndex: 6,
      participationRate: 0.25,
    });
    expect(result.status).toBe("partially_filled");
    expect(result.filledQuantity).toBe(5);
    expect(result.remainingQuantity).toBe(5);
    expect(result.reservedCashMinor).toBe(500);
    expect(result.fillEvents[0]).toEqual({
      barIndex: 6,
      quantity: 5,
      priceMinor: 100,
      notionalMinor: 500,
    });
  });
  it("uses high-touch semantics for sell limit orders", () => {
    const sell = order({ side: "sell", availableCashMinor: 0 });
    const result = advancePendingLimitOrder({
      order: sell,
      candle: { open: 90, high: 101, low: 80, close: 95 },
      barIndex: 6,
      maxFillQuantity: 10,
    });
    expect(result.status).toBe("filled");
    expect(result.reservedCashMinor).toBe(0);
  });
});
