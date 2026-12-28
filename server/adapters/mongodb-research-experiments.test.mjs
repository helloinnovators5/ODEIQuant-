import { describe, expect, it, vi } from "vitest";
import { createMongoResearchExperimentStore } from "./mongodb-research-experiments.mjs";

function fakeCollection() {
  const rows = new Map();
  const key = (scope) => [scope.tenantId, scope.workspaceId, scope.experimentId].join("|");
  return {
    rows,
    createIndex: vi.fn(async (keys, options) => ({ keys, options })),
    insertOne: vi.fn(async (document) => {
      const id = key(document);
      if (rows.has(id)) {
        const error = new Error("duplicate");
        error.code = 11000;
        throw error;
      }
      rows.set(id, structuredClone(document));
      return { acknowledged: true };
    }),
    findOne: vi.fn(async (scope) => rows.get(key(scope)) ?? null),
    find: vi.fn((scope) => ({
      sort: () => ({
        limit: (limit) => ({
          toArray: async () =>
            [...rows.values()]
              .filter((row) => row.tenantId === scope.tenantId && row.workspaceId === scope.workspaceId)
              .sort((a, b) => b.createdAt - a.createdAt)
              .slice(0, limit),
        }),
      }),
    })),
  };
}

const record = (overrides = {}) => ({
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  experimentId: "experiment-001",
  strategyId: "sma-crossover",
  strategyVersion: "1.2.0",
  datasetId: "dataset-2026-q4",
  datasetFingerprint: "a".repeat(64),
  codeFingerprint: "b".repeat(64),
  configurationFingerprint: "c".repeat(64),
  datasetFrozen: true,
  seed: 42,
  sourceReferences: ["marketdata://provider/snapshot/2026-10-01"],
  metrics: { netReturn: 0.12, sharpe: 1.1, maxDrawdown: 0.08 },
  metadata: { window: "2024-2025-OOS" },
  ...overrides,
});

describe("MongoDB research experiment ledger", () => {
  it("creates the unique tenant/workspace experiment identity index", async () => {
    const collection = fakeCollection();
    await createMongoResearchExperimentStore({ collection }).ensureIndexes();
    expect(collection.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, experimentId: 1 },
      { unique: true, name: "uq_research_experiment_scope_id" },
    );
  });

  it("records frozen, versioned, source-linked experiment lineage", async () => {
    const store = createMongoResearchExperimentStore({
      collection: fakeCollection(),
      now: () => new Date("2026-12-09T00:00:00.000Z"),
    });
    expect(await store.recordExperiment(record())).toEqual({
      status: "created",
      experimentId: "experiment-001",
    });
    const saved = await store.getExperiment({
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      experimentId: "experiment-001",
    });
    expect(saved.datasetFingerprint).toBe("a".repeat(64));
    expect(saved.codeFingerprint).toBe("b".repeat(64));
    expect(saved.sourceReferences).toEqual(record().sourceReferences);
    expect(saved.createdAt.toISOString()).toBe("2026-12-09T00:00:00.000Z");
  });

  it("returns replay for identical experiment lineage and conflict for changed lineage", async () => {
    const store = createMongoResearchExperimentStore({ collection: fakeCollection() });
    expect((await store.recordExperiment(record())).status).toBe("created");
    expect(
      (await store.recordExperiment(record({ metrics: { sharpe: 1.1, netReturn: 0.12, maxDrawdown: 0.08 } })))
        .status,
    ).toBe("replay");
    expect(
      (await store.recordExperiment(record({ metrics: { sharpe: 2, netReturn: 0.2, maxDrawdown: 0.04 } })))
        .status,
    ).toBe("conflict");
  });

  it("rejects unfrozen datasets, invalid fingerprints, non-finite metrics and unsafe object keys", async () => {
    const store = createMongoResearchExperimentStore({ collection: fakeCollection() });
    await expect(store.recordExperiment(record({ datasetFrozen: false }))).rejects.toThrow(/frozen/);
    await expect(store.recordExperiment(record({ datasetFingerprint: "not-a-hash" }))).rejects.toThrow(
      /fingerprint/,
    );
    await expect(store.recordExperiment(record({ metrics: { sharpe: Number.NaN } }))).rejects.toThrow(
      /finite/,
    );
    const unsafe = JSON.parse('{"__proto__":{"polluted":true}}');
    await expect(store.recordExperiment(record({ metadata: unsafe }))).rejects.toThrow(/forbidden/);
  });

  it("rejects top-level accessors and unsupported experiment fields without invoking getters", async () => {
    const store = createMongoResearchExperimentStore({ collection: fakeCollection() });
    const getter = vi.fn(() => "tenant-a");
    const unsafe = record();
    Object.defineProperty(unsafe, "tenantId", { enumerable: true, get: getter });
    await expect(store.recordExperiment(unsafe)).rejects.toThrow(/data properties only/);
    expect(getter).not.toHaveBeenCalled();

    await expect(store.recordExperiment(record({ unexpected: true }))).rejects.toThrow(
      /unsupported property/,
    );
    const symbolRecord = record();
    symbolRecord[Symbol("hidden")] = "not JSON";
    await expect(store.recordExperiment(symbolRecord)).rejects.toThrow(/symbol/);
  });

  it("rejects accessors and non-JSON array properties without executing getters", async () => {
    const store = createMongoResearchExperimentStore({ collection: fakeCollection() });
    const getter = vi.fn(() => 9);
    const metrics = {};
    Object.defineProperty(metrics, "sharpe", { enumerable: true, get: getter });
    await expect(store.recordExperiment(record({ metrics }))).rejects.toThrow(/data properties only/);
    expect(getter).not.toHaveBeenCalled();

    const decorated = ["marketdata://snapshot/1"];
    decorated.extra = "not JSON";
    await expect(store.recordExperiment(record({ sourceReferences: decorated }))).rejects.toThrow(/extra/);

    const sparse = [];
    sparse.length = 1;
    await expect(store.recordExperiment(record({ sourceReferences: sparse }))).rejects.toThrow(/dense/);
  });

  it("rejects symbol and non-enumerable properties in experiment metadata", async () => {
    const store = createMongoResearchExperimentStore({ collection: fakeCollection() });
    const symbolMetadata = { window: "OOS" };
    symbolMetadata[Symbol("hidden")] = "not JSON";
    await expect(store.recordExperiment(record({ metadata: symbolMetadata }))).rejects.toThrow(/symbol/);

    const hiddenMetadata = { window: "OOS" };
    Object.defineProperty(hiddenMetadata, "hidden", { value: true, enumerable: false });
    await expect(store.recordExperiment(record({ metadata: hiddenMetadata }))).rejects.toThrow(
      /data properties only/,
    );
  });

  it("rejects accessor-backed persisted experiment rows without invoking getters", async () => {
    const collection = fakeCollection();
    const store = createMongoResearchExperimentStore({ collection });
    await store.recordExperiment(record());
    const key = "tenant-a|workspace-a|experiment-001";
    const stored = collection.rows.get(key);
    let getterCalls = 0;
    Object.defineProperty(stored, "recordDigest", {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return "a".repeat(64);
      },
    });
    collection.rows.set(key, stored);
    await expect(
      store.getExperiment({
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        experimentId: "experiment-001",
      }),
    ).rejects.toThrow(/data properties only/);
    expect(getterCalls).toBe(0);
  });

  it("rejects tampered persisted experiment payloads and digest mismatches", async () => {
    const collection = fakeCollection();
    const store = createMongoResearchExperimentStore({ collection });
    await store.recordExperiment(record());
    const key = "tenant-a|workspace-a|experiment-001";
    const stored = collection.rows.get(key);
    stored.metrics.sharpe = 99;
    collection.rows.set(key, stored);
    await expect(
      store.getExperiment({
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        experimentId: "experiment-001",
      }),
    ).rejects.toThrow(/scope or digest/);
  });

  it("isolates history by tenant/workspace and bounds result count", async () => {
    const collection = fakeCollection();
    const store = createMongoResearchExperimentStore({ collection });
    await store.recordExperiment(record());
    await store.recordExperiment(
      record({
        tenantId: "tenant-b",
        experimentId: "experiment-002",
      }),
    );
    expect(await store.listExperiments({ tenantId: "tenant-a", workspaceId: "workspace-a" })).toHaveLength(1);
    await expect(
      store.listExperiments({ tenantId: "tenant-a", workspaceId: "workspace-a", limit: 101 }),
    ).rejects.toThrow(/between one and 100/);
  });

  it("sanitizes non-duplicate persistence failures", async () => {
    const collection = fakeCollection();
    collection.insertOne.mockRejectedValue(new Error("connection string leaked"));
    const store = createMongoResearchExperimentStore({ collection });
    await expect(store.recordExperiment(record())).rejects.toThrow("Research experiment persistence failed.");
  });
});
