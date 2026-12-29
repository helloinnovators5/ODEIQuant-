import { describe, expect, it } from "vitest";
import {
  createEmergencyStopLatch,
  evaluateAutonomousRiskGate,
  evaluateRiskProposal,
} from "./risk-engine.mjs";
const base = {
  policyVersion: "risk-v1",
  accountEnabled: true,
  strategyEnabled: true,
  killSwitchActive: false,
  currentExposure: 0.2,
  proposedExposure: 0.3,
  maxAbsoluteExposure: 1,
  dailyLoss: 10,
  maxDailyLoss: 100,
  drawdown: 0.05,
  maxDrawdown: 0.2,
  marketDataAgeMs: 500,
  maxMarketDataAgeMs: 2_000,
};
describe("OQ-18 independent fail-closed risk evaluation", () => {
  it("allows only a proposal within every explicit risk limit", () =>
    expect(evaluateRiskProposal(base)).toMatchObject({ allowed: true, reasons: [] }));
  it("denies on kill switch, disabled account/strategy, stale data and breached limits", () => {
    const result = evaluateRiskProposal({
      ...base,
      accountEnabled: false,
      strategyEnabled: false,
      killSwitchActive: true,
      marketDataAgeMs: 3_000,
      proposedExposure: 1.1,
      dailyLoss: 100,
      drawdown: 0.2,
    });
    expect(result.allowed).toBe(false);
    expect(result.reasons).toEqual(
      expect.arrayContaining([
        "account_disabled",
        "strategy_disabled",
        "kill_switch_active",
        "market_data_stale",
        "absolute_exposure_limit",
        "daily_loss_limit",
        "drawdown_limit",
      ]),
    );
  });
  it("rejects accessor-backed risk proposals without executing getters", () => {
    let getterCalled = false;
    const unsafe = { ...base };
    Object.defineProperty(unsafe, "proposedExposure", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted risk getter executed");
      },
    });
    expect(() => evaluateRiskProposal(unsafe)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("fails closed on missing or invalid controls", () => {
    const { killSwitchActive, ...missingSwitch } = base;
    expect(() => evaluateRiskProposal(missingSwitch)).toThrow(/explicitly boolean/);
    expect(() => evaluateRiskProposal({ ...base, proposedExposure: Number.NaN })).toThrow(/finite number/);
    expect(() => evaluateRiskProposal({ ...base, maxDrawdown: 2 })).toThrow(/valid bounds/);
    expect(() => evaluateRiskProposal({ ...base, maxMarketDataAgeMs: 86_400_001 })).toThrow(/valid bounds/);
  });
  it("blocks exhausted daily loss or drawdown", () => {
    expect(evaluateRiskProposal({ ...base, dailyLoss: 100 }).reasons).toContain("daily_loss_limit");
    expect(evaluateRiskProposal({ ...base, drawdown: 0.2 }).reasons).toContain("drawdown_limit");
  });
});
const autonomous = {
  ...base,
  dailyLoss: 0,
  drawdown: 0.02,
  maxDrawdown: 0.15,
  dailyLossFraction: 0.01,
  openPositions: 1,
  maxOpenPositions: 3,
  stopAttached: true,
  emergencyStopLatched: false,
};
describe("OQ-18 autonomous emergency risk gate", () => {
  it("enforces 15% drawdown, 3% daily loss and three-position ceiling", () => {
    expect(evaluateAutonomousRiskGate(autonomous).allowed).toBe(true);
    expect(evaluateAutonomousRiskGate({ ...autonomous, drawdown: 0.15 }).reasons).toContain("drawdown_limit");
    expect(evaluateAutonomousRiskGate({ ...autonomous, dailyLossFraction: 0.03 }).reasons).toContain(
      "autonomous_daily_loss_limit",
    );
    expect(
      evaluateAutonomousRiskGate({
        ...autonomous,
        currentExposure: 0,
        proposedExposure: 0.3,
        openPositions: 3,
      }).reasons,
    ).toContain("open_position_limit");
  });
  it("allows adding exposure to an existing position when all position slots are occupied", () => {
    const result = evaluateAutonomousRiskGate({
      ...autonomous,
      currentExposure: 0.2,
      proposedExposure: 0.3,
      openPositions: 3,
      stopAttached: true,
    });
    expect(result.allowed).toBe(true);
    expect(result.reasons).not.toContain("open_position_limit");
  });
  it("blocks opening a position from flat when all position slots are occupied", () => {
    const result = evaluateAutonomousRiskGate({
      ...autonomous,
      currentExposure: 0,
      proposedExposure: 0.1,
      openPositions: 3,
      stopAttached: true,
    });
    expect(result.allowed).toBe(false);
    expect(result.reasons).toContain("open_position_limit");
  });
  it("requires a protective stop on increasing exposure", () =>
    expect(evaluateAutonomousRiskGate({ ...autonomous, stopAttached: false }).reasons).toContain(
      "protective_stop_missing",
    ));
  it("permits risk-reducing exits when all three position slots are occupied", () => {
    const result = evaluateAutonomousRiskGate({
      ...autonomous,
      currentExposure: 1,
      proposedExposure: 0.5,
      openPositions: 3,
      stopAttached: false,
    });
    expect(result.allowed).toBe(true);
  });
  it("requires a protective stop for increased absolute short exposure", () => {
    const result = evaluateAutonomousRiskGate({
      ...autonomous,
      currentExposure: -0.2,
      proposedExposure: -0.4,
      stopAttached: false,
    });
    expect(result.reasons).toContain("protective_stop_missing");
  });
  it("treats a net-exposure direction reversal as a new position requiring a stop and capacity", () => {
    const result = evaluateAutonomousRiskGate({
      ...autonomous,
      currentExposure: -0.2,
      proposedExposure: 0.1,
      openPositions: 3,
      stopAttached: false,
    });
    expect(result.allowed).toBe(false);
    expect(result.reasons).toEqual(
      expect.arrayContaining(["open_position_limit", "protective_stop_missing"]),
    );
  });
  it("latches after breach and restarts only with explicit manual confirmation after recovery", () => {
    const latch = createEmergencyStopLatch();
    expect(latch.observe({ drawdown: 0.15, dailyLossFraction: 0 }).latched).toBe(true);
    expect(latch.restart({ manualConfirmation: false, drawdown: 0, dailyLossFraction: 0 }).restarted).toBe(
      false,
    );
    expect(latch.restart({ manualConfirmation: true, drawdown: 0.15, dailyLossFraction: 0 }).restarted).toBe(
      false,
    );
    expect(() => latch.restart({ manualConfirmation: true, drawdown: -0.01, dailyLossFraction: 0 })).toThrow(
      /between zero and one/,
    );
    expect(() => latch.restart({ manualConfirmation: true, drawdown: 0, dailyLossFraction: -0.01 })).toThrow(
      /between zero and one/,
    );
    expect(() => latch.restart({ manualConfirmation: true, drawdown: 1.01, dailyLossFraction: 0 })).toThrow(
      /between zero and one/,
    );
    expect(latch.status().latched).toBe(true);
    expect(
      latch.restart({ manualConfirmation: true, drawdown: 0.02, dailyLossFraction: 0.01 }).restarted,
    ).toBe(true);
  });
  it("rejects accessor-backed emergency-stop policy and observation inputs", () => {
    let getterCalled = false;
    const unsafePolicy = {};
    Object.defineProperty(unsafePolicy, "maxDrawdown", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted policy getter executed");
      },
    });
    expect(() => evaluateAutonomousRiskGate({ ...autonomous, policy: unsafePolicy })).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    const latch = createEmergencyStopLatch();
    const unsafeObservation = {};
    Object.defineProperty(unsafeObservation, "drawdown", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted observation getter executed");
      },
    });
    expect(() => latch.observe(unsafeObservation)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("prevents weakening the hard upper bounds", () => {
    expect(() => evaluateAutonomousRiskGate({ ...autonomous, policy: { maxDrawdown: 0.2 } })).toThrow(
      /may not exceed/,
    );
    expect(() => evaluateAutonomousRiskGate({ ...autonomous, maxOpenPositions: 4 })).toThrow(
      /cannot exceed three/,
    );
  });

  it("rejects unknown risk-proposal, autonomous-policy and latch fields", () => {
    expect(() => evaluateRiskProposal({ ...base, bypassKillSwitch: true })).toThrow(/unsupported fields/);
    expect(() =>
      evaluateAutonomousRiskGate({
        ...autonomous,
        policy: { maxDrawdown: 0.1, bypassDailyLoss: true },
      }),
    ).toThrow(/unsupported fields/);
    expect(() => evaluateAutonomousRiskGate({ ...autonomous, bypassPositionLimit: true })).toThrow(
      /unsupported fields/,
    );

    const latch = createEmergencyStopLatch();
    expect(() => latch.observe({ drawdown: 0, dailyLossFraction: 0, reset: true })).toThrow(
      /unsupported fields/,
    );
    expect(() =>
      latch.restart({ manualConfirmation: true, drawdown: 0, dailyLossFraction: 0, force: true }),
    ).toThrow(/unsupported fields/);
    expect(() => createEmergencyStopLatch({ maxDrawdown: 0.1, bypassLimits: true })).toThrow(
      /unsupported fields/,
    );
  });
});
