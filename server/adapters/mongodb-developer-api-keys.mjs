import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PREFIX = /^odq_(sandbox|production)_[a-f0-9]{12}$/;
const SCOPE = /^[a-z][a-z0-9:._-]{1,95}$/;
const ENVIRONMENTS = new Set(["sandbox", "production"]);

function readRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const result = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      !allowedKeys.has(key) ||
      !Object.hasOwn(descriptor, "value") ||
      !descriptor.enumerable
    ) {
      throw new TypeError(`${label} must contain supported enumerable own data properties only.`);
    }
    result[key] = descriptor.value;
  }
  return result;
}

function identifier(value, label) {
  if (typeof value !== "string" || value.length < 1 || value.length > 128 || value.trim() !== value) {
    throw new TypeError(`${label} must be a bounded identifier.`);
  }
  return value;
}

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function scopes(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 64) {
    throw new TypeError("Developer API key scopes are invalid.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= value.length ||
          !descriptors[key].enumerable ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError("Developer API key scopes must be dense own data properties.");
  }
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    const scope = descriptors[String(index)].value;
    if (typeof scope !== "string" || !SCOPE.test(scope)) {
      throw new TypeError("Developer API key scopes are invalid.");
    }
    result.push(scope);
  }
  if (new Set(result).size !== result.length) throw new TypeError("Developer API key scopes are duplicated.");
  return Object.freeze(result);
}

function tokenHashBuffer(value) {
  if (Buffer.isBuffer(value)) return Buffer.from(value);
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (
    value &&
    typeof value === "object" &&
    value._bsontype === "Binary" &&
    typeof value.value === "function"
  ) {
    const binary = value.value(true);
    if (Buffer.isBuffer(binary) || binary instanceof Uint8Array) return Buffer.from(binary);
  }
  throw new TypeError("Stored Developer API key digest is invalid.");
}

function validateRecord(input) {
  const record = readRecord(
    input,
    "Developer API key record",
    new Set([
      "prefix",
      "tokenHash",
      "environment",
      "tenantId",
      "workspaceId",
      "scopes",
      "createdBy",
      "createdAt",
      "expiresAt",
      "revokedAt",
    ]),
  );
  if (typeof record.prefix !== "string" || !PREFIX.test(record.prefix)) {
    throw new TypeError("Developer API key prefix is invalid.");
  }
  const hash = tokenHashBuffer(record.tokenHash);
  if (hash.length !== 32) throw new TypeError("Developer API key digest must be 32 bytes.");
  if (!ENVIRONMENTS.has(record.environment)) throw new TypeError("Developer API key environment is invalid.");
  const tenantId = identifier(record.tenantId, "tenantId");
  const workspaceId = identifier(record.workspaceId, "workspaceId");
  const createdBy = uuid(record.createdBy, "createdBy");
  const keyScopes = scopes(record.scopes);
  const createdAt = new Date(record.createdAt);
  const expiresAt = record.expiresAt == null ? null : new Date(record.expiresAt);
  if (!Number.isFinite(createdAt.getTime())) throw new TypeError("Developer API key createdAt is invalid.");
  if (record.revokedAt != null) throw new TypeError("New Developer API keys cannot be pre-revoked.");
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= createdAt)) {
    throw new TypeError("Developer API key expiresAt must be later than createdAt.");
  }
  return {
    prefix: record.prefix,
    tokenHash: hash,
    environment: record.environment,
    tenantId,
    workspaceId,
    scopes: keyScopes,
    createdBy,
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
  };
}

function mapStoredRecord(document) {
  if (!document || typeof document !== "object" || Array.isArray(document)) {
    throw new Error("Stored Developer API key is invalid.");
  }
  const record = readRecord(
    document,
    "Stored Developer API key",
    new Set([
      "_id",
      "id",
      "prefix",
      "tokenHash",
      "environment",
      "tenantId",
      "workspaceId",
      "scopes",
      "createdAt",
      "expiresAt",
      "revokedAt",
      "createdBy",
    ]),
  );
  if (typeof record.id !== "string" || !UUID.test(record.id)) {
    throw new Error("Stored Developer API key ID is invalid.");
  }
  const hash = tokenHashBuffer(record.tokenHash);
  if (hash.length !== 32) throw new Error("Stored Developer API key digest is invalid.");
  if (!PREFIX.test(record.prefix) || !ENVIRONMENTS.has(record.environment)) {
    throw new Error("Stored Developer API key identity is invalid.");
  }
  const createdAt = new Date(record.createdAt);
  const expiresAt = record.expiresAt == null ? null : new Date(record.expiresAt);
  const revokedAt = record.revokedAt == null ? null : new Date(record.revokedAt);
  if (
    !Number.isFinite(createdAt.getTime()) ||
    (expiresAt && !Number.isFinite(expiresAt.getTime())) ||
    (revokedAt && !Number.isFinite(revokedAt.getTime()))
  ) {
    throw new Error("Stored Developer API key timestamps are invalid.");
  }
  return Object.freeze({
    id: record.id,
    prefix: record.prefix,
    tokenHash: hash,
    environment: record.environment,
    tenantId: identifier(record.tenantId, "stored tenantId"),
    workspaceId: identifier(record.workspaceId, "stored workspaceId"),
    scopes: scopes(record.scopes),
    createdAt: createdAt.toISOString(),
    expiresAt: expiresAt ? expiresAt.toISOString() : null,
    revokedAt: revokedAt ? revokedAt.toISOString() : null,
    createdBy: uuid(record.createdBy, "stored createdBy"),
  });
}

function auditEvent({ actorId, action, key, replacementKeyId }) {
  return {
    actorId,
    action,
    targetReference: `developer-api-key:${key.id}`,
    outcome: "success",
    metadata: {
      environment: key.environment,
      tenantId: key.tenantId,
      workspaceId: key.workspaceId,
      scopes: key.scopes,
      ...(replacementKeyId ? { replacementKeyId } : {}),
    },
  };
}

function requireModified(result) {
  return result?.modifiedCount === 1;
}

/**
 * MongoDB-native Developer API-key repository.
 * Credential material is stored only as a SHA-256 digest. Lifecycle writes and
 * append-only audit events share a replica-set transaction.
 */
export function createMongoDeveloperApiKeyRepository({
  client,
  apiKeys,
  adminUsers,
  quotaCounters,
  quotaStore,
  auditWriter,
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !apiKeys ||
    typeof apiKeys.createIndex !== "function" ||
    typeof apiKeys.insertOne !== "function" ||
    typeof apiKeys.findOne !== "function" ||
    typeof apiKeys.find !== "function" ||
    typeof apiKeys.updateOne !== "function" ||
    !adminUsers ||
    typeof adminUsers.findOne !== "function" ||
    !quotaCounters ||
    typeof quotaCounters.createIndex !== "function" ||
    typeof quotaCounters.find !== "function" ||
    typeof quotaStore?.consume !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function"
  ) {
    throw new TypeError(
      "MongoDB Developer API keys require transactional collections, quota store and audit writer.",
    );
  }

  async function withTransaction(work, safeError) {
    const session = client.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch {
      throw new Error(safeError);
    } finally {
      await session.endSession();
    }
  }

  async function requireActiveAdmin(actorId, session) {
    const admin = await adminUsers.findOne({ id: actorId, active: true }, { session });
    if (!admin) throw new Error("An active developer administrator is required.");
  }

  async function ensureIndexes() {
    await Promise.all([
      apiKeys.createIndex({ id: 1 }, { unique: true, name: "uq_developer_api_key_id" }),
      apiKeys.createIndex({ prefix: 1 }, { unique: true, name: "uq_developer_api_key_prefix" }),
      apiKeys.createIndex(
        { tenantId: 1, workspaceId: 1, createdAt: -1, id: -1 },
        { name: "ix_developer_api_key_workspace_created" },
      ),
      quotaCounters.createIndex(
        { tenantId: 1, keyId: 1, updatedAtMs: -1 },
        { name: "ix_developer_api_quota_workspace_key" },
      ),
    ]);
  }

  return Object.freeze({
    ensureIndexes,

    async create(input) {
      const record = validateRecord(input);
      const id = randomUUID();
      const document = { id, ...record, revokedAt: null };
      return withTransaction(async (session) => {
        await requireActiveAdmin(record.createdBy, session);
        await apiKeys.insertOne(document, { session });
        await auditWriter.appendInTransaction({
          event: auditEvent({
            actorId: record.createdBy,
            action: "developer_api_key.created",
            key: { id, ...record },
          }),
          session,
        });
        return mapStoredRecord(document);
      }, "Developer API key creation could not be persisted.");
    },

    async findByPrefix(prefix) {
      if (typeof prefix !== "string" || !PREFIX.test(prefix)) return null;
      try {
        const document = await apiKeys.findOne({ prefix });
        return document ? mapStoredRecord(document) : null;
      } catch (error) {
        if (error instanceof Error && error.message === "Stored Developer API key is invalid.") throw error;
        throw new Error("Developer API key lookup failed.");
      }
    },

    async findById(keyId) {
      const id = uuid(keyId, "keyId");
      try {
        const document = await apiKeys.findOne({ id });
        return document ? mapStoredRecord(document) : null;
      } catch (error) {
        if (error instanceof Error && error.message === "Stored Developer API key is invalid.") throw error;
        throw new Error("Developer API key lookup failed.");
      }
    },

    async listForWorkspace(input = {}) {
      const {
        tenantId,
        workspaceId,
        limit = 50,
      } = readRecord(
        input,
        "Developer API key listing options",
        new Set(["tenantId", "workspaceId", "limit"]),
      );
      const tenant = identifier(tenantId, "tenantId");
      const workspace = identifier(workspaceId, "workspaceId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be an integer from 1 to 100.");
      }
      try {
        const rows = await apiKeys
          .find({ tenantId: tenant, workspaceId: workspace })
          .sort({ createdAt: -1, id: -1 })
          .limit(limit)
          .toArray();
        if (!Array.isArray(rows) || rows.length > limit) throw new Error("Invalid API key result set.");
        return Object.freeze(rows.map(mapStoredRecord));
      } catch {
        throw new Error("Workspace API-key listing failed.");
      }
    },

    async listQuotaUsageForWorkspace(input = {}) {
      const {
        tenantId,
        workspaceId,
        limit = 50,
      } = readRecord(
        input,
        "Developer API quota listing options",
        new Set(["tenantId", "workspaceId", "limit"]),
      );
      const tenant = identifier(tenantId, "tenantId");
      const workspace = identifier(workspaceId, "workspaceId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be an integer from 1 to 100.");
      }
      try {
        const keys = await apiKeys
          .find({ tenantId: tenant, workspaceId: workspace })
          .project({ id: 1, _id: 0 })
          .limit(limit)
          .toArray();
        if (!Array.isArray(keys) || keys.length > limit) throw new Error("Invalid API key quota scope.");
        const keyIds = keys.map((key) => {
          if (!key || typeof key.id !== "string" || !UUID.test(key.id)) {
            throw new Error("Invalid API key quota identity.");
          }
          return key.id;
        });
        if (keyIds.length === 0) return Object.freeze([]);
        const rows = await quotaCounters
          .find({ tenantId: tenant, keyId: { $in: keyIds } })
          .sort({ updatedAtMs: -1, windowStartMs: -1 })
          .limit(1_000)
          .toArray();
        if (!Array.isArray(rows) || rows.length > 1_000) throw new Error("Invalid quota counter result set.");
        const latest = new Map();
        for (const row of rows) {
          if (
            !row ||
            typeof row.keyId !== "string" ||
            !keyIds.includes(row.keyId) ||
            !Number.isSafeInteger(row.used) ||
            row.used < 0 ||
            !Number.isSafeInteger(row.limit) ||
            row.limit < 1 ||
            !Number.isSafeInteger(row.windowStartMs) ||
            row.windowStartMs < 0 ||
            !Number.isSafeInteger(row.windowDurationMs) ||
            row.windowDurationMs < 1_000 ||
            row.windowDurationMs > 86_400_000 ||
            typeof row.lastRequestAllowed !== "boolean"
          ) {
            throw new Error("Invalid quota counter record.");
          }
          if (!latest.has(row.keyId)) {
            latest.set(
              row.keyId,
              Object.freeze({
                keyId: row.keyId,
                used: row.used,
                limit: row.limit,
                windowStartMs: row.windowStartMs,
                windowDurationMs: row.windowDurationMs,
                lastRequestAllowed: row.lastRequestAllowed,
              }),
            );
          }
        }
        return Object.freeze([...latest.values()]);
      } catch {
        throw new Error("Workspace API quota usage listing failed.");
      }
    },

    async consumeQuota(input = {}) {
      const {
        keyId,
        limit,
        windowDurationMs,
        nowMs = Date.now(),
      } = readRecord(
        input,
        "Developer API quota options",
        new Set(["keyId", "limit", "windowDurationMs", "nowMs"]),
      );
      const id = uuid(keyId, "keyId");
      const now = new Date(nowMs);
      if (!Number.isSafeInteger(nowMs) || nowMs < 0 || !Number.isFinite(now.getTime())) {
        throw new RangeError("nowMs must be a valid timestamp.");
      }
      const document = await apiKeys.findOne({ id });
      const key = document ? mapStoredRecord(document) : null;
      if (!key || key.revokedAt || (key.expiresAt && new Date(key.expiresAt).getTime() <= nowMs)) {
        throw new Error("An active, unexpired API key is required for quota metering.");
      }
      return quotaStore.consume({
        tenantId: key.tenantId,
        keyId: id,
        limit,
        windowDurationMs,
        nowMs,
      });
    },

    async revoke(input = {}) {
      const {
        keyId,
        revokedAt,
        auditEvent: auditInput,
      } = readRecord(
        input,
        "Developer API key revocation options",
        new Set(["keyId", "revokedAt", "auditEvent"]),
      );
      const id = uuid(keyId, "keyId");
      const audit = readRecord(
        auditInput,
        "Developer API key revocation audit",
        new Set(["action", "actorId", "keyId"]),
      );
      const actorId = uuid(audit.actorId, "actorId");
      if (audit.action !== "developer_api_key.revoked" || audit.keyId !== id) {
        throw new TypeError("Developer API key revocation audit context is invalid.");
      }
      const timestamp = new Date(revokedAt);
      if (!Number.isFinite(timestamp.getTime())) throw new TypeError("revokedAt is invalid.");
      return withTransaction(async (session) => {
        await requireActiveAdmin(actorId, session);
        const currentDocument = await apiKeys.findOne({ id, revokedAt: null }, { session });
        if (!currentDocument) return Object.freeze({ revoked: false });
        const current = mapStoredRecord(currentDocument);
        const updated = await apiKeys.updateOne(
          { id, revokedAt: null },
          { $set: { revokedAt: timestamp.toISOString() } },
          { session },
        );
        if (requireModified(updated)) {
          await auditWriter.appendInTransaction({
            event: auditEvent({ actorId, action: "developer_api_key.revoked", key: current }),
            session,
          });
        }
        return Object.freeze({ revoked: requireModified(updated) });
      }, "Developer API key revocation could not be persisted.");
    },

    async rotate(input = {}) {
      const {
        oldKeyId,
        replacement,
        auditEvent: auditInput,
      } = readRecord(
        input,
        "Developer API key rotation options",
        new Set(["oldKeyId", "replacement", "auditEvent"]),
      );
      const oldId = uuid(oldKeyId, "oldKeyId");
      const record = validateRecord(replacement);
      const audit = readRecord(
        auditInput,
        "Developer API key rotation audit",
        new Set(["action", "actorId", "keyId", "environment", "scopes"]),
      );
      const actorId = uuid(audit.actorId, "actorId");
      if (
        record.createdBy !== actorId ||
        audit.action !== "developer_api_key.rotated" ||
        audit.keyId !== oldId
      ) {
        throw new TypeError("Developer API key rotation audit context is invalid.");
      }
      const id = randomUUID();
      const replacementDocument = { id, ...record, revokedAt: null };
      return withTransaction(async (session) => {
        await requireActiveAdmin(actorId, session);
        const previous = mapStoredRecord(await apiKeys.findOne({ id: oldId, revokedAt: null }, { session }));
        if (!previous) throw new Error("The API key is no longer active.");
        if (
          previous.environment !== record.environment ||
          previous.tenantId !== record.tenantId ||
          previous.workspaceId !== record.workspaceId ||
          JSON.stringify([...previous.scopes].sort()) !== JSON.stringify([...record.scopes].sort())
        ) {
          throw new Error("API key rotation cannot change environment, tenant, workspace or scopes.");
        }
        const retired = await apiKeys.updateOne(
          { id: oldId, revokedAt: null },
          { $set: { revokedAt: record.createdAt } },
          { session },
        );
        if (!requireModified(retired)) throw new Error("The API key is no longer active.");
        await apiKeys.insertOne(replacementDocument, { session });
        await auditWriter.appendInTransaction({
          event: auditEvent({
            actorId,
            action: "developer_api_key.rotated",
            key: previous,
            replacementKeyId: id,
          }),
          session,
        });
        return mapStoredRecord(replacementDocument);
      }, "Developer API key rotation could not be persisted.");
    },
  });
}
