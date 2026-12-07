import { describe, expect, it } from "vitest";
import { createPostgresDemoDataRegistry } from "./postgres-demo-data.mjs";

const datasetId = "00000000-0000-4000-8000-000000000071";

describe("PostgreSQL synthetic demo-data adapter", () => {
  it("returns only active synthetic datasets and derives enablement and visibility", async () => {
    const registry = createPostgresDemoDataRegistry({
      query: async () => ({
        rows: [
          {
            id: datasetId,
            scope_id: "integration-test",
            synthetic: true,
            state: "hidden",
            created_at: new Date("2026-12-04T00:00:00.000Z"),
          },
          {
            id: "00000000-0000-4000-8000-000000000072",
            scope_id: "backtest-fixtures",
            synthetic: true,
            state: "disabled",
            created_at: new Date("2026-12-03T00:00:00.000Z"),
          },
        ],
      }),
    });

    await expect(registry.getSnapshot()).resolves.toEqual({
      enabled: true,
      visible: false,
      datasets: [
        {
          id: datasetId,
          scopeId: "integration-test",
          synthetic: true,
          state: "hidden",
          createdAt: "2026-12-04T00:00:00.000Z",
        },
        {
          id: "00000000-0000-4000-8000-000000000072",
          scopeId: "backtest-fixtures",
          synthetic: true,
          state: "disabled",
          createdAt: "2026-12-03T00:00:00.000Z",
        },
      ],
    });
  });

  it("reports demo data OFF and hidden when no active datasets exist", async () => {
    const registry = createPostgresDemoDataRegistry({ query: async () => ({ rows: [] }) });
    await expect(registry.getSnapshot()).resolves.toEqual({
      enabled: false,
      visible: false,
      datasets: [],
    });
  });

  it("fails closed on non-synthetic or malformed dataset records", async () => {
    const registry = createPostgresDemoDataRegistry({
      query: async () => ({
        rows: [
          {
            id: datasetId,
            scope_id: "unsafe",
            synthetic: false,
            state: "ready",
            created_at: new Date(),
          },
        ],
      }),
    });
    await expect(registry.getSnapshot()).rejects.toThrow("Authoritative synthetic demo-data read failed.");
  });

  it("requires a query-capable PostgreSQL pool", () => {
    expect(() => createPostgresDemoDataRegistry(null)).toThrow("query()");
  });
});
