import { describe, expect, it } from "vitest";
import {
  BILLING_AUDIT_EVENTS,
  advanceSubscription,
  listSubscriptionStates,
  prorateMinor,
  reconcileInvoice,
} from "./billing.mjs";

describe("OQ-23 subscription and billing", () => {
  it("follows the subscription lifecycle and gates cancellation on an attributed approval", () => {
    expect(advanceSubscription({ subscription: { state: "trialing" }, event: "active" })).toEqual({
      allowed: true,
      from: "trialing",
      to: "active",
      reasons: [],
    });
    expect(advanceSubscription({ subscription: { state: "active" }, event: "suspended" }).reasons).toEqual([
      "illegal_transition",
    ]);
    expect(advanceSubscription({ subscription: { state: "active" }, event: "cancelled" }).reasons).toEqual([
      "billing_approval_missing",
    ]);
    expect(
      advanceSubscription({
        subscription: { state: "active" },
        event: "cancelled",
        approval: { scope: "billing:approve", expiresAtMs: 5_000 },
        nowMs: 1_000,
      }).reasons,
    ).toEqual(["billing_approver_missing"]);
    expect(
      advanceSubscription({
        subscription: { state: "active" },
        event: "cancelled",
        approval: { scope: "billing:approve", expiresAtMs: 5_000, approvedBy: "admin-1" },
        nowMs: 1_000,
      }).allowed,
    ).toBe(true);
    expect(listSubscriptionStates()).toHaveLength(5);
  });

  it("prorates in integer minor units and reports the rounding", () => {
    expect(
      prorateMinor({ priceMinor: 100_000, periodStartMs: 0, periodEndMs: 1_000, changeAtMs: 500 }),
    ).toEqual({ amountMinor: 50_000, remainingMs: 500, totalMs: 1_000, roundingMinor: 0 });
    const thirds = prorateMinor({ priceMinor: 100, periodStartMs: 0, periodEndMs: 3, changeAtMs: 1 });
    expect(thirds.amountMinor).toBe(67);
    expect(thirds.roundingMinor).toBeCloseTo(1 / 3, 12);
    expect(
      prorateMinor({ priceMinor: 100_000, periodStartMs: 0, periodEndMs: 1_000, changeAtMs: 5_000 })
        .amountMinor,
    ).toBe(0);
  });

  it("reconciles an invoice from its lines and tax rate", () => {
    const reconciled = reconcileInvoice({
      lineItems: [
        { description: "Quant Pro plan", amountMinor: 100_000 },
        { description: "Seat add-on", amountMinor: 20_000 },
      ],
      taxBps: 1_800,
      invoiceTotalMinor: 141_600,
    });
    expect(reconciled).toEqual({
      reconciled: true,
      subtotalMinor: 120_000,
      taxMinor: 21_600,
      expectedTotalMinor: 141_600,
      differenceMinor: 0,
    });
    expect(
      reconcileInvoice({
        lineItems: [{ description: "Plan", amountMinor: 100_000 }],
        invoiceTotalMinor: 100_001,
      }).differenceMinor,
    ).toBe(1);
  });

  it("validates money inputs and publishes the billing audit events", () => {
    expect(() => prorateMinor({ priceMinor: 100, periodStartMs: 5, periodEndMs: 5, changeAtMs: 5 })).toThrow(
      /later than/,
    );
    expect(() => reconcileInvoice({ lineItems: [], invoiceTotalMinor: 0 })).toThrow(/line item/);
    expect(() =>
      reconcileInvoice({ lineItems: [{ description: "x", amountMinor: 1.5 }], invoiceTotalMinor: 1 }),
    ).toThrow(/integer/);
    expect(BILLING_AUDIT_EVENTS).toContain("subscription.cancelled");
  });
});

describe("OQ-23 exact billing arithmetic", () => {
  it("prorates large minor-unit values without floating-point multiplication", () => {
    const result = prorateMinor({
      priceMinor: Number.MAX_SAFE_INTEGER,
      periodStartMs: 0,
      periodEndMs: 3,
      changeAtMs: 1,
    });
    expect(result.amountMinor).toBe(6_004_799_503_160_661);
  });

  it("rejects invoice subtotal overflow instead of returning imprecise money", () => {
    expect(() =>
      reconcileInvoice({
        lineItems: [
          { description: "large", amountMinor: Number.MAX_SAFE_INTEGER },
          { description: "overflow", amountMinor: 1 },
        ],
        invoiceTotalMinor: Number.MAX_SAFE_INTEGER,
      }),
    ).toThrow(/safe integer range/);
  });
});


describe("OQ-23 billing input trust boundaries", () => {
  it("rejects accessor-backed options and subscription state without invoking getters", () => {
    let invoked = false;
    const options = {};
    Object.defineProperty(options, "event", {
      enumerable: true,
      get() {
        invoked = true;
        throw new Error("must not execute");
      },
    });
    expect(() => advanceSubscription(options)).toThrow(/accessor/);

    const subscription = {};
    Object.defineProperty(subscription, "state", {
      enumerable: true,
      get() {
        invoked = true;
        throw new Error("must not execute");
      },
    });
    expect(() => advanceSubscription({ subscription, event: "active" })).toThrow(/accessor/);
    expect(invoked).toBe(false);
  });

  it("rejects inherited subscription state and unsupported approval fields", () => {
    expect(() =>
      advanceSubscription({
        subscription: Object.create({ state: "active" }),
        event: "cancelled",
      }),
    ).toThrow(/plain data record/);
    expect(() =>
      advanceSubscription({
        subscription: { state: "active" },
        event: "cancelled",
        approval: { scope: "billing:approve", expiresAtMs: 10_000, approvedBy: "admin", adminOverride: true },
      }),
    ).toThrow(/unsupported field/);
  });

  it("rejects sparse, accessor-backed and unsupported invoice line records", () => {
    const sparse = [];
    sparse.length = 1;
    expect(() => reconcileInvoice({ lineItems: sparse, invoiceTotalMinor: 0 })).toThrow(/dense/);

    let invoked = false;
    const line = { amountMinor: 100 };
    Object.defineProperty(line, "description", {
      enumerable: true,
      get() {
        invoked = true;
        throw new Error("must not execute");
      },
    });
    expect(() => reconcileInvoice({ lineItems: [line], invoiceTotalMinor: 100 })).toThrow(/accessor/);
    expect(invoked).toBe(false);

    expect(() =>
      reconcileInvoice({
        lineItems: [{ description: "Plan", amountMinor: 100, currency: "USD" }],
        invoiceTotalMinor: 100,
      }),
    ).toThrow(/unsupported field/);
  });

  it("rejects accessor-backed proration inputs and invalid timestamps", () => {
    const options = { priceMinor: 100, periodStartMs: 0, periodEndMs: 1000 };
    Object.defineProperty(options, "changeAtMs", {
      enumerable: true,
      get() {
        throw new Error("must not execute");
      },
    });
    expect(() => prorateMinor(options)).toThrow(/accessor/);
    expect(() =>
      advanceSubscription({ subscription: { state: "active" }, event: "past_due", nowMs: -1 }),
    ).toThrow(/timestamp/);
  });
});
