const POLICY_VERSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
function assertPlainDataRecord(value, label) {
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
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message))
      throw error;
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
}

function assertOnlyKeys(value, allowed, label) {
  assertPlainDataRecord(value, label);
  const unsupported = Reflect.ownKeys(value).filter((key) => !allowed.includes(key));
  if (unsupported.length > 0) {
    throw new TypeError(`${label} contains unsupported fields: ${unsupported.join(", ")}.`);
  }
}

function finite(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new TypeError(`${label} must be a finite number.`);
  return value;
}
/** Evaluate a proposal against independent, explicit risk limits. */
export function evaluateRiskProposal(input) {
  assertOnlyKeys(
    input,
    [
      "policyVersion",
      "accountEnabled",
      "strategyEnabled",
      "killSwitchActive",
      "currentExposure",
      "proposedExposure",
      "maxAbsoluteExposure",
      "dailyLoss",
      "maxDailyLoss",
      "drawdown",
      "maxDrawdown",
      "marketDataAgeMs",
      "maxMarketDataAgeMs",
    ],
    "Risk proposal",
  );
  const policyVersion = input.policyVersion;
  if (typeof policyVersion !== "string" || !POLICY_VERSION.test(policyVersion))
    throw new TypeError("A valid risk policy version is required.");
  for (const key of ["accountEnabled", "strategyEnabled", "killSwitchActive"]) {
    if (typeof input[key] !== "boolean") throw new TypeError(`${key} must be explicitly boolean.`);
  }
  const currentExposure = finite(input.currentExposure, "currentExposure");
  const proposedExposure = finite(input.proposedExposure, "proposedExposure");
  const maxAbsoluteExposure = finite(input.maxAbsoluteExposure, "maxAbsoluteExposure");
  const dailyLoss = finite(input.dailyLoss, "dailyLoss");
  const maxDailyLoss = finite(input.maxDailyLoss, "maxDailyLoss");
  const drawdown = finite(input.drawdown, "drawdown");
  const maxDrawdown = finite(input.maxDrawdown, "maxDrawdown");
  const marketDataAgeMs = finite(input.marketDataAgeMs, "marketDataAgeMs");
  const maxMarketDataAgeMs = finite(input.maxMarketDataAgeMs, "maxMarketDataAgeMs");
  if (
    maxAbsoluteExposure <= 0 ||
    maxDailyLoss <= 0 ||
    maxDrawdown <= 0 ||
    maxDrawdown > 1 ||
    dailyLoss < 0 ||
    drawdown < 0 ||
    drawdown > 1 ||
    marketDataAgeMs < 0 ||
    maxMarketDataAgeMs < 0 ||
    !Number.isSafeInteger(marketDataAgeMs) ||
    !Number.isSafeInteger(maxMarketDataAgeMs) ||
    maxMarketDataAgeMs > 86_400_000
  ) {
    throw new RangeError("Risk policy limits or observed risk values are outside valid bounds.");
  }
  const reasons = [];
  if (!input.accountEnabled) reasons.push("account_disabled");
  if (!input.strategyEnabled) reasons.push("strategy_disabled");
  if (input.killSwitchActive) reasons.push("kill_switch_active");
  if (marketDataAgeMs > maxMarketDataAgeMs) reasons.push("market_data_stale");
  if (Math.abs(proposedExposure) > maxAbsoluteExposure) reasons.push("absolute_exposure_limit");
  if (dailyLoss >= maxDailyLoss) reasons.push("daily_loss_limit");
  if (drawdown >= maxDrawdown) reasons.push("drawdown_limit");
  return Object.freeze({
    allowed: reasons.length === 0,
    policyVersion,
    reasons: Object.freeze(reasons),
    observed: Object.freeze({ currentExposure, proposedExposure, dailyLoss, drawdown, marketDataAgeMs }),
  });
}
/** Strict OQ-18 gate: <=15% drawdown, <=3% daily loss, <=3 positions and a stop on entries. */
export function evaluateAutonomousRiskGate(input) {
  assertOnlyKeys(
    input,
    [
      "policyVersion",
      "accountEnabled",
      "strategyEnabled",
      "killSwitchActive",
      "currentExposure",
      "proposedExposure",
      "maxAbsoluteExposure",
      "dailyLoss",
      "maxDailyLoss",
      "drawdown",
      "maxDrawdown",
      "marketDataAgeMs",
      "maxMarketDataAgeMs",
      "dailyLossFraction",
      "openPositions",
      "maxOpenPositions",
      "stopAttached",
      "emergencyStopLatched",
      "policy",
    ],
    "Autonomous risk proposal",
  );
  const dailyLossFraction = finite(input.dailyLossFraction, "dailyLossFraction");
  const openPositions = input.openPositions;
  const maxOpenPositions = input.maxOpenPositions ?? 3;
  if (
    !Number.isSafeInteger(openPositions) ||
    openPositions < 0 ||
    !Number.isSafeInteger(maxOpenPositions) ||
    maxOpenPositions < 1 ||
    maxOpenPositions > 3
  )
    throw new RangeError("Open positions must be integers and the configured maximum cannot exceed three.");
  if (typeof input.stopAttached !== "boolean")
    throw new TypeError("stopAttached must be explicitly boolean.");
  if (typeof input.emergencyStopLatched !== "boolean")
    throw new TypeError("emergencyStopLatched must be explicitly boolean.");
  if (dailyLossFraction < 0 || dailyLossFraction > 1)
    throw new RangeError("dailyLossFraction must be between zero and one.");
  const policy = input.policy ?? {};
  assertOnlyKeys(policy, ["maxDailyLossFraction", "maxDrawdown"], "Autonomous risk policy");
  const maxDailyLossFraction = policy.maxDailyLossFraction ?? 0.03;
  const maxDrawdown = policy.maxDrawdown ?? 0.15;
  finite(maxDailyLossFraction, "policy.maxDailyLossFraction");
  finite(maxDrawdown, "policy.maxDrawdown");
  if (maxDailyLossFraction <= 0 || maxDailyLossFraction > 0.03 || maxDrawdown <= 0 || maxDrawdown > 0.15) {
    throw new RangeError("Autonomous risk limits may not exceed 3% daily loss or 15% drawdown.");
  }
  const base = evaluateRiskProposal({
    policyVersion: input.policyVersion,
    accountEnabled: input.accountEnabled,
    strategyEnabled: input.strategyEnabled,
    killSwitchActive: input.killSwitchActive,
    currentExposure: input.currentExposure,
    proposedExposure: input.proposedExposure,
    maxAbsoluteExposure: input.maxAbsoluteExposure,
    dailyLoss: input.dailyLoss,
    maxDailyLoss: input.maxDailyLoss,
    drawdown: input.drawdown,
    maxDrawdown,
    marketDataAgeMs: input.marketDataAgeMs,
    maxMarketDataAgeMs: input.maxMarketDataAgeMs,
  });
  const reasons = [...base.reasons];
  if (dailyLossFraction >= maxDailyLossFraction) reasons.push("autonomous_daily_loss_limit");
  const absoluteExposureIncrease = Math.abs(input.proposedExposure) > Math.abs(input.currentExposure);
  const exposureDirectionReversal =
    input.currentExposure !== 0 &&
    input.proposedExposure !== 0 &&
    Math.sign(input.currentExposure) !== Math.sign(input.proposedExposure);
  const opensNewPosition =
    input.proposedExposure !== 0 && (input.currentExposure === 0 || exposureDirectionReversal);
  // Position capacity counts newly opened directional positions, not additions
  // to an already-open position. Exposure increases still require a protective
  // stop, and a direction reversal consumes a new position slot.
  const opensOrIncreasesRisk = absoluteExposureIncrease || exposureDirectionReversal;
  if (openPositions >= maxOpenPositions && opensNewPosition) reasons.push("open_position_limit");
  if (opensOrIncreasesRisk && !input.stopAttached) reasons.push("protective_stop_missing");
  if (input.emergencyStopLatched) reasons.push("emergency_stop_latched");
  return Object.freeze({
    allowed: reasons.length === 0,
    policyVersion: base.policyVersion,
    reasons: Object.freeze([...new Set(reasons)]),
    observed: Object.freeze({
      ...base.observed,
      dailyLossFraction,
      openPositions,
      maxOpenPositions,
      stopAttached: input.stopAttached,
    }),
    limits: Object.freeze({ maxDrawdown, maxDailyLossFraction, maxOpenPositions }),
  });
}
/** In-memory latch for tests/paper only; production requires durable transactional state. */
export function createEmergencyStopLatch(options = {}) {
  assertOnlyKeys(options, ["maxDrawdown", "maxDailyLossFraction"], "Emergency-stop options");
  const { maxDrawdown = 0.15, maxDailyLossFraction = 0.03 } = options;
  if (
    !Number.isFinite(maxDrawdown) ||
    maxDrawdown <= 0 ||
    maxDrawdown > 0.15 ||
    !Number.isFinite(maxDailyLossFraction) ||
    maxDailyLossFraction <= 0 ||
    maxDailyLossFraction > 0.03
  ) {
    throw new RangeError("Emergency limits may not exceed 15% drawdown or 3% daily loss.");
  }
  let latched = false;
  let reason = null;
  return Object.freeze({
    observe(input = {}) {
      assertOnlyKeys(input, ["drawdown", "dailyLossFraction"], "Emergency-stop observation");
      const { drawdown, dailyLossFraction } = input;
      finite(drawdown, "drawdown");
      finite(dailyLossFraction, "dailyLossFraction");
      if (drawdown < 0 || drawdown > 1 || dailyLossFraction < 0 || dailyLossFraction > 1)
        throw new RangeError("Observed loss values must be between zero and one.");
      if (drawdown >= maxDrawdown) {
        latched = true;
        reason = "drawdown_limit";
      }
      if (dailyLossFraction >= maxDailyLossFraction) {
        latched = true;
        reason = "daily_loss_limit";
      }
      return Object.freeze({ latched, reason });
    },
    restart(input = {}) {
      assertOnlyKeys(
        input,
        ["manualConfirmation", "drawdown", "dailyLossFraction"],
        "Emergency-stop restart",
      );
      const { manualConfirmation, drawdown, dailyLossFraction } = input;
      if (manualConfirmation !== true)
        return Object.freeze({ restarted: false, reason: "manual_confirmation_required" });
      finite(drawdown, "drawdown");
      finite(dailyLossFraction, "dailyLossFraction");
      if (drawdown < 0 || drawdown > 1 || dailyLossFraction < 0 || dailyLossFraction > 1) {
        throw new RangeError("Observed loss values must be between zero and one.");
      }
      if (drawdown >= maxDrawdown || dailyLossFraction >= maxDailyLossFraction)
        return Object.freeze({ restarted: false, reason: "risk_limits_still_breached" });
      latched = false;
      reason = null;
      return Object.freeze({ restarted: true, reason: null });
    },
    status() {
      return Object.freeze({ latched, reason });
    },
  });
}
