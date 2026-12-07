/**
 * OQ-06 Market Intelligence: deterministic, lexicon-based event classification,
 * sentiment scoring and alert de-duplication. The engine is deliberately
 * transparent rather than model-driven so every label can be audited.
 */
const CATEGORY_LEXICON = Object.freeze({
  monetary_policy: Object.freeze([
    "rate hike",
    "rate cut",
    "central bank",
    "fomc",
    "policy rate",
    "quantitative easing",
  ]),
  inflation: Object.freeze(["inflation", "consumer prices", "cpi", "deflation", "producer prices"]),
  employment: Object.freeze(["payrolls", "unemployment", "jobless claims", "hiring", "labour market"]),
  earnings: Object.freeze(["earnings", "guidance", "revenue", "profit warning", "dividend"]),
  geopolitical: Object.freeze(["sanctions", "tariff", "conflict", "election", "embargo"]),
});
const POSITIVE_TERMS = Object.freeze(["beat", "surge", "upgrade", "growth", "record", "expand", "rally"]);
const NEGATIVE_TERMS = Object.freeze(["miss", "plunge", "downgrade", "recession", "default", "cut", "fraud"]);

function requireText(value, label, maximum = 2_000) {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maximum) {
    throw new TypeError(`${label} must be 1 to ${maximum} characters of text.`);
  }
  return value.toLowerCase();
}

/** Classify a headline; ties resolve by the declared category order. */
export function classifyEvent(headline) {
  const text = requireText(headline, "headline", 512);
  const scored = Object.entries(CATEGORY_LEXICON).map(([category, terms]) => ({
    category,
    matchedTerms: terms.filter((term) => text.includes(term)),
  }));
  const best = scored.reduce((current, candidate) =>
    candidate.matchedTerms.length > current.matchedTerms.length ? candidate : current,
  );
  if (best.matchedTerms.length === 0) {
    return Object.freeze({ category: "other", matchedTerms: Object.freeze([]), confidence: 0 });
  }
  return Object.freeze({
    category: best.category,
    matchedTerms: Object.freeze(best.matchedTerms),
    confidence: Math.min(1, best.matchedTerms.length / 3),
  });
}

/** Score sentiment in [-1, 1]; confidence grows with the number of hits. */
export function scoreSentiment(text) {
  const normalized = requireText(text, "text");
  const positive = POSITIVE_TERMS.filter((term) => normalized.includes(term)).length;
  const negative = NEGATIVE_TERMS.filter((term) => normalized.includes(term)).length;
  const total = positive + negative;
  return Object.freeze({
    score: total === 0 ? 0 : (positive - negative) / total,
    confidence: Math.min(1, total / 5),
    positiveHits: positive,
    negativeHits: negative,
  });
}

/**
 * Keep the first alert per fingerprint inside a rolling window. Alerts are
 * consumed in arrival order so the result does not depend on input order.
 */
export function deduplicateAlerts(alerts, { windowMs = 60_000 } = {}) {
  if (!Array.isArray(alerts)) throw new TypeError("alerts must be an array.");
  if (!Number.isSafeInteger(windowMs) || windowMs < 0 || windowMs > 86_400_000) {
    throw new RangeError("windowMs must be a non-negative safe integer below one day.");
  }
  const ordered = [...alerts].sort((left, right) => left.receivedAtMs - right.receivedAtMs);
  const lastKeptAt = new Map();
  const kept = [];
  const dropped = [];
  for (const alert of ordered) {
    if (typeof alert?.fingerprint !== "string" || !Number.isSafeInteger(alert?.receivedAtMs)) {
      throw new TypeError("Every alert requires a fingerprint and an integer receivedAtMs.");
    }
    const previous = lastKeptAt.get(alert.fingerprint);
    if (previous !== undefined && alert.receivedAtMs - previous <= windowMs) {
      dropped.push(alert.id ?? alert.fingerprint);
      continue;
    }
    lastKeptAt.set(alert.fingerprint, alert.receivedAtMs);
    kept.push(alert.id ?? alert.fingerprint);
  }
  return Object.freeze({
    kept: Object.freeze(kept),
    dropped: Object.freeze(dropped),
    suppressedCount: dropped.length,
  });
}

export function listEventCategories() {
  return Object.freeze(Object.keys(CATEGORY_LEXICON));
}
