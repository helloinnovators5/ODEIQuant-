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

  it("rejects accessor-backed alert records and sparse alert arrays without executing getters", () => {
    let getterCalled = false;
    const unsafeAlert = { fingerprint: "fp-1", receivedAtMs: 1_000 };
    Object.defineProperty(unsafeAlert, "fingerprint", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted alert getter executed");
      },
    });
    expect(() => deduplicateAlerts([unsafeAlert])).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() => deduplicateAlerts(Array(1))).toThrow(/sparse/);
  });

  it("rejects empty text and malformed alerts", () => {
    expect(() => classifyEvent("")).toThrow(/headline/);
    expect(() => scoreSentiment("x".repeat(2_001))).toThrow(/text must be/);
    expect(() => deduplicateAlerts("nope")).toThrow(/array/);
    expect(() => deduplicateAlerts([{ id: "a" }])).toThrow(/fingerprint/);
    expect(() => deduplicateAlerts([], { windowMs: -1 })).toThrow(/windowMs/);
  });
});

import {
  evaluateIntelligenceAlert,
  normalizeAttributedNewsItem,
  normalizeEconomicCalendarEvent,
} from "./market-intelligence.mjs";

describe("OQ-06 attributed intelligence and calendar normalization", () => {
  it("normalizes source-attributed news with stable identity and transparent scores", () => {
    const item = normalizeAttributedNewsItem({
      provider: "wire-a",
      sourceId: "story-123",
      sourceUrl: "https://news.example/story/123",
      headline: "Central bank signals rate hike after inflation surge",
      publishedAt: "2026-12-20T12:00:00.000Z",
    });
    expect(item.id).toBe("wire-a:story-123");
    expect(item.category).toBe("monetary_policy");
    expect(item.sourceUrl).toBe("https://news.example/story/123");
    expect(item.sentiment.score).toBe(1);
  });

  it("rejects accessor-backed attributed news and calendar inputs without executing getters", () => {
    let getterCalled = false;
    const unsafeNews = {
      provider: "wire-a",
      sourceId: "story-1",
      sourceUrl: "https://news.example/story",
      headline: "Market update",
      publishedAt: "2026-12-20T12:00:00.000Z",
    };
    Object.defineProperty(unsafeNews, "headline", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted headline getter executed");
      },
    });
    expect(() => normalizeAttributedNewsItem(unsafeNews)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
    expect(() =>
      normalizeEconomicCalendarEvent(
        Object.defineProperty({}, "provider", {
          get() {
            getterCalled = true;
          },
        }),
      ),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects unattributed, insecure and non-canonical news sources", () => {
    const input = {
      provider: "wire-a",
      sourceId: "story-1",
      sourceUrl: "http://news.example/story",
      headline: "Market update",
      publishedAt: "2026-12-20T12:00:00.000Z",
    };
    expect(() => normalizeAttributedNewsItem(input)).toThrow(/HTTPS/);
    expect(() =>
      normalizeAttributedNewsItem({ ...input, sourceUrl: "https://news.example", publishedAt: "2026-12-20" }),
    ).toThrow(/canonical ISO/);
    expect(() => normalizeAttributedNewsItem({ ...input, provider: "../wire" })).toThrow(
      /provider identifier/,
    );
  });

  it("normalizes economic calendar data without inventing missing values", () => {
    const event = normalizeEconomicCalendarEvent({
      provider: "calendar-a",
      eventId: "cpi-us",
      eventName: "US CPI",
      currency: "USD",
      scheduledAt: "2026-12-21T13:30:00.000Z",
      impact: "high",
      forecast: 2.8,
    });
    expect(event.id).toBe("calendar-a:cpi-us");
    expect(event.actual).toBeNull();
    expect(event.forecast).toBe(2.8);
    expect(() =>
      normalizeEconomicCalendarEvent({
        provider: "calendar-a",
        eventId: "x",
        eventName: "Event",
        currency: "US",
        scheduledAt: "2026-12-21T13:30:00.000Z",
        impact: "extreme",
      }),
    ).toThrow();
  });

  it("matches transparent category, impact and sentiment alert rules", () => {
    const event = normalizeAttributedNewsItem({
      provider: "wire-a",
      sourceId: "s-2",
      sourceUrl: "https://news.example/s-2",
      headline: "Central bank rate hike and inflation surge",
      publishedAt: "2026-12-20T12:00:00.000Z",
    });
    expect(
      evaluateIntelligenceAlert({
        event: { ...event, impact: "high" },
        rule: { category: "monetary_policy", minimumImpact: "medium", minimumAbsoluteSentiment: 0.5 },
      }).matched,
    ).toBe(true);
    expect(
      evaluateIntelligenceAlert({
        event,
        rule: { category: "earnings" },
      }).reasons,
    ).toContain("category_mismatch");
  });
});
