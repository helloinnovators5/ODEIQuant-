import { describe, expect, it, vi } from "vitest";
import { createPostgresDemoDataRegistry } from "./postgres-demo-data.mjs";

const datasetId = "00000000-0000-4000-8000-000000000071";

describe("PostgreSQL synthetic demo-data adapter", () => {
  it("returns only active synthetic datasets and derives enablement and visibility", async () => {
    const pool = {
      query: vi.fn(async () => ({
        rows: [
          {
            id: datasetId,
            scope_id: "integration-test",
            synthetic: true,
            provider_key: "test-fixtures",
            state: "hidden",
            created_at: new Date("2026-12-04T00:00:00.000Z"),
          },
          {
            id: "00000000-0000-4000-8000-000000000072",
            scope_id: "backtest-fixtures",
            synthetic: true,
            provider_key: "unconfigured",
            state: "disabled",
            created_at: new Date("2026-12-03T00:00:00.000Z"),
          },
        ],
      })),
    };
    const registry = createPostgresDemoDataRegistry(pool);

    await expect(registry.getSnapshot()).resolves.toEqual({
      enabled: true,
      visible: false,
      datasets: [
        {
          id: datasetId,
          scopeId: "integration-test",
          synthetic: true,
          providerKey: "test-fixtures",
          supportedActions: [],
          state: "hidden",
          createdAt: "2026-12-04T00:00:00.000Z",
        },
        {
          id: "00000000-0000-4000-8000-000000000072",
          scopeId: "backtest-fixtures",
          synthetic: true,
          providerKey: "unconfigured",
          supportedActions: [],
          state: "disabled",
          createdAt: "2026-12-03T00:00:00.000Z",
        },
      ],
    });
    expect(pool.query.mock.calls[0][0]).toContain("provider_key");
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

  it("rejects inherited, symbol-bearing, accessor-backed and unsupported operation fields without invoking getters", async () => {
    const registry = createPostgresDemoDataRegistry(operationPool().pool);
    let getterCalled = false;
    const accessorInput = { ...operationInput };
    Object.defineProperty(accessorInput, "action", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "hide";
      },
    });
    await expect(registry.requestOperation(accessorInput)).rejects.toMatchObject({
      status: 400,
      code: "BAD_REQUEST",
    });
    const inherited = Object.assign(Object.create({ action: "hide" }), operationInput);
    delete inherited.action;
    await expect(registry.requestOperation(inherited)).rejects.toMatchObject({
      status: 400,
      code: "BAD_REQUEST",
    });
    const symbolBearing = { ...operationInput, [Symbol("unexpected")]: true };
    await expect(registry.requestOperation(symbolBearing)).rejects.toMatchObject({
      status: 400,
      code: "BAD_REQUEST",
    });
    await expect(registry.requestOperation({ ...operationInput, unsupported: true })).rejects.toMatchObject({
      status: 400,
      code: "BAD_REQUEST",
    });
    expect(getterCalled).toBe(false);
  });

  it("requires a UUID request ID when one is supplied", async () => {
    const registry = createPostgresDemoDataRegistry(operationPool().pool);
    await expect(
      registry.requestOperation({ ...operationInput, requestId: "not-a-uuid" }),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });
  });
});

function operationPool({
  datasetRows = [
    {
      id: datasetId,
      scope_id: "integration-test",
      synthetic: true,
      state: "ready",
      provider_key: "unconfigured",
    },
  ],
  replayRows = [],
} = {}) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("FROM control_plane.admin_users"))
        return { rows: [{ id: "00000000-0000-4000-8000-000000000072" }] };
      if (sql.includes("FROM demo_data.operations")) return { rows: replayRows };
      if (sql.includes("FROM demo_data.datasets")) return { rows: datasetRows };
      if (sql.includes("UPDATE demo_data.datasets")) return { rows: [{ id: datasetId }] };
      if (sql.includes("INSERT INTO demo_data.operations")) {
        return {
          rows: [
            {
              id: "00000000-0000-4000-8000-000000000073",
              state: "succeeded",
              created_at: new Date("2026-12-12T00:00:00.000Z"),
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return {
          rows: [
            { id: "00000000-0000-4000-8000-000000000074", occurred_at: new Date("2026-12-12T00:00:00.000Z") },
          ],
        };
      }
      throw new Error("Unexpected SQL in demo-data operation test.");
    },
    release() {
      released = true;
    },
  };
  return {
    pool: { query: async () => ({ rows: [] }), connect: async () => client },
    calls,
    wasReleased: () => released,
  };
}

const operationInput = {
  actorId: "00000000-0000-4000-8000-000000000072",
  action: "hide",
  scopeId: "integration-test",
  datasetId,
  changeReason: "Hide the integration test dataset after review.",
  idempotencyKey: "demo-data-operation-00000001",
  requestId: "00000000-0000-4000-8000-000000000075",
};

describe("PostgreSQL synthetic demo-data lifecycle operations", () => {
  it("applies a scoped dataset state change, persists an idempotent operation and audits it atomically", async () => {
    const mock = operationPool();
    const registry = createPostgresDemoDataRegistry(mock.pool);
    await expect(registry.requestOperation(operationInput)).resolves.toEqual({
      operationId: "00000000-0000-4000-8000-000000000073",
      state: "succeeded",
      acceptedAt: "2026-12-12T00:00:00.000Z",
      replayed: false,
    });
    const update = mock.calls.find((call) => call.sql.includes("UPDATE demo_data.datasets"));
    expect(update.values).toEqual([datasetId, "hidden", false]);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO demo_data.operations"))).toBe(true);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("runs seed and reset providers without changing dataset enablement or visibility", async () => {
    const mock = operationPool({
      datasetRows: [
        {
          id: datasetId,
          scope_id: "integration-test",
          synthetic: true,
          state: "disabled",
          provider_key: "test-fixtures",
        },
      ],
    });
    const seed = vi.fn(async () => {});
    const reset = vi.fn(async () => {});
    const registry = createPostgresDemoDataRegistry(mock.pool, {
      fixtureProviders: { "test-fixtures": { seed, reset } },
    });
    await registry.requestOperation({ ...operationInput, action: "seed" });
    expect(seed).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ datasetId, scopeId: "integration-test", action: "seed" }),
    );
    expect(mock.calls.find((call) => call.sql.includes("UPDATE demo_data.datasets")).values).toEqual([
      datasetId,
      "disabled",
      false,
    ]);

    const resetMock = operationPool({
      datasetRows: [
        {
          id: datasetId,
          scope_id: "integration-test",
          synthetic: true,
          state: "hidden",
          provider_key: "test-fixtures",
        },
      ],
    });
    const resetRegistry = createPostgresDemoDataRegistry(resetMock.pool, {
      fixtureProviders: { "test-fixtures": { reset } },
    });
    await resetRegistry.requestOperation({ ...operationInput, action: "reset" });
    expect(reset).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ datasetId, scopeId: "integration-test", action: "reset" }),
    );
    expect(resetMock.calls.find((call) => call.sql.includes("UPDATE demo_data.datasets")).values).toEqual([
      datasetId,
      "hidden",
      false,
    ]);
  });

  it("rolls back metadata when a trusted fixture provider fails", async () => {
    const mock = operationPool({
      datasetRows: [
        {
          id: datasetId,
          scope_id: "integration-test",
          synthetic: true,
          state: "ready",
          provider_key: "test-fixtures",
        },
      ],
    });
    const reset = vi.fn(async () => {
      throw new Error("private fixture failure");
    });
    const registry = createPostgresDemoDataRegistry(mock.pool, {
      fixtureProviders: { "test-fixtures": { reset } },
    });
    await expect(registry.requestOperation({ ...operationInput, action: "reset" })).rejects.toMatchObject({
      status: 503,
      code: "FIXTURE_OPERATION_FAILED",
    });
    expect(mock.calls.some((call) => call.sql.includes("UPDATE demo_data.datasets"))).toBe(false);
    expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("rejects malformed or accessor-backed fixture provider registries", () => {
    expect(() =>
      createPostgresDemoDataRegistry(
        { query: vi.fn() },
        { fixtureProviders: { "Bad Key": { remove: vi.fn() } } },
      ),
    ).toThrow(/fixtureProviders/);
    let getterCalled = false;
    const unsafe = {};
    Object.defineProperty(unsafe, "remove", {
      enumerable: true,
      get() {
        getterCalled = true;
        return vi.fn();
      },
    });
    expect(() =>
      createPostgresDemoDataRegistry({ query: vi.fn() }, { fixtureProviders: { "test-fixtures": unsafe } }),
    ).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("replays the same operation without applying or auditing it twice", async () => {
    const mock = operationPool({
      replayRows: [
        {
          id: "00000000-0000-4000-8000-000000000073",
          dataset_id: datasetId,
          scope_id: "integration-test",
          action: "hide",
          state: "succeeded",
          created_at: new Date("2026-12-12T00:00:00.000Z"),
        },
      ],
    });
    const registry = createPostgresDemoDataRegistry(mock.pool);
    await expect(registry.requestOperation(operationInput)).resolves.toMatchObject({
      operationId: "00000000-0000-4000-8000-000000000073",
      replayed: true,
    });
    expect(mock.calls.some((call) => call.sql.includes("UPDATE demo_data.datasets"))).toBe(false);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(
      false,
    );
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });

  it("requires exact removal confirmation and a cleanup provider before removing a dataset", async () => {
    const mock = operationPool();
    const registry = createPostgresDemoDataRegistry(mock.pool);
    await expect(
      registry.requestOperation({
        ...operationInput,
        action: "remove",
        confirmation: "REMOVE wrong-id",
      }),
    ).rejects.toMatchObject({ status: 400, code: "CONFIRMATION_REQUIRED" });
    expect(mock.calls).toHaveLength(0);

    await expect(
      registry.requestOperation({
        ...operationInput,
        action: "remove",
        confirmation: `REMOVE ${datasetId}`,
      }),
    ).rejects.toMatchObject({ status: 409, code: "FIXTURE_PROVIDER_UNAVAILABLE" });
    expect(mock.calls.some((call) => call.sql.includes("UPDATE demo_data.datasets"))).toBe(false);

    const configured = operationPool({
      datasetRows: [
        {
          id: datasetId,
          scope_id: "integration-test",
          synthetic: true,
          state: "ready",
          provider_key: "test-fixtures",
        },
      ],
    });
    const remove = vi.fn(async () => {});
    const configuredRegistry = createPostgresDemoDataRegistry(configured.pool, {
      fixtureProviders: { "test-fixtures": { remove } },
    });
    await configuredRegistry.requestOperation({
      ...operationInput,
      action: "remove",
      confirmation: `REMOVE ${datasetId}`,
    });
    expect(remove).toHaveBeenCalledWith(
      expect.any(Object),
      expect.objectContaining({ datasetId, scopeId: "integration-test", action: "remove" }),
    );
    const update = configured.calls.find((call) => call.sql.includes("UPDATE demo_data.datasets"));
    expect(update.values).toEqual([datasetId, "removing", true]);
  });

  it("rejects cross-scope, unsupported actions and idempotency conflicts without mutation", async () => {
    const missing = operationPool({ datasetRows: [] });
    await expect(
      createPostgresDemoDataRegistry(missing.pool).requestOperation(operationInput),
    ).rejects.toMatchObject({
      status: 404,
      code: "DEMO_DATASET_NOT_FOUND",
    });
    expect(missing.calls.some((call) => call.sql.includes("UPDATE demo_data.datasets"))).toBe(false);

    const fixture = operationPool();
    await expect(
      createPostgresDemoDataRegistry(fixture.pool).requestOperation({
        ...operationInput,
        action: "seed",
      }),
    ).rejects.toMatchObject({ status: 409, code: "FIXTURE_PROVIDER_UNAVAILABLE" });
    expect(fixture.calls.some((call) => call.sql.includes("UPDATE demo_data.datasets"))).toBe(false);

    const conflict = operationPool({
      replayRows: [
        {
          id: "00000000-0000-4000-8000-000000000073",
          dataset_id: datasetId,
          scope_id: "integration-test",
          action: "disable",
          state: "succeeded",
          created_at: new Date("2026-12-12T00:00:00.000Z"),
        },
      ],
    });
    await expect(
      createPostgresDemoDataRegistry(conflict.pool).requestOperation(operationInput),
    ).rejects.toMatchObject({
      status: 409,
      code: "IDEMPOTENCY_CONFLICT",
    });
    expect(conflict.calls.some((call) => call.sql.includes("UPDATE demo_data.datasets"))).toBe(false);
  });
});
