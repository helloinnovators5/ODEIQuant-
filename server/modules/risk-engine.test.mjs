import { describe, expect, it } from "vitest";
import { evaluateRiskProposal } from "./risk-engine.mjs";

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
  it("allows only a proposal within every explicit risk limit", () => {
    expect(evaluateRiskProposal(base)).toMatchObject({ allowed: true, reasons: [] });
  });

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

  it("fails closed when policy booleans or numerical observations are missing or invalid", () => {
    const { killSwitchActive, ...missingSwitch } = base;
    expect(() => evaluateRiskProposal(missingSwitch)).toThrow(/explicitly boolean/);
    expect(() => evaluateRiskProposal({ ...base, proposedExposure: Number.NaN })).toThrow(/finite number/);
    expect(() => evaluateRiskProposal({ ...base, maxDrawdown: 2 })).toThrow(/valid bounds/);
    expect(() => evaluateRiskProposal({ ...base, maxMarketDataAgeMs: 86_400_001 })).toThrow(/valid bounds/);
  });

  it("does not treat an exactly exhausted daily loss or drawdown limit as safe", () => {
    expect(evaluateRiskProposal({ ...base, dailyLoss: 100 }).reasons).toContain("daily_loss_limit");
    expect(evaluateRiskProposal({ ...base, drawdown: 0.2 }).reasons).toContain("drawdown_limit");
  });
});
