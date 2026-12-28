import { describe, expect, it } from "vitest";
import { BASIS_COST_MODEL, detectBasisOpportunity } from "./arbitrage.mjs";

const base = {
  legs: [
    {
      venue: "ALPHA",
      side: "buy",
      priceMinor: 10_000,
      feeBps: 5,
      latencyMs: 10,
      depthUnits: 500,
      quoteAgeMs: 100,
    },
    {
      venue: "BETA",
      side: "sell",
      priceMinor: 10_200,
      feeBps: 5,
      latencyMs: 10,
      depthUnits: 400,
      quoteAgeMs: 100,
    },
  ],
  maxLatencyMs: 50,
  maxQuoteAgeMs: 500,
  minDepthUnits: 100,
  slippageBps: 2,
};

describe("OQ-12 arbitrage engine", () => {
  it("detects a basis trade after subtracting both fees and slippage", () => {
    const result = detectBasisOpportunity(base);
    expect(result.opportunity).toBe(true);
    expect(result.buyVenue).toBe("ALPHA");
    expect(result.sellVenue).toBe("BETA");
    expect(result.grossEdgeBps).toBe(200);
    expect(result.netEdgeBps).toBe(186);
    expect(result.executableUnits).toBe(400);
    expect(result.notionalMinor).toBe(4_000_000);
    expect(result.simulationOnly).toBe(true);
    expect(BASIS_COST_MODEL).toContain("both_venue_fees");
  });

  it("rejects stale quotes, excess latency and thin depth", () => {
    const stale = detectBasisOpportunity({
      ...base,
      maxQuoteAgeMs: 50,
    });
    expect(stale.opportunity).toBe(false);
    expect(stale.reasons).toEqual(["ALPHA_stale_quote", "BETA_stale_quote"]);

    const slow = detectBasisOpportunity({ ...base, maxLatencyMs: 5 });
    expect(slow.reasons).toEqual(["ALPHA_latency_exceeded", "BETA_latency_exceeded"]);

    const thin = detectBasisOpportunity({ ...base, minDepthUnits: 450 });
    expect(thin.reasons).toEqual(["BETA_insufficient_depth"]);
  });

  it("rejects an edge that does not survive costs", () => {
    const flat = detectBasisOpportunity({
      ...base,
      legs: [base.legs[0], { ...base.legs[1], priceMinor: 10_010 }],
    });
    expect(flat.netEdgeBps).toBe(-4);
    expect(flat.reasons).toEqual(["edge_below_costs"]);
  });

  it("validates legs and cost parameters", () => {
    expect(() => detectBasisOpportunity({ ...base, legs: [base.legs[0]] })).toThrow(/two venue legs/);
    expect(() =>
      detectBasisOpportunity({ ...base, legs: [base.legs[0], { ...base.legs[1], venue: "beta" }] }),
    ).toThrow(/venue/);
    expect(() =>
      detectBasisOpportunity({ ...base, legs: [base.legs[0], { ...base.legs[1], side: "buy" }] }),
    ).toThrow(/buy leg and one sell leg/);
    expect(() => detectBasisOpportunity({ ...base, slippageBps: 5_000 })).toThrow(/slippageBps/);
    expect(() =>
      detectBasisOpportunity({
        ...base,
        legs: [
          { ...base.legs[0], priceMinor: Number.MAX_SAFE_INTEGER },
          { ...base.legs[1], priceMinor: Number.MAX_SAFE_INTEGER },
        ],
        minDepthUnits: 2,
      }),
    ).toThrow(/safe integer range/);
  });
  it("rejects duplicate venues, mismatched instruments and quote currencies", () => {
    expect(() =>
      detectBasisOpportunity({
        ...base,
        legs: [base.legs[0], { ...base.legs[1], venue: "ALPHA" }],
      }),
    ).toThrow(/distinct venue/);

    expect(() =>
      detectBasisOpportunity({
        ...base,
        legs: [
          { ...base.legs[0], instrumentId: "BTC-USD" },
          { ...base.legs[1], instrumentId: "ETH-USD" },
        ],
      }),
    ).toThrow(/same instrument/);

    expect(() =>
      detectBasisOpportunity({
        ...base,
        legs: [
          { ...base.legs[0], quoteCurrency: "USD" },
          { ...base.legs[1], quoteCurrency: "EUR" },
        ],
      }),
    ).toThrow(/same quote currency/);
  });

  it("rejects zero liquidity and unreasonable venue fees", () => {
    expect(() =>
      detectBasisOpportunity({
        ...base,
        legs: [{ ...base.legs[0], depthUnits: 0 }, base.legs[1]],
      }),
    ).toThrow(/positive safe integer/);
    expect(() => detectBasisOpportunity({ ...base, minDepthUnits: 0 })).toThrow(/positive safe integer/);
    expect(() =>
      detectBasisOpportunity({
        ...base,
        legs: [base.legs[0], { ...base.legs[1], feeBps: 10_001 }],
      }),
    ).toThrow(/cannot exceed 10000/);
  });

  it("rejects unsynchronized cross-venue observations", () => {
    const result = detectBasisOpportunity({
      ...base,
      observedAtMs: 10_000,
      maxObservationSkewMs: 25,
      legs: [
        { ...base.legs[0], quoteTimestampMs: 9_950 },
        { ...base.legs[1], quoteTimestampMs: 9_900 },
      ],
    });
    expect(result.opportunity).toBe(false);
    expect(result.reasons).toContain("cross_venue_observation_skew");
  });

  it("derives quote age from timestamps and rejects future or incomplete timestamps", () => {
    const stale = detectBasisOpportunity({
      ...base,
      observedAtMs: 10_000,
      maxQuoteAgeMs: 50,
      legs: [
        { ...base.legs[0], quoteTimestampMs: 9_900 },
        { ...base.legs[1], quoteTimestampMs: 9_900 },
      ],
    });
    expect(stale.reasons).toEqual(["ALPHA_stale_quote", "BETA_stale_quote"]);

    expect(() =>
      detectBasisOpportunity({
        ...base,
        observedAtMs: 10_000,
        legs: [{ ...base.legs[0], quoteTimestampMs: 10_001 }, base.legs[1]],
      }),
    ).toThrow(/future/);

    const incomplete = detectBasisOpportunity({
      ...base,
      observedAtMs: 10_000,
      legs: [{ ...base.legs[0], quoteTimestampMs: 9_950 }, base.legs[1]],
    });
    expect(incomplete.reasons).toContain("incomplete_cross_venue_timestamps");
  });

  it("rejects accessor-backed options and venue legs without executing getters", () => {
    let getterCalled = false;
    const unsafeOptions = { ...base };
    Object.defineProperty(unsafeOptions, "slippageBps", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted option getter executed");
      },
    });
    expect(() => detectBasisOpportunity(unsafeOptions)).toThrow(/accessor/);
    expect(getterCalled).toBe(false);

    const unsafeLeg = { ...base.legs[0] };
    Object.defineProperty(unsafeLeg, "priceMinor", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted leg getter executed");
      },
    });
    expect(() => detectBasisOpportunity({ ...base, legs: [unsafeLeg, base.legs[1]] })).toThrow(/accessor/);
    expect(getterCalled).toBe(false);
  });

  it("rejects inherited, symbol-bearing, sparse and extended arbitrage inputs", () => {
    const inherited = Object.assign(Object.create({ maxLatencyMs: 50 }), {
      legs: base.legs,
      maxQuoteAgeMs: 500,
      minDepthUnits: 100,
      slippageBps: 2,
    });
    expect(() => detectBasisOpportunity(inherited)).toThrow(/plain data object/);

    const symbolBearing = { ...base, [Symbol("unexpected")]: true };
    expect(() => detectBasisOpportunity(symbolBearing)).toThrow(/unsupported field/);
    expect(() => detectBasisOpportunity({ ...base, unreviewedOption: true })).toThrow(/unsupported field/);

    const sparse = [base.legs[0], base.legs[1]];
    delete sparse[1];
    expect(() => detectBasisOpportunity({ ...base, legs: sparse })).toThrow(/dense array/);
  });
});
