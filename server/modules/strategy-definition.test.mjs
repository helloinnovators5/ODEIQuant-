import { describe, expect, it } from "vitest";
import { validateStrategyDefinition } from "./strategy-definition.mjs";

const base = {
  strategyId: "00000000-0000-4000-8000-000000000101",
  version: 1,
  name: "RSI mean reversion",
  instrumentId: "SOL-USD",
  interval: "1h",
  rules: [
    {
      id: "entry_rsi_low",
      action: "entry",
      expression: {
        op: "and",
        args: [
          { op: "lt", left: { metric: "rsi", period: 14 }, right: { value: 30 } },
          { op: "gt", left: { metric: "close" }, right: { value: 0 } },
        ],
      },
    },
  ],
  risk: { maxPositionFraction: 0.1, stopLossFraction: 0.02, takeProfitFraction: 0.05 },
};

describe("OQ-10 declarative strategy definition", () => {
  it("normalizes and deeply freezes a typed strategy AST with explicit risk constraints", () => {
    const result = validateStrategyDefinition(base);
    expect(result.language).toBe("odei-strategy-ast-v1");
    expect(result.rules[0].expression.op).toBe("and");
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.rules[0].expression.args[0])).toBe(true);
  });

  it("rejects accessor-backed strategy data without executing getters", () => {
    let getterCalled = false;
    const unsafe = { ...base };
    Object.defineProperty(unsafe, "name", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted strategy getter executed");
      },
    });
    expect(() => validateStrategyDefinition(unsafe)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);

    const unsafeArgs = [...base.rules[0].expression.args];
    Object.defineProperty(unsafeArgs, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted array getter executed");
      },
    });
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [
          {
            ...base.rules[0],
            expression: { op: "and", args: unsafeArgs },
          },
        ],
      }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects arbitrary code, unknown operators, unsupported metrics and invalid periods", () => {
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [{ ...base.rules[0], expression: { op: "eval", source: "process.exit()" } }],
      }),
    ).toThrow(/operator/);
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [
          { ...base.rules[0], expression: { op: "gt", left: { metric: "shell" }, right: { value: 1 } } },
        ],
      }),
    ).toThrow(/operand/);
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [
          {
            ...base.rules[0],
            expression: { op: "gt", left: { metric: "rsi", period: 1 }, right: { value: 1 } },
          },
        ],
      }),
    ).toThrow(/periods/);
  });

  it("rejects duplicate rules, missing risk limits and out-of-range allocations", () => {
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [base.rules[0], base.rules[0]],
      }),
    ).toThrow(/rule identity/);
    expect(() => validateStrategyDefinition({ ...base, risk: undefined })).toThrow(/risk constraints/);
    expect(() =>
      validateStrategyDefinition({
        ...base,
        risk: { ...base.risk, maxPositionFraction: 1.1 },
      }),
    ).toThrow(/risk fractions/);
  });

  it("rejects deeply nested and oversized strategy expressions", () => {
    let expression = { op: "gt", left: { metric: "close" }, right: { value: 1 } };
    for (let i = 0; i < 10; i += 1) expression = { op: "not", arg: expression };
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [{ ...base.rules[0], expression }],
      }),
    ).toThrow(/complexity/);
  });
});

describe("OQ-10 strict strategy schema", () => {
  it("rejects unknown strategy, risk, rule and expression properties", () => {
    expect(() => validateStrategyDefinition({ ...base, unexpected: true })).toThrow(/unsupported fields/);
    expect(() =>
      validateStrategyDefinition({
        ...base,
        risk: { ...base.risk, allowLeverage: true },
      }),
    ).toThrow(/Strategy risk.*unsupported fields/);
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [{ ...base.rules[0], priority: 1 }],
      }),
    ).toThrow(/Strategy rule.*unsupported fields/);
    expect(() =>
      validateStrategyDefinition({
        ...base,
        rules: [
          {
            ...base.rules[0],
            expression: { ...base.rules[0].expression, source: "ignored" },
          },
        ],
      }),
    ).toThrow(/Boolean expression.*unsupported fields/);
  });
});
