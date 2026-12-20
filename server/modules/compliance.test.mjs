import { describe, expect, it } from "vitest";
import {
  GOVERNANCE_CONTROLS,
  evaluateJurisdiction,
  listJurisdictionProfiles,
  screenCounterparty,
} from "./compliance.mjs";

describe("OQ-04 compliance and governance", () => {
  it("permits a licensed jurisdiction only at the required KYC tier", () => {
    const allowed = evaluateJurisdiction({
      jurisdiction: "UG",
      instrumentClass: "equity",
      kycTier: 2,
      entityType: "company",
    });
    expect(allowed.allowed).toBe(true);
    expect(allowed.controls).toContain("aml_reporting");

    const lowKyc = evaluateJurisdiction({
      jurisdiction: "UG",
      instrumentClass: "equity",
      kycTier: 1,
      entityType: "company",
    });
    expect(lowKyc.reasons).toEqual(["kyc_tier_insufficient"]);
  });

  it("denies unknown jurisdictions, out-of-scope instruments and under-tiered funds", () => {
    expect(
      evaluateJurisdiction({
        jurisdiction: "ZZ",
        instrumentClass: "equity",
        kycTier: 4,
        entityType: "company",
      }).reasons,
    ).toEqual(["unknown_jurisdiction"]);
    expect(
      evaluateJurisdiction({
        jurisdiction: "KE",
        instrumentClass: "derivative",
        kycTier: 4,
        entityType: "company",
      }).reasons,
    ).toEqual(["instrument_class_not_permitted"]);
    expect(
      evaluateJurisdiction({
        jurisdiction: "GB",
        instrumentClass: "equity",
        kycTier: 3,
        entityType: "fund",
      }).reasons,
    ).toEqual(["fund_kyb_required"]);
  });

  it("screens counterparty phrases without matching incidental substrings", () => {
    expect(screenCounterparty({ name: "Acme Blocked-Entity Holdings" }).matched).toEqual(["blocked-entity"]);
    expect(screenCounterparty({ name: "Blockedentity Holdings" }).hit).toBe(false);
    expect(screenCounterparty({ name: "Ordinary Trading Ltd" }).hit).toBe(false);
    expect(() => screenCounterparty({ name: "  " })).toThrow(/counterparty name/);
  });

  it("publishes the jurisdiction table and the required governance controls", () => {
    const profiles = listJurisdictionProfiles();
    expect(profiles).toHaveLength(8);
    expect(profiles.find((profile) => profile.code === "EU")?.minimumKycTier).toBe(3);
    expect(GOVERNANCE_CONTROLS).toContain("reviewer_signoff");
    expect(() =>
      evaluateJurisdiction({
        jurisdiction: "UG",
        instrumentClass: "equity",
        kycTier: 9,
        entityType: "company",
      }),
    ).toThrow(/kycTier/);
  });
});

import { validateGovernanceDecision } from "./compliance.mjs";

describe("OQ-04 governance decision evidence", () => {
  const validDecision = {
    decisionAuthor: "operator-1",
    decisionTimestamp: "2026-12-20T12:00:00.000Z",
    policyVersion: "policy-2.1",
    evidenceReference: "evidence:case-123",
    reviewerSignoff: { reviewerId: "reviewer-2", signedAt: "2026-12-20T12:05:00.000Z" },
  };

  it("accepts complete, independently reviewed and attributed decisions", () => {
    expect(validateGovernanceDecision(validDecision)).toEqual({ valid: true, violations: [] });
  });

  it("rejects self-review, non-HTTPS evidence and missing policy provenance", () => {
    const invalid = validateGovernanceDecision({
      ...validDecision,
      evidenceReference: "http://unsafe.example/evidence",
      policyVersion: "",
      reviewerSignoff: { reviewerId: "operator-1", signedAt: "2026-12-20T12:05:00.000Z" },
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.violations).toEqual(
      expect.arrayContaining([
        "policy_version_invalid",
        "evidence_reference_invalid",
        "independent_reviewer_required",
      ]),
    );
  });

  it("rejects invalid timestamps and malformed reviewer records", () => {
    expect(
      validateGovernanceDecision({
        ...validDecision,
        decisionTimestamp: "yesterday",
        reviewerSignoff: null,
      }).violations,
    ).toEqual(expect.arrayContaining(["decision_timestamp_invalid", "reviewer_signoff_missing"]));
  });
});
