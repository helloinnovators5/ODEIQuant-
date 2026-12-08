import { describe, expect, it } from "vitest";
import {
  SETTLEMENT_EVIDENCE,
  advanceSettlement,
  listSettlementStates,
  reconcileSettlement,
} from "./treasury.mjs";

describe("OQ-20 treasury and settlement", () => {
  it("follows the settlement state machine", () => {
    expect(advanceSettlement({ settlement: { state: "instructed" }, event: "confirmed" })).toEqual({
      allowed: true,
      from: "instructed",
      to: "confirmed",
      reasons: [],
    });
    expect(advanceSettlement({ settlement: { state: "settled" }, event: "confirmed" }).reasons).toEqual([
      "illegal_transition",
    ]);
    expect(listSettlementStates()).toEqual(["instructed", "confirmed", "settled", "failed", "cancelled"]);
  });

  it("will not settle without an unexpired, attributed settlement approval", () => {
    expect(advanceSettlement({ settlement: { state: "confirmed" }, event: "settled" }).reasons).toEqual([
      "settlement_approval_missing",
    ]);
    expect(
      advanceSettlement({
        settlement: { state: "confirmed" },
        event: "settled",
        approval: { scope: "settlement:approve", expiresAtMs: 1_000 },
        nowMs: 2_000,
      }).reasons,
    ).toEqual(["settlement_approval_expired"]);
    expect(
      advanceSettlement({
        settlement: { state: "confirmed" },
        event: "settled",
        approval: { scope: "settlement:approve", expiresAtMs: 5_000 },
        nowMs: 1_000,
      }).reasons,
    ).toEqual(["settlement_approver_missing"]);
    expect(
      advanceSettlement({
        settlement: { state: "confirmed" },
        event: "settled",
        approval: { scope: "settlement:approve", expiresAtMs: 5_000, approvedBy: "admin-1" },
        nowMs: 1_000,
      }).allowed,
    ).toBe(true);
  });

  it("reconciles confirmed amounts separately from payment success", () => {
    expect(reconcileSettlement({ expectedMinor: 100_000, confirmedMinor: 100_000 })).toEqual({
      reconciled: true,
      differenceMinor: 0,
      withinTolerance: true,
      toleranceMinor: 0,
    });
    expect(
      reconcileSettlement({ expectedMinor: 100_000, confirmedMinor: 99_995, toleranceMinor: 10 }),
    ).toMatchObject({ reconciled: true, differenceMinor: -5 });
    expect(reconcileSettlement({ expectedMinor: 100_000, confirmedMinor: 99_995 }).reconciled).toBe(false);
  });

  it("validates states, amounts and required evidence", () => {
    expect(() => advanceSettlement({ settlement: { state: "lost" }, event: "settled" })).toThrow(/lifecycle/);
    expect(() => reconcileSettlement({ expectedMinor: -1, confirmedMinor: 0 })).toThrow(/non-negative/);
    expect(SETTLEMENT_EVIDENCE).toContain("provider_reference");
  });
});
