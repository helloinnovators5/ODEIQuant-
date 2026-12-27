import { describe, expect, it } from "vitest";
import { assertPublishable, checkEntitlement, classifyStrategyRisk } from "./strategy-marketplace.mjs";

const licence = {
  status: "active",
  versions: ["1.0.0", "1.1.0"],
  expiresAtMs: 10_000,
  seats: 5,
  seatsUsed: 2,
};

describe("OQ-21 strategy marketplace", () => {
  it("grants access only to a licensed version of a live licence", () => {
    expect(checkEntitlement({ licence, strategyVersion: "1.1.0", nowMs: 1_000 })).toEqual({
      allowed: true,
      strategyVersion: "1.1.0",
      reasons: [],
    });
    expect(checkEntitlement({ licence, strategyVersion: "2.0.0", nowMs: 1_000 }).reasons).toEqual([
      "version_not_licensed",
    ]);
  });

  it("denies suspended, expired and over-seated licences", () => {
    expect(
      checkEntitlement({
        licence: { ...licence, status: "suspended" },
        strategyVersion: "1.0.0",
        nowMs: 1_000,
      }).reasons,
    ).toEqual(["licence_suspended"]);
    expect(checkEntitlement({ licence, strategyVersion: "1.0.0", nowMs: 10_000 }).reasons).toEqual([
      "licence_expired",
    ]);
    expect(
      checkEntitlement({ licence: { ...licence, seatsUsed: 5 }, strategyVersion: "1.0.0", nowMs: 1_000 })
        .reasons,
    ).toEqual(["seat_limit_reached"]);
  });

  it("reports revoked licences distinctly from suspended licences", () => {
    expect(
      checkEntitlement({
        licence: { ...licence, status: "revoked" },
        strategyVersion: "1.0.0",
        nowMs: 1_000,
      }).reasons,
    ).toEqual(["licence_revoked"]);
  });

  it("classifies disclosed risk into the four published labels", () => {
    expect(classifyStrategyRisk({ maxDrawdownPct: 8, annualisedVolatilityPct: 12, leverage: 1 }).label).toBe(
      "low",
    );
    expect(classifyStrategyRisk({ maxDrawdownPct: 20, annualisedVolatilityPct: 25, leverage: 2 }).label).toBe(
      "moderate",
    );
    expect(classifyStrategyRisk({ maxDrawdownPct: 40, annualisedVolatilityPct: 50, leverage: 3 }).label).toBe(
      "high",
    );
    expect(classifyStrategyRisk({ maxDrawdownPct: 80, annualisedVolatilityPct: 90, leverage: 6 }).label).toBe(
      "restricted",
    );
    expect(() =>
      classifyStrategyRisk({ maxDrawdownPct: -1, annualisedVolatilityPct: 1, leverage: 1 }),
    ).toThrow(/non-negative/);
  });

  it("lists every unmet publication gate", () => {
    expect(
      assertPublishable({ riskReviewed: true, performanceDisclosed: true, ownerVerified: true }),
    ).toEqual({ publishable: true, missing: [] });
    expect(
      assertPublishable({ riskReviewed: false, performanceDisclosed: true, ownerVerified: false }),
    ).toEqual({ publishable: false, missing: ["riskReviewed", "ownerVerified"] });
    expect(() => assertPublishable({ riskReviewed: "yes" })).toThrow(/explicitly boolean/);
  });
});

describe("OQ-21 strict licence records", () => {
  it("rejects malformed version lists and inconsistent seat counts", () => {
    expect(() =>
      checkEntitlement({
        licence: { ...licence, versions: ["1.0.0", "1.0.0"] },
        strategyVersion: "1.0.0",
        nowMs: 1_000,
      }),
    ).toThrow(/unique/);
    expect(() =>
      checkEntitlement({
        licence: { ...licence, seats: 5, seatsUsed: -1 },
        strategyVersion: "1.0.0",
        nowMs: 1_000,
      }),
    ).toThrow(/seatsUsed/);
    expect(() =>
      checkEntitlement({
        licence: { ...licence, expiresAtMs: "never" },
        strategyVersion: "1.0.0",
        nowMs: 1_000,
      }),
    ).toThrow(/expiresAtMs/);
  });
});

describe("OQ-21 untrusted record boundaries", () => {
  it("rejects accessor-backed entitlement options and licence fields without invoking getters", () => {
    let getterCalled = false;
    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "licence", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted options getter executed");
      },
    });
    expect(() => checkEntitlement(unsafeOptions)).toThrow(/own data properties/);

    const unsafeLicence = { ...licence };
    Object.defineProperty(unsafeLicence, "status", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted licence getter executed");
      },
    });
    expect(() =>
      checkEntitlement({ licence: unsafeLicence, strategyVersion: "1.0.0", nowMs: 1_000 }),
    ).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects inherited and unsupported entitlement fields", () => {
    const inherited = Object.assign(Object.create({ status: "active" }), { versions: ["1.0.0"] });
    expect(() => checkEntitlement({ licence: inherited, strategyVersion: "1.0.0" })).toThrow(
      /plain data record/,
    );
    expect(() =>
      checkEntitlement({
        licence: { ...licence, providerOverride: true },
        strategyVersion: "1.0.0",
      }),
    ).toThrow(/unsupported field/);
  });

  it("rejects sparse, accessor-backed and extended version arrays without reading accessors", () => {
    const sparse = ["1.0.0", "unused", "1.1.0"];
    delete sparse[1];
    expect(() =>
      checkEntitlement({ licence: { ...licence, versions: sparse }, strategyVersion: "1.0.0" }),
    ).toThrow(/dense/);

    let getterCalled = false;
    const accessorVersions = ["1.0.0"];
    Object.defineProperty(accessorVersions, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("version getter executed");
      },
    });
    expect(() =>
      checkEntitlement({ licence: { ...licence, versions: accessorVersions }, strategyVersion: "1.0.0" }),
    ).toThrow(/data properties/);

    const extended = ["1.0.0"];
    extended.metadata = "unexpected";
    expect(() =>
      checkEntitlement({ licence: { ...licence, versions: extended }, strategyVersion: "1.0.0" }),
    ).toThrow(/dense/);
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed risk and publication records before reading values", () => {
    let getterCalled = false;
    const unsafeRisk = { annualisedVolatilityPct: 10, leverage: 1 };
    Object.defineProperty(unsafeRisk, "maxDrawdownPct", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("risk getter executed");
      },
    });
    expect(() => classifyStrategyRisk(unsafeRisk)).toThrow(/own data properties/);

    const unsafeGates = {};
    Object.defineProperty(unsafeGates, "riskReviewed", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("gate getter executed");
      },
    });
    expect(() => assertPublishable(unsafeGates)).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });
});
