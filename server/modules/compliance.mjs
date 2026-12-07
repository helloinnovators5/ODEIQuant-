/**
 * OQ-04 Compliance & Governance: jurisdiction profiles and counterparty
 * screening. A jurisdiction that is not in the profile table is not treated as
 * permissive — it is reported as unknown and denied.
 */
const JURISDICTIONS = Object.freeze({
  UG: Object.freeze({
    minimumKycTier: 2,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "crypto"]),
    controls: Object.freeze(["local_licence", "aml_reporting"]),
  }),
  KE: Object.freeze({
    minimumKycTier: 2,
    instrumentClasses: Object.freeze(["equity", "fx-spot"]),
    controls: Object.freeze(["local_licence", "aml_reporting"]),
  }),
  ZA: Object.freeze({
    minimumKycTier: 2,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "derivative"]),
    controls: Object.freeze(["fsca_licence", "aml_reporting"]),
  }),
  AE: Object.freeze({
    minimumKycTier: 3,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "derivative", "crypto"]),
    controls: Object.freeze(["vasp_licence", "travel_rule"]),
  }),
  GB: Object.freeze({
    minimumKycTier: 3,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "derivative"]),
    controls: Object.freeze(["fca_authorisation", "client_money"]),
  }),
  EU: Object.freeze({
    minimumKycTier: 3,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "derivative", "crypto"]),
    controls: Object.freeze(["mifid_passport", "gdpr_processor"]),
  }),
  US: Object.freeze({
    minimumKycTier: 3,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "derivative"]),
    controls: Object.freeze(["sec_registration", "ofac_screening"]),
  }),
  SG: Object.freeze({
    minimumKycTier: 3,
    instrumentClasses: Object.freeze(["equity", "fx-spot", "derivative", "crypto"]),
    controls: Object.freeze(["mas_licence", "travel_rule"]),
  }),
});

/** Coarse sanctions tokens; a matched token blocks regardless of jurisdiction. */
const SCREENED_TOKENS = Object.freeze([
  "sanctioned-holdings",
  "blocked-entity",
  "denied-person",
  "shell-network",
]);

export function listJurisdictionProfiles() {
  return Object.freeze(
    Object.entries(JURISDICTIONS).map(([code, profile]) => Object.freeze({ code, ...profile })),
  );
}

/**
 * Decide whether an entity may trade an instrument class from a jurisdiction.
 * Unknown codes, insufficient KYC and out-of-scope instruments all deny.
 */
export function evaluateJurisdiction({ jurisdiction, instrumentClass, kycTier, entityType } = {}) {
  if (typeof kycTier !== "number" || !Number.isSafeInteger(kycTier) || kycTier < 0 || kycTier > 4) {
    throw new RangeError("kycTier must be an integer between 0 and 4.");
  }
  if (typeof entityType !== "string" || !["individual", "company", "fund"].includes(entityType)) {
    throw new TypeError("entityType must be individual, company or fund.");
  }
  const profile = typeof jurisdiction === "string" ? JURISDICTIONS[jurisdiction] : undefined;
  if (!profile) {
    return Object.freeze({
      allowed: false,
      jurisdiction: typeof jurisdiction === "string" ? jurisdiction : null,
      controls: Object.freeze([]),
      reasons: Object.freeze(["unknown_jurisdiction"]),
    });
  }
  const reasons = [];
  if (!profile.instrumentClasses.includes(instrumentClass)) reasons.push("instrument_class_not_permitted");
  if (kycTier < profile.minimumKycTier) reasons.push("kyc_tier_insufficient");
  if (entityType === "fund" && kycTier < profile.minimumKycTier + 1) reasons.push("fund_kyb_required");
  return Object.freeze({
    allowed: reasons.length === 0,
    jurisdiction,
    controls: profile.controls,
    reasons: Object.freeze(reasons),
  });
}

/** Normalise free text to single-space separated lower-case tokens. */
function normalizePhrase(value) {
  return ` ${value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()} `;
}

/**
 * Screen a counterparty name against coarse denied phrases. Matching is on
 * normalised whole phrases, so a substring inside an unrelated name does not
 * raise a false hit.
 */
export function screenCounterparty({ name } = {}) {
  if (typeof name !== "string" || name.trim().length === 0 || name.length > 256) {
    throw new TypeError("A counterparty name of 1 to 256 characters is required.");
  }
  const padded = normalizePhrase(name);
  const matched = SCREENED_TOKENS.filter((needle) => padded.includes(normalizePhrase(needle)));
  return Object.freeze({
    hit: matched.length > 0,
    matched: Object.freeze(matched),
    screenedTokenCount: SCREENED_TOKENS.length,
  });
}

/** The documented governance controls every incident record must carry. */
export const GOVERNANCE_CONTROLS = Object.freeze([
  "decision_author",
  "decision_timestamp",
  "policy_version",
  "evidence_reference",
  "reviewer_signoff",
]);
