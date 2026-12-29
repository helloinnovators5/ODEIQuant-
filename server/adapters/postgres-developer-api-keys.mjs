import { randomUUID } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PREFIX = /^odq_(sandbox|production)_[a-f0-9]{12}$/;
const SCOPE = /^[a-z][a-z0-9:._-]{1,95}$/;
const ENVIRONMENTS = new Set(["sandbox", "production"]);

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function readDenseScopes(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 64) {
    throw new TypeError("Developer API key scopes are invalid.");
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= value.length ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError("Developer API key scopes must be dense own data properties.");
  }
  const scopes = [];
  for (let index = 0; index < value.length; index += 1) {
    const scope = Object.getOwnPropertyDescriptor(value, String(index))?.value;
    if (typeof scope !== "string" || !SCOPE.test(scope)) {
      throw new TypeError("Developer API key scopes are invalid.");
    }
    scopes.push(scope);
  }
  if (new Set(scopes).size !== scopes.length) {
    throw new TypeError("Developer API key scopes are invalid.");
  }
  return scopes;
}

function requireUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function validateRecord(input) {
  const record = readOwnDataRecord(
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
  if (!Buffer.isBuffer(record.tokenHash) || record.tokenHash.length !== 32) {
    throw new TypeError("Developer API key digest must be 32 bytes.");
  }
  if (!ENVIRONMENTS.has(record.environment)) {
    throw new TypeError("Developer API key environment is invalid.");
  }
  const scopes = readDenseScopes(record.scopes);
  const createdBy = requireUuid(record.createdBy, "createdBy");
  const tenantId =
    typeof record.tenantId === "string" && record.tenantId.trim().length > 0 && record.tenantId.length <= 128
      ? record.tenantId.trim()
      : null;
  const workspaceId =
    typeof record.workspaceId === "string" &&
    record.workspaceId.trim().length > 0 &&
    record.workspaceId.length <= 128
      ? record.workspaceId.trim()
      : null;
  if (!tenantId || !workspaceId) throw new TypeError("tenantId and workspaceId are required.");
  const createdAt = new Date(record.createdAt);
  const expiresAt = record.expiresAt == null ? null : new Date(record.expiresAt);
  if (!Number.isFinite(createdAt.getTime())) throw new TypeError("createdAt is invalid.");
  if (expiresAt && (!Number.isFinite(expiresAt.getTime()) || expiresAt <= createdAt)) {
    throw new TypeError("expiresAt must be later than createdAt.");
  }
  return {
    prefix: record.prefix,
    tokenHash: record.tokenHash,
    environment: record.environment,
    tenantId,
    workspaceId,
    scopes,
    createdBy,
    createdAt,
    expiresAt,
  };
}

function readQuotaOptions(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError("Developer API quota options must be a plain data record.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const allowed = new Set(["keyId", "limit", "windowDurationMs", "nowMs"]);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowed.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Developer API quota options must contain only supported own data properties.");
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function mapRow(row) {
  if (!row) return null;
  return Object.freeze({
    id: row.id,
    prefix: row.prefix,
    tokenHash: row.token_hash,
    environment: row.environment,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    scopes: Object.freeze([...row.scopes]),
    createdAt: new Date(row.created_at).toISOString(),
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    revokedAt: row.revoked_at ? new Date(row.revoked_at).toISOString() : null,
    createdBy: row.created_by,
  });
}

function mapQuotaUsageRow(row) {
  const keyId = requireUuid(row.key_id, "quota usage key ID");
  const used = Number(row.used);
  const limit = Number(row.quota_limit);
  const windowStartMs = Number(row.window_start_ms);
  const windowDurationMs = Number(row.window_duration_ms);
  if (
    !Number.isSafeInteger(used) ||
    used < 0 ||
    used > 1_000_000_000 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 1_000_000_000 ||
    !Number.isSafeInteger(windowStartMs) ||
    windowStartMs < 0 ||
    !Number.isSafeInteger(windowDurationMs) ||
    windowDurationMs < 1_000 ||
    windowDurationMs > 86_400_000 ||
    !Number.isSafeInteger(windowStartMs + windowDurationMs) ||
    windowStartMs + windowDurationMs > 8_640_000_000_000_000 ||
    typeof row.last_request_allowed !== "boolean"
  ) {
    throw new Error("Developer API quota usage row is invalid.");
  }
  return Object.freeze({
    keyId,
    used,
    limit,
    windowStartMs,
    windowDurationMs,
    lastRequestAllowed: row.last_request_allowed,
  });
}

async function rollbackQuietly(client, open) {
  if (!open || !client) return;
  try {
    await client.query("ROLLBACK");
  } catch {
    // Preserve the original safe error.
  }
}

async function insertKey(client, record) {
  const id = randomUUID();
  const result = await client.query(
    `INSERT INTO control_plane.developer_api_keys
       (id, prefix, token_hash, environment, tenant_id, workspace_id, scopes, created_by, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING id, prefix, token_hash, environment, tenant_id, workspace_id, scopes, created_by,
               created_at, expires_at, revoked_at`,
    [
      id,
      record.prefix,
      record.tokenHash,
      record.environment,
      record.tenantId,
      record.workspaceId,
      record.scopes,
      record.createdBy,
      record.createdAt,
      record.expiresAt,
    ],
  );
  if (!result.rows[0]) throw new Error("Developer API key insert returned no record.");
  return mapRow(result.rows[0]);
}

function keyAudit({ actorId, action, keyId, environment, tenantId, workspaceId, scopes, replacementKeyId }) {
  return {
    actorId,
    action,
    targetReference: `developer-api-key:${keyId}`,
    outcome: "success",
    metadata: {
      environment,
      tenantId,
      workspaceId,
      scopes,
      ...(replacementKeyId ? { replacementKeyId } : {}),
    },
  };
}

/**
 * PostgreSQL repository for createDeveloperApiKeyService.
 * The raw API token is never accepted or persisted; only its SHA-256 digest is stored.
 * Lifecycle mutations and their audit events commit or roll back together.
 */
export function createPostgresDeveloperApiKeyRepository(pool) {
  if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
    throw new TypeError("A PostgreSQL pool with query() and connect() is required.");
  }

  return Object.freeze({
    async create(input) {
      const record = validateRecord(input);
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const admin = await client.query(
          "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
          [record.createdBy],
        );
        if (!admin.rows[0]) throw new Error("An active developer administrator is required.");
        const saved = await insertKey(client, record);
        await insertPostgresAuditEvent(
          client,
          keyAudit({
            actorId: record.createdBy,
            action: "developer_api_key.created",
            keyId: saved.id,
            environment: saved.environment,
            tenantId: saved.tenantId,
            workspaceId: saved.workspaceId,
            scopes: saved.scopes,
          }),
        );
        await client.query("COMMIT");
        open = false;
        return saved;
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Developer API key creation could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async findByPrefix(prefix) {
      if (typeof prefix !== "string" || !PREFIX.test(prefix)) return null;
      try {
        const result = await pool.query(
          `SELECT id, prefix, token_hash, environment, tenant_id, workspace_id, scopes, created_by,
                  created_at, expires_at, revoked_at
             FROM control_plane.developer_api_keys
            WHERE prefix = $1`,
          [prefix],
        );
        return mapRow(result.rows[0]);
      } catch {
        throw new Error("Developer API key lookup failed.");
      }
    },

    async listForWorkspace(input = {}) {
      const {
        tenantId,
        workspaceId,
        limit = 50,
      } = readOwnDataRecord(
        input,
        "Developer API key listing options",
        new Set(["tenantId", "workspaceId", "limit"]),
      );
      if (
        typeof tenantId !== "string" ||
        tenantId.trim().length < 1 ||
        tenantId.length > 128 ||
        typeof workspaceId !== "string" ||
        workspaceId.trim().length < 1 ||
        workspaceId.length > 128 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100
      ) {
        throw new TypeError("Workspace API-key listing scope is invalid.");
      }
      try {
        const result = await pool.query(
          `SELECT id, prefix, token_hash, environment, tenant_id, workspace_id, scopes, created_by,
                  created_at, expires_at, revoked_at
             FROM control_plane.developer_api_keys
            WHERE tenant_id = $1 AND workspace_id = $2
            ORDER BY created_at DESC, id DESC
            LIMIT $3`,
          [tenantId.trim(), workspaceId.trim(), limit],
        );
        return Object.freeze(result.rows.map(mapRow));
      } catch {
        throw new Error("Workspace API-key listing failed.");
      }
    },

    async listQuotaUsageForWorkspace(input = {}) {
      const {
        tenantId,
        workspaceId,
        limit = 50,
      } = readOwnDataRecord(
        input,
        "Developer API quota usage listing options",
        new Set(["tenantId", "workspaceId", "limit"]),
      );
      if (
        typeof tenantId !== "string" ||
        tenantId.trim().length < 1 ||
        tenantId.length > 128 ||
        typeof workspaceId !== "string" ||
        workspaceId.trim().length < 1 ||
        workspaceId.length > 128 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100
      ) {
        throw new TypeError("Workspace API quota usage scope is invalid.");
      }
      try {
        const result = await pool.query(
          `SELECT api_key.id::text AS key_id,
                  quota_usage.used,
                  quota_usage.quota_limit,
                  quota_usage.window_start_ms,
                  quota_usage.window_duration_ms,
                  quota_usage.last_request_allowed
             FROM control_plane.developer_api_keys AS api_key
             JOIN control_plane.developer_api_quota_usage AS quota_usage
               ON quota_usage.key_id = api_key.id
            WHERE api_key.tenant_id = $1 AND api_key.workspace_id = $2
            ORDER BY api_key.created_at DESC, api_key.id DESC
            LIMIT $3`,
          [tenantId.trim(), workspaceId.trim(), limit],
        );
        if (!Array.isArray(result.rows) || result.rows.length > limit) {
          throw new Error("Developer API quota usage query returned an invalid row set.");
        }
        return Object.freeze(result.rows.map(mapQuotaUsageRow));
      } catch {
        throw new Error("Workspace API quota usage listing failed.");
      }
    },

    async findById(keyId) {
      const id = requireUuid(keyId, "keyId");
      try {
        const result = await pool.query(
          `SELECT id, prefix, token_hash, environment, tenant_id, workspace_id, scopes, created_by,
                  created_at, expires_at, revoked_at
             FROM control_plane.developer_api_keys
            WHERE id = $1`,
          [id],
        );
        return mapRow(result.rows[0]);
      } catch {
        throw new Error("Developer API key lookup failed.");
      }
    },

    async consumeQuota(input = {}) {
      const { keyId, limit, windowDurationMs, nowMs = Date.now() } = readQuotaOptions(input);
      const id = requireUuid(keyId, "keyId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1_000_000_000) {
        throw new RangeError("limit must be an integer between 1 and 1000000000.");
      }
      if (
        !Number.isSafeInteger(windowDurationMs) ||
        windowDurationMs < 1_000 ||
        windowDurationMs > 86_400_000
      ) {
        throw new RangeError("windowDurationMs must be between 1000 and 86400000.");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > 8_640_000_000_000_000) {
        throw new RangeError("nowMs must be a valid non-negative timestamp.");
      }
      const windowStartMs = Math.floor(nowMs / windowDurationMs) * windowDurationMs;
      const resetAtMs = windowStartMs + windowDurationMs;
      if (!Number.isSafeInteger(resetAtMs)) {
        throw new RangeError("Quota window arithmetic exceeds the safe timestamp range.");
      }
      try {
        const result = await pool.query(
          `INSERT INTO control_plane.developer_api_quota_usage AS quota_usage
             (key_id, window_start_ms, window_duration_ms, quota_limit, used, last_request_allowed, updated_at)
           SELECT api_key.id, $2, $3, $4, 1, TRUE, $5
             FROM control_plane.developer_api_keys AS api_key
            WHERE api_key.id = $1
              AND api_key.revoked_at IS NULL
              AND (api_key.expires_at IS NULL OR api_key.expires_at > $5)
           ON CONFLICT (key_id) DO UPDATE
             SET window_start_ms = CASE
                   WHEN EXCLUDED.window_start_ms > quota_usage.window_start_ms THEN EXCLUDED.window_start_ms
                   ELSE quota_usage.window_start_ms
                 END,
                 window_duration_ms = CASE
                   WHEN EXCLUDED.window_start_ms >= quota_usage.window_start_ms THEN EXCLUDED.window_duration_ms
                   ELSE quota_usage.window_duration_ms
                 END,
                 quota_limit = CASE
                   WHEN EXCLUDED.window_start_ms >= quota_usage.window_start_ms THEN EXCLUDED.quota_limit
                   ELSE quota_usage.quota_limit
                 END,
                 used = CASE
                   WHEN EXCLUDED.window_start_ms > quota_usage.window_start_ms THEN 1
                   WHEN EXCLUDED.window_start_ms = quota_usage.window_start_ms
                     AND quota_usage.used < EXCLUDED.quota_limit THEN quota_usage.used + 1
                   ELSE quota_usage.used
                 END,
                 last_request_allowed = CASE
                   WHEN EXCLUDED.window_start_ms > quota_usage.window_start_ms THEN TRUE
                   WHEN EXCLUDED.window_start_ms = quota_usage.window_start_ms
                     AND quota_usage.used < EXCLUDED.quota_limit THEN TRUE
                   ELSE FALSE
                 END,
                 updated_at = CASE
                   WHEN EXCLUDED.window_start_ms >= quota_usage.window_start_ms THEN GREATEST(quota_usage.updated_at, EXCLUDED.updated_at)
                   ELSE quota_usage.updated_at
                 END
           RETURNING used, quota_limit, window_start_ms, window_duration_ms, last_request_allowed`,
          [id, windowStartMs, windowDurationMs, limit, new Date(nowMs)],
        );
        const row = result.rows[0];
        if (!row) throw new Error("An active, unexpired API key is required for quota metering.");
        const used = Number(row.used);
        const effectiveLimit = Number(row.quota_limit);
        const effectiveWindowStart = Number(row.window_start_ms);
        const effectiveDuration = Number(row.window_duration_ms);
        const effectiveResetAt = effectiveWindowStart + effectiveDuration;
        if (
          !Number.isSafeInteger(used) ||
          used < 1 ||
          used > 1_000_000_000 ||
          !Number.isSafeInteger(effectiveLimit) ||
          effectiveLimit < 1 ||
          effectiveLimit > 1_000_000_000 ||
          !Number.isSafeInteger(effectiveWindowStart) ||
          effectiveWindowStart < 0 ||
          effectiveWindowStart > 8_640_000_000_000_000 ||
          !Number.isSafeInteger(effectiveDuration) ||
          effectiveDuration < 1_000 ||
          effectiveDuration > 86_400_000 ||
          !Number.isSafeInteger(effectiveResetAt) ||
          effectiveResetAt > 8_640_000_000_000_000 ||
          typeof row.last_request_allowed !== "boolean"
        ) {
          throw new Error("The persisted API quota counter is invalid.");
        }
        const allowed = row.last_request_allowed;
        return Object.freeze({
          allowed,
          used,
          limit: effectiveLimit,
          remaining: Math.max(0, effectiveLimit - used),
          windowStartMs: effectiveWindowStart,
          resetAtMs: effectiveResetAt,
          retryAfterMs: allowed ? 0 : Math.max(0, effectiveResetAt - nowMs),
          reason: allowed ? null : effectiveWindowStart > windowStartMs ? "stale_window" : "quota_exceeded",
        });
      } catch {
        throw new Error("Developer API quota could not be consumed.");
      }
    },

    async revoke(input = {}) {
      const {
        keyId,
        revokedAt,
        auditEvent: auditInput,
      } = readOwnDataRecord(
        input,
        "Developer API key revocation options",
        new Set(["keyId", "revokedAt", "auditEvent"]),
      );
      const auditEvent = readOwnDataRecord(
        auditInput,
        "Developer API key revocation audit",
        new Set(["action", "actorId", "keyId"]),
      );
      const id = requireUuid(keyId, "keyId");
      const actorId = requireUuid(auditEvent?.actorId, "actorId");
      const timestamp = new Date(revokedAt);
      if (!Number.isFinite(timestamp.getTime())) throw new TypeError("revokedAt is invalid.");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const admin = await client.query(
          "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
          [actorId],
        );
        if (!admin.rows[0]) throw new Error("An active developer administrator is required.");
        const result = await client.query(
          `UPDATE control_plane.developer_api_keys
              SET revoked_at = $2
            WHERE id = $1 AND revoked_at IS NULL
            RETURNING id, environment, tenant_id, workspace_id, scopes`,
          [id, timestamp],
        );
        const row = result.rows[0];
        if (row) {
          await insertPostgresAuditEvent(
            client,
            keyAudit({
              actorId,
              action: "developer_api_key.revoked",
              keyId: id,
              environment: row.environment,
              tenantId: row.tenant_id,
              workspaceId: row.workspace_id,
              scopes: row.scopes,
            }),
          );
        }
        await client.query("COMMIT");
        open = false;
        return Object.freeze({ revoked: Boolean(row) });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Developer API key revocation could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async rotate(input = {}) {
      const {
        oldKeyId,
        replacement,
        auditEvent: auditInput,
      } = readOwnDataRecord(
        input,
        "Developer API key rotation options",
        new Set(["oldKeyId", "replacement", "auditEvent"]),
      );
      const auditEvent = readOwnDataRecord(
        auditInput,
        "Developer API key rotation audit",
        new Set(["action", "actorId", "keyId", "environment", "scopes"]),
      );
      const oldId = requireUuid(oldKeyId, "oldKeyId");
      const record = validateRecord(replacement);
      const actorId = requireUuid(auditEvent?.actorId, "actorId");
      if (record.createdBy !== actorId)
        throw new TypeError("Replacement creator must match the audit actor.");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const admin = await client.query(
          "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
          [actorId],
        );
        if (!admin.rows[0]) throw new Error("An active developer administrator is required.");
        const retired = await client.query(
          `UPDATE control_plane.developer_api_keys
              SET revoked_at = clock_timestamp()
            WHERE id = $1 AND revoked_at IS NULL
            RETURNING id, environment, tenant_id, workspace_id, scopes`,
          [oldId],
        );
        const previous = retired.rows[0];
        if (!previous) throw new Error("The API key is no longer active.");
        if (
          previous.environment !== record.environment ||
          previous.tenant_id !== record.tenantId ||
          previous.workspace_id !== record.workspaceId ||
          JSON.stringify([...previous.scopes].sort()) !== JSON.stringify([...record.scopes].sort())
        ) {
          throw new Error("API key rotation cannot change environment, tenant, workspace or scopes.");
        }
        const saved = await insertKey(client, record);
        await insertPostgresAuditEvent(
          client,
          keyAudit({
            actorId,
            action: "developer_api_key.rotated",
            keyId: oldId,
            environment: saved.environment,
            tenantId: saved.tenantId,
            workspaceId: saved.workspaceId,
            scopes: saved.scopes,
            replacementKeyId: saved.id,
          }),
        );
        await client.query("COMMIT");
        open = false;
        return saved;
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Developer API key rotation could not be persisted.");
      } finally {
        client?.release();
      }
    },
  });
}
