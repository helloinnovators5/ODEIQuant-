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

function assertPlainDataRecord(value, label) {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype
    ) {
      throw new TypeError(`${label} must be a plain data object.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError(`${label} cannot contain symbols or accessors.`);
      }
    }
  } catch (error) {
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message))
      throw error;
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
}

function assertDenseDataArray(value, label, maximum = 100_000) {
  try {
    if (!Array.isArray(value)) throw new TypeError(`${label} must be an array.`);
    if (value.length > maximum) throw new RangeError(`${label} exceeds the maximum supported length.`);
    for (const key of Reflect.ownKeys(value)) {
      if (key === "length") continue;
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (
        typeof key !== "string" ||
        !Number.isSafeInteger(Number(key)) ||
        String(Number(key)) !== key ||
        Number(key) >= value.length ||
        !descriptor ||
        !Object.hasOwn(descriptor, "value")
      ) {
        throw new TypeError(`${label} cannot contain symbols, accessors or custom properties.`);
      }
    }
    for (let index = 0; index < value.length; index += 1) {
      if (!Object.hasOwn(value, index)) throw new TypeError(`${label} cannot contain sparse entries.`);
    }
  } catch (error) {
    if (error instanceof TypeError || error instanceof RangeError) throw error;
    throw new TypeError(`${label} must be a safe data array.`);
  }
}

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
export function deduplicateAlerts(alerts, options = {}) {
  assertDenseDataArray(alerts, "alerts");
  assertPlainDataRecord(options, "Alert options");
  const { windowMs = 60_000 } = options;
  if (!Number.isSafeInteger(windowMs) || windowMs < 0 || windowMs > 86_400_000) {
    throw new RangeError("windowMs must be a non-negative safe integer below one day.");
  }
  for (const alert of alerts) assertPlainDataRecord(alert, "Alert");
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

/**
 * Normalize a provider-attributed news item. The stable provider/source pair
 * is retained for deduplication and every accepted item carries its source URL.
 */
export function normalizeAttributedNewsItem(input) {
  assertPlainDataRecord(input, "Attributed news input");
  const { provider, sourceId, sourceUrl, headline, publishedAt } = input;
  const identifier = (value, label) => {
    if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(value)) {
      throw new TypeError(`${label} must be a bounded provider identifier.`);
    }
    return value;
  };
  const normalizedProvider = identifier(provider, "provider");
  const normalizedSourceId = identifier(sourceId, "sourceId");
  if (typeof sourceUrl !== "string" || sourceUrl.length > 2_048) {
    throw new TypeError("sourceUrl must be a valid HTTPS source URL.");
  }
  let parsedUrl;
  try {
    parsedUrl = new URL(sourceUrl);
  } catch {
    throw new TypeError("sourceUrl must be a valid HTTPS source URL.");
  }
  if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password) {
    throw new TypeError("sourceUrl must be a valid HTTPS source URL.");
  }
  const normalizedHeadline = requireText(headline, "headline", 512).trim();
  if (typeof publishedAt !== "string" || !Number.isFinite(Date.parse(publishedAt))) {
    throw new TypeError("publishedAt must be a valid ISO timestamp.");
  }
  const publishedAtMs = Date.parse(publishedAt);
  if (new Date(publishedAtMs).toISOString() !== publishedAt) {
    throw new TypeError("publishedAt must use canonical ISO-8601 UTC format.");
  }
  const classification = classifyEvent(normalizedHeadline);
  const sentiment = scoreSentiment(normalizedHeadline);
  return Object.freeze({
    id: `${normalizedProvider}:${normalizedSourceId}`,
    provider: normalizedProvider,
    sourceId: normalizedSourceId,
    sourceUrl: parsedUrl.toString(),
    headline: normalizedHeadline,
    publishedAt: new Date(publishedAtMs).toISOString(),
    category: classification.category,
    matchedTerms: classification.matchedTerms,
    classificationConfidence: classification.confidence,
    sentiment,
  });
}

/** Normalize a calendar event without inventing missing consensus values. */
export function normalizeEconomicCalendarEvent(input) {
  assertPlainDataRecord(input, "Economic calendar input");
  const {
    provider,
    eventId,
    eventName,
    currency,
    scheduledAt,
    impact,
    actual = null,
    forecast = null,
    previous = null,
  } = input;
  for (const [label, value] of Object.entries({ provider, eventId, eventName })) {
    if (typeof value !== "string" || value.trim().length === 0 || value.length > 256) {
      throw new TypeError(`${label} is required and must be at most 256 characters.`);
    }
  }
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
    throw new TypeError("currency must be a three-letter uppercase code.");
  }
  if (typeof scheduledAt !== "string" || !Number.isFinite(Date.parse(scheduledAt))) {
    throw new TypeError("scheduledAt must be a valid ISO timestamp.");
  }
  const scheduledAtMs = Date.parse(scheduledAt);
  if (new Date(scheduledAtMs).toISOString() !== scheduledAt) {
    throw new TypeError("scheduledAt must use canonical ISO-8601 UTC format.");
  }
  if (!["low", "medium", "high"].includes(impact)) {
    throw new RangeError("impact must be low, medium or high.");
  }
  for (const [label, value] of Object.entries({ actual, forecast, previous })) {
    if (value !== null && (typeof value !== "number" || !Number.isFinite(value))) {
      throw new TypeError(`${label} must be a finite number or null.`);
    }
  }
  return Object.freeze({
    id: `${provider}:${eventId}`,
    provider,
    eventId,
    eventName: eventName.trim(),
    currency,
    scheduledAt: new Date(scheduledAtMs).toISOString(),
    impact,
    actual,
    forecast,
    previous,
  });
}

/** Match transparent alert rules against normalized intelligence events. */
export function evaluateIntelligenceAlert(input) {
  assertPlainDataRecord(input, "Intelligence alert input");
  const { event, rule } = input;
  assertPlainDataRecord(event, "Intelligence event");
  assertPlainDataRecord(rule, "Intelligence alert rule");
  if (typeof event.id !== "string" || typeof event.category !== "string") {
    throw new TypeError("The event must have an id and category.");
  }
  const reasons = [];
  if (rule.category !== undefined && rule.category !== event.category) reasons.push("category_mismatch");
  if (rule.minimumImpact !== undefined) {
    const rank = { low: 1, medium: 2, high: 3 };
    if (!Object.hasOwn(rank, rule.minimumImpact) || !Object.hasOwn(rank, event.impact)) {
      reasons.push("impact_unavailable");
    } else if (rank[event.impact] < rank[rule.minimumImpact]) {
      reasons.push("impact_below_threshold");
    }
  }
  if (rule.minimumAbsoluteSentiment !== undefined) {
    const threshold = rule.minimumAbsoluteSentiment;
    if (typeof threshold !== "number" || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new RangeError("minimumAbsoluteSentiment must be between 0 and 1.");
    }
    if (!event.sentiment) {
      reasons.push("sentiment_below_threshold");
    } else {
      assertPlainDataRecord(event.sentiment, "Intelligence event sentiment");
      if (
        typeof event.sentiment.score !== "number" ||
        !Number.isFinite(event.sentiment.score) ||
        Math.abs(event.sentiment.score) > 1
      ) {
        throw new TypeError("Intelligence event sentiment score must be finite and between -1 and 1.");
      }
      if (Math.abs(event.sentiment.score) < threshold) reasons.push("sentiment_below_threshold");
    }
  }
  return Object.freeze({ matched: reasons.length === 0, eventId: event.id, reasons: Object.freeze(reasons) });
}
