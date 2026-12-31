import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  createPaperTradingQualificationEvaluator,
  evaluatePaperTradingQualification,
  hashPaperTradingEvidencePayload,
  serializePaperTradingEvidencePayload,
} from "./paper-trading-qualification.mjs";
const walkForward = {
  yearsOfData: 5.5,
  testWindows: 5,
  outOfSampleNetReturn: 0.24,
  buyAndHoldNetReturn: 0.16,
  outOfSampleSharpe: 1.4,
  benchmarkSharpe: 0.9,
  maxDrawdown: 0.12,
  maxDailyLossFraction: 0.03,
  maxConcurrentPositions: 3,
  attachedStopsRequired: true,
  feesIncluded: true,
  spreadIncluded: true,
  slippageIncluded: true,
  fundingIncluded: true,
  borrowCostsIncluded: true,
  pointInTimeData: true,
  survivorshipBiasControlled: true,
  leakageAuditPassed: true,
  comparableBenchmark: true,
  regimeResults: [
    {
      regime: "calm",
      netReturn: 0.12,
      benchmarkNetReturn: 0.08,
      sharpe: 1.3,
      benchmarkSharpe: 0.8,
      maxDrawdown: 0.08,
      observations: 120,
      evidenceId: "regime-calm-001",
      independentlyReproduced: true,
    },
    {
      regime: "ranging",
      netReturn: 0.08,
      benchmarkNetReturn: 0.03,
      sharpe: 1.1,
      benchmarkSharpe: 0.6,
      maxDrawdown: 0.06,
      observations: 100,
      evidenceId: "regime-ranging-001",
      independentlyReproduced: true,
    },
    {
      regime: "nervous",
      netReturn: 0.04,
      benchmarkNetReturn: -0.02,
      sharpe: 0.9,
      benchmarkSharpe: -0.1,
      maxDrawdown: 0.1,
      observations: 80,
      evidenceId: "regime-nervous-001",
      independentlyReproduced: true,
    },
    {
      regime: "free_fall",
      netReturn: 0.01,
      benchmarkNetReturn: -0.18,
      sharpe: 0.4,
      benchmarkSharpe: -0.9,
      maxDrawdown: 0.03,
      observations: 40,
      evidenceId: "regime-freefall-001",
      independentlyReproduced: true,
    },
  ],
  forwardTest: {
    durationDays: 30,
    netReturn: 0.03,
    sharpe: 1.2,
    benchmarkSharpe: 0.5,
    maxDrawdown: 0.06,
    mode: "paper",
    feesIncluded: true,
    spreadIncluded: true,
    slippageIncluded: true,
    fundingIncluded: true,
    borrowCostsIncluded: true,
    unseenData: true,
    realisticExecution: true,
    fillsReconciled: true,
    independentlyReproduced: true,
    evidenceId: "forward-paper-001",
  },
};
function sessions(days = 30) {
  const start = Date.parse("2026-11-01T00:00:00Z");
  return Array.from({ length: days }, (_, index) => ({
    date: new Date(start + index * 86_400_000).toISOString().slice(0, 10),
    marketDataHealthy: true,
    paperExecutionHealthy: true,
    dailyLossFraction: 0.02,
    maxConcurrentPositions: 2,
    attachedStopsVerified: true,
    positionInventoryReconciled: true,
    failureRecoveryTestPassed: true,
    emergencyStopTestPassed: true,
    liveOrderPathDisabled: true,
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
    expect(() =>
      evaluatePaperTradingQualification({ walkForward: unsafe, paperSessions: sessions() }),
    ).toThrow(/accessors/);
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

  it("screens five-year walk-forward metrics but does not qualify caller-asserted evidence", () => {
    const result = evaluatePaperTradingQualification({ walkForward, paperSessions: sessions() });
    expect(result.metricsQualified).toBe(true);
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toContain("independent_evidence_verification_unavailable");
    expect(result.liveExecutionAuthorized).toBe(false);
    expect(result.evidence.totalTrades).toBe(2);
    expect(result.evidence.totalAlerts).toBe(2);
    expect(result.evidence.totalTelegramAlerts).toBe(2);
  });
  it("rejects paper evidence that breaches the 3% daily loss, three-position or attached-stop limits", () => {
    const dailyLoss = sessions();
    dailyLoss[0] = { ...dailyLoss[0], dailyLossFraction: 0.031 };
    const dailyLossResult = evaluatePaperTradingQualification({ walkForward, paperSessions: dailyLoss });
    expect(dailyLossResult.reasons).toContain("paper_session_daily_loss_limit");

    const positions = sessions();
    positions[0] = { ...positions[0], maxConcurrentPositions: 4 };
    const positionResult = evaluatePaperTradingQualification({ walkForward, paperSessions: positions });
    expect(positionResult.reasons).toContain("paper_session_position_limit");

    const stops = sessions();
    stops[0] = { ...stops[0], attachedStopsVerified: false };
    const stopResult = evaluatePaperTradingQualification({ walkForward, paperSessions: stops });
    expect(stopResult.reasons).toContain("paper_session_attachedStopsVerified_failed");
  });

  it("qualifies signed immutable evidence for supervised live review but never authorizes live execution", () => {
    const keyPair = generateKeyPairSync("ed25519");
    const publicKeyPem = keyPair.publicKey.export({ type: "spki", format: "pem" }).toString();
    const evidenceInput = { walkForward, paperSessions: sessions() };
    const payload = serializePaperTradingEvidencePayload(evidenceInput);
    const evidencePackage = {
      keyId: "oq-independent-evidence-v1",
      algorithm: "Ed25519",
      payloadHash: hashPaperTradingEvidencePayload(evidenceInput),
      signature: sign(null, Buffer.from(payload, "utf8"), keyPair.privateKey).toString("base64url"),
    };
    const evaluate = createPaperTradingQualificationEvaluator({
      publicKeyPem,
      keyId: "oq-independent-evidence-v1",
    });
    const result = evaluate({
      ...evidenceInput,
      evidencePackage,
      liveRequest: {
        phrase: "go live",
        actorId: "operator-1",
        mfaVerified: true,
        approvalIds: ["approval-risk", "approval-compliance"],
        approverIds: ["risk-officer", "compliance-officer"],
        riskPolicyVersion: "risk-v1",
        scopedLiveCredentialsReady: true,
        liveCredentialScopes: ["read:account", "live:execute"],
        brokerSandboxCertificationId: "sandbox-certification-1",
        providerAccountId: "provider-account-1",
        accountOwnershipVerified: true,
        authoritativeInventoryVerified: true,
        orderReconciliationVerified: true,
        failureRecoveryVerified: true,
        attachedStopsVerified: true,
        dailyLossControlVerified: true,
        positionLimitVerified: true,
        liveKillSwitchTestPassed: true,
      },
    });
    expect(result.metricsQualified).toBe(true);
    expect(result.paperQualified).toBe(true);
    expect(result.liveReviewEligible).toBe(true);
    expect(result.liveExecutionAuthorized).toBe(false);
  });

  it("rejects a valid signature when any signed forward or paper evidence is changed", () => {
    const keyPair = generateKeyPairSync("ed25519");
    const publicKeyPem = keyPair.publicKey.export({ type: "spki", format: "pem" }).toString();
    const evidenceInput = { walkForward, paperSessions: sessions() };
    const payload = serializePaperTradingEvidencePayload(evidenceInput);
    const evidencePackage = {
      keyId: "oq-independent-evidence-v1",
      algorithm: "Ed25519",
      payloadHash: hashPaperTradingEvidencePayload(evidenceInput),
      signature: sign(null, Buffer.from(payload, "utf8"), keyPair.privateKey).toString("base64url"),
    };
    const evaluate = createPaperTradingQualificationEvaluator({
      publicKeyPem,
      keyId: "oq-independent-evidence-v1",
    });
    const tamperedSessions = sessions();
    tamperedSessions[0] = { ...tamperedSessions[0], dailyLossFraction: 0.025 };
    const result = evaluate({
      walkForward,
      paperSessions: tamperedSessions,
      evidencePackage,
    });
    expect(result.metricsQualified).toBe(true);
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toContain("independent_evidence_verification_failed");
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
    expect(result.metricsQualified).toBe(true);
    expect(result.paperQualified).toBe(false);
    expect(result.liveReviewEligible).toBe(false);
    expect(result.reasons).toContain("independent_evidence_verification_unavailable");
    expect(result.liveExecutionAuthorized).toBe(false);
  });
  it("requires evidence for calm, ranging, nervous and free-fall regimes", () => {
    const result = evaluatePaperTradingQualification({
      walkForward: {
        ...walkForward,
        regimeResults: walkForward.regimeResults.filter((item) => item.regime !== "free_fall"),
      },
      paperSessions: sessions(),
    });
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toContain("walk_forward_regime_coverage_incomplete");
  });

  it("rejects a regime that fails risk-adjusted benchmark comparison", () => {
    const regimeResults = walkForward.regimeResults.map((item) =>
      item.regime === "nervous" ? { ...item, sharpe: -0.2 } : item,
    );
    const result = evaluatePaperTradingQualification({
      walkForward: { ...walkForward, regimeResults },
      paperSessions: sessions(),
    });
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toContain("walk_forward_regime_nervous_benchmark_underperformance");
  });

  it("requires realistic, reconciled forward evidence after costs", () => {
    const result = evaluatePaperTradingQualification({
      walkForward: {
        ...walkForward,
        forwardTest: { ...walkForward.forwardTest, realisticExecution: false, fillsReconciled: false },
      },
      paperSessions: sessions(),
    });
    expect(result.paperQualified).toBe(false);
    expect(result.reasons).toEqual(
      expect.arrayContaining([
        "forward_test_realisticExecution_missing",
        "forward_test_fillsReconciled_missing",
      ]),
    );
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
