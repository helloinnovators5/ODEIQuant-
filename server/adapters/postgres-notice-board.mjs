import { randomUUID } from "node:crypto";
import {
  canViewNotice,
  createNoticeAcknowledgement,
  createNoticeDraft,
  sortNoticesForFeed,
} from "../modules/notice-board.mjs";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function readOwnDataRecord(value, label, expectedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some((key) => typeof key !== "string" || !Object.hasOwn(descriptors[key], "value")) ||
    (expectedKeys &&
      (keys.length !== expectedKeys.length || expectedKeys.some((key) => !Object.hasOwn(descriptors, key))))
  ) {
    throw new TypeError(`${label} must contain only the expected own data properties.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

function requiredTimestamp(value, label) {
  const timestamp = nullableTimestamp(value, label);
  if (timestamp === null) throw new TypeError(`${label} is required.`);
  return timestamp;
}

function nullableTimestamp(value, label) {
  if (value == null) return null;
  let date;
  if (typeof value === "string" || typeof value === "number") {
    date = new Date(value);
  } else {
    let timestamp;
    try {
      timestamp = Date.prototype.getTime.call(value);
    } catch {
      throw new TypeError(`${label} must be a string, numeric timestamp or Date instance.`);
    }
    date = new Date(timestamp);
  }
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${label} must be a valid timestamp.`);
  return date.toISOString();
}

function validatedViewerRoles(roles) {
  if (!Array.isArray(roles) || roles.length > 100) {
    throw new TypeError("roles is invalid.");
  }
  const keys = Reflect.ownKeys(roles);
  if (
    keys.length !== roles.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!Number.isSafeInteger(Number(key)) ||
            Number(key) < 0 ||
            Number(key) >= roles.length ||
            String(Number(key)) !== key ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(roles, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError("roles must be a dense data array without accessors or custom properties.");
  }
  const validated = [];
  for (let index = 0; index < roles.length; index += 1) {
    const role = Object.getOwnPropertyDescriptor(roles, String(index))?.value;
    if (typeof role !== "string" || !/^[a-zA-Z0-9:_-]{1,64}$/.test(role)) {
      throw new TypeError("Every viewer role must be a valid role identifier.");
    }
    validated.push(role);
  }
  return Object.freeze(validated);
}

function toNotice(row) {
  return Object.freeze({
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    title: row.title,
    body: row.body,
    summary: row.summary,
    category: row.category,
    audience: row.audience,
    publishAt: row.publish_at ? new Date(row.publish_at).toISOString() : null,
    expiresAt: row.expires_at ? new Date(row.expires_at).toISOString() : null,
    pinned: row.pinned === true,
    requiresAcknowledgement: row.requires_acknowledgement === true,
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

function auditEvent({ actorId, action, noticeId, tenantId, workspaceId, metadata = {} }) {
  return {
    actorId,
    action,
    targetReference: `notice:${noticeId}`,
    outcome: "success",
    metadata: { tenantId, workspaceId, ...metadata },
  };
}

async function enqueueNoticeNotifications(client, noticeId) {
  await client.query(
    `INSERT INTO control_plane.notice_user_notifications
       (id, notice_id, tenant_id, workspace_id, recipient_user_id)
     SELECT gen_random_uuid(), notice.id, notice.tenant_id, notice.workspace_id, membership.admin_user_id
       FROM control_plane.notices AS notice
       JOIN control_plane.tenant_workspace_memberships AS membership
         ON membership.tenant_id::text = notice.tenant_id
        AND membership.workspace_id::text = notice.workspace_id
        AND membership.state = 'active'
       JOIN control_plane.admin_users AS member
         ON member.id = membership.admin_user_id
        AND member.active = TRUE
      WHERE notice.id = $1
        AND notice.status = 'published'
        AND (
          notice.audience->>'type' = 'all'
          OR (
            notice.audience->>'type' = 'roles'
            AND membership.role_key = ANY(
              CASE
                WHEN jsonb_typeof(notice.audience->'ids') = 'array'
                THEN ARRAY(SELECT jsonb_array_elements_text(notice.audience->'ids'))
                ELSE ARRAY[]::text[]
              END
            )
          )
          OR (
            notice.audience->>'type' = 'users'
            AND membership.admin_user_id::text = ANY(
              CASE
                WHEN jsonb_typeof(notice.audience->'ids') = 'array'
                THEN ARRAY(SELECT jsonb_array_elements_text(notice.audience->'ids'))
                ELSE ARRAY[]::text[]
              END
            )
          )
          OR (
            notice.audience->>'type' = 'workspaces'
            AND membership.workspace_id::text = ANY(
              CASE
                WHEN jsonb_typeof(notice.audience->'ids') = 'array'
                THEN ARRAY(SELECT jsonb_array_elements_text(notice.audience->'ids'))
                ELSE ARRAY[]::text[]
              END
            )
          )
        )
     ON CONFLICT (notice_id, recipient_user_id) DO NOTHING`,
    [noticeId],
  );
}

async function requireActiveAdmin(client, actorId) {
  const result = await client.query(
    "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
    [actorId],
  );
  if (!result.rows[0]) throw new Error("An active administrator is required.");
}

/** PostgreSQL persistence for the tenant/workspace-scoped Notice Board domain. */
export function createPostgresNoticeBoardStore(pool) {
  if (!pool || typeof pool.query !== "function" || typeof pool.connect !== "function") {
    throw new TypeError("A PostgreSQL pool with query() and connect() is required.");
  }

  return Object.freeze({
    async create(input = {}) {
      const draft = createNoticeDraft(input);
      const actorId = requiredUuid(draft.createdBy, "createdBy");
      const tenantId = requiredScope(draft.tenantId, "tenantId");
      const workspaceId = requiredScope(draft.workspaceId, "workspaceId");
      const id = randomUUID();
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actorId);
        const inserted = await client.query(
          `INSERT INTO control_plane.notices
             (id, tenant_id, workspace_id, title, body, summary, category, audience,
              publish_at, expires_at, pinned, requires_acknowledgement, status, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13, $14)
           RETURNING id, tenant_id, workspace_id, title, body, summary, category, audience,
                     publish_at, expires_at, pinned, requires_acknowledgement, status,
                     created_by, created_at, updated_at`,
          [
            id,
            tenantId,
            workspaceId,
            draft.title,
            draft.body,
            draft.summary,
            draft.category,
            JSON.stringify(draft.audience),
            draft.publishAt,
            draft.expiresAt,
            draft.pinned,
            draft.requiresAcknowledgement,
            draft.status,
            actorId,
          ],
        );
        const row = inserted.rows[0];
        if (!row) throw new Error("Notice insert returned no persisted record.");
        await insertPostgresAuditEvent(
          client,
          auditEvent({ actorId, action: "notice.created", noticeId: id, tenantId, workspaceId }),
        );
        await client.query("COMMIT");
        open = false;
        return toNotice(row);
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice creation could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async listDrafts({ tenantId, workspaceId, actorId, limit = 50 } = {}) {
      const actor = requiredUuid(actorId, "actorId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be an integer from 1 to 100.");
      }
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const result = await client.query(
          `SELECT id, tenant_id, workspace_id, title, body, summary, category, audience,
                  publish_at, expires_at, pinned, requires_acknowledgement, status,
                  created_by, created_at, updated_at
             FROM control_plane.notices
            WHERE tenant_id = $1 AND workspace_id = $2
              AND status IN ('draft', 'scheduled')
            ORDER BY updated_at DESC, id DESC
            LIMIT $3`,
          [tenant, workspace, limit],
        );
        await client.query("COMMIT");
        open = false;
        return Object.freeze(result.rows.map(toNotice));
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice drafts could not be loaded.");
      } finally {
        client?.release();
      }
    },


    async updateDraft({ noticeId, tenantId, workspaceId, actorId, expectedUpdatedAt, input } = {}) {
      const id = requiredUuid(noticeId, "noticeId");
      const actor = requiredUuid(actorId, "actorId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      if (typeof expectedUpdatedAt !== "string" || !Number.isFinite(Date.parse(expectedUpdatedAt))) {
        throw new TypeError("expectedUpdatedAt must be a valid ISO date string.");
      }
      if (
        !input ||
        typeof input !== "object" ||
        Array.isArray(input) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(input))
      ) {
        throw new TypeError("Notice draft update input must be a plain data record.");
      }
      const descriptors = Object.getOwnPropertyDescriptors(input);
      const safeInput = {};
      for (const key of Reflect.ownKeys(descriptors)) {
        const descriptor = descriptors[key];
        if (typeof key !== "string" || !Object.hasOwn(descriptor, "value")) {
          throw new TypeError("Notice draft update input must contain only own data properties.");
        }
        safeInput[key] = descriptor.value;
      }
      const draft = createNoticeDraft({
        ...safeInput,
        tenantId: tenant,
        workspaceId: workspace,
        createdBy: actor,
      });
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const result = await client.query(
          `UPDATE control_plane.notices
              SET title = $4, body = $5, summary = $6, category = $7, audience = $8::jsonb,
                  publish_at = $9, expires_at = $10, pinned = $11,
                  requires_acknowledgement = $12, status = $13, updated_at = clock_timestamp()
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
              AND status IN ('draft', 'scheduled') AND updated_at = $14::timestamptz
            RETURNING id, tenant_id, workspace_id, title, body, summary, category, audience,
                      publish_at, expires_at, pinned, requires_acknowledgement, status,
                      created_by, created_at, updated_at`,
          [
            id, tenant, workspace, draft.title, draft.body, draft.summary, draft.category,
            JSON.stringify(draft.audience), draft.publishAt, draft.expiresAt, draft.pinned,
            draft.requiresAcknowledgement, draft.status, expectedUpdatedAt,
          ],
        );
        const row = result.rows[0];
        if (!row) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ updated: false });
        }
        await insertPostgresAuditEvent(
          client,
          auditEvent({ actorId: actor, action: "notice.draft.updated", noticeId: id, tenantId: tenant, workspaceId: workspace }),
        );
        await client.query("COMMIT");
        open = false;
        return Object.freeze({ updated: true, notice: toNotice(row) });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice draft could not be updated.");
      } finally {
        client?.release();
      }
    },

    async publish({ noticeId, tenantId, workspaceId, actorId } = {}) {
      const id = requiredUuid(noticeId, "noticeId");
      const actor = requiredUuid(actorId, "actorId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const result = await client.query(
          `UPDATE control_plane.notices
              SET status = 'published', publish_at = clock_timestamp(), updated_at = clock_timestamp()
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
              AND status IN ('draft', 'scheduled')
            RETURNING id, tenant_id, workspace_id, title, body, summary, category, audience,
                      publish_at, expires_at, pinned, requires_acknowledgement, status,
                      created_by, created_at, updated_at`,
          [id, tenant, workspace],
        );
        const row = result.rows[0];
        if (!row) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ published: false });
        }
        await enqueueNoticeNotifications(client, id);
        await insertPostgresAuditEvent(
          client,
          auditEvent({
            actorId: actor,
            action: "notice.published",
            noticeId: id,
            tenantId: tenant,
            workspaceId: workspace,
          }),
        );
        await client.query("COMMIT");
        open = false;
        return Object.freeze({ published: true, notice: toNotice(row) });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice publication could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async archive({ noticeId, tenantId, workspaceId, actorId } = {}) {
      const id = requiredUuid(noticeId, "noticeId");
      const actor = requiredUuid(actorId, "actorId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const result = await client.query(
          `UPDATE control_plane.notices
              SET status = 'archived', updated_at = clock_timestamp()
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3 AND status <> 'archived'
            RETURNING id`,
          [id, tenant, workspace],
        );
        if (result.rows[0]) {
          await insertPostgresAuditEvent(
            client,
            auditEvent({
              actorId: actor,
              action: "notice.archived",
              noticeId: id,
              tenantId: tenant,
              workspaceId: workspace,
            }),
          );
        }
        await client.query("COMMIT");
        open = false;
        return Object.freeze({ archived: Boolean(result.rows[0]) });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice archival could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async markNotificationRead({ notificationId, tenantId, workspaceId, userId } = {}) {
      const id = requiredUuid(notificationId, "notificationId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const user = requiredUuid(userId, "userId");
      const result = await pool.query(
        `UPDATE control_plane.notice_user_notifications
            SET read_at = COALESCE(read_at, clock_timestamp())
          WHERE id = $1
            AND tenant_id = $2
            AND workspace_id = $3
            AND recipient_user_id = $4
            AND EXISTS (
              SELECT 1
                FROM control_plane.tenant_workspace_memberships AS membership
                JOIN control_plane.admin_users AS member
                  ON member.id = membership.admin_user_id
               WHERE membership.tenant_id::text = $2
                 AND membership.workspace_id::text = $3
                 AND membership.admin_user_id = $4
                 AND membership.state = 'active'
                 AND member.active = TRUE
            )
          RETURNING id, read_at`,
        [id, tenant, workspace, user],
      );
      const row = result.rows[0];
      return Object.freeze({
        markedRead: Boolean(row),
        notificationId: row?.id ?? id,
        readAt: row?.read_at ? new Date(row.read_at).toISOString() : null,
      });
    },

    async getNotificationInbox({ tenantId, workspaceId, userId, limit = 50 } = {}) {
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const user = requiredUuid(userId, "userId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be 1 to 100.");
      }
      const result = await pool.query(
        `SELECT notification.id AS notification_id,
                notification.notice_id,
                notification.created_at AS notification_created_at,
                notification.read_at,
                notice.title,
                notice.summary,
                notice.category,
                notice.requires_acknowledgement,
                notice.pinned,
                notice.publish_at
           FROM control_plane.notice_user_notifications AS notification
           JOIN control_plane.notices AS notice
             ON notice.id = notification.notice_id
            AND notice.tenant_id = notification.tenant_id
            AND notice.workspace_id = notification.workspace_id
          WHERE notification.tenant_id = $1
            AND notification.workspace_id = $2
            AND notification.recipient_user_id = $3
            AND notice.status = 'published'
            AND EXISTS (
              SELECT 1
                FROM control_plane.tenant_workspace_memberships AS membership
                JOIN control_plane.admin_users AS member
                  ON member.id = membership.admin_user_id
               WHERE membership.tenant_id::text = notification.tenant_id
                 AND membership.workspace_id::text = notification.workspace_id
                 AND membership.admin_user_id = notification.recipient_user_id
                 AND membership.state = 'active'
                 AND member.active = TRUE
            )
          ORDER BY notification.created_at DESC, notification.id DESC
          LIMIT $4`,
        [tenant, workspace, user, limit],
      );
      if (!Array.isArray(result.rows)) throw new TypeError("Notification inbox rows are invalid.");
      const expectedKeys = [
        "notification_id",
        "notice_id",
        "notification_created_at",
        "read_at",
        "title",
        "summary",
        "category",
        "requires_acknowledgement",
        "pinned",
        "publish_at",
      ];
      return Object.freeze(
        result.rows.map((rawRow, index) => {
          const row = readOwnDataRecord(rawRow, `notification inbox row ${index}`, expectedKeys);
          if (typeof row.title !== "string" || row.title.trim().length === 0 || row.title.length > 180) {
            throw new TypeError("Notification inbox title is invalid.");
          }
          if (row.summary !== null && row.summary !== undefined && typeof row.summary !== "string") {
            throw new TypeError("Notification inbox summary is invalid.");
          }
          if (typeof row.category !== "string" || row.category.length > 64) {
            throw new TypeError("Notification inbox category is invalid.");
          }
          if (typeof row.requires_acknowledgement !== "boolean" || typeof row.pinned !== "boolean") {
            throw new TypeError("Notification inbox flags are invalid.");
          }
          return Object.freeze({
            id: requiredUuid(row.notification_id, "notification_id"),
            noticeId: requiredUuid(row.notice_id, "notice_id"),
            title: row.title,
            summary: row.summary ?? "",
            category: row.category,
            requiresAcknowledgement: row.requires_acknowledgement,
            pinned: row.pinned,
            publishedAt: nullableTimestamp(row.publish_at, "publish_at"),
            createdAt: requiredTimestamp(row.notification_created_at, "notification_created_at"),
            readAt: nullableTimestamp(row.read_at, "read_at"),
          });
        }),
      );
    },

    async getFeed({ tenantId, workspaceId, userId, roles = [], now = new Date(), limit = 100 } = {}) {
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const user = requiredUuid(userId, "userId");
      const viewerRoles = validatedViewerRoles(roles);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200)
        throw new RangeError("limit must be 1 to 200.");
      const instant = new Date(now);
      if (!Number.isFinite(instant.getTime())) throw new TypeError("now must be a valid date.");
      try {
        const result = await pool.query(
          `SELECT id, tenant_id, workspace_id, title, body, summary, category, audience,
                  publish_at, expires_at, pinned, requires_acknowledgement, status,
                  created_by, created_at, updated_at
             FROM control_plane.notices
            WHERE tenant_id = $1 AND workspace_id = $2
              AND status IN ('scheduled', 'published')
              AND (publish_at IS NULL OR publish_at <= $3)
              AND (expires_at IS NULL OR expires_at > $3)
            ORDER BY pinned DESC, COALESCE(publish_at, created_at) DESC, id DESC
            LIMIT $4`,
          [tenant, workspace, instant, limit],
        );
        const viewer = { tenantId: tenant, workspaceId: workspace, userId: user, roles: viewerRoles };
        return Object.freeze(
          sortNoticesForFeed(
            result.rows.map(toNotice).filter((notice) => canViewNotice(notice, viewer, instant)),
          ),
        );
      } catch {
        throw new Error("Notice feed could not be loaded.");
      }
    },

    async processLifecycleBatch({ now = new Date(), limit = 100 } = {}) {
      const instant = new Date(now);
      if (!Number.isFinite(instant.getTime())) throw new TypeError("now must be a valid date.");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
        throw new RangeError("limit must be 1 to 500.");
      }
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const result = await client.query(
          `WITH due AS (
             SELECT id
               FROM control_plane.notices
              WHERE (status = 'scheduled' AND publish_at <= $1)
                 OR (status = 'published' AND expires_at IS NOT NULL AND expires_at <= $1)
              ORDER BY COALESCE(publish_at, expires_at), id
              FOR UPDATE SKIP LOCKED
              LIMIT $2
           )
           UPDATE control_plane.notices AS notice
              SET status = CASE
                    WHEN notice.expires_at IS NOT NULL AND notice.expires_at <= $1 THEN 'expired'
                    WHEN notice.status = 'scheduled' THEN 'published'
                    ELSE 'expired'
                  END,
                  updated_at = $1
             FROM due
            WHERE notice.id = due.id
           RETURNING notice.id, notice.tenant_id, notice.workspace_id, notice.status`,
          [instant, limit],
        );
        const transitions = result.rows.map((row) => ({
          id: row.id,
          tenantId: row.tenant_id,
          workspaceId: row.workspace_id,
          status: row.status,
        }));
        for (const transition of transitions) {
          if (transition.status === "published") {
            await enqueueNoticeNotifications(client, transition.id);
          }
          await insertPostgresAuditEvent(client, {
            actorId: null,
            action: transition.status === "published" ? "notice.scheduled_published" : "notice.expired",
            targetReference: `notice:${transition.id}`,
            outcome: "success",
            metadata: {
              tenantId: transition.tenantId,
              workspaceId: transition.workspaceId,
              source: "lifecycle_worker",
            },
          });
        }
        await client.query("COMMIT");
        open = false;
        const publishedCount = transitions.filter((item) => item.status === "published").length;
        const expiredCount = transitions.filter((item) => item.status === "expired").length;
        return Object.freeze({
          processedCount: transitions.length,
          publishedCount,
          expiredCount,
          transitions: Object.freeze(transitions),
        });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice lifecycle batch could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async getAcknowledgementSummary({ noticeId, tenantId, workspaceId, actorId } = {}) {
      const id = requiredUuid(noticeId, "noticeId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const actor = requiredUuid(actorId, "actorId");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        await requireActiveAdmin(client, actor);
        const selected = await client.query(
          `SELECT id, requires_acknowledgement, audience FROM control_plane.notices
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3 FOR SHARE`,
          [id, tenant, workspace],
        );
        if (!selected.rows[0]) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ found: false });
        }
        const aggregate = await client.query(
          `SELECT COUNT(*)::text AS acknowledged_count,
                  MIN(acknowledged_at) AS first_acknowledged_at,
                  MAX(acknowledged_at) AS last_acknowledged_at
             FROM control_plane.notice_acknowledgements
            WHERE notice_id = $1 AND tenant_id = $2 AND workspace_id = $3`,
          [id, tenant, workspace],
        );
        const row = aggregate.rows[0] ?? {};
        const acknowledgedCount = Number(row.acknowledged_count ?? "0");
        if (!Number.isSafeInteger(acknowledgedCount) || acknowledgedCount < 0) {
          throw new Error("Notice acknowledgement count is outside the safe integer range.");
        }

        // This denominator is a point-in-time count of currently active eligible
        // workspace members, not a reconstruction of membership at publication time.
        const audience = selected.rows[0].audience ?? { type: "all", ids: [] };
        const audienceTypes = new Set(["all", "roles", "users", "workspaces"]);
        if (
          !audience ||
          typeof audience !== "object" ||
          Array.isArray(audience) ||
          !audienceTypes.has(audience.type)
        ) {
          throw new Error("Notice audience is invalid for acknowledgement analytics.");
        }
        const audienceIds = audience.ids ?? [];
        if (
          !Array.isArray(audienceIds) ||
          audienceIds.length > 1000 ||
          (audience.type !== "all" &&
            audienceIds.some(
              (value) => typeof value !== "string" || value.length === 0 || value.length > 128,
            ))
        ) {
          throw new Error("Notice audience identifiers are invalid for acknowledgement analytics.");
        }
        const recipients = await client.query(
          `SELECT COUNT(DISTINCT membership.admin_user_id)::text AS audience_count
             FROM control_plane.tenant_workspace_memberships AS membership
             JOIN control_plane.admin_users AS member ON member.id = membership.admin_user_id
            WHERE membership.tenant_id::text = $1
              AND membership.workspace_id::text = $2
              AND membership.state = 'active'
              AND member.active = TRUE
              AND (
                $3 = 'all'
                OR ($3 = 'roles' AND membership.role_key = ANY($4::text[]))
                OR ($3 = 'users' AND membership.admin_user_id::text = ANY($4::text[]))
                OR ($3 = 'workspaces' AND membership.workspace_id::text = ANY($4::text[]))
              )`,
          [tenant, workspace, audience.type, audienceIds],
        );
        const audienceCount = Number(recipients.rows[0]?.audience_count ?? "0");
        if (!Number.isSafeInteger(audienceCount) || audienceCount < 0) {
          throw new Error("Notice audience count is outside the safe integer range.");
        }
        const acknowledgementCoveragePercent =
          selected.rows[0].requires_acknowledgement === true &&
          audienceCount > 0 &&
          acknowledgedCount <= audienceCount
            ? Math.round((acknowledgedCount / audienceCount) * 10_000) / 100
            : null;
        await client.query("COMMIT");
        open = false;
        return Object.freeze({
          found: true,
          requiresAcknowledgement: selected.rows[0].requires_acknowledgement === true,
          acknowledgedCount,
          audienceCount,
          acknowledgementCoveragePercent,
          audienceCountBasis: "current_active_membership",
          firstAcknowledgedAt: row.first_acknowledged_at
            ? new Date(row.first_acknowledged_at).toISOString()
            : null,
          lastAcknowledgedAt: row.last_acknowledged_at
            ? new Date(row.last_acknowledged_at).toISOString()
            : null,
        });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice acknowledgement summary could not be retrieved.");
      } finally {
        client?.release();
      }
    },

    async acknowledge({ noticeId, tenantId, workspaceId, userId, roles = [], now = new Date() } = {}) {
      const id = requiredUuid(noticeId, "noticeId");
      const tenant = requiredScope(tenantId, "tenantId");
      const workspace = requiredScope(workspaceId, "workspaceId");
      const user = requiredUuid(userId, "userId");
      const viewerRoles = validatedViewerRoles(roles);
      const instant = new Date(now);
      if (!Number.isFinite(instant.getTime())) throw new TypeError("now must be a valid date.");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const selected = await client.query(
          `SELECT id, tenant_id, workspace_id, title, body, summary, category, audience,
                  publish_at, expires_at, pinned, requires_acknowledgement, status,
                  created_by, created_at, updated_at
             FROM control_plane.notices
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
            FOR SHARE`,
          [id, tenant, workspace],
        );
        const notice = selected.rows[0] ? toNotice(selected.rows[0]) : null;
        if (
          !notice?.requiresAcknowledgement ||
          !canViewNotice(
            { ...notice, status: notice.status },
            { tenantId: tenant, workspaceId: workspace, userId: user, roles: viewerRoles },
            instant,
          )
        ) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ acknowledged: false, reason: "notice_not_acknowledgeable" });
        }
        const receipt = createNoticeAcknowledgement({
          noticeId: id,
          tenantId: tenant,
          workspaceId: workspace,
          userId: user,
          acknowledgedAt: instant.toISOString(),
        });
        const inserted = await client.query(
          `INSERT INTO control_plane.notice_acknowledgements
             (notice_id, tenant_id, workspace_id, user_id, acknowledged_at)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (notice_id, user_id) DO NOTHING
           RETURNING acknowledged_at`,
          [receipt.noticeId, receipt.tenantId, receipt.workspaceId, receipt.userId, receipt.acknowledgedAt],
        );
        if (inserted.rows[0]) {
          await insertPostgresAuditEvent(
            client,
            auditEvent({
              actorId: null,
              action: "notice.acknowledged",
              noticeId: id,
              tenantId: tenant,
              workspaceId: workspace,
              metadata: { userId: user },
            }),
          );
        }
        const acknowledgedAt =
          inserted.rows[0]?.acknowledged_at ??
          (
            await client.query(
              `SELECT acknowledged_at FROM control_plane.notice_acknowledgements
                WHERE notice_id = $1 AND user_id = $2`,
              [id, user],
            )
          ).rows[0]?.acknowledged_at;
        if (!acknowledgedAt) throw new Error("Notice acknowledgement was not persisted.");
        await client.query("COMMIT");
        open = false;
        return Object.freeze({
          acknowledged: true,
          replayed: !inserted.rows[0],
          acknowledgedAt: new Date(acknowledgedAt).toISOString(),
        });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Notice acknowledgement could not be persisted.");
      } finally {
        client?.release();
      }
    },
  });
}
