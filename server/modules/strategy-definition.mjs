const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STRATEGY_KEY = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const METRICS = new Set(["close", "volume", "sma", "ema", "rsi", "macd", "macd_signal", "macd_histogram"]);
const COMPARISONS = new Set(["gt", "gte", "lt", "lte", "eq", "crosses_above", "crosses_below"]);
const BOOLEAN_OPS = new Set(["and", "or"]);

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
  return value;
}

function assertDenseDataArray(value, label) {
  try {
    if (!Array.isArray(value)) throw new TypeError(`${label} must be an array.`);
    for (const key of Reflect.ownKeys(value)) {
      if (key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        typeof key !== "string" ||
        !/^(0|[1-9]\d*)$/.test(key) ||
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
    if (error instanceof TypeError && /array|symbols|accessors|sparse/.test(error.message)) throw error;
    throw new TypeError(`${label} must be a safe data array.`);
  }
  return value;
}

function assertOnlyKeys(value, allowed, label) {
  assertPlainDataRecord(value, label);
  const unknown = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unknown.length > 0) throw new TypeError(`${label} contains unsupported fields: ${unknown.join(", ")}.`);
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

function normalizeOperand(value) {
  assertPlainDataRecord(value, "Strategy operand");
  if (Object.keys(value).length === 1 && Object.hasOwn(value, "value")) {
    if (typeof value.value !== "number" || !Number.isFinite(value.value)) {
      throw new TypeError("Numeric strategy literals must be finite.");
    }
    return { value: value.value };
  }
  if (Object.keys(value).every((key) => ["metric", "period"].includes(key)) && METRICS.has(value.metric)) {
    const requiresPeriod = ["sma", "ema", "rsi"].includes(value.metric);
    if (requiresPeriod && (!Number.isSafeInteger(value.period) || value.period < 2 || value.period > 500)) {
      throw new RangeError("Indicator periods must be integers between 2 and 500.");
    }
    if (!requiresPeriod && value.period !== undefined) {
      throw new TypeError("This strategy metric does not accept a period.");
    }
    return { metric: value.metric, ...(requiresPeriod ? { period: value.period } : {}) };
  }
  throw new TypeError("Strategy operand is not in the supported declarative language.");
}

function normalizeExpression(expression, state, depth = 0) {
  state.nodes += 1;
  if (state.nodes > 128 || depth > 8) throw new RangeError("Strategy expression exceeds complexity limits.");
  if (!expression || typeof expression !== "object" || Array.isArray(expression)) {
    throw new TypeError("Strategy expression must be a typed object.");
  }
  assertPlainDataRecord(expression, "Strategy expression");
  if (BOOLEAN_OPS.has(expression.op)) {
    assertOnlyKeys(expression, ["op", "args"], "Boolean expression");
    assertDenseDataArray(expression.args, "Boolean expression arguments");
    if (expression.args.length < 2 || expression.args.length > 8) {
      throw new RangeError("Boolean expressions require between 2 and 8 child expressions.");
    }
    return {
      op: expression.op,
      args: expression.args.map((child) => normalizeExpression(child, state, depth + 1)),
    };
  }
  if (expression.op === "not") {
    assertOnlyKeys(expression, ["op", "arg"], "Negation expression");
    return { op: "not", arg: normalizeExpression(expression.arg, state, depth + 1) };
  }
  if (COMPARISONS.has(expression.op)) {
    assertOnlyKeys(expression, ["op", "left", "right"], "Comparison expression");
    return {
      op: expression.op,
      left: normalizeOperand(expression.left),
      right: normalizeOperand(expression.right),
    };
  }
  throw new TypeError("Strategy expression operator is not allowlisted.");
}

/**
 * Validate and normalize a declarative strategy. Arbitrary source code,
 * eval/Function, imports, network calls and custom operators are not accepted.
 */
export function validateStrategyDefinition(input) {
  assertPlainDataRecord(input, "Strategy definition");
  assertOnlyKeys(
    input,
    ["strategyId", "version", "name", "instrumentId", "interval", "rules", "risk"],
    "Strategy definition",
  );
  if (
    typeof input.strategyId !== "string" ||
    !UUID.test(input.strategyId) ||
    !Number.isSafeInteger(input.version) ||
    input.version < 1 ||
    input.version > 1_000_000 ||
    typeof input.name !== "string" ||
    input.name.trim().length < 2 ||
    input.name.length > 120 ||
    typeof input.instrumentId !== "string" ||
    !STRATEGY_KEY.test(input.instrumentId) ||
    !["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"].includes(input.interval)
  ) {
    throw new TypeError("Strategy identity, version, instrument or interval is invalid.");
  }
  assertDenseDataArray(input.rules, "Strategy rules");
  if (input.rules.length < 1 || input.rules.length > 20) {
    throw new RangeError("A strategy must contain between 1 and 20 rules.");
  }
  if (!input.risk || typeof input.risk !== "object" || Array.isArray(input.risk)) {
    throw new TypeError("Explicit strategy risk constraints are required.");
  }
  assertPlainDataRecord(input.risk, "Strategy risk");
  assertOnlyKeys(
    input.risk,
    ["maxPositionFraction", "stopLossFraction", "takeProfitFraction"],
    "Strategy risk",
  );
  const maxPositionFraction = input.risk.maxPositionFraction;
  const stopLossFraction = input.risk.stopLossFraction;
  const takeProfitFraction = input.risk.takeProfitFraction;
  if (
    ![maxPositionFraction, stopLossFraction, takeProfitFraction].every(Number.isFinite) ||
    maxPositionFraction <= 0 ||
    maxPositionFraction > 1 ||
    stopLossFraction <= 0 ||
    stopLossFraction > 1 ||
    takeProfitFraction <= 0 ||
    takeProfitFraction > 10
  ) {
    throw new RangeError("Strategy risk fractions are outside permitted bounds.");
  }

  const ruleIds = new Set();
  const state = { nodes: 0 };
  const rules = input.rules.map((rule) => {
    assertPlainDataRecord(rule, "Strategy rule");
    if (
      typeof rule.id !== "string" ||
      !/^[a-z][a-z0-9_-]{1,39}$/.test(rule.id) ||
      ruleIds.has(rule.id) ||
      !["entry", "exit"].includes(rule.action)
    ) {
      throw new TypeError("Strategy rule identity or action is invalid.");
    }
    assertOnlyKeys(rule, ["id", "action", "expression"], "Strategy rule");
    ruleIds.add(rule.id);
    return {
      id: rule.id,
      action: rule.action,
      expression: normalizeExpression(rule.expression, state),
    };
  });

  return deepFreeze({
    strategyId: input.strategyId.toLowerCase(),
    version: input.version,
    name: input.name.trim(),
    instrumentId: input.instrumentId,
    interval: input.interval,
    rules,
    risk: { maxPositionFraction, stopLossFraction, takeProfitFraction },
    language: "odei-strategy-ast-v1",
  });
}
