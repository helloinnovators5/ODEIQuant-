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
