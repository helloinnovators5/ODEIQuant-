import { describe, expect, it, vi } from "vitest";
import { createQuantMarketDataFixtureProvider } from "./demo-market-data-fixture-provider.mjs";

const datasetId = "00000000-0000-4000-8000-000000000081";
const context = Object.freeze({
  datasetId,
  scopeId: "workspace:quant-research",
  providerKey: "quant-market-data",
  actorId: "00000000-0000-4000-8000-000000000061",
  action: "seed",
  changeReason: "Provision deterministic quant research fixtures.",
});

function clientWithCount(...countValues) {
  const calls = [];
  const counts = countValues.length > 0 ? countValues : [2_193];
  let countIndex = 0;
  return {
    calls,
    query: vi.fn(async (sql, values) => {
      calls.push({ sql, values });
      if (sql.includes("SELECT count(*)")) {
        const count = counts[Math.min(countIndex, counts.length - 1)];
        countIndex += 1;
        return { rows: [{ count }] };
      }
      return { rows: [] };
    }),
  };
}

describe("deterministic quant market-data fixture provider", () => {
  it("seeds six years of daily synthetic OHLCV bars into the isolated fixture table", async () => {
    const client = clientWithCount(0, 2_193);
    const provider = createQuantMarketDataFixtureProvider();
    await expect(provider.seed(client, context)).resolves.toBeUndefined();
    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.calls[0].sql).toContain("SELECT count(*)");
    expect(client.calls[1].sql).toContain("generate_series");
    expect(client.calls[1].sql).toContain("ODEI-SYNTHETIC");
    expect(client.calls[1].sql).toContain("ON CONFLICT");
    expect(client.calls[1].values).toEqual([datasetId]);
    expect(client.calls[2].values).toEqual([datasetId]);
  });

  it("refuses to seed over existing rows and directs operators to reset", async () => {
    const client = clientWithCount(1);
    await expect(createQuantMarketDataFixtureProvider().seed(client, context)).rejects.toThrow(
      /already exist; use reset/,
    );
    expect(client.query).toHaveBeenCalledOnce();
  });

  it("resets only the selected dataset and verifies the replacement row count", async () => {
    const client = clientWithCount();
    await createQuantMarketDataFixtureProvider().reset(client, { ...context, action: "reset" });
    expect(client.calls[0].sql).toContain("DELETE FROM demo_data.market_data_fixtures");
    expect(client.calls[0].values).toEqual([datasetId]);
    expect(client.calls[1].sql).toContain("generate_series");
    expect(client.calls[2].sql).toContain("count(*)");
  });

  it("removes only the selected dataset's synthetic rows", async () => {
    const client = clientWithCount();
    await createQuantMarketDataFixtureProvider().remove(client, { ...context, action: "remove" });
    expect(client.query).toHaveBeenCalledOnce();
    expect(client.calls[0].sql).toContain("DELETE FROM demo_data.market_data_fixtures");
    expect(client.calls[0].values).toEqual([datasetId]);
  });

  it("rejects a mismatched scope, provider key or hostile context before querying", async () => {
    const client = clientWithCount();
    const provider = createQuantMarketDataFixtureProvider();
    await expect(provider.seed(client, { ...context, scopeId: "workspace:other" })).rejects.toThrow(
      /scope, provider or action/,
    );
    await expect(provider.reset(client, { ...context, providerKey: "untrusted" })).rejects.toThrow(
      /scope, provider or action/,
    );
    await expect(provider.seed(client, { ...context, action: "reset" })).rejects.toThrow(
      /scope, provider or action/,
    );
    let getterCalled = false;
    const unsafe = { ...context };
    Object.defineProperty(unsafe, "datasetId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return datasetId;
      },
    });
    await expect(provider.remove(client, unsafe)).rejects.toThrow(/unsupported properties/);
    expect(getterCalled).toBe(false);
    expect(client.query).not.toHaveBeenCalled();
  });

  it("fails and lets the surrounding registry transaction roll back if the generated row count is incomplete", async () => {
    const client = clientWithCount(0, 2_192);
    await expect(createQuantMarketDataFixtureProvider().seed(client, context)).rejects.toThrow(
      /row count does not match/,
    );
  });
});
