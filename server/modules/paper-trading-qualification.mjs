import { createHash, createPublicKey, verify as verifySignature } from "node:crypto";

const DAY_MS = 86_400_000;
function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${label} must be finite.`);
  return value;
}
function requireObject(value, label) {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype
    ) {
      throw new TypeError(`${label} must be a plain data object.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError(`${label} cannot contain symbols or accessors.`);
      }
    }
  } catch (error) {
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message)) {
      throw error;
    }
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
  return value;
}
function denseDataArray(value, label, maximum) {
  try {
    if (!Array.isArray(value) || value.length > maximum) {
      throw new TypeError(`${label} must be a bounded array.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      if (key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        typeof key !== "string" ||
        !Number.isSafeInteger(Number(key)) ||
        String(Number(key)) !== key ||
        Number(key) >= value.length ||
        !descriptor ||
        !Object.hasOwn(descriptor, "value")
      ) {
        throw new TypeError(`${label} cannot contain symbols, accessors or custom properties.`);
      }
    }
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) throw new TypeError(`${label} cannot contain sparse entries.`);
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) throw error;
    throw new TypeError(`${label} must be a safe dense data array.`);
  }
  return value;
}
function validDate(value, label) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new TypeError(`${label} must be a UTC date in YYYY-MM-DD form.`);
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== value)
    throw new RangeError(`${label} is not a real UTC date.`);
  return timestamp;
}
function canonicalizeEvidence(value, label = "evidence payload") {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError(`${label} contains a non-finite number.`);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    denseDataArray(value, label, 10_000);
    return `[${value.map((item, index) => canonicalizeEvidence(item, `${label}[${index}]`)).join(",")}]`;
  }
  requireObject(value, label);
  const keys = Object.keys(value).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalizeEvidence(value[key], `${label}.${key}`)}`).join(",")}}`;
}

/** Canonical payload format shared with the independent offline evidence signer. */
export function serializePaperTradingEvidencePayload({ walkForward, paperSessions } = {}) {
  requireObject(walkForward, "walkForward");
  denseDataArray(paperSessions, "paperSessions", 365);
  return canonicalizeEvidence({ walkForward, paperSessions });
}

export function hashPaperTradingEvidencePayload(input = {}) {
  return createHash("sha256").update(serializePaperTradingEvidencePayload(input), "utf8").digest("hex");
}

/**
 * Create a qualification evaluator pinned to a server-configured Ed25519 public key.
 * The private signing key must stay in the independent research/evidence pipeline.
 */
export function createPaperTradingQualificationEvaluator({ publicKeyPem, keyId } = {}) {
  if (
    typeof publicKeyPem !== "string" ||
    publicKeyPem.length < 1 ||
    publicKeyPem.length > 16_384 ||
    typeof keyId !== "string" ||
    keyId.length < 1 ||
    keyId.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(keyId)
  ) {
    throw new TypeError("A pinned Ed25519 evidence verification key and key ID are required.");
  }
  const publicKey = createPublicKey(publicKeyPem);
  if (publicKey.asymmetricKeyType !== "ed25519") {
    throw new TypeError("Paper trading evidence verification requires an Ed25519 public key.");
  }
  const verifyEvidencePackage = ({ walkForward, paperSessions, evidencePackage }) => {
    try {
      requireObject(evidencePackage, "evidencePackage");
      if (
        evidencePackage.keyId !== keyId ||
        evidencePackage.algorithm !== "Ed25519" ||
        typeof evidencePackage.payloadHash !== "string" ||
        !/^[0-9a-f]{64}$/.test(evidencePackage.payloadHash) ||
        typeof evidencePackage.signature !== "string"
      ) {
        return false;
      }
      const payload = Buffer.from(
        serializePaperTradingEvidencePayload({ walkForward, paperSessions }),
        "utf8",
      );
      const payloadHash = createHash("sha256").update(payload).digest("hex");
      if (payloadHash !== evidencePackage.payloadHash) return false;
      const signature = Buffer.from(evidencePackage.signature, "base64url");
      if (signature.byteLength !== 64 || signature.toString("base64url") !== evidencePackage.signature)
        return false;
      return verifySignature(null, payload, publicKey, signature);
    } catch {
      return false;
    }
  };
  return Object.freeze((input) => evaluatePaperTradingQualification(input, { verifyEvidencePackage }));
}
/**
 * Fail-closed release qualification for walk-forward research and consecutive
 * paper trading. This returns eligibility for a separate human review only;
 * it never enables live execution or changes broker configuration.
 */
export function evaluatePaperTradingQualification(input = {}, options = {}) {
  requireObject(input, "qualification request");
  requireObject(options, "qualification options");
  if (options.verifyEvidencePackage !== undefined && typeof options.verifyEvidencePackage !== "function") {
    throw new TypeError("verifyEvidencePackage must be a trusted server-side verifier function.");
  }
  const { walkForward, paperSessions, liveRequest } = input;
  requireObject(walkForward, "walkForward");
  denseDataArray(paperSessions, "paperSessions", 365);
  const reasons = [];
  if (paperSessions.length < 30) reasons.push("insufficient_paper_days");
  const yearsOfData = finite(walkForward.yearsOfData, "walkForward.yearsOfData");
  const outOfSampleNetReturn = finite(walkForward.outOfSampleNetReturn, "walkForward.outOfSampleNetReturn");
  const buyAndHoldNetReturn = finite(walkForward.buyAndHoldNetReturn, "walkForward.buyAndHoldNetReturn");
  const outOfSampleSharpe = finite(walkForward.outOfSampleSharpe, "walkForward.outOfSampleSharpe");
  const benchmarkSharpe = finite(walkForward.benchmarkSharpe, "walkForward.benchmarkSharpe");
  const maxDrawdown = finite(walkForward.maxDrawdown, "walkForward.maxDrawdown");
  if (yearsOfData < 5) reasons.push("insufficient_five_year_history");
  if (!Number.isSafeInteger(walkForward.testWindows) || walkForward.testWindows < 3)
    reasons.push("insufficient_walk_forward_windows");
  if (outOfSampleNetReturn <= 0 || outOfSampleNetReturn <= buyAndHoldNetReturn)
    reasons.push("failed_buy_and_hold_net_return_comparison");
  if (outOfSampleSharpe <= benchmarkSharpe) reasons.push("failed_risk_adjusted_benchmark_comparison");
  if (maxDrawdown < 0 || maxDrawdown > 0.15) reasons.push("walk_forward_drawdown_limit");
  const configuredDailyLossLimit = finite(
    walkForward.maxDailyLossFraction,
    "walkForward.maxDailyLossFraction",
  );
  if (configuredDailyLossLimit < 0 || configuredDailyLossLimit > 0.03)
    reasons.push("walk_forward_daily_loss_limit");
  if (
    !Number.isSafeInteger(walkForward.maxConcurrentPositions) ||
    walkForward.maxConcurrentPositions < 1 ||
    walkForward.maxConcurrentPositions > 3
  ) {
    reasons.push("walk_forward_position_limit");
  }
  if (walkForward.attachedStopsRequired !== true) reasons.push("walk_forward_attached_stops_missing");
  for (const field of [
    "feesIncluded",
    "spreadIncluded",
    "slippageIncluded",
    "fundingIncluded",
    "borrowCostsIncluded",
    "pointInTimeData",
    "survivorshipBiasControlled",
    "leakageAuditPassed",
    "comparableBenchmark",
  ]) {
    if (walkForward[field] !== true) reasons.push(`walk_forward_${field}_missing`);
  }
  const requiredRegimes = ["calm", "ranging", "nervous", "free_fall"];
  let regimeCount = 0;
  if (walkForward.regimeResults === undefined) {
    reasons.push("walk_forward_regime_results_missing");
  } else {
    const regimeResults = denseDataArray(walkForward.regimeResults, "walkForward.regimeResults", 4);
    if (regimeResults.length !== requiredRegimes.length)
      reasons.push("walk_forward_regime_coverage_incomplete");
    const observedRegimes = new Set();
    for (let index = 0; index < regimeResults.length; index += 1) {
      const result = requireObject(regimeResults[index], `walkForward.regimeResults[${index}]`);
      const regime = result.regime;
      if (!requiredRegimes.includes(regime) || observedRegimes.has(regime)) {
        reasons.push("walk_forward_regime_coverage_invalid");
        continue;
      }
      observedRegimes.add(regime);
      regimeCount += 1;
      const netReturn = finite(result.netReturn, `walkForward.regimeResults[${index}].netReturn`);
      const benchmarkNetReturn = finite(
        result.benchmarkNetReturn,
        `walkForward.regimeResults[${index}].benchmarkNetReturn`,
      );
      const sharpe = finite(result.sharpe, `walkForward.regimeResults[${index}].sharpe`);
      const benchmarkRegimeSharpe = finite(
        result.benchmarkSharpe,
        `walkForward.regimeResults[${index}].benchmarkSharpe`,
      );
      const regimeDrawdown = finite(result.maxDrawdown, `walkForward.regimeResults[${index}].maxDrawdown`);
      if (netReturn <= benchmarkNetReturn || sharpe <= benchmarkRegimeSharpe) {
        reasons.push(`walk_forward_regime_${regime}_benchmark_underperformance`);
      }
      if (regimeDrawdown < 0 || regimeDrawdown > 0.15) {
        reasons.push(`walk_forward_regime_${regime}_drawdown_limit`);
      }
      if (
        !Number.isSafeInteger(result.observations) ||
        result.observations < 1 ||
        typeof result.evidenceId !== "string" ||
        result.evidenceId.trim() === "" ||
        result.evidenceId.length > 128 ||
        result.independentlyReproduced !== true
      ) {
        reasons.push(`walk_forward_regime_${regime}_evidence_incomplete`);
      }
    }
    if (requiredRegimes.some((regime) => !observedRegimes.has(regime))) {
      reasons.push("walk_forward_regime_coverage_incomplete");
    }
  }

  let forwardTestDays = 0;
  if (walkForward.forwardTest === undefined) {
    reasons.push("forward_test_evidence_missing");
  } else {
    const forwardTest = requireObject(walkForward.forwardTest, "walkForward.forwardTest");
    forwardTestDays = forwardTest.durationDays;
    if (!Number.isSafeInteger(forwardTestDays) || forwardTestDays < 30) {
      reasons.push("forward_test_duration_insufficient");
    }
    const forwardNetReturn = finite(forwardTest.netReturn, "walkForward.forwardTest.netReturn");
    const forwardSharpe = finite(forwardTest.sharpe, "walkForward.forwardTest.sharpe");
    const forwardBenchmarkSharpe = finite(
      forwardTest.benchmarkSharpe,
      "walkForward.forwardTest.benchmarkSharpe",
    );
    const forwardDrawdown = finite(forwardTest.maxDrawdown, "walkForward.forwardTest.maxDrawdown");
    if (forwardNetReturn <= 0) reasons.push("forward_test_net_return_not_positive");
    if (forwardSharpe <= forwardBenchmarkSharpe) reasons.push("forward_test_risk_adjusted_benchmark_failed");
    if (forwardDrawdown < 0 || forwardDrawdown > 0.15) reasons.push("forward_test_drawdown_limit");
    for (const field of [
      "feesIncluded",
      "spreadIncluded",
      "slippageIncluded",
      "fundingIncluded",
      "borrowCostsIncluded",
      "unseenData",
      "realisticExecution",
      "fillsReconciled",
      "independentlyReproduced",
    ]) {
      if (forwardTest[field] !== true) reasons.push(`forward_test_${field}_missing`);
    }
    if (
      !["paper", "live"].includes(forwardTest.mode) ||
      typeof forwardTest.evidenceId !== "string" ||
      forwardTest.evidenceId.trim() === "" ||
      forwardTest.evidenceId.length > 128
    ) {
      reasons.push("forward_test_evidence_identity_missing");
    }
  }

  let previousDate = null;
  let totalTrades = 0;
  let totalAlerts = 0;
  let totalTelegramAlerts = 0;
  let totalRiskChecks = 0;
  let passedRiskChecks = 0;
  for (let index = 0; index < paperSessions.length; index += 1) {
    const session = requireObject(paperSessions[index], `paperSessions[${index}]`);
    const date = validDate(session.date, `paperSessions[${index}].date`);
    if (previousDate !== null && date - previousDate !== DAY_MS)
      reasons.push("paper_sessions_not_consecutive");
    previousDate = date;
    const dailyLossFraction = finite(session.dailyLossFraction, `paperSessions[${index}].dailyLossFraction`);
    if (dailyLossFraction < 0 || dailyLossFraction > 0.03) reasons.push("paper_session_daily_loss_limit");
    if (
      !Number.isSafeInteger(session.maxConcurrentPositions) ||
      session.maxConcurrentPositions < 0 ||
      session.maxConcurrentPositions > 3
    ) {
      reasons.push("paper_session_position_limit");
    }
    for (const field of [
      "marketDataHealthy",
      "paperExecutionHealthy",
      "ledgerReconciled",
      "killSwitchTestPassed",
      "notificationsHealthy",
      "telegramConfigured",
      "attachedStopsVerified",
      "positionInventoryReconciled",
      "failureRecoveryTestPassed",
      "emergencyStopTestPassed",
      "liveOrderPathDisabled",
    ]) {
      if (session[field] !== true) reasons.push(`paper_session_${field}_failed`);
    }
    for (const [field, total] of [
      ["tradeCount", "trades"],
      ["tradeAlertsDelivered", "alerts"],
      ["telegramAlertsDelivered", "telegram"],
    ]) {
      if (!Number.isSafeInteger(session[field]) || session[field] < 0)
        throw new RangeError(`paperSessions[${index}].${field} must be a non-negative safe integer.`);
      if (total === "trades") totalTrades += session[field];
      else if (total === "alerts") totalAlerts += session[field];
      else totalTelegramAlerts += session[field];
    }
    if (
      !Number.isSafeInteger(session.riskChecksRequired) ||
      session.riskChecksRequired < 0 ||
      !Number.isSafeInteger(session.riskChecksPassed) ||
      session.riskChecksPassed < 0 ||
      session.riskChecksPassed > session.riskChecksRequired
    )
      throw new RangeError(`paperSessions[${index}] has invalid risk-check counts.`);
    if (session.riskChecksRequired < session.tradeCount) reasons.push("paper_order_risk_check_missing");
    totalRiskChecks += session.riskChecksRequired;
    passedRiskChecks += session.riskChecksPassed;
    if (session.unresolvedSafetyIncidents !== 0) reasons.push("unresolved_paper_safety_incident");
  }
  if (totalAlerts !== totalTrades) reasons.push("trade_alert_delivery_incomplete");
  if (totalTelegramAlerts !== totalTrades) reasons.push("telegram_trade_alert_delivery_incomplete");
  if (passedRiskChecks !== totalRiskChecks) reasons.push("paper_risk_authorization_incomplete");
  // Caller-supplied metrics, evidence IDs and booleans are screening inputs, not
  // proof that an immutable evidence package was independently verified.
  const metricsQualified = reasons.length === 0;
  let evidenceVerified = false;
  if (metricsQualified && typeof options.verifyEvidencePackage === "function") {
    try {
      evidenceVerified =
        options.verifyEvidencePackage({
          walkForward,
          paperSessions,
          evidencePackage: input.evidencePackage,
        }) === true;
    } catch {
      evidenceVerified = false;
    }
  }
  const paperQualified = metricsQualified && evidenceVerified;
  if (metricsQualified && !evidenceVerified) {
    reasons.push(
      options.verifyEvidencePackage
        ? "independent_evidence_verification_failed"
        : "independent_evidence_verification_unavailable",
    );
  }
  let liveReviewEligible = false;
  if (liveRequest !== undefined && liveRequest !== null) {
    requireObject(liveRequest, "liveRequest");
    if (liveRequest.phrase !== "go live") reasons.push("explicit_go_live_phrase_missing");
    if (typeof liveRequest.actorId !== "string" || liveRequest.actorId.trim() === "")
      reasons.push("live_request_actor_missing");
    if (liveRequest.mfaVerified !== true) reasons.push("live_request_mfa_missing");
    const approverIds = Array.isArray(liveRequest.approverIds)
      ? denseDataArray(liveRequest.approverIds, "liveRequest.approverIds", 10)
      : null;
    if (
      !approverIds ||
      new Set(approverIds).size < 2 ||
      approverIds.some(
        (id) => typeof id !== "string" || id.trim() === "" || id.length > 128 || id === liveRequest.actorId,
      )
    )
      reasons.push("independent_live_approvers_missing");
    if (!Array.isArray(liveRequest.approvalIds)) {
      reasons.push("independent_live_approvals_missing");
    } else {
      denseDataArray(liveRequest.approvalIds, "liveRequest.approvalIds", 10);
      if (
        new Set(liveRequest.approvalIds).size < 2 ||
        liveRequest.approvalIds.some((id) => typeof id !== "string" || id.trim() === "" || id.length > 128)
      ) {
        reasons.push("independent_live_approvals_missing");
      }
    }
    if (typeof liveRequest.riskPolicyVersion !== "string" || liveRequest.riskPolicyVersion.trim() === "")
      reasons.push("live_risk_policy_version_missing");
    if (liveRequest.scopedLiveCredentialsReady !== true) reasons.push("scoped_live_credentials_not_ready");
    const liveCredentialScopes = Array.isArray(liveRequest.liveCredentialScopes)
      ? denseDataArray(liveRequest.liveCredentialScopes, "liveRequest.liveCredentialScopes", 10)
      : null;
    if (
      !liveCredentialScopes ||
      liveCredentialScopes.some(
        (scope) => typeof scope !== "string" || scope.trim() === "" || scope.length > 128,
      ) ||
      !liveCredentialScopes.includes("live:execute") ||
      liveCredentialScopes.includes("withdraw:funds")
    ) {
      reasons.push("scoped_live_execution_credential_missing");
    }
    if (
      typeof liveRequest.brokerSandboxCertificationId !== "string" ||
      liveRequest.brokerSandboxCertificationId.trim() === ""
    )
      reasons.push("broker_sandbox_certification_missing");
    if (typeof liveRequest.providerAccountId !== "string" || liveRequest.providerAccountId.trim() === "")
      reasons.push("live_provider_account_missing");
    for (const field of [
      "accountOwnershipVerified",
      "authoritativeInventoryVerified",
      "orderReconciliationVerified",
      "failureRecoveryVerified",
      "attachedStopsVerified",
      "dailyLossControlVerified",
      "positionLimitVerified",
      "liveKillSwitchTestPassed",
    ]) {
      if (liveRequest[field] !== true) reasons.push(`live_request_${field}_missing`);
    }
    liveReviewEligible = paperQualified && reasons.length === 0;
  }
  return Object.freeze({
    metricsQualified,
    paperQualified,
    liveReviewEligible,
    liveExecutionAuthorized: false,
    reasons: Object.freeze([...new Set(reasons)]),
    evidence: Object.freeze({
      yearsOfData,
      testWindows: walkForward.testWindows,
      paperDays: paperSessions.length,
      totalTrades,
      totalAlerts,
      totalTelegramAlerts,
      totalRiskChecks,
      passedRiskChecks,
      outOfSampleNetReturn,
      buyAndHoldNetReturn,
      outOfSampleSharpe,
      benchmarkSharpe,
      maxDrawdown,
      regimeCount,
      forwardTestDays,
    }),
  });
}
