import { describe, expect, it } from "vitest";
import { assessMarketDataFreshness, normalizeOhlcvBar } from "./market-data.mjs";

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
        bar,
        now: new Date("2026-12-05T11:59:00.000Z"),
        maxAgeMs: 60_000,
      }),
    ).toMatchObject({ fresh: false, reason: "future_timestamp" });
  });
});
