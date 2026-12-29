import { describe, expect, it, vi } from "vitest";
import { createPostgresDemoMarketDataFixtureStore } from "./postgres-demo-market-data-fixtures.mjs";

const datasetId = "00000000-0000-4000-8000-000000000081";
const scopeId = "workspace:quant-research";

function fixtureRows() {
  return [
    {
      provider_id: "ODEI-SYNTHETIC",
      instrument_id: "BTC-USD",
      interval: "1d",
      timestamp: new Date("2025-01-01T00:00:00.000Z"),
      received_at: new Date("2025-01-02T00:00:00.000Z"),
      open: "10000.0000",
      high: "10200.0000",
      low: "9900.0000",
      close: "10100.0000",
      volume: "100",
    },
    {
      provider_id: "ODEI-SYNTHETIC",
      instrument_id: "BTC-USD",
      interval: "1d",
      timestamp: new Date("2025-01-02T00:00:00.000Z"),
      received_at: new Date("2025-01-03T00:00:00.000Z"),
      open: "10100.0000",
      high: "10300.0000",
      low: "10000.0000",
      close: "10200.0000",
      volume: "117",
    },
  ];
}

describe("PostgreSQL synthetic market-data fixture reader", () => {
  it("reads only enabled, scope-matched synthetic daily bars and validates the OHLCV series", async () => {
    const pool = { query: vi.fn(async () => ({ rows: fixtureRows() })) };
    const store = createPostgresDemoMarketDataFixtureStore(pool);
    const result = await store.getSeries({ datasetId, scopeId, instrumentId: "BTC-USD", interval: "1d" });
    expect(result).toMatchObject({
      providerId: "ODEI-SYNTHETIC",
      instrumentId: "BTC-USD",
      interval: "1d",
      barCount: 2,
      observationGapCount: 0,
    });
    expect(result.bars[0]).toMatchObject({
      timestamp: "2025-01-01T00:00:00.000Z",
      provenance: {
        providerId: "ODEI-SYNTHETIC",
        sourceTimestamp: "2025-01-01T00:00:00.000Z",
      },
    });
    expect(pool.query.mock.calls[0][0]).toContain("dataset.scope_id = $2");
    expect(pool.query.mock.calls[0][0]).toContain("dataset.state IN ('ready', 'hidden')");
    expect(pool.query.mock.calls[0][1]).toEqual([datasetId, scopeId, "BTC-USD", "1d", 10_001]);
  });

  it("applies bounded time filters and rejects empty fixture results", async () => {
    const pool = { query: vi.fn(async () => ({ rows: [] })) };
    const store = createPostgresDemoMarketDataFixtureStore(pool);
    await expect(
      store.getSeries({
        datasetId,
        scopeId,
        instrumentId: "BTC-USD",
        interval: "1d",
        from: "2025-01-01T00:00:00.000Z",
        to: "2025-01-31T00:00:00.000Z",
        limit: 500,
      }),
    ).rejects.toThrow(/No enabled synthetic market-data fixtures/);
    expect(pool.query.mock.calls[0][0]).toContain("bars.timestamp >= $5");
    expect(pool.query.mock.calls[0][0]).toContain("bars.timestamp <= $6");
    expect(pool.query.mock.calls[0][1]).toEqual([
      datasetId,
      scopeId,
      "BTC-USD",
      "1d",
      "2025-01-01T00:00:00.000Z",
      "2025-01-31T00:00:00.000Z",
      501,
    ]);
  });

  it("rejects invalid tenant scope, interval, identifiers and bounds before querying", async () => {
    const pool = { query: vi.fn(async () => ({ rows: fixtureRows() })) };
    const store = createPostgresDemoMarketDataFixtureStore(pool);
    await expect(
      store.getSeries({ datasetId, scopeId: "", instrumentId: "BTC-USD", interval: "1d" }),
    ).rejects.toThrow(/scopeId/);
    await expect(
      store.getSeries({ datasetId, scopeId, instrumentId: "BTC-USD", interval: "1m" }),
    ).rejects.toThrow(/daily interval/);
    await expect(
      store.getSeries({ datasetId, scopeId, instrumentId: "btc-usd", interval: "1d" }),
    ).rejects.toThrow(/instrumentId/);
    await expect(
      store.getSeries({ datasetId, scopeId, instrumentId: "BTC-USD", interval: "1d", limit: 50_001 }),
    ).rejects.toThrow(/between 1/);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it("rejects malformed or out-of-order fixture rows through the canonical OQ-05 validator", async () => {
    const rows = fixtureRows().reverse();
    const pool = { query: vi.fn(async () => ({ rows })) };
    const store = createPostgresDemoMarketDataFixtureStore(pool);
    await expect(
      store.getSeries({ datasetId, scopeId, instrumentId: "BTC-USD", interval: "1d" }),
    ).rejects.toThrow(/strictly increasing/);
  });
});
