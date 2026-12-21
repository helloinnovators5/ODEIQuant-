import { describe, expect, it } from "vitest";
import { evaluatePaperTradingQualification } from "./paper-trading-qualification.mjs";
const walkForward = {
  yearsOfData: 5.5,
  testWindows: 5,
  outOfSampleNetReturn: 0.24,
  buyAndHoldNetReturn: 0.16,
  outOfSampleSharpe: 1.4,
  benchmarkSharpe: 0.9,
  maxDrawdown: 0.12,
  feesIncluded: true,
  spreadIncluded: true,
  slippageIncluded: true,
  fundingIncluded: true,
  borrowCostsIncluded: true,
  pointInTimeData: true,
  survivorshipBiasControlled: true,
  leakageAuditPassed: true,
  comparableBenchmark: true,
};
function sessions(days = 30) {
  const start = Date.parse("2026-11-01T00:00:00Z");
  return Array.from({ length: days }, (_, index) => ({
    date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
    marketDataHealthy: true,
    paperExecutionHealthy: true,
    ledgerReconciled: true,
    killSwitchTestPassed: true,
    notificationsHealthy: true,
    telegramConfigured: true,
    tradeCount: index === 0 ? 2 : 0,
    tradeAlertsDelivered: index === 0 ? 2 : 0,
    telegramAlertsDelivered: index === 0 ? 2 : 0,
    riskChecksRequired: index === 0 ? 2 : 1,
    riskChecksPassed: index === 0 ? 2 : 1,
    unresolvedSafetyIncidents: 0,
  }));
}
describe("OQ-13/OQ-14 live-release qualification gate", () => {
  it("rejects accessor-backed qualification requests and walk-forward records without executing getters", () => {
    let getterCalled = false;
    const unsafe = { ...walkForward };
    Object.defineProperty(unsafe, "yearsOfData", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("walk-forward getter executed");
      },
    });
    expect(() => evaluatePaperTradingQualification({ walkForward: unsafe, paperSessions: sessions() })).toThrow(
      /accessors/,
    );
    expect(getterCalled).toBe(false);
  });

  it("rejects sparse and accessor-backed paper-session arrays without executing getters", () => {
    const sparse = new Array(30);
    sparse[0] = sessions(1)[0];
    expect(() => evaluatePaperTradingQualification({ walkForward, paperSessions: sparse })).toThrow(/sparse/);
    let getterCalled = false;
    const unsafe = sessions();
    Object.defineProperty(unsafe, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("paper session getter executed");
      },
    });
    expect(() => evaluatePaperTradingQualification({ walkForward, paperSessions: unsafe })).toThrow(
      /accessors/,
    );
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed live approval arrays without executing getters", () => {
    let getterCalled = false;
    const approvalIds = ["approval-a", "approval-b"];
    Object.defineProperty(approvalIds, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("approval getter executed");
      },
    });
    expect(() =>
      evaluatePaperTradingQualification({
        walkForward,
        paperSessions: sessions(),
        liveRequest: {
          phrase: "go live",
          actorId: "admin-1",
          mfaVerified: true,
          approvalIds,
          riskPolicyVersion: "risk-v1",
          scopedLiveCredentialsReady: true,
          liveKillSwitchTestPassed: true,
        },
      }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("qualifies only five-year walk-forward evidence plus 30 healthy consecutive paper days", () => {
    const result = evaluatePaperTradingQualification({ walkForward, paperSessions: sessions() });
    expect(result.paperQualified).toBe(true);
    expect(result.liveExecutionAuthorized).toBe(false);
    expect(result.evidence.totalTrades).toBe(2);
    expect(result.evidence.totalAlerts).toBe(2);
    expect(result.evidence.totalTelegramAlerts).toBe(2);
  });
  it("requires the exact go-live phrase, MFA, two approvals and scoped live credentials for a human review", () => {
    const result = evaluatePaperTradingQualification({
      walkForward,
      paperSessions: sessions(),
      liveRequest: {
        phrase: "go live",
        actorId: "admin-1",
        mfaVerified: true,
        approvalIds: ["approval-risk", "approval-compliance"],
        riskPolicyVersion: "risk-v1",
        scopedLiveCredentialsReady: true,
        liveKillSwitchTestPassed: true,
      },
    });
    expect(result.paperQualified).toBe(true);
    expect(result.liveReviewEligible).toBe(true);
    expect(result.liveExecutionAuthorized).toBe(false);
  });
  it("refuses strategies that do not beat buy-and-hold after costs or exceed drawdown", () => {
    const result = evaluatePaperTradingQualification({
      walkForward: { ...walkForward, outOfSampleNetReturn: 0.1, maxDrawdown: 0.16 },
      paperSessions: sessions(),
    });
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toEqual(
      expect.arrayContaining(["failed_buy_and_hold_net_return_comparison", "walk_forward_drawdown_limit"]),
    );
  });
  it("rejects gaps in paper days, missed trade alerts and risk checks", () => {
    const broken = sessions();
    broken[12] = {
      ...broken[12],
      date: "2026-11-20",
      tradeCount: 1,
      tradeAlertsDelivered: 0,
      telegramAlertsDelivered: 0,
      riskChecksRequired: 0,
      riskChecksPassed: 0,
    };
    const result = evaluatePaperTradingQualification({ walkForward, paperSessions: broken });
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toEqual(
      expect.arrayContaining([
        "paper_sessions_not_consecutive",
        "trade_alert_delivery_incomplete",
        "telegram_trade_alert_delivery_incomplete",
        "paper_order_risk_check_missing",
      ]),
    );
  });
  it("fails closed when live is requested before the paper qualification gates pass", () => {
    const result = evaluatePaperTradingQualification({
      walkForward: { ...walkForward, yearsOfData: 2 },
      paperSessions: sessions(29),
      liveRequest: {
        phrase: "go live",
        actorId: "admin-1",
        mfaVerified: true,
        approvalIds: ["a", "b"],
        riskPolicyVersion: "risk-v1",
        scopedLiveCredentialsReady: true,
        liveKillSwitchTestPassed: true,
      },
    });
    expect(result.paperQualified).toBe(false);
    expect(result.liveReviewEligible).toBe(false);
    expect(result.liveExecutionAuthorized).toBe(false);
  });
});
