import { normalizeAttributedNewsItem } from "../modules/market-intelligence.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PAGE = 200;

function requireUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

/**
 * OQ-06 immutable, tenant/workspace-scoped news archive.
 * Provider/source identity is unique within a workspace, so retries are
 * idempotent and duplicate provider deliveries cannot create duplicate items.
 */
export function createMongoMarketIntelligenceStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection implementing createIndex, insertOne, findOne and find is required.",
    );
  }

  async function ensureIndexes() {
    return Promise.all([
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, itemId: 1 },
        { unique: true, name: "uq_market_intelligence_scope_item" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, publishedAt: -1, itemId: 1 },
        { name: "ix_market_intelligence_scope_published" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, category: 1, publishedAt: -1 },
        { name: "ix_market_intelligence_scope_category" },
      ),
    ]);
  }

  async function ingest({ tenantId, workspaceId, article } = {}) {
    const scope = {
      tenantId: requireUuid(tenantId, "tenantId"),
      workspaceId: requireUuid(workspaceId, "workspaceId"),
    };
    const item = normalizeAttributedNewsItem(article);
    const filter = { ...scope, itemId: item.id };
    const existing = await collection.findOne(filter);
    if (existing) return Object.freeze({ created: false, item: readStored(existing, scope) });
    const document = {
      ...filter,
      provider: item.provider,
      sourceId: item.sourceId,
      sourceUrl: item.sourceUrl,
      headline: item.headline,
      publishedAt: item.publishedAt,
      category: item.category,
      matchedTerms: [...item.matchedTerms],
      classificationConfidence: item.classificationConfidence,
      sentiment: { ...item.sentiment },
      ingestedAt: new Date(),
    };
    try {
      await collection.insertOne(document);
      return Object.freeze({ created: true, item });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const raced = await collection.findOne(filter);
      if (!raced) throw error;
      return Object.freeze({ created: false, item: readStored(raced, scope) });
    }
  }

  function readStored(document, scope) {
    if (
      !document ||
      document.tenantId !== scope.tenantId ||
      document.workspaceId !== scope.workspaceId ||
      typeof document.itemId !== "string" ||
      document.itemId !== `${document.provider}:${document.sourceId}`
    ) {
      throw new Error("Stored market-intelligence record scope or identity is invalid.");
    }
    const normalized = normalizeAttributedNewsItem({
      provider: document.provider,
      sourceId: document.sourceId,
      sourceUrl: document.sourceUrl,
      headline: document.headline,
      publishedAt: document.publishedAt,
    });
    if (
      normalized.id !== document.itemId ||
      normalized.category !== document.category ||
      normalized.classificationConfidence !== document.classificationConfidence ||
      JSON.stringify(normalized.matchedTerms) !== JSON.stringify(document.matchedTerms) ||
      JSON.stringify(normalized.sentiment) !== JSON.stringify(document.sentiment)
    ) {
      throw new Error("Stored market-intelligence classification integrity check failed.");
    }
    return normalized;
  }

  async function get({ tenantId, workspaceId, itemId } = {}) {
    const scope = {
      tenantId: requireUuid(tenantId, "tenantId"),
      workspaceId: requireUuid(workspaceId, "workspaceId"),
    };
    if (typeof itemId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/.test(itemId)) {
      throw new TypeError("itemId is invalid.");
    }
    const document = await collection.findOne({ ...scope, itemId });
    return document ? readStored(document, scope) : null;
  }

  async function list({ tenantId, workspaceId, category, limit = 50, before } = {}) {
    const scope = {
      tenantId: requireUuid(tenantId, "tenantId"),
      workspaceId: requireUuid(workspaceId, "workspaceId"),
    };
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_PAGE) {
      throw new RangeError(`limit must be between 1 and ${MAX_PAGE}.`);
    }
    const filter = { ...scope };
    if (category !== undefined) {
      if (typeof category !== "string" || !/^[a-z][a-z_]{0,63}$/.test(category)) {
        throw new TypeError("category is invalid.");
      }
      filter.category = category;
    }
    if (before !== undefined) {
      if (
        typeof before !== "string" ||
        !Number.isFinite(Date.parse(before)) ||
        new Date(before).toISOString() !== before
      )
        throw new TypeError("before must be a canonical UTC timestamp.");
      filter.publishedAt = { $lt: before };
    }
    const cursor = collection.find(filter);
    const rows = await cursor.sort({ publishedAt: -1, itemId: 1 }).limit(limit).toArray();
    if (!Array.isArray(rows) || rows.length > limit)
      throw new Error("Market-intelligence query returned an invalid result.");
    return Object.freeze(rows.map((row) => readStored(row, scope)));
  }

  return Object.freeze({ ensureIndexes, ingest, get, list });
}
