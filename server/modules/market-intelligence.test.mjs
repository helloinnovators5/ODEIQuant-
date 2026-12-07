import { describe, expect, it } from "vitest";
import {
  classifyEvent,
  deduplicateAlerts,
  listEventCategories,
  scoreSentiment,
} from "./market-intelligence.mjs";

describe("OQ-06 market intelligence", () => {
  it("classifies headlines against the declared lexicon and falls back to other", () => {
    expect(classifyEvent("Central bank signals rate hike").category).toBe("monetary_policy");
    expect(classifyEvent("Quarterly earnings guidance raised").category).toBe("earnings");
    expect(classifyEvent("Weather is pleasant today")).toEqual({
      category: "other",
      matchedTerms: [],
      confidence: 0,
    });
    expect(listEventCategories()).toHaveLength(5);
  });

  it("scores sentiment on a normalised scale with hit counts", () => {
    const positive = scoreSentiment("Profit surge beats expectations as analysts upgrade");
    expect(positive.score).toBe(1);
    expect(positive.confidence).toBeCloseTo(0.6, 12);
    const negative = scoreSentiment("Issuer default confirmed in fraud case");
    expect(negative.score).toBe(-1);
    expect(scoreSentiment("The market opened").score).toBe(0);
  });

  it("de-duplicates repeated alerts inside the rolling window in arrival order", () => {
    const result = deduplicateAlerts(
      [
        { id: "c", fingerprint: "fp-1", receivedAtMs: 120_000 },
        { id: "a", fingerprint: "fp-1", receivedAtMs: 1_000 },
        { id: "b", fingerprint: "fp-1", receivedAtMs: 30_000 },
        { id: "d", fingerprint: "fp-2", receivedAtMs: 31_000 },
      ],
      { windowMs: 60_000 },
    );
    expect(result.kept).toEqual(["a", "d", "c"]);
    expect(result.dropped).toEqual(["b"]);
    expect(result.suppressedCount).toBe(1);
  });

  it("rejects empty text and malformed alerts", () => {
    expect(() => classifyEvent("")).toThrow(/headline/);
    expect(() => scoreSentiment("x".repeat(2_001))).toThrow(/text must be/);
    expect(() => deduplicateAlerts("nope")).toThrow(/array/);
    expect(() => deduplicateAlerts([{ id: "a" }])).toThrow(/fingerprint/);
    expect(() => deduplicateAlerts([], { windowMs: -1 })).toThrow(/windowMs/);
  });
});
