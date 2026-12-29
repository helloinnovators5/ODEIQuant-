const DECIMAL = /^(?:0|[1-9]\d{0,17})(?:\.\d{1,12})?$/;
const IDENTIFIER = /^[A-Z0-9][A-Z0-9._:/-]{0,63}$/;
const INTERVALS = new Set(["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"]);

function assertPlainDataRecord(value, label) {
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
  return value;
}

function decimalToScaled(value, label, { allowZero = false } = {}) {
  if (typeof value !== "string" || !DECIMAL.test(value)) {
    throw new TypeError(`${label} must be a non-exponent decimal string with at most 12 fractional digits.`);
  }
  const [whole, fraction = ""] = value.split(".");
  const scaled = BigInt(whole) * 1_000_000_000_000n + BigInt(fraction.padEnd(12, "0"));
  if (!allowZero && scaled <= 0n) throw new RangeError(`${label} must be greater than zero.`);
  return scaled;
}

function canonicalDecimal(value, label, options) {
  const scaled = decimalToScaled(value, label, options);
  const whole = scaled / 1_000_000_000_000n;
  const fraction = (scaled % 1_000_000_000_000n).toString().padStart(12, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

function validTimestamp(value, label) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new TypeError(`${label} must be an ISO-compatible timestamp.`);
  }
  const date = new Date(value);
  if (date.toISOString() !== value) throw new TypeError(`${label} must use canonical UTC ISO-8601 format.`);
  return date;
}

/**
 * Normalize a provider OHLCV bar without floating-point conversion.
 * Decimal strings preserve provider precision; provider identity and source
 * timestamp remain attached to the normalized observation.
 */
export function normalizeOhlcvBar(input) {
  assertPlainDataRecord(input, "Market-data bar");
  const providerId = input.providerId;
  const instrumentId = input.instrumentId;
  const interval = input.interval;
  if (
    typeof providerId !== "string" ||
    !IDENTIFIER.test(providerId) ||
    typeof instrumentId !== "string" ||
    !IDENTIFIER.test(instrumentId) ||
    !INTERVALS.has(interval)
  ) {
    throw new TypeError("Provider, instrument or interval metadata is invalid.");
  }
  const timestamp = validTimestamp(input.timestamp, "timestamp");
  const receivedAt = validTimestamp(input.receivedAt, "receivedAt");
  if (timestamp.getTime() > receivedAt.getTime() + 30_000) {
    throw new RangeError("Market-data timestamp is unexpectedly in the future.");
  }

  const open = canonicalDecimal(input.open, "open");
  const high = canonicalDecimal(input.high, "high");
  const low = canonicalDecimal(input.low, "low");
  const close = canonicalDecimal(input.close, "close");
  const volume = canonicalDecimal(input.volume, "volume", { allowZero: true });
  const openScaled = decimalToScaled(open, "open");
  const highScaled = decimalToScaled(high, "high");
  const lowScaled = decimalToScaled(low, "low");
  const closeScaled = decimalToScaled(close, "close");
  if (
    highScaled < lowScaled ||
    highScaled < openScaled ||
    highScaled < closeScaled ||
    lowScaled > openScaled ||
    lowScaled > closeScaled
  ) {
    throw new RangeError("OHLC values violate high/low price ordering.");
  }

  return Object.freeze({
    providerId,
    instrumentId,
    interval,
    timestamp: timestamp.toISOString(),
    receivedAt: receivedAt.toISOString(),
    open,
    high,
    low,
    close,
    volume,
    provenance: Object.freeze({
      providerId,
      sourceTimestamp: timestamp.toISOString(),
      receivedAt: receivedAt.toISOString(),
    }),
  });
}

/** Reject stale, future-dated and malformed observations fail-closed. */
export function assessMarketDataFreshness(input = {}) {
  assertPlainDataRecord(input, "Market-data freshness options");
  const allowedOptions = new Set(["bar", "now", "maxAgeMs"]);
  if (Reflect.ownKeys(input).some((key) => typeof key !== "string" || !allowedOptions.has(key))) {
    throw new TypeError("Market-data freshness options contain unsupported fields.");
  }
  const { bar, now = new Date(), maxAgeMs } = input;
  assertPlainDataRecord(bar, "Normalized market-data bar");
  assertPlainDataRecord(bar.provenance, "Market-data provenance");
  if (
    typeof bar.providerId !== "string" ||
    !IDENTIFIER.test(bar.providerId) ||
    typeof bar.instrumentId !== "string" ||
    !IDENTIFIER.test(bar.instrumentId) ||
    !INTERVALS.has(bar.interval) ||
    bar.provenance.providerId !== bar.providerId ||
    bar.provenance.sourceTimestamp !== bar.timestamp ||
    bar.provenance.receivedAt !== bar.receivedAt
  ) {
    throw new TypeError("Normalized market-data identity or provenance is inconsistent.");
  }
  let nowMs;
  try {
    nowMs = Date.prototype.getTime.call(now);
  } catch {
    nowMs = Number.NaN;
  }
  if (
    !Number.isFinite(nowMs) ||
    !Number.isSafeInteger(maxAgeMs) ||
    maxAgeMs < 0 ||
    maxAgeMs > 86_400_000
  ) {
    throw new TypeError("A valid clock and bounded freshness threshold are required.");
  }
  const canonicalBar = normalizeOhlcvBar(bar);
  for (const key of ["timestamp", "receivedAt", "open", "high", "low", "close", "volume"]) {
    if (canonicalBar[key] !== bar[key]) {
      throw new TypeError("Market-data bar values must be canonical normalized observations.");
    }
  }
  const sourceTime = validTimestamp(bar.timestamp, "bar.timestamp").getTime();
  const ageMs = nowMs - sourceTime;
  if (ageMs < -30_000) return Object.freeze({ fresh: false, reason: "future_timestamp", ageMs });
  const receivedTime = validTimestamp(bar.receivedAt, "bar.receivedAt").getTime();
  if (receivedTime > nowMs + 30_000) {
    return Object.freeze({ fresh: false, reason: "future_received_at", ageMs: nowMs - receivedTime });
  }
  if (ageMs > maxAgeMs) return Object.freeze({ fresh: false, reason: "stale", ageMs });
  return Object.freeze({ fresh: true, reason: "within_threshold", ageMs: Math.max(0, ageMs) });
}

const INTERVAL_MS = Object.freeze({
  "1m": 60_000,
  "5m": 300_000,
  "15m": 900_000,
  "30m": 1_800_000,
  "1h": 3_600_000,
  "4h": 14_400_000,
  "1d": 86_400_000,
  "1w": 604_800_000,
});
const MAXIMUM_BATCH_BARS = 50_000;

/**
 * Validate a homogeneous, strictly ordered OHLCV batch and report observation
 * gaps without assuming that every interval should trade (e.g. weekends or
 * exchange holidays). This function never fabricates or backfills candles.
 */
export function assessOhlcvSeriesIntegrity(input = {}) {
  assertPlainDataRecord(input, "OHLCV series options");
  const allowed = new Set(["bars", "gapThresholdIntervals"]);
  if (Reflect.ownKeys(input).some((key) => typeof key !== "string" || !allowed.has(key))) {
    throw new TypeError("OHLCV series options contain unsupported fields.");
  }
  const { bars, gapThresholdIntervals = 1.5 } = input;
  if (!Number.isFinite(gapThresholdIntervals) || gapThresholdIntervals <= 1 || gapThresholdIntervals > 100) {
    throw new RangeError("gapThresholdIntervals must be greater than 1 and at most 100.");
  }
  if (!Array.isArray(bars) || bars.length < 1 || bars.length > MAXIMUM_BATCH_BARS) {
    throw new RangeError(`bars must contain between 1 and ${MAXIMUM_BATCH_BARS} observations.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(bars);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== bars.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= bars.length ||
          !Object.hasOwn(descriptors[key], "value") ||
          !descriptors[key].enumerable),
    )
  ) {
    throw new TypeError("bars must be a dense array of own data entries without extra properties.");
  }

  const normalized = [];
  let identity = null;
  let previousTime = null;
  const observationGaps = [];
  for (let index = 0; index < bars.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError("bars cannot contain sparse entries or accessors.");
    }
    const bar = descriptor.value;
    const canonical = normalizeOhlcvBar(bar);
    assertPlainDataRecord(bar.provenance, `bars[${index}].provenance`);
    if (
      bar.provenance.providerId !== canonical.providerId ||
      bar.provenance.sourceTimestamp !== canonical.timestamp ||
      bar.provenance.receivedAt !== canonical.receivedAt
    ) {
      throw new TypeError(`bars[${index}] has inconsistent provider provenance.`);
    }
    const currentIdentity = {
      providerId: canonical.providerId,
      instrumentId: canonical.instrumentId,
      interval: canonical.interval,
    };
    if (identity === null) identity = currentIdentity;
    else if (
      identity.providerId !== currentIdentity.providerId ||
      identity.instrumentId !== currentIdentity.instrumentId ||
      identity.interval !== currentIdentity.interval
    ) {
      throw new TypeError("An OHLCV batch must contain one provider, instrument and interval.");
    }

    const currentTime = Date.parse(canonical.timestamp);
    if (previousTime !== null) {
      if (currentTime === previousTime) {
        throw new RangeError("OHLCV batch contains a duplicate source timestamp.");
      }
      if (currentTime < previousTime) {
        throw new RangeError("OHLCV batch timestamps must be strictly increasing.");
      }
      const elapsedMs = currentTime - previousTime;
      const intervalMs = INTERVAL_MS[canonical.interval];
      if (elapsedMs > intervalMs * gapThresholdIntervals) {
        observationGaps.push(
          Object.freeze({
            previousTimestamp: new Date(previousTime).toISOString(),
            nextTimestamp: canonical.timestamp,
            elapsedMs,
            expectedIntervalMs: intervalMs,
          }),
        );
      }
    }
    previousTime = currentTime;
    normalized.push(canonical);
  }

  return Object.freeze({
    providerId: identity.providerId,
    instrumentId: identity.instrumentId,
    interval: identity.interval,
    barCount: normalized.length,
    firstTimestamp: normalized[0].timestamp,
    lastTimestamp: normalized[normalized.length - 1].timestamp,
    observationGapCount: observationGaps.length,
    observationGaps: Object.freeze(observationGaps),
    bars: Object.freeze(normalized),
  });
}
