import { describe, expect, it } from "vitest";
import {
  REQUIRED_ACCEPTANCE_EVIDENCE_KINDS,
  summarizeAcceptanceEvidence,
} from "./moduleAcceptanceEvidence";

describe("module acceptance evidence summary", () => {
  it("reports all required evidence as missing when no records exist", () => {
    const summary = summarizeAcceptanceEvidence();

    expect(summary).toEqual({
      recorded: 0,
      required: 6,
      complete: false,
      missing: [...REQUIRED_ACCEPTANCE_EVIDENCE_KINDS],
    });
  });

  it("counts only distinct required evidence kinds", () => {
    const summary = summarizeAcceptanceEvidence([
      { kind: "unit_tests" },
      { kind: "unit_tests" },
      { kind: "runtime_health" },
      { kind: "unknown_kind" },
    ]);

    expect(summary.recorded).toBe(2);
    expect(summary.required).toBe(6);
    expect(summary.complete).toBe(false);
    expect(summary.missing).toContain("security_review");
  });

  it("marks the evidence set complete only when every required kind is present", () => {
    const summary = summarizeAcceptanceEvidence(
      REQUIRED_ACCEPTANCE_EVIDENCE_KINDS.map((kind) => ({ kind })),
    );

    expect(summary.recorded).toBe(6);
    expect(summary.complete).toBe(true);
    expect(summary.missing).toEqual([]);
  });
});
