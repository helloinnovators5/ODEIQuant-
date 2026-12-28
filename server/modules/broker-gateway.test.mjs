import { describe, expect, it } from "vitest";
import {
  ADAPTER_REQUIRED_METHODS,
  describeGatewayContract,
  resolveExecutionMode,
  retrySchedule,
  validateAdapterContract,
} from "./broker-gateway.mjs";

function completeAdapter() {
  return Object.fromEntries(ADAPTER_REQUIRED_METHODS.map((method) => [method, () => undefined]));
}

describe("OQ-16 exchange and broker gateway", () => {
  it("accepts a complete adapter contract and names what is missing", () => {
    expect(validateAdapterContract(completeAdapter())).toEqual({
      valid: true,
      missing: [],
      requiredMethodCount: ADAPTER_REQUIRED_METHODS.length,
    });
    const partial = validateAdapterContract({ describe: () => undefined, getBalance: () => undefined });
    expect(partial.valid).toBe(false);
    expect(partial.missing).toContain("placeOrder");
    expect(partial.missing).toContain("reconcile");
    expect(() => validateAdapterContract(null)).toThrow(/adapter instance/);
  });

  it("never settles live funds without a valid live approval", () => {
    expect(resolveExecutionMode({ mode: "read-only" })).toEqual({
      mode: "read-only",
      allowed: true,
      settlesLiveFunds: false,
      reasons: [],
    });
    expect(resolveExecutionMode({ mode: "sandbox" }).allowed).toBe(true);
    expect(resolveExecutionMode({ mode: "live", requestedBy: "trader-1" }).reasons).toEqual([
      "live_approval_missing",
    ]);
    expect(
      resolveExecutionMode({
        mode: "live",
        approval: { scope: "live:execute", approvedBy: "risk-1", expiresAtMs: 100 },
        nowMs: 200,
        requestedBy: "trader-1",
      }).reasons,
    ).toEqual(["live_approval_expired"]);
    const approval = { scope: "live:execute", approvedBy: "risk-1", expiresAtMs: 5_000 };
    expect(
      resolveExecutionMode({
        mode: "live",
        approval,
        nowMs: 1_000,
        requestedBy: "trader-1",
      }).reasons,
    ).toEqual([
      "live_execution_disabled",
      "live_adapter_not_validated",
      "live_execution_credential_scope_missing",
    ]);
    expect(
      resolveExecutionMode({
        mode: "live",
        approval: { ...approval, approvedBy: "   " },
        nowMs: 1_000,
        requestedBy: "trader-1",
      }).reasons,
    ).toEqual(["live_approver_missing"]);
    for (const approvedBy of [" risk-1", "risk-1 ", "risk\nadmin", "x".repeat(129)]) {
      expect(
        resolveExecutionMode({
          mode: "live",
          approval: { ...approval, approvedBy },
          nowMs: 1_000,
          requestedBy: "trader-1",
        }).reasons,
      ).toEqual(["live_approver_missing"]);
    }
    expect(
      resolveExecutionMode({
        mode: "live",
        approval,
        nowMs: 1_000,
        liveExecutionEnabled: true,
        adapterValidated: true,
        credentialScopes: ["read:account", "live:execute"],
        requestedBy: "trader-1",
      }).allowed,
    ).toBe(true);
    expect(
      resolveExecutionMode({
        mode: "live",
        approval,
        nowMs: 1_000,
        liveExecutionEnabled: true,
        adapterValidated: true,
        credentialScopes: ["live:execute"],
        requestedBy: "risk-1",
      }).reasons,
    ).toEqual(["live_approver_must_be_independent"]);
    let approvalGetterCalled = false;
    const unsafeApproval = {};
    Object.defineProperty(unsafeApproval, "scope", {
      enumerable: true,
      get() {
        approvalGetterCalled = true;
        throw new Error("untrusted approval getter executed");
      },
    });
    expect(
      resolveExecutionMode({ mode: "live", approval: unsafeApproval, requestedBy: "trader-1" }).reasons,
    ).toContain("live_approval_missing");
    expect(approvalGetterCalled).toBe(false);
    const proxyApproval = new Proxy(
      {},
      {
        getPrototypeOf() {
          throw new Error("proxy trap");
        },
      },
    );
    expect(
      resolveExecutionMode({ mode: "live", approval: proxyApproval, requestedBy: "trader-1" }).reasons,
    ).toContain("live_approval_missing");
    expect(() => resolveExecutionMode({ mode: "yolo" })).toThrow(/read-only, sandbox or live/);
  });

  it("produces a deterministic capped retry schedule", () => {
    expect(retrySchedule({ attempts: 4, baseDelayMs: 100, maxDelayMs: 500 })).toEqual([100, 200, 400, 500]);
    expect(() => retrySchedule({ attempts: 0, baseDelayMs: 100, maxDelayMs: 500 })).toThrow(/attempts/);
    expect(() => retrySchedule({ attempts: 3, baseDelayMs: 100, maxDelayMs: 50 })).toThrow(/maxDelayMs/);
  });

  it("rejects accessor-backed adapter methods without invoking getters", () => {
    let getterCalls = 0;
    const adapter = completeAdapter();
    Object.defineProperty(adapter, "placeOrder", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return () => undefined;
      },
    });
    const result = validateAdapterContract(adapter);
    expect(result.valid).toBe(false);
    expect(result.missing).toContain("placeOrder");
    expect(getterCalls).toBe(0);
  });

  it("supports class prototype methods without invoking getters", () => {
    class Adapter {
      describe() {
        return undefined;
      }
      getBalance() {
        return undefined;
      }
      getOrder() {
        return undefined;
      }
      placeOrder() {
        return undefined;
      }
      cancelOrder() {
        return undefined;
      }
      reconcile() {
        return undefined;
      }
    }
    expect(validateAdapterContract(new Adapter()).valid).toBe(true);
  });

  it("fails closed for hostile adapter proxies", () => {
    const adapter = new Proxy(
      {},
      {
        getOwnPropertyDescriptor() {
          throw new Error("descriptor trap");
        },
      },
    );
    expect(validateAdapterContract(adapter).valid).toBe(false);
    expect(validateAdapterContract(adapter).missing).toEqual(ADAPTER_REQUIRED_METHODS);
  });

  it("rejects unsafe timestamps and accessor-backed credential scopes", () => {
    expect(() => resolveExecutionMode({ mode: "live", nowMs: Number.NaN })).toThrow(/nowMs/);
    let getterCalls = 0;
    const scopes = ["live:execute"];
    Object.defineProperty(scopes, "0", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return "live:execute";
      },
    });
    const result = resolveExecutionMode({
      mode: "live",
      approval: { scope: "live:execute", approvedBy: "risk-1", expiresAtMs: 5_000 },
      nowMs: 1_000,
      liveExecutionEnabled: true,
      adapterValidated: true,
      credentialScopes: scopes,
      requestedBy: "trader-1",
    });
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("live_execution_credential_scope_missing");
    expect(getterCalls).toBe(0);
  });

  it("rejects accessor-backed approval fields without invoking getters", () => {
    let getterCalls = 0;
    const approval = { approvedBy: "risk-1", expiresAtMs: 5_000 };
    Object.defineProperty(approval, "scope", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return "live:execute";
      },
    });
    const result = resolveExecutionMode({
      mode: "live",
      approval,
      nowMs: 1_000,
      requestedBy: "trader-1",
    });
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("live_approval_missing");
    expect(getterCalls).toBe(0);
  });

  it("publishes the provider-neutral contract for integrators", () => {
    const contract = describeGatewayContract();
    expect(contract.methods).toEqual(ADAPTER_REQUIRED_METHODS);
    expect(contract.scopes).toContain("sandbox:order");
    expect(contract.executionModes).toEqual(["read-only", "sandbox", "live"]);
  });
});
