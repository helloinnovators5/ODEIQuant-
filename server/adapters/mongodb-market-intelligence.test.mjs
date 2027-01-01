import { describe, expect, it, vi } from "vitest";
import { createMongoMarketIntelligenceStore } from "./mongodb-market-intelligence.mjs";

const tenantId = "11111111-1111-4111-8111-111111111111";
const workspaceId = "22222222-2222-4222-8222-222222222222";
const article = {
  provider: "wire-a",
  sourceId: "story-42",
  sourceUrl: "https://news.example.test/story-42",
  headline: "Central bank signals rate hike as inflation surges",
  publishedAt: "2026-12-31T12:00:00.000Z",
};

function makeCollection() {
  const documents = [];
  const indexes = [];
  return {
    documents,
    indexes,
    async createIndex(keys, options) {
      indexes.push({ keys, options });
      return options.name;
    },
    async findOne(filter) {
      return (
        documents.find((row) => Object.entries(filter).every(([key, value]) => row[key] === value)) ?? null
      );
    },
    async insertOne(document) {
      if (
        documents.some(
          (row) =>
            row.tenantId === document.tenantId &&
            row.workspaceId === document.workspaceId &&
            row.itemId === document.itemId,
        )
      ) {
        const error = new Error("duplicate key");
        error.code = 11000;
        throw error;
      }
      documents.push(document);
      return { acknowledged: true };
    },
    find(filter) {
      let rows = documents.filter((row) =>
        Object.entries(filter).every(([key, value]) =>
          key === "publishedAt" && value?.$lt ? row.publishedAt < value.$lt : row[key] === value,
        ),
      );
      return {
        sort() {
          rows = [...rows].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
          return this;
        },
        limit(n) {
          rows = rows.slice(0, n);
          return this;
        },
        async toArray() {
          return rows;
        },
      };
    },
  };
}

describe("MongoDB market intelligence store", () => {
  it("creates workspace-scoped unique and query indexes", async () => {
    const store = makeCollection();
    await createMongoMarketIntelligenceStore({ collection: store }).ensureIndexes();
    expect(store.indexes).toHaveLength(3);
    expect(store.indexes[0].options).toMatchObject({ unique: true });
  });

  it("normalizes and stores attributed articles, then makes retries idempotent", async () => {
    const collection = makeCollection();
    const store = createMongoMarketIntelligenceStore({ collection });
    const first = await store.ingest({ tenantId, workspaceId, article });
    const retry = await store.ingest({ tenantId, workspaceId, article });
    expect(first.created).toBe(true);
    expect(first.item.category).toBe("monetary_policy");
    expect(first.item.sentiment.score).toBe(1);
    expect(retry.created).toBe(false);
    expect(collection.documents).toHaveLength(1);
  });

  it("deduplicates concurrent deliveries through the unique workspace identity", async () => {
    const collection = makeCollection();
    const store = createMongoMarketIntelligenceStore({ collection });
    const results = await Promise.all([
      store.ingest({ tenantId, workspaceId, article }),
      store.ingest({ tenantId, workspaceId, article }),
    ]);
    expect(results.filter((result) => result.created)).toHaveLength(1);
    expect(results.filter((result) => !result.created)).toHaveLength(1);
    expect(collection.documents).toHaveLength(1);
  });

  it("isolates identical provider items across workspaces", async () => {
    const collection = makeCollection();
    const store = createMongoMarketIntelligenceStore({ collection });
    await store.ingest({ tenantId, workspaceId, article });
    await store.ingest({ tenantId, workspaceId: "33333333-3333-4333-8333-333333333333", article });
    expect(collection.documents).toHaveLength(2);
  });

  it("scopes reads and bounded lists to tenant/workspace", async () => {
    const collection = makeCollection();
    const store = createMongoMarketIntelligenceStore({ collection });
    await store.ingest({ tenantId, workspaceId, article });
    expect(await store.get({ tenantId, workspaceId, itemId: "wire-a:story-42" })).toMatchObject({
      id: "wire-a:story-42",
    });
    expect(
      await store.get({
        tenantId: "33333333-3333-4333-8333-333333333333",
        workspaceId,
        itemId: "wire-a:story-42",
      }),
    ).toBeNull();
    expect(await store.list({ tenantId, workspaceId, limit: 10 })).toHaveLength(1);
    await expect(store.list({ tenantId, workspaceId, limit: 201 })).rejects.toThrow(/limit/);
  });

  it("rejects malformed or untrusted source data", async () => {
    const store = createMongoMarketIntelligenceStore({ collection: makeCollection() });
    await expect(
      store.ingest({ tenantId, workspaceId, article: { ...article, sourceUrl: "http://insecure.example" } }),
    ).rejects.toThrow(/HTTPS/);
    await expect(store.ingest({ tenantId: "not-a-uuid", workspaceId, article })).rejects.toThrow(/UUID/);
    await expect(
      store.ingest({ tenantId, workspaceId, article: { ...article, publishedAt: "2026-12-31" } }),
    ).rejects.toThrow(/canonical/);
  });

  it("detects tampered stored classification on reads", async () => {
    const collection = makeCollection();
    const store = createMongoMarketIntelligenceStore({ collection });
    await store.ingest({ tenantId, workspaceId, article });
    collection.documents[0].category = "other";
    await expect(store.get({ tenantId, workspaceId, itemId: "wire-a:story-42" })).rejects.toThrow(
      /integrity/,
    );
  });
});
