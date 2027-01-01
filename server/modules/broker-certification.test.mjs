import { describe, expect, it, vi } from "vitest";
import { certifyBrokerSandbox } from "./broker-certification.mjs";

function adapter(overrides = {}) {
  const orders = new Map();
  return {
    describe: vi.fn(async () => ({
      providerId: "vt-connect",
      environment: "sandbox",
      accountId: "sandbox-account-1",
      credentialScopes: ["read:account", "sandbox:order"],
    })),
    getBalance: vi.fn(async ({ accountId }) => ({
      accountId,
      currency: "USD",
      available: "100000.00",
    })),
    getOrder: vi.fn(async ({ orderId, clientOrderId }) => {
      if (orderId) return [...orders.values()].find((item) => item.orderId === orderId) ?? null;
      return orders.get(clientOrderId) ?? null;
    }),
    placeOrder: vi.fn(async (payload) => {
      if (orders.has(payload.clientOrderId)) return orders.get(payload.clientOrderId);
      const order = { orderId: "sandbox-order-1", clientOrderId: payload.clientOrderId, status: "open" };
      orders.set(payload.clientOrderId, order);
      return order;
    }),
    cancelOrder: vi.fn(async ({ orderId, clientOrderId }) => {
      const current = orders.get(clientOrderId);
      if (!current || current.orderId !== orderId) return null;
      current.status = "cancelled";
      return current;
    }),
    reconcile: vi.fn(async ({ accountId }) => ({
      accountId,
      orders: [...orders.values()],
      fills: [],
      positions: [],
    })),
    ...overrides,
  };
}

describe("broker sandbox certification", () => {
  it("verifies scoped sandbox account, idempotency, cancellation and reconciliation", async () => {
    const provider = adapter();
    const result = await certifyBrokerSandbox({
      adapter: provider,
      expectedProviderId: "vt-connect",
      expectedAccountId: "sandbox-account-1",
      instrument: "EURUSD",
      quantity: "0.001",
      limitPrice: "0.50000",
      now: () => Date.parse("2026-12-31T12:00:00.000Z"),
    });
    expect(result.passed).toBe(true);
    expect(result.liveExecutionEnabled).toBe(false);
    expect(result.checks).toEqual([
      "sandbox_environment_and_credential_scopes",
      "account_read",
      "sandbox_order_idempotency",
      "order_readback",
      "sandbox_cancel_and_readback",
      "sandbox_reconciliation",
    ]);
    expect(provider.placeOrder).toHaveBeenCalledTimes(2);
  });

  it("refuses a live environment or credential scope before placing any order", async () => {
    const provider = adapter({
      describe: vi.fn(async () => ({
        providerId: "vt-connect",
        environment: "live",
        accountId: "sandbox-account-1",
        credentialScopes: ["read:account", "sandbox:order"],
      })),
    });
    const result = await certifyBrokerSandbox({
      adapter: provider,
      expectedProviderId: "vt-connect",
      expectedAccountId: "sandbox-account-1",
      instrument: "EURUSD",
      quantity: "0.001",
      limitPrice: "0.5",
    });
    expect(result.passed).toBe(false);
    expect(result.reasons).toContain("broker_sandbox_description_invalid");
    expect(provider.placeOrder).not.toHaveBeenCalled();
  });

  it("rejects account mismatches and adapters without a complete contract", async () => {
    const provider = adapter();
    const mismatch = await certifyBrokerSandbox({
      adapter: provider,
      expectedProviderId: "vt-connect",
      expectedAccountId: "different-account",
      instrument: "EURUSD",
      quantity: "0.001",
      limitPrice: "0.5",
    });
    expect(mismatch.passed).toBe(false);
    expect(mismatch.reasons).toContain("broker_account_scope_mismatch");
    const incomplete = await certifyBrokerSandbox({
      adapter: { describe() {} },
      expectedProviderId: "vt-connect",
      expectedAccountId: "sandbox-account-1",
      instrument: "EURUSD",
      quantity: "0.001",
      limitPrice: "0.5",
    });
    expect(incomplete.reasons).toContain("broker_adapter_contract_incomplete");
  });

  it("fails certification when provider idempotency or reconciliation is broken", async () => {
    let providerOrderCount = 0;
    const provider = adapter({
      placeOrder: vi.fn(async (payload) => ({
        orderId: providerOrderCount++ === 0 ? "order-a" : "order-b",
        clientOrderId: payload.clientOrderId,
        status: "open",
      })),
    });
    const result = await certifyBrokerSandbox({
      adapter: provider,
      expectedProviderId: "vt-connect",
      expectedAccountId: "sandbox-account-1",
      instrument: "EURUSD",
      quantity: "0.001",
      limitPrice: "0.5",
    });
    expect(result.passed).toBe(false);
    expect(result.reasons).toContain("broker_client_order_id_not_idempotent");
  });
});
