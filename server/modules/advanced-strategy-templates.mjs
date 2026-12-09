function safeInteger(value, label, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum)
    throw new RangeError(`${label} must be a safe integer >= ${minimum}.`);
  return BigInt(value);
}
function toSafeNumber(value, label) {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER))
    throw new RangeError(`${label} exceeds the safe integer range.`);
  return Number(value);
}
/**
 * Calculates non-crossing, inventory-skewed maker quote intents from a
 * validated top-of-book snapshot. It never submits or cancels an order.
 */
export function calculateMarketMakingQuotes({
  bestBidMinor,
  bestAskMinor,
  inventoryUnits,
  maxInventoryUnits,
  baseOrderUnits,
  quoteSpreadBps = 20,
  inventorySkewBps = 10,
} = {}) {
  const bid = safeInteger(bestBidMinor, "bestBidMinor", 1);
  const ask = safeInteger(bestAskMinor, "bestAskMinor", 1);
  const inventory = safeInteger(inventoryUnits, "inventoryUnits", Number.MIN_SAFE_INTEGER);
  const maxInventory = safeInteger(maxInventoryUnits, "maxInventoryUnits", 1);
  const baseSize = safeInteger(baseOrderUnits, "baseOrderUnits", 1);
  const spread = safeInteger(quoteSpreadBps, "quoteSpreadBps", 1);
  const skewBps = safeInteger(inventorySkewBps, "inventorySkewBps", 0);
  if (ask <= bid) throw new RangeError("The best ask must be greater than the best bid.");
  if (
    spread > 1_000n ||
    skewBps > 1_000n ||
    maxInventory > 1_000_000_000n ||
    inventory > maxInventory ||
    inventory < -maxInventory
  )
    throw new RangeError("Market-making parameters exceed supported bounds.");
  const mid = (bid + ask) / 2n;
  const halfSpread = (mid * spread) / 20_000n > 0n ? (mid * spread) / 20_000n : 1n;
  const skew = (mid * inventory * skewBps) / (maxInventory * 10_000n);
  const rawBid = mid - halfSpread - skew;
  const rawAsk = mid + halfSpread - skew;
  const quoteBid = rawBid < bid ? rawBid : bid;
  const quoteAsk = rawAsk > ask ? rawAsk : ask;
  const bidCapacity = maxInventory - inventory;
  const askCapacity = maxInventory + inventory;
  const bidSize = bidCapacity > 0n ? (baseSize < bidCapacity ? baseSize : bidCapacity) : 0n;
  const askSize = askCapacity > 0n ? (baseSize < askCapacity ? baseSize : askCapacity) : 0n;
  const valid = quoteBid > 0n && quoteAsk > quoteBid;
  return Object.freeze({
    status: valid && (bidSize > 0n || askSize > 0n) ? "quotes_ready" : "no_valid_quote",
    midMinor: toSafeNumber(mid, "midMinor"),
    bid:
      valid && bidSize > 0n
        ? Object.freeze({
            priceMinor: toSafeNumber(quoteBid, "bid price"),
            quantity: toSafeNumber(bidSize, "bid quantity"),
            postOnly: true,
          })
        : null,
    ask:
      valid && askSize > 0n
        ? Object.freeze({
            priceMinor: toSafeNumber(quoteAsk, "ask price"),
            quantity: toSafeNumber(askSize, "ask quantity"),
            postOnly: true,
          })
        : null,
    inventoryUnits: toSafeNumber(inventory, "inventoryUnits"),
    maxInventoryUnits: toSafeNumber(maxInventory, "maxInventoryUnits"),
    executionAuthorized: false,
  });
}
/**
 * Builds a long-only, cash-bounded DCA limit ladder. Every level is a paper
 * intent; account-wide reservation and risk approval remain external gates.
 */
export function buildGridDcaPlan({
  midPriceMinor,
  totalBudgetMinor,
  levels = 5,
  spacingBps = 100,
  stopPriceMinor,
} = {}) {
  const mid = safeInteger(midPriceMinor, "midPriceMinor", 1);
  const budget = safeInteger(totalBudgetMinor, "totalBudgetMinor", 1);
  const stop = safeInteger(stopPriceMinor, "stopPriceMinor", 1);
  if (!Number.isSafeInteger(levels) || levels < 2 || levels > 20)
    throw new RangeError("levels must be an integer from 2 to 20.");
  if (
    !Number.isSafeInteger(spacingBps) ||
    spacingBps < 10 ||
    spacingBps > 1_000 ||
    spacingBps * levels >= 9_000
  )
    throw new RangeError("spacingBps must produce a positive bounded grid.");
  const perLevelBudget = budget / BigInt(levels);
  const orders = [];
  let reserved = 0n;
  for (let level = 1; level <= levels; level += 1) {
    const price = (mid * BigInt(10_000 - spacingBps * level)) / 10_000n;
    if (price <= stop) throw new RangeError("The protective stop must be below every grid buy level.");
    const quantity = perLevelBudget / price;
    if (quantity < 1n) throw new RangeError("The budget per grid level cannot fund one whole unit.");
    const notional = price * quantity;
    reserved += notional;
    orders.push(
      Object.freeze({
        level,
        side: "buy",
        orderType: "limit",
        priceMinor: toSafeNumber(price, "grid price"),
        quantity: toSafeNumber(quantity, "grid quantity"),
        notionalMinor: toSafeNumber(notional, "grid notional"),
        expiryBars: 3,
      }),
    );
  }
  if (reserved > budget) throw new Error("Grid plan exceeded its total budget.");
  return Object.freeze({
    status: "paper_intents_only",
    midPriceMinor: toSafeNumber(mid, "midPriceMinor"),
    totalBudgetMinor: toSafeNumber(budget, "totalBudgetMinor"),
    reservedBudgetMinor: toSafeNumber(reserved, "reservedBudgetMinor"),
    stopPriceMinor: toSafeNumber(stop, "stopPriceMinor"),
    orders: Object.freeze(orders),
    executionAuthorized: false,
  });
}
/**
 * Ranks a cross-sectional universe on completed, synchronised price series.
 * Uses trailing momentum divided by realised volatility; it is a ranking
 * feature, not a forecast or order authorisation.
 */
export function rankMomentumUniverse({
  universe,
  lookbackBars = 20,
  maxPositions = 3,
  maxVolatility = 0.12,
} = {}) {
  if (!Array.isArray(universe) || universe.length < 2 || universe.length > 500)
    throw new TypeError("universe must contain 2 to 500 instruments.");
  if (!Number.isSafeInteger(lookbackBars) || lookbackBars < 5 || lookbackBars > 252)
    throw new RangeError("lookbackBars must be from 5 to 252.");
  if (!Number.isSafeInteger(maxPositions) || maxPositions < 1 || maxPositions > 3)
    throw new RangeError("maxPositions must be from 1 to 3.");
  if (
    typeof maxVolatility !== "number" ||
    !Number.isFinite(maxVolatility) ||
    maxVolatility <= 0 ||
    maxVolatility > 1
  )
    throw new RangeError("maxVolatility must be in (0, 1].");
  const seen = new Set();
  const candidates = universe.map((item) => {
    if (
      !item ||
      typeof item.instrument !== "string" ||
      !/^[A-Z0-9][A-Z0-9._:/-]{0,63}$/.test(item.instrument) ||
      seen.has(item.instrument)
    )
      throw new TypeError("Instrument identifiers must be valid and unique.");
    seen.add(item.instrument);
    if (!Array.isArray(item.closes) || item.closes.length < lookbackBars + 1 || item.closes.length > 10_000)
      throw new TypeError(`${item.instrument} has insufficient price history.`);
    if (item.closes.some((price) => typeof price !== "number" || !Number.isFinite(price) || price <= 0))
      throw new RangeError(`${item.instrument} contains invalid closes.`);
    if (typeof item.asOf !== "string" || !Number.isFinite(Date.parse(item.asOf)))
      throw new TypeError(`${item.instrument}.asOf must be a valid timestamp.`);
    const window = item.closes.slice(-(lookbackBars + 1));
    const returns = window.slice(1).map((price, index) => price / window[index] - 1);
    const mean = returns.reduce((sum, value) => sum + value, 0) / returns.length;
    const volatility = Math.sqrt(
      returns.reduce((sum, value) => sum + (value - mean) ** 2, 0) / returns.length,
    );
    const momentum = window.at(-1) / window[0] - 1;
    const score = momentum / Math.max(volatility, 1e-9);
    return { instrument: item.instrument, asOf: item.asOf, momentum, volatility, score };
  });
  const asOf = candidates[0].asOf;
  if (candidates.some((candidate) => candidate.asOf !== asOf))
    throw new RangeError("All instruments must share the same as-of timestamp.");
  const eligible = candidates
    .filter((candidate) => candidate.momentum > 0 && candidate.volatility <= maxVolatility)
    .sort((a, b) => b.score - a.score || a.instrument.localeCompare(b.instrument));
  const selected = eligible.slice(0, maxPositions);
  return Object.freeze({
    asOf,
    lookbackBars,
    candidates: Object.freeze(candidates.map((candidate) => Object.freeze(candidate))),
    selected: Object.freeze(
      selected.map((candidate, index) =>
        Object.freeze({ ...candidate, rank: index + 1, targetWeight: 1 / selected.length }),
      ),
    ),
    rejected: Object.freeze(
      candidates
        .filter((candidate) => !eligible.includes(candidate))
        .map((candidate) => candidate.instrument),
    ),
    executionAuthorized: false,
  });
}
