import { randomUUID } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORE_STATES = new Set(["active", "suspended", "disconnected"]);
const SECRET_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._:/-]{2,255}$/;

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

function requiredUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function requiredScope(value, label) {
  if (typeof value !== "string" || value.trim().length < 1 || value.length > 128) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value.trim();
}

function normalizeStoreUrl(value, allowedHosts) {
  if (typeof value !== "string" || value.length > 2_048) throw new TypeError("storeUrl is invalid.");
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new TypeError("storeUrl must be an absolute HTTPS URL.");
  }
  if (
    parsed.protocol !== "https:" ||
    !parsed.hostname ||
    !allowedHosts.has(parsed.hostname.toLowerCase()) ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    (parsed.port && parsed.port !== "443")
  ) {
    throw new TypeError("storeUrl must be HTTPS without credentials, query, fragment or nonstandard port.");
  }
  parsed.hash = "";
  parsed.search = "";
  return parsed.toString().replace(/\/$/, "");
}

function requiredSecretReference(value, label) {
  if (typeof value !== "string" || !SECRET_REFERENCE.test(value)) {
    throw new TypeError(`${label} must be an opaque secret-provider reference, not secret material.`);
  }
  return value;
}

function mapRow(row) {
  if (!row) return null;
  return Object.freeze({
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    storeUrl: row.store_url,
    consumerKeyReference: row.consumer_key_reference,
    consumerSecretReference: row.consumer_secret_reference,
    webhookSecretReference: row.webhook_secret_reference,
    status: row.status,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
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

async function requireActiveAdmin(client, actorId) {
  const result = await client.query(
    "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
    [actorId],
  );
  if (!result.rows[0]) throw new Error("An active administrator is required.");
}

function auditEvent({ actorId, action, storeId, tenantId, workspaceId, metadata = {} }) {
  return {
    actorId,
    action,
    targetReference: `woocommerce-store:${storeId}`,
    outcome: "success",
    metadata: { tenantId, workspaceId, ...metadata },
  };
}

/** Tenant/workspace-scoped WooCommerce registry. Credentials are references only; secret bytes live in a secret provider. */
export function createPostgresWooCommerceStoreRegistry(pool, options = {}) {
  const { allowedHosts = [] } = readOwnDataRecord(
    options,
    "WooCommerce registry options",
    new Set(["allowedHosts"]),
  );
  if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
    throw new TypeError("A PostgreSQL pool with query() and connect() is required.");
  }

  if (!Array.isArray(allowedHosts) || allowedHosts.length > 500) {
    throw new TypeError("allowedHosts must be an explicit host allowlist.");
  }
  const hostAllowlist = new Set(
    allowedHosts.map((host) => {
      if (
        typeof host !== "string" ||
        host !== host.toLowerCase() ||
        !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host)
      ) {
        throw new TypeError("allowedHosts contains an invalid hostname.");
      }
      return host;
    }),
  );

  return Object.freeze({
    async register(input = {}) {
      const {
        tenantId,
        workspaceId,
        storeUrl,
        consumerKeyReference,
        consumerSecretReference,
        webhookSecretReference,
        actorId,
      } = readOwnDataRecord(
        input,
          "WooCommerce registration options",
          new Set([
            "tenantId",
            "workspaceId",
            "storeUrl",
            "consumerKeyReference",
            "consumerSecretReference",
            "webhookSecretReference",
            "actorId",
          ]),
        );
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const url = normalizeStoreUrl(storeUrl, hostAllowlist);
      const keyRef = requiredSecretReference(consumerKeyReference, "consumerKeyReference");
      const secretRef = requiredSecretReference(consumerSecretReference, "consumerSecretReference");
      const webhookRef = requiredSecretReference(webhookSecretReference, "webhookSecretReference");
      const actor = requiredUuid(actorId, "actorId");
      const id = randomUUID();
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const inserted = await client.query(
          `INSERT INTO control_plane.woocommerce_stores
             (id, tenant_id, workspace_id, store_url, consumer_key_reference,
              consumer_secret_reference, webhook_secret_reference, status, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8)
           RETURNING id, tenant_id, workspace_id, store_url, consumer_key_reference,
                     consumer_secret_reference, webhook_secret_reference, status,
                     created_by, created_at, updated_at`,
          [id, tenant, workspace, url, keyRef, secretRef, webhookRef, actor],
        );
        if (!inserted.rows[0]) throw new Error("WooCommerce store insert returned no record.");
        await insertPostgresAuditEvent(
          client,
          auditEvent({
            actorId: actor,
            action: "woocommerce.store.registered",
            storeId: id,
            tenantId: tenant,
            workspaceId: workspace,
            metadata: { storeHost: new URL(url).hostname },
          }),
        );
        await client.query("COMMIT");
        open = false;
        return mapRow(inserted.rows[0]);
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("WooCommerce store registration could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async getById(input = {}) {
      const { storeId, tenantId, workspaceId } = readOwnDataRecord(
        input,
        "WooCommerce lookup options",
        new Set(["storeId", "tenantId", "workspaceId"]),
      );
      const id = requiredUuid(storeId, "storeId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      try {
        const result = await pool.query(
          `SELECT id, tenant_id, workspace_id, store_url, consumer_key_reference,
                  consumer_secret_reference, webhook_secret_reference, status,
                  created_by, created_at, updated_at
             FROM control_plane.woocommerce_stores
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3`,
          [id, tenant, workspace],
        );
        return mapRow(result.rows[0]);
      } catch {
        throw new Error("WooCommerce store lookup failed.");
      }
    },

    async listForWorkspace(input = {}) {
      const {
        tenantId,
        workspaceId,
        limit = 50,
      } = readOwnDataRecord(
        input,
        "WooCommerce listing options",
        new Set(["tenantId", "workspaceId", "limit"]),
      );
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be an integer from 1 to 100.");
      }
      try {
        const result = await pool.query(
          `SELECT id, tenant_id, workspace_id, store_url, consumer_key_reference,
                  consumer_secret_reference, webhook_secret_reference, status,
                  created_by, created_at, updated_at
             FROM control_plane.woocommerce_stores
            WHERE tenant_id = $1 AND workspace_id = $2
            ORDER BY created_at DESC, id DESC
            LIMIT $3`,
          [tenant, workspace, limit],
        );
        return Object.freeze(result.rows.map(mapRow));
      } catch {
        throw new Error("WooCommerce store listing failed.");
      }
    },

    async setStatus(input = {}) {
      const { storeId, tenantId, workspaceId, actorId, status } = readOwnDataRecord(
        input,
        "WooCommerce status options",
        new Set(["storeId", "tenantId", "workspaceId", "actorId", "status"]),
      );
      const id = requiredUuid(storeId, "storeId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const actor = requiredUuid(actorId, "actorId");
      if (!STORE_STATES.has(status)) throw new TypeError("status is invalid.");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const updated = await client.query(
          `UPDATE control_plane.woocommerce_stores
              SET status = $4, updated_at = clock_timestamp()
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
            RETURNING id, tenant_id, workspace_id, store_url, consumer_key_reference,
                      consumer_secret_reference, webhook_secret_reference, status,
                      created_by, created_at, updated_at`,
          [id, tenant, workspace, status],
        );
        if (!updated.rows[0]) {
          await client.query("COMMIT");
          open = false;
          return null;
        }
        await insertPostgresAuditEvent(
          client,
          auditEvent({
            actorId: actor,
            action: "woocommerce.store.status_changed",
            storeId: id,
            tenantId: tenant,
            workspaceId: workspace,
            metadata: { status },
          }),
        );
        await client.query("COMMIT");
        open = false;
        return mapRow(updated.rows[0]);
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("WooCommerce store status could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async rotateSecretReferences(input = {}) {
      const {
        storeId,
        tenantId,
        workspaceId,
        actorId,
        consumerKeyReference,
        consumerSecretReference,
        webhookSecretReference,
      } = readOwnDataRecord(
        input,
        "WooCommerce secret rotation options",
        new Set([
          "storeId",
          "tenantId",
          "workspaceId",
          "actorId",
          "consumerKeyReference",
          "consumerSecretReference",
          "webhookSecretReference",
        ]),
      );
      const id = requiredUuid(storeId, "storeId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const actor = requiredUuid(actorId, "actorId");
      const keyRef = requiredSecretReference(consumerKeyReference, "consumerKeyReference");
      const secretRef = requiredSecretReference(consumerSecretReference, "consumerSecretReference");
      const webhookRef = requiredSecretReference(webhookSecretReference, "webhookSecretReference");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const updated = await client.query(
          `UPDATE control_plane.woocommerce_stores
              SET consumer_key_reference = $4,
                  consumer_secret_reference = $5,
                  webhook_secret_reference = $6,
                  updated_at = clock_timestamp()
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
            RETURNING id, tenant_id, workspace_id, store_url, consumer_key_reference,
                      consumer_secret_reference, webhook_secret_reference, status,
                      created_by, created_at, updated_at`,
          [id, tenant, workspace, keyRef, secretRef, webhookRef],
        );
        if (!updated.rows[0]) {
          await client.query("COMMIT");
          open = false;
          return null;
        }
        await insertPostgresAuditEvent(
          client,
          auditEvent({
            actorId: actor,
            action: "woocommerce.store.secret_references_rotated",
            storeId: id,
            tenantId: tenant,
            workspaceId: workspace,
            metadata: { consumerKey: true, consumerSecret: true, webhookSecret: true },
          }),
        );
        await client.query("COMMIT");
        open = false;
        return mapRow(updated.rows[0]);
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("WooCommerce store secret references could not be rotated.");
      } finally {
        client?.release();
      }
    },
  });
}
