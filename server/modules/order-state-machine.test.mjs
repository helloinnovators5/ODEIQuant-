import { describe, expect, it, vi } from "vitest";
import {
  createSimulatedOrder,
  isTerminalOrderStatus,
  transitionSimulatedOrder,
} from "./order-state-machine.mjs";

const input = {
  orderId: "00000000-0000-4000-8000-000000000201",
  tenantId: "00000000-0000-4000-8000-000000000202",
  workspaceId: "00000000-0000-4000-8000-000000000203",
  side: "buy",
  instrumentId: "SOL-USD",
  orderType: "limit",
  quantity: "2.5",
};

describe("OQ-15 simulation-only order state machine", () => {
  it("creates tenant-scoped synthetic orders in draft state", () => {
    const order = createSimulatedOrder(input);
    expect(order).toMatchObject({
      synthetic: true,
      executionMode: "simulation",
      status: "draft",
      version: 1,
    });
    expect(Object.isFrozen(order)).toBe(true);
  });

  it("rejects live mode, invalid identity and non-positive quantity", () => {
    expect(() => createSimulatedOrder({ ...input, executionMode: "live" })).toThrow(/invalid/);
    expect(() => createSimulatedOrder({ ...input, orderId: "not-a-uuid" })).toThrow();
    expect(() => createSimulatedOrder({ ...input, quantity: "0" })).toThrow();
  });

  it("requires independent risk authorization before approval and submission", async () => {
    const draft = createSimulatedOrder(input);
    const pending = await transitionSimulatedOrder({ order: draft, nextStatus: "pending_risk" });
    await expect(transitionSimulatedOrder({ order: pending, nextStatus: "risk_approved" })).rejects.toThrow(
      /authorization is required/,
    );
    const denied = vi.fn(async () => ({ allowed: false, policyVersion: "risk-v1" }));
    await expect(
      transitionSimulatedOrder({
        order: pending,
        nextStatus: "risk_approved",
        authorizeRisk: denied,
      }),
    ).rejects.toThrow(/denied/);
    const allow = vi.fn(async () => ({ allowed: true, policyVersion: "risk-v1" }));
    const approved = await transitionSimulatedOrder({
      order: pending,
      nextStatus: "risk_approved",
      authorizeRisk: allow,
    });
    expect(approved.status).toBe("risk_approved");
    const submitted = await transitionSimulatedOrder({
      order: approved,
      nextStatus: "submitted",
      authorizeRisk: allow,
    });
    expect(submitted.status).toBe("submitted");
    expect(submitted.riskPolicyVersion).toBe("risk-v1");
    expect(allow).toHaveBeenCalledTimes(2);
  });

  it("requires a simulation adapter for fills and rejects illegal terminal transitions", async () => {
    const draft = createSimulatedOrder(input);
    const pending = await transitionSimulatedOrder({ order: draft, nextStatus: "pending_risk" });
    const authorizeRisk = async () => ({ allowed: true, policyVersion: "risk-v1" });
    const approved = await transitionSimulatedOrder({
      order: pending,
      nextStatus: "risk_approved",
      authorizeRisk,
    });
    const submitted = await transitionSimulatedOrder({
      order: approved,
      nextStatus: "submitted",
      authorizeRisk,
    });
    await expect(transitionSimulatedOrder({ order: submitted, nextStatus: "filled" })).rejects.toThrow(
      /simulation outcome adapter/,
    );
    const filled = await transitionSimulatedOrder({
      order: submitted,
      nextStatus: "filled",
      simulateOutcome: async () => ({ accepted: true }),
    });
    expect(filled.status).toBe("filled");
    expect(isTerminalOrderStatus(filled.status)).toBe(true);
    await expect(transitionSimulatedOrder({ order: filled, nextStatus: "cancelled" })).rejects.toThrow(
      /not permitted/,
    );
  });

  it("does not accept forged non-synthetic or cross-tenant malformed aggregates", async () => {
    const draft = createSimulatedOrder(input);
    await expect(
      transitionSimulatedOrder({
        order: { ...draft, synthetic: false },
        nextStatus: "pending_risk",
      }),
    ).rejects.toThrow(/simulation-only/);
  });

  it("rejects accessor-backed and inherited order inputs without executing getters", async () => {
    const getter = vi.fn(() => "buy");
    const unsafe = { ...input };
    Object.defineProperty(unsafe, "side", { enumerable: true, get: getter });
    expect(() => createSimulatedOrder(unsafe)).toThrow(/own data properties/);
    expect(getter).not.toHaveBeenCalled();

    const inherited = Object.create({ side: "buy" });
    Object.assign(inherited, {
      orderId: input.orderId,
      tenantId: input.tenantId,
      workspaceId: input.workspaceId,
      instrumentId: input.instrumentId,
      orderType: input.orderType,
      quantity: input.quantity,
    });
    expect(() => createSimulatedOrder(inherited)).toThrow(/plain data record/);
  });

  it("rejects symbols and unsupported fields on order and transition records", async () => {
    const withSymbol = { ...input, [Symbol("unexpected")]: true };
    expect(() => createSimulatedOrder(withSymbol)).toThrow(/own data properties/);
    expect(() => createSimulatedOrder({ ...input, providerToken: "secret" })).toThrow(
      /supported own data properties/,
    );
    const draft = createSimulatedOrder(input);
    await expect(
      transitionSimulatedOrder({ order: draft, nextStatus: "pending_risk", ignored: true }),
    ).rejects.toThrow(/supported own data properties/);
  });

  it("rejects accessor-backed risk and simulator results without executing getters", async () => {
    const draft = createSimulatedOrder(input);
    const pending = await transitionSimulatedOrder({ order: draft, nextStatus: "pending_risk" });
    const getter = vi.fn(() => true);
    const riskDecision = {};
    Object.defineProperty(riskDecision, "allowed", { enumerable: true, get: getter });
    await expect(
      transitionSimulatedOrder({
        order: pending,
        nextStatus: "risk_approved",
        authorizeRisk: async () => riskDecision,
      }),
    ).rejects.toThrow(/own data properties/);
    expect(getter).not.toHaveBeenCalled();

    const submitted = await transitionSimulatedOrder({
      order: await transitionSimulatedOrder({
        order: pending,
        nextStatus: "risk_approved",
        authorizeRisk: async () => ({ allowed: true, policyVersion: "risk-v1" }),
      }),
      nextStatus: "submitted",
      authorizeRisk: async () => ({ allowed: true, policyVersion: "risk-v1" }),
    });
    const outcomeGetter = vi.fn(() => true);
    const outcome = {};
    Object.defineProperty(outcome, "accepted", { enumerable: true, get: outcomeGetter });
    await expect(
      transitionSimulatedOrder({
        order: submitted,
        nextStatus: "filled",
        simulateOutcome: async () => outcome,
      }),
    ).rejects.toThrow(/own data properties/);
    expect(outcomeGetter).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed persisted order aggregates without executing getters", async () => {
    const draft = createSimulatedOrder(input);
    const getter = vi.fn(() => "draft");
    const unsafe = { ...draft };
    Object.defineProperty(unsafe, "status", { enumerable: true, get: getter });
    await expect(
      transitionSimulatedOrder({ order: unsafe, nextStatus: "pending_risk" }),
    ).rejects.toThrow(/own data properties/);
    expect(getter).not.toHaveBeenCalled();
  });

});
