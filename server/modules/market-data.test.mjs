import { describe, expect, it } from "vitest";
import { assessMarketDataFreshness, assessOhlcvSeriesIntegrity, normalizeOhlcvBar } from "./market-data.mjs";

const base = {
  providerId: "PROVIDER_A",
  instrumentId: "SOL-USD",
  interval: "1m",
  timestamp: "2026-12-05T12:00:00.000Z",
  receivedAt: "2026-12-05T12:00:01.000Z",
  open: "100.125000000001",
  high: "102",
  low: "99.5",
  close: "101.75",
  volume: "0",
};

describe("OQ-05 normalized market data and provenance", () => {
  it("normalizes exact decimal OHLCV values without floating-point conversion", () => {
    const bar = normalizeOhlcvBar(base);
    expect(bar.open).toBe("100.125000000001");
    expect(bar.volume).toBe("0");
    expect(bar.provenance.providerId).toBe("PROVIDER_A");
    expect(Object.isFrozen(bar)).toBe(true);
  });

  it("rejects accessor-backed bars without executing provider getters", () => {
    let getterCalled = false;
    const unsafe = { ...base };
    Object.defineProperty(unsafe, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted getter executed");
      },
    });
    expect(() => normalizeOhlcvBar(unsafe)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects invalid provider, instrument, interval and decimal formats", () => {
    expect(() => normalizeOhlcvBar({ ...base, providerId: "bad provider" })).toThrow(/metadata/);
    expect(() => normalizeOhlcvBar({ ...base, interval: "2m" })).toThrow(/metadata/);
    expect(() => normalizeOhlcvBar({ ...base, open: 100 })).toThrow(/decimal string/);
    expect(() => normalizeOhlcvBar({ ...base, close: "1e3" })).toThrow(/decimal string/);
    expect(() => normalizeOhlcvBar({ ...base, volume: "-1" })).toThrow(/decimal string/);
  });

  it("rejects impossible OHLC ordering and future source timestamps", () => {
    expect(() => normalizeOhlcvBar({ ...base, high: "99" })).toThrow(/ordering/);
    expect(() =>
      normalizeOhlcvBar({
        ...base,
        timestamp: "2026-12-05T12:01:00.000Z",
      }),
    ).toThrow(/future/);
  });

  it("rejects mutated provenance before freshness can be trusted", () => {
    const normalized = normalizeOhlcvBar(base);
    const bar = {
      ...normalized,
      provenance: { ...normalized.provenance, providerId: "OTHER" },
    };
    expect(() =>
      assessMarketDataFreshness({ bar, now: new Date(base.receivedAt), maxAgeMs: 60_000 }),
    ).toThrow(/provenance/);
  });
  it("rejects malformed OHLC values even when identity and provenance are unchanged", () => {
    const normalized = normalizeOhlcvBar(base);
    const malformed = { ...normalized, high: "98" };
    expect(() =>
      assessMarketDataFreshness({
        bar: malformed,
        now: new Date(base.receivedAt),
        maxAgeMs: 60_000,
      }),
    ).toThrow(/ordering/);
  });

  it("rejects observations whose server receive timestamp is materially in the future", () => {
    const bar = normalizeOhlcvBar({
      ...base,
      receivedAt: "2026-12-05T12:01:00.000Z",
    });
    expect(
      assessMarketDataFreshness({
        bar,
        now: new Date("2026-12-05T12:00:01.000Z"),
        maxAgeMs: 60_000,
      }),
    ).toMatchObject({ fresh: false, reason: "future_received_at" });
  });

  it("validates freshness clock Dates without invoking overridden getTime properties", () => {
    const bar = normalizeOhlcvBar(base);
    let getterCalled = false;
    const now = new Date(base.receivedAt);
    Object.defineProperty(now, "getTime", {
      configurable: true,
      get() {
        getterCalled = true;
        throw new Error("overridden Date getTime getter executed");
      },
    });
    expect(assessMarketDataFreshness({ bar, now, maxAgeMs: 60_000 })).toMatchObject({
      fresh: true,
      reason: "within_threshold",
    });
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed freshness options without invoking getters", () => {
    const bar = normalizeOhlcvBar(base);
    let getterCalled = false;
    const unsafe = { bar, now: new Date(base.receivedAt), maxAgeMs: 60_000 };
    Object.defineProperty(unsafe, "maxAgeMs", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 60_000;
      },
    });
    expect(() => assessMarketDataFreshness(unsafe)).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects inherited and unsupported freshness option records", () => {
    const bar = normalizeOhlcvBar(base);
    const inherited = Object.create({ maxAgeMs: 60_000 });
    inherited.bar = bar;
    inherited.now = new Date(base.receivedAt);
    expect(() => assessMarketDataFreshness(inherited)).toThrow(/plain data object/);
    expect(() =>
      assessMarketDataFreshness({
        bar,
        now: new Date(base.receivedAt),
        maxAgeMs: 60_000,
        allowStale: true,
      }),
    ).toThrow(/unsupported fields/);
  });

  it("classifies fresh, stale and future observations", () => {
    const bar = normalizeOhlcvBar(base);
    expect(
      assessMarketDataFreshness({
        bar,
        now: new Date("2026-12-05T12:00:30.000Z"),
        maxAgeMs: 60_000,
      }).fresh,
    ).toBe(true);
    expect(
      assessMarketDataFreshness({
        bar,
        now: new Date("2026-12-05T12:02:00.000Z"),
        maxAgeMs: 60_000,
      }),
    ).toMatchObject({ fresh: false, reason: "stale" });
    expect(
      assessMarketDataFreshness({
        bar: normalizeOhlcvBar({
          ...base,
          timestamp: "2026-12-05T11:59:45.000Z",
          receivedAt: "2026-12-05T11:59:20.000Z",
        }),
        now: new Date("2026-12-05T11:59:00.000Z"),
        maxAgeMs: 60_000,
      }),
    ).toMatchObject({ fresh: false, reason: "future_timestamp" });
  });
});

describe("OQ-05 OHLCV batch integrity", () => {
  const at = (timestamp, overrides = {}) => {
    const receivedAt = new Date(Date.parse(timestamp) + 1_000).toISOString();
    return normalizeOhlcvBar({ ...base, timestamp, receivedAt, ...overrides });
  };

  it("accepts homogeneous chronological bars and returns a frozen normalized batch", () => {
    const result = assessOhlcvSeriesIntegrity({
      bars: [at("2026-12-05T12:00:00.000Z"), at("2026-12-05T12:01:00.000Z")],
    });
    expect(result).toMatchObject({
      providerId: "PROVIDER_A",
      instrumentId: "SOL-USD",
      interval: "1m",
      barCount: 2,
      observationGapCount: 0,
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.bars)).toBe(true);
  });

  it("reports elapsed-time gaps without fabricating missing observations", () => {
    const result = assessOhlcvSeriesIntegrity({
      bars: [at("2026-12-05T12:00:00.000Z"), at("2026-12-05T12:04:00.000Z")],
    });
    expect(result.observationGapCount).toBe(1);
    expect(result.observationGaps[0]).toMatchObject({
      previousTimestamp: "2026-12-05T12:00:00.000Z",
      nextTimestamp: "2026-12-05T12:04:00.000Z",
      elapsedMs: 240_000,
      expectedIntervalMs: 60_000,
    });
    expect(result.bars).toHaveLength(2);
  });

  it("rejects duplicate and out-of-order timestamps", () => {
    const first = at("2026-12-05T12:00:00.000Z");
    const second = at("2026-12-05T12:01:00.000Z");
    expect(() => assessOhlcvSeriesIntegrity({ bars: [first, first] })).toThrow(/duplicate/);
    expect(() => assessOhlcvSeriesIntegrity({ bars: [second, first] })).toThrow(/increasing/);
  });

  it("rejects mixed provider, instrument and interval batches", () => {
    const first = at("2026-12-05T12:00:00.000Z");
    expect(() =>
      assessOhlcvSeriesIntegrity({
        bars: [first, at("2026-12-05T12:01:00.000Z", { providerId: "PROVIDER_B" })],
      }),
    ).toThrow(/one provider/);
    expect(() =>
      assessOhlcvSeriesIntegrity({
        bars: [first, at("2026-12-05T12:01:00.000Z", { instrumentId: "BTC-USD" })],
      }),
    ).toThrow(/one provider/);
    expect(() =>
      assessOhlcvSeriesIntegrity({
        bars: [first, at("2026-12-05T12:01:00.000Z", { interval: "5m" })],
      }),
    ).toThrow(/one provider/);
  });

  it("rejects accessor-backed bars without invoking provider getters", () => {
    const unsafe = { ...at("2026-12-05T12:00:00.000Z") };
    let getterCalled = false;
    Object.defineProperty(unsafe, "close", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("untrusted getter executed");
      },
    });
    expect(() => assessOhlcvSeriesIntegrity({ bars: [unsafe] })).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects malformed gap thresholds and sparse batches", () => {
    const first = at("2026-12-05T12:00:00.000Z");
    expect(() => assessOhlcvSeriesIntegrity({ bars: [first], gapThresholdIntervals: 1 })).toThrow(
      /gapThresholdIntervals/,
    );
    const sparse = [];
    sparse.length = 1;
    expect(() => assessOhlcvSeriesIntegrity({ bars: sparse })).toThrow(/dense/);
  });
});
