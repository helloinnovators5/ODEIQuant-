/**
 * OQ-12 Arbitrage Engine: cross-venue basis detection with explicit fees,
 * latency, slippage, staleness and liquidity rejection. An opportunity that
 * cannot survive all four costs is not an opportunity.
 */
const VENUES = /^[A-Z0-9][A-Z0-9._-]{1,31}$/;

function requireInteger(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer.`);
  }
  return value;
}

/**
 * Compare the cheapest executable buy leg with the richest executable sell leg.
 * Every cost is subtracted from the gross edge before the decision is made.
 */
export function detectBasisOpportunity({
  legs,
  maxLatencyMs,
  maxQuoteAgeMs,
  minDepthUnits,
  slippageBps,
  observedAtMs,
  maxObservationSkewMs = maxQuoteAgeMs,
} = {}) {
  if (!Array.isArray(legs) || legs.length < 2) {
    throw new TypeError("At least two venue legs are required.");
  }
  requireInteger(maxLatencyMs, "maxLatencyMs");
  requireInteger(maxQuoteAgeMs, "maxQuoteAgeMs");
  requireInteger(minDepthUnits, "minDepthUnits");
  if (!Number.isSafeInteger(slippageBps) || slippageBps < 0 || slippageBps > 2_000) {
    throw new RangeError("slippageBps must be an integer between 0 and 2000.");
  }
  if (observedAtMs !== undefined) requireInteger(observedAtMs, "observedAtMs");
  requireInteger(maxObservationSkewMs, "maxObservationSkewMs");

  for (const leg of legs) {
    if (typeof leg?.venue !== "string" || !VENUES.test(leg.venue)) {
      throw new TypeError("Every leg requires a bounded venue identifier.");
    }
    if (!["buy", "sell"].includes(leg.side)) throw new TypeError("Every leg must be buy or sell.");
    if (!Number.isSafeInteger(leg.priceMinor) || leg.priceMinor <= 0) {
      throw new RangeError("Every leg requires a positive integer price.");
    }
    requireInteger(leg.feeBps, `${leg.venue}.feeBps`);
    requireInteger(leg.latencyMs, `${leg.venue}.latencyMs`);
    requireInteger(leg.depthUnits, `${leg.venue}.depthUnits`);
    requireInteger(leg.quoteAgeMs, `${leg.venue}.quoteAgeMs`);
    if (leg.quoteTimestampMs !== undefined) {
      requireInteger(leg.quoteTimestampMs, `${leg.venue}.quoteTimestampMs`);
      if (observedAtMs === undefined) {
        throw new TypeError("observedAtMs is required when quote timestamps are supplied.");
      }
      if (leg.quoteTimestampMs > observedAtMs) {
        throw new RangeError(`${leg.venue} quote timestamp cannot be in the future.`);
      }
    }
  }

  const buys = legs.filter((leg) => leg.side === "buy");
  const sells = legs.filter((leg) => leg.side === "sell");
  if (buys.length === 0 || sells.length === 0) {
    throw new RangeError("A basis trade needs at least one buy leg and one sell leg.");
  }
  const buy = buys.reduce((best, leg) => (leg.priceMinor < best.priceMinor ? leg : best));
  const sell = sells.reduce((best, leg) => (leg.priceMinor > best.priceMinor ? leg : best));

  const reasons = [];
  for (const leg of [buy, sell]) {
    const effectiveQuoteAgeMs =
      leg.quoteTimestampMs === undefined ? leg.quoteAgeMs : observedAtMs - leg.quoteTimestampMs;
    if (effectiveQuoteAgeMs > maxQuoteAgeMs) reasons.push(`${leg.venue}_stale_quote`);
    if (leg.latencyMs > maxLatencyMs) reasons.push(`${leg.venue}_latency_exceeded`);
    if (leg.depthUnits < minDepthUnits) reasons.push(`${leg.venue}_insufficient_depth`);
  }

  if (buy.quoteTimestampMs !== undefined && sell.quoteTimestampMs !== undefined) {
    if (Math.abs(buy.quoteTimestampMs - sell.quoteTimestampMs) > maxObservationSkewMs) {
      reasons.push("cross_venue_observation_skew");
    }
  } else if (buy.quoteTimestampMs !== undefined || sell.quoteTimestampMs !== undefined) {
    reasons.push("incomplete_cross_venue_timestamps");
  }

  const grossEdgeBps = ((sell.priceMinor - buy.priceMinor) / buy.priceMinor) * 10_000;
  const netEdgeBps = grossEdgeBps - buy.feeBps - sell.feeBps - slippageBps * 2;
  if (netEdgeBps <= 0) reasons.push("edge_below_costs");

  const executableUnits = Math.min(buy.depthUnits, sell.depthUnits);
  const notionalMinor = executableUnits * buy.priceMinor;
  if (!Number.isSafeInteger(notionalMinor)) {
    throw new RangeError("Arbitrage notional exceeds the safe integer range.");
  }

  return Object.freeze({
    opportunity: reasons.length === 0,
    buyVenue: buy.venue,
    sellVenue: sell.venue,
    grossEdgeBps: Math.round(grossEdgeBps * 1e6) / 1e6,
    netEdgeBps: Math.round(netEdgeBps * 1e6) / 1e6,
    executableUnits,
    notionalMinor,
    simulationOnly: true,
    reasons: Object.freeze(reasons),
  });
}

/** Documented cost model so the module screen can explain the arithmetic. */
export const BASIS_COST_MODEL = Object.freeze([
  "gross_price_edge",
  "both_venue_fees",
  "slippage_both_legs",
  "staleness",
  "latency",
  "depth",
]);
