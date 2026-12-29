import { describe, expect, it } from "vitest";
import { authorizeLiveExecution, createExecutionIntent, replayIntent } from "./algorithmic-trading.mjs";

const base = {
  strategyVersion: "trend-follow-1.4.2",
  instrument: "AAPL",
  side: "buy",
  quantity: 100,
  limitPriceMinor: 18_450,
  idempotencyKey: "intent_2026_12_07_0001",
  riskEvaluation: { allowed: true, reasons: [] },
};

describe("OQ-11 algorithmic trading engine", () => {
  it("creates a simulation-only intent once risk has allowed it", () => {
    const result = createExecutionIntent(base);
    expect(result.accepted).toBe(true);
    expect(result.simulationOnly).toBe(true);
    expect(result.intent.notionalMinor).toBe(1_845_000);
    expect(result.intent.mode).toBe("simulation");
    expect(Object.isFrozen(result.intent)).toBe(true);
  });

  it("carries the independent risk reasons through a refusal", () => {
    const denied = createExecutionIntent({
      ...base,
      riskEvaluation: { allowed: false, reasons: ["kill_switch_active", "drawdown_limit"] },
    });
    expect(denied.accepted).toBe(false);
    expect(denied.reasons).toEqual(["risk_denied", "risk:kill_switch_active", "risk:drawdown_limit"]);
  });

  it("requires a separate unexpired live approval", () => {
    expect(
      authorizeLiveExecution({
        approval: { scope: "live:execute", approvedBy: "risk-officer-1", expiresAtMs: 2_000 },
        nowMs: 1_000,
      }).authorized,
    ).toBe(true);
    expect(() => authorizeLiveExecution({ approval: null })).toThrow(/approval record/);
    expect(() =>
      authorizeLiveExecution({ approval: { scope: "paper", approvedBy: "x", expiresAtMs: 2_000 } }),
    ).toThrow(/live:execute scope/);
    expect(() =>
      authorizeLiveExecution({
        approval: { scope: "live:execute", approvedBy: "x", expiresAtMs: 1_000 },
        nowMs: 1_000,
      }),
    ).toThrow(/expired/);
    for (const nowMs of [Number.NaN, Number.POSITIVE_INFINITY, -1, 1_000.5]) {
      expect(() =>
        authorizeLiveExecution({
          approval: { scope: "live:execute", approvedBy: "risk-officer-1", expiresAtMs: 2_000 },
          nowMs,
        }),
      ).toThrow(/valid epoch-millisecond clock/);
    }
  });

  it("refuses a live intent that carries no separate approval", () => {
    const unapproved = createExecutionIntent({ ...base, mode: "live" });
    expect(unapproved.accepted).toBe(false);
    expect(unapproved.simulationOnly).toBe(false);
    expect(unapproved.reasons).toEqual(["live_approval_invalid"]);

    const approved = createExecutionIntent({
      ...base,
      mode: "live",
      approval: { scope: "live:execute", approvedBy: "risk-officer-1", expiresAtMs: 2_000 },
      nowMs: 1_000,
    });
    expect(approved.accepted).toBe(true);
    expect(approved.intent.mode).toBe("live");
  });

  it("replays deterministically by idempotency key and rejects bad input", () => {
    const intent = createExecutionIntent(base).intent;
    expect(replayIntent(intent, { expectedIdempotencyKey: base.idempotencyKey }).replay).toBe(true);
    expect(replayIntent(intent, { expectedIdempotencyKey: "other_key_0001" }).replay).toBe(false);
    expect(
      replayIntent(intent, {
        expectedIdempotencyKey: base.idempotencyKey,
        expectedIntent: { ...intent, quantity: intent.quantity + 1 },
      }),
    ).toMatchObject({ replay: false, conflict: true });
    expect(() => createExecutionIntent({ ...base, quantity: 0 })).toThrow(/quantity/);
    expect(() => createExecutionIntent({ ...base, quantity: Number.MAX_SAFE_INTEGER })).toThrow(
      /safe integer range/,
    );
    expect(() => createExecutionIntent({ ...base, idempotencyKey: "short" })).toThrow(/idempotency/);
    expect(() => createExecutionIntent({ ...base, side: "hold" })).toThrow(/side/);
  });
});
