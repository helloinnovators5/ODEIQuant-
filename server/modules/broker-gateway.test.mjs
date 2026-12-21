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

  it("publishes the provider-neutral contract for integrators", () => {
    const contract = describeGatewayContract();
    expect(contract.methods).toEqual(ADAPTER_REQUIRED_METHODS);
    expect(contract.scopes).toContain("sandbox:order");
    expect(contract.executionModes).toEqual(["read-only", "sandbox", "live"]);
  });
});
