import { describe, expect, it, vi } from "vitest";
import { createMongoKnowledgeBaseStore } from "./mongodb-knowledge-base.mjs";

function collection() {
  return {
    createIndex: vi.fn(async () => "index"),
    findOne: vi.fn(async () => null),
    find: vi.fn(() => ({
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      toArray: vi.fn(async () => []),
    })),
    aggregate: vi.fn(() => ({ toArray: vi.fn(async () => []) })),
    updateOne: vi.fn(async () => ({ acknowledged: true })),
    replaceOne: vi.fn(async () => ({ acknowledged: true })),
    insertOne: vi.fn(async () => ({ acknowledged: true, insertedId: "audit-id" })),
  };
}

function store() {
  const collections = Array.from({ length: 6 }, () => collection());
  const client = {
    startSession: () => ({
      withTransaction: async (callback) => callback(),
      endSession: async () => {},
    }),
  };
  const auditWriter = {
    appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-id" })),
    write: vi.fn(async () => ({ auditEventId: "audit-id" })),
  };
  return {
    collections,
    auditWriter,
    repository: createMongoKnowledgeBaseStore({
      client,
      documents: collections[0],
      documentVersions: collections[1],
      ingestionRuns: collections[2],
      graphNodes: collections[3],
      graphEdges: collections[4],
      maintenanceFindings: collections[5],
      auditWriter,
    }),
  };
}

const tenantId = "11111111-1111-4111-8111-111111111111";
const workspaceId = "22222222-2222-4222-8222-222222222222";

describe("MongoDB knowledge base", () => {
  it("requires transaction-capable MongoDB and an audit writer", () => {
    expect(() => createMongoKnowledgeBaseStore()).toThrow(/collection is required/);
  });

  it("creates scoped indexes for documents, versions, ingestion and graph data", async () => {
    const instance = store();
    await instance.repository.ensureIndexes();
    expect(instance.collections.every((item) => item.createIndex.mock.calls.length > 0)).toBe(true);
    expect(instance.collections[0].createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, sourceId: 1 },
      expect.objectContaining({ unique: true }),
    );
  });

  it("rejects private text searches without an explicit tenant and workspace", async () => {
    const instance = store();
    await expect(instance.repository.searchText({}, "trading")).rejects.toThrow(/tenant and workspace/);
    expect(instance.collections[0].find).not.toHaveBeenCalled();
  });

  it("scopes full-text retrieval at the MongoDB query boundary", async () => {
    const instance = store();
    await instance.repository.searchText({ tenantId, workspaceId }, "execution", { limit: 5 });
    expect(instance.collections[0].find).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId,
        workspaceId,
        state: "active",
        $text: { $search: "execution" },
      }),
      expect.any(Object),
    );
  });

  it("rejects invalid vector payloads before reaching Atlas Vector Search", async () => {
    const instance = store();
    await expect(
      instance.repository.searchVector({ tenantId, workspaceId }, [0.1, Number.NaN]),
    ).rejects.toThrow(/non-finite/);
    expect(instance.collections[0].aggregate).not.toHaveBeenCalled();
  });

  it("rejects graph edges whose endpoint is not in the same workspace", async () => {
    const instance = store();
    await expect(
      instance.repository.linkGraphNodes({
        tenantId,
        workspaceId,
        fromNodeId: "doc-a",
        toNodeId: "module-b",
        relation: "implements",
      }),
    ).rejects.toThrow(/endpoints must exist/);
  });
});
