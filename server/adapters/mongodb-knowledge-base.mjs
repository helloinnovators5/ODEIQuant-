import { createHash, randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTIFIER = /^[a-z][a-z0-9._:-]{1,127}$/;
const VISIBILITIES = new Set(["internal", "confidential", "secret"]);
const MAX_CONTENT_BYTES = 2_000_000;
const MAX_EMBEDDING_DIMENSIONS = 8_192;

function validScope(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const { tenantId, workspaceId } = input;
  if (typeof tenantId !== "string" || !UUID.test(tenantId)) return null;
  if (typeof workspaceId !== "string" || !UUID.test(workspaceId)) return null;
  return Object.freeze({ tenantId: tenantId.toLowerCase(), workspaceId: workspaceId.toLowerCase() });
}

function validText(value, label, maximum = 512) {
  if (typeof value !== "string" || value.trim().length < 1 || value.length > maximum || /[\u0000]/.test(value)) {
    throw new TypeError(label + " is invalid.");
  }
  return value.trim();
}

function safeDate(value, label) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(label + " must be a valid date.");
  return date;
}

function safeEmbedding(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_EMBEDDING_DIMENSIONS) {
    throw new TypeError("Embedding must be a non-empty bounded vector.");
  }
  if (value.some((item) => typeof item !== "number" || !Number.isFinite(item))) {
    throw new TypeError("Embedding contains a non-finite value.");
  }
  return value;
}

function contentDigest(content) {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

function requireCollection(collection, label) {
  if (!collection || typeof collection.createIndex !== "function" || typeof collection.findOne !== "function") {
    throw new TypeError(label + " collection is required.");
  }
}

function normalizeDocument(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Knowledge document input must be an object.");
  }
  const scope = validScope(input);
  if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
  const sourceId = validText(input.sourceId, "sourceId", 512);
  const title = validText(input.title, "title", 512);
  const content = validText(input.content, "content", MAX_CONTENT_BYTES);
  const category = validText(input.category, "category", 128);
  const visibility = input.visibility ?? "internal";
  if (!VISIBILITIES.has(visibility)) throw new TypeError("Private knowledge visibility is invalid.");
  const sourceType = validText(input.sourceType, "sourceType", 64);
  const sourceVersion = validText(input.sourceVersion, "sourceVersion", 256);
  const sourceUri = input.sourceUri === undefined ? null : validText(input.sourceUri, "sourceUri", 2_048);
  const evidence = Array.isArray(input.evidence) ? input.evidence.slice(0, 100) : [];
  if (evidence.some((item) => typeof item !== "string" || item.length > 512)) {
    throw new TypeError("Knowledge evidence references are invalid.");
  }
  const embedding = input.embedding === undefined ? null : safeEmbedding(input.embedding);
  return Object.freeze({
    ...scope,
    sourceId,
    title,
    content,
    category,
    visibility,
    sourceType,
    sourceVersion,
    sourceUri,
    evidence: Object.freeze(evidence),
    embedding,
    contentHash: contentDigest(content),
  });
}

/**
 * MongoDB-native private knowledge repository. Every read/write requires an
 * explicit tenant+workspace scope; no collection-wide content read is exposed.
 * Atlas Vector Search is optional until its named index is provisioned.
 */
export function createMongoKnowledgeBaseStore({
  client,
  documents,
  documentVersions,
  ingestionRuns,
  graphNodes,
  graphEdges,
  maintenanceFindings,
  auditWriter,
  vectorIndexName = "knowledge_embedding_v1",
} = {}) {
  for (const [collection, label] of [
    [documents, "documents"],
    [documentVersions, "documentVersions"],
    [ingestionRuns, "ingestionRuns"],
    [graphNodes, "graphNodes"],
    [graphEdges, "graphEdges"],
    [maintenanceFindings, "maintenanceFindings"],
  ]) requireCollection(collection, label);
  if (!client || typeof client.startSession !== "function") {
    throw new TypeError("MongoDB knowledge storage requires transaction-capable client sessions.");
  }
  if (typeof auditWriter?.write !== "function" || typeof auditWriter?.appendInTransaction !== "function") {
    throw new TypeError("MongoDB knowledge storage requires the governed transactional audit writer.");
  }
  if (typeof vectorIndexName !== "string" || !IDENTIFIER.test(vectorIndexName)) {
    throw new TypeError("Knowledge vector index name is invalid.");
  }

  async function ensureIndexes() {
    await Promise.all([
      documents.createIndex({ tenantId: 1, workspaceId: 1, sourceId: 1 }, { unique: true, name: "uq_knowledge_scope_source" }),
      documents.createIndex({ tenantId: 1, workspaceId: 1, updatedAt: -1 }, { name: "ix_knowledge_scope_updated" }),
      documents.createIndex({ tenantId: 1, workspaceId: 1, visibility: 1, category: 1 }, { name: "ix_knowledge_scope_visibility_category" }),
      documents.createIndex({ tenantId: 1, workspaceId: 1, title: "text", content: "text", category: "text" }, { name: "txt_knowledge_scoped_content", weights: { title: 8, category: 4, content: 1 }, default_language: "none" }),
      documentVersions.createIndex({ tenantId: 1, workspaceId: 1, documentId: 1, version: -1 }, { unique: true, name: "uq_knowledge_document_version" }),
      ingestionRuns.createIndex({ tenantId: 1, workspaceId: 1, startedAt: -1 }, { name: "ix_knowledge_ingestion_scope_time" }),
      graphNodes.createIndex({ tenantId: 1, workspaceId: 1, entityType: 1, entityId: 1 }, { unique: true, name: "uq_knowledge_graph_node" }),
      graphEdges.createIndex({ tenantId: 1, workspaceId: 1, fromNodeId: 1, relation: 1, toNodeId: 1 }, { unique: true, name: "uq_knowledge_graph_edge" }),
      maintenanceFindings.createIndex({ tenantId: 1, workspaceId: 1, state: 1, detectedAt: -1 }, { name: "ix_knowledge_maintenance_scope_state" }),
    ]);
  }

  async function upsertDocument(input, actor) {
    const normalized = normalizeDocument(input);
    const actorId = validText(actor?.actorId, "actorId", 36);
    if (!UUID.test(actorId)) throw new TypeError("Knowledge actorId must be a UUID.");
    const now = new Date();
    const session = client.startSession();
    let result;
    try {
      await session.withTransaction(async () => {
        const current = await documents.findOne(
          { tenantId: normalized.tenantId, workspaceId: normalized.workspaceId, sourceId: normalized.sourceId },
          { session },
        );
        if (current?.contentHash === normalized.contentHash && current?.sourceVersion === normalized.sourceVersion) {
          result = Object.freeze({ changed: false, documentId: current.id, version: current.version });
          return;
        }
        const documentId = current?.id ?? randomUUID();
        const version = (current?.version ?? 0) + 1;
        const record = {
          id: documentId,
          ...normalized,
          version,
          createdAt: current?.createdAt ?? now,
          updatedAt: now,
          ingestedBy: actorId,
          state: "active",
        };
        await documents.replaceOne(
          { tenantId: normalized.tenantId, workspaceId: normalized.workspaceId, sourceId: normalized.sourceId },
          record,
          { upsert: true, session },
        );
        await documentVersions.insertOne(
          { tenantId: normalized.tenantId, workspaceId: normalized.workspaceId, documentId, version, title: normalized.title, content: normalized.content, contentHash: normalized.contentHash, sourceVersion: normalized.sourceVersion, sourceUri: normalized.sourceUri, visibility: normalized.visibility, createdAt: now, createdBy: actorId },
          { session },
        );
        await auditWriter.appendInTransaction({
          event: {
            actorId,
            action: "knowledge.document.versioned",
            targetReference: documentId,
            outcome: "success",
            metadata: { tenantId: normalized.tenantId, workspaceId: normalized.workspaceId, sourceId: normalized.sourceId, version, contentHash: normalized.contentHash },
          },
          session,
        });
        result = Object.freeze({ changed: true, documentId, version });
      }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
      return result;
    } finally {
      await session.endSession();
    }
  }

  async function getDocument(scopeInput, documentId, { version } = {}) {
    const scope = validScope(scopeInput);
    if (!scope || typeof documentId !== "string" || !UUID.test(documentId)) return null;
    if (version !== undefined) {
      if (!Number.isSafeInteger(version) || version < 1) throw new TypeError("Document version is invalid.");
      return documentVersions.findOne({ ...scope, documentId, version });
    }
    return documents.findOne({ ...scope, id: documentId, state: "active" });
  }

  async function searchText(scopeInput, query, { category, limit = 10, visibility } = {}) {
    const scope = validScope(scopeInput);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const text = validText(query, "query", 512);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new RangeError("Search limit must be 1–50.");
    const filter = { ...scope, state: "active", visibility: { $in: ["internal", "confidential", "secret"] } };
    if (category !== undefined) filter.category = validText(category, "category", 128);
    if (visibility !== undefined) {
      if (!VISIBILITIES.has(visibility)) throw new TypeError("Knowledge visibility is invalid.");
      filter.visibility = visibility;
    }
    return documents.find({ ...filter, $text: { $search: text } }, { projection: { _id: 0, content: 1, title: 1, category: 1, sourceId: 1, sourceType: 1, sourceVersion: 1, sourceUri: 1, version: 1, visibility: 1, updatedAt: 1, score: { $meta: "textScore" } } }).sort({ score: { $meta: "textScore" }, updatedAt: -1 }).limit(limit).toArray();
  }

  async function searchVector(scopeInput, embedding, { limit = 10, visibility } = {}) {
    const scope = validScope(scopeInput);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const vector = safeEmbedding(embedding);
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new RangeError("Search limit must be 1–50.");
    const filter = { tenantId: scope.tenantId, workspaceId: scope.workspaceId, state: "active" };
    if (visibility !== undefined) {
      if (!VISIBILITIES.has(visibility)) throw new TypeError("Knowledge visibility is invalid.");
      filter.visibility = visibility;
    } else {
      filter.visibility = { $in: ["internal", "confidential", "secret"] };
    }
    return documents.aggregate([
      { $vectorSearch: { index: vectorIndexName, path: "embedding", queryVector: vector, numCandidates: Math.max(100, limit * 10), limit, filter } },
      { $project: { _id: 0, id: 1, title: 1, content: 1, category: 1, sourceId: 1, sourceType: 1, sourceVersion: 1, sourceUri: 1, version: 1, visibility: 1, updatedAt: 1, score: { $meta: "vectorSearchScore" } } },
    ]).toArray();
  }

  async function recordIngestionRun(input) {
    const scope = validScope(input);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const source = validText(input.source, "source", 128);
    const status = input.status;
    if (!["running", "completed", "partial", "failed"].includes(status)) throw new TypeError("Ingestion status is invalid.");
    const now = safeDate(input.now ?? new Date(), "now");
    const record = {
      id: randomUUID(),
      ...scope,
      source,
      status,
      discovered: Number.isSafeInteger(input.discovered) && input.discovered >= 0 ? input.discovered : 0,
      ingested: Number.isSafeInteger(input.ingested) && input.ingested >= 0 ? input.ingested : 0,
      skipped: Number.isSafeInteger(input.skipped) && input.skipped >= 0 ? input.skipped : 0,
      failed: Number.isSafeInteger(input.failed) && input.failed >= 0 ? input.failed : 0,
      startedAt: now,
      completedAt: status === "running" ? null : now,
      provenance: input.provenance && typeof input.provenance === "object" ? input.provenance : {},
    };
    await ingestionRuns.insertOne(record);
    return Object.freeze({ id: record.id, status, discovered: record.discovered, ingested: record.ingested, failed: record.failed });
  }

  async function upsertGraphNode(input) {
    const scope = validScope(input);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const entityType = validText(input.entityType, "entityType", 64);
    const entityId = validText(input.entityId, "entityId", 512);
    const label = validText(input.label, "label", 512);
    const now = new Date();
    const id = createHash("sha256").update([scope.tenantId, scope.workspaceId, entityType, entityId].join(":")).digest("hex");
    await graphNodes.updateOne({ ...scope, id }, { $set: { label, metadata: input.metadata ?? {}, updatedAt: now }, $setOnInsert: { id, ...scope, entityType, entityId, createdAt: now } }, { upsert: true });
    const actorId = validText(input.actorId, "actorId", 36);
    if (!UUID.test(actorId)) throw new TypeError("Knowledge actorId must be a UUID.");
    await auditWriter.write({ actorId, action: "knowledge.graph.node.upserted", targetReference: id, outcome: "success", metadata: { tenantId: scope.tenantId, workspaceId: scope.workspaceId, entityType, entityId } });
    return Object.freeze({ id, entityType, entityId, label });
  }

  async function linkGraphNodes(input) {
    const scope = validScope(input);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const fromNodeId = validText(input.fromNodeId, "fromNodeId", 128);
    const toNodeId = validText(input.toNodeId, "toNodeId", 128);
    const relation = validText(input.relation, "relation", 64);
    if (fromNodeId === toNodeId) throw new TypeError("Knowledge graph self-edges are not allowed.");
    const [from, to] = await Promise.all([
      graphNodes.findOne({ ...scope, id: fromNodeId }),
      graphNodes.findOne({ ...scope, id: toNodeId }),
    ]);
    if (!from || !to) throw new Error("Knowledge graph edge endpoints must exist in the same workspace.");
    await graphEdges.updateOne({ ...scope, fromNodeId, toNodeId, relation }, { $setOnInsert: { id: randomUUID(), ...scope, fromNodeId, toNodeId, relation, createdAt: new Date() } }, { upsert: true });
    const actorId = validText(input.actorId, "actorId", 36);
    if (!UUID.test(actorId)) throw new TypeError("Knowledge actorId must be a UUID.");
    await auditWriter.write({ actorId, action: "knowledge.graph.edge.created", targetReference: fromNodeId + ":" + relation + ":" + toNodeId, outcome: "success", metadata: { tenantId: scope.tenantId, workspaceId: scope.workspaceId } });
    return Object.freeze({ fromNodeId, toNodeId, relation });
  }

  async function listMaintenanceCandidates(scopeInput, { olderThan, limit = 100 } = {}) {
    const scope = validScope(scopeInput);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const cutoff = safeDate(olderThan, "olderThan");
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) throw new RangeError("Maintenance limit must be 1–500.");
    return documents.find({ ...scope, state: "active", $or: [{ updatedAt: { $lt: cutoff } }, { evidence: { $size: 0 } }] }, { projection: { _id: 0, id: 1, sourceId: 1, title: 1, category: 1, sourceVersion: 1, version: 1, updatedAt: 1, evidence: 1 } }).limit(limit).toArray();
  }

  async function recordMaintenanceFinding(input) {
    const scope = validScope(input);
    if (!scope) throw new TypeError("A valid tenant and workspace scope is required.");
    const findingType = validText(input.findingType, "findingType", 64);
    const subjectId = validText(input.subjectId, "subjectId", 512);
    const description = validText(input.description, "description", 4_000);
    const record = { id: randomUUID(), ...scope, findingType, subjectId, description, state: "open", detectedAt: new Date(), evidence: Array.isArray(input.evidence) ? input.evidence.slice(0, 50) : [] };
    await maintenanceFindings.insertOne(record);
    const actorId = validText(input.actorId, "actorId", 36);
    if (!UUID.test(actorId)) throw new TypeError("Knowledge actorId must be a UUID.");
    await auditWriter.write({ actorId, action: "knowledge.maintenance.finding", targetReference: record.id, outcome: "accepted", metadata: { tenantId: scope.tenantId, workspaceId: scope.workspaceId, findingType, subjectId } });
    return Object.freeze({ id: record.id, findingType, state: record.state });
  }

  return Object.freeze({
    ensureIndexes,
    upsertDocument,
    getDocument,
    searchText,
    searchVector,
    recordIngestionRun,
    upsertGraphNode,
    linkGraphNodes,
    listMaintenanceCandidates,
    recordMaintenanceFinding,
  });
}
