import { randomUUID } from "node:crypto";
import {
  canViewNotice,
  createNoticeAcknowledgement,
  createNoticeDraft,
  sortNoticesForFeed,
} from "../modules/notice-board.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function scope(value, label) {
  if (typeof value !== "string" || value.trim().length < 1 || value.length > 128) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value.trim();
}

function plainRecord(value, label) {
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
  if (keys.some((key) => typeof key !== "string" || !Object.hasOwn(descriptors[key], "value"))) {
    throw new TypeError(`${label} must contain own data properties only.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

function validatedRoleList(values, label = "roles") {
  if (!Array.isArray(values) || values.length > 100) {
    throw new TypeError(`${label} must contain at most 100 valid role names.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(values);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== values.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= values.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be a dense data array without accessors or custom properties.`);
  }
  const normalized = [];
  for (let index = 0; index < values.length; index += 1) {
    const role = descriptors[String(index)]?.value;
    if (typeof role !== "string" || role.trim().length === 0 || role.length > 128) {
      throw new TypeError(`${label} must contain valid role names.`);
    }
    normalized.push(role.trim());
  }
  return Object.freeze([...new Set(normalized)]);
}

function date(value, label) {
  let parsed;
  if (typeof value === "string" || typeof value === "number") parsed = new Date(value);
  else {
    let time;
    try {
      time = Date.prototype.getTime.call(value);
    } catch {
      throw new TypeError(`${label} must be a date, string or numeric timestamp.`);
    }
    parsed = new Date(time);
  }
  if (!Number.isFinite(parsed.getTime())) throw new TypeError(`${label} is invalid.`);
  return parsed;
}

function validatedUuidList(values, label, maximum = 10_000) {
  if (!Array.isArray(values) || values.length > maximum) {
    throw new TypeError(`${label} must be a bounded array of UUIDs.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(values);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== values.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\\d*)$/.test(key) ||
          Number(key) >= values.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain own data entries only.`);
  }
  const normalized = [];
  for (let index = 0; index < values.length; index += 1) {
    normalized.push(uuid(descriptors[String(index)].value, `${label}[${index}]`));
  }
  return Object.freeze([...new Set(normalized)]);
}

function notificationView(document) {
  const record = plainRecord(document, "stored notice notification");
  return Object.freeze({
    id: uuid(record.notificationId, "notificationId"),
    noticeId: uuid(record.noticeId, "noticeId"),
    tenantId: scope(record.tenantId, "tenantId"),
    workspaceId: scope(record.workspaceId, "workspaceId"),
    recipientUserId: uuid(record.recipientUserId, "recipientUserId"),
    createdAt: date(record.createdAt, "notification.createdAt").toISOString(),
    readAt: record.readAt == null ? null : date(record.readAt, "notification.readAt").toISOString(),
  });
}

function noticeView(document) {
  if (!document) return null;
  const record = plainRecord(document, "stored notice");
  const noticeId = uuid(record.noticeId, "noticeId");
  const createdBy = uuid(record.createdBy, "createdBy");
  if (!["draft", "scheduled", "published", "expired", "archived"].includes(record.status)) {
    throw new TypeError("Stored notice status is invalid.");
  }
  if (!Number.isSafeInteger(record.version) || record.version < 1) {
    throw new TypeError("Stored notice version is invalid.");
  }
  const draft = createNoticeDraft({ ...record, now: record.createdAt });
  const createdAt = date(record.createdAt, "createdAt");
  const updatedAt = date(record.updatedAt, "updatedAt");
  return Object.freeze({
    id: noticeId,
    tenantId: draft.tenantId,
    workspaceId: draft.workspaceId,
    title: draft.title,
    body: draft.body,
    summary: draft.summary,
    category: draft.category,
    audience: draft.audience,
    publishAt: draft.publishAt,
    expiresAt: draft.expiresAt,
    pinned: draft.pinned,
    requiresAcknowledgement: draft.requiresAcknowledgement,
    status: record.status,
    createdBy,
    createdAt: createdAt.toISOString(),
    updatedAt: updatedAt.toISOString(),
  });
}

function auditEvent({ actorId, action, noticeId, tenantId, workspaceId }) {
  return {
    actorId,
    action,
    targetReference: `notice:${noticeId}`,
    outcome: "success",
    metadata: { tenantId, workspaceId },
  };
}

/**
 * MongoDB-native Notice Board persistence.
 * The caller supplies active-admin authorization so it can be bound to the
 * platform's canonical identity/membership collections. Every mutation and
 * its append-only audit event share one MongoDB transaction.
 */
export function createMongoNoticeBoardStore({
  client,
  notices,
  acknowledgements,
  notifications,
  auditWriter,
  authorizeAdmin,
  resolveViewer,
  resolveAudienceRecipients,
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !notices ||
    typeof notices.createIndex !== "function" ||
    typeof notices.insertOne !== "function" ||
    typeof notices.find !== "function" ||
    typeof notices.findOne !== "function" ||
    typeof notices.updateOne !== "function" ||
    !acknowledgements ||
    typeof acknowledgements.createIndex !== "function" ||
    typeof acknowledgements.updateOne !== "function" ||
    typeof acknowledgements.findOne !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function" ||
    typeof authorizeAdmin !== "function" ||
    typeof resolveViewer !== "function" ||
    typeof acknowledgements.countDocuments !== "function" ||
    !notifications ||
    typeof notifications.createIndex !== "function" ||
    typeof notifications.updateOne !== "function" ||
    typeof notifications.find !== "function" ||
    typeof notifications.findOne !== "function" ||
    typeof notifications.countDocuments !== "function" ||
    typeof resolveAudienceRecipients !== "function"
  ) {
    throw new TypeError(
      "MongoDB Notice Board requires a client, notices collection, transactional audit writer and admin authorizer.",
    );
  }

  async function ensureIndexes() {
    await Promise.all([
      notices.createIndex(
        { tenantId: 1, workspaceId: 1, status: 1, updatedAt: -1, noticeId: -1 },
        { name: "ix_notice_scope_drafts" },
      ),
      notices.createIndex(
        { tenantId: 1, workspaceId: 1, status: 1, publishAt: 1, expiresAt: 1 },
        { name: "ix_notice_scope_lifecycle" },
      ),
      notices.createIndex({ noticeId: 1 }, { unique: true, name: "uq_notice_id" }),
      acknowledgements.createIndex(
        { noticeId: 1, userId: 1 },
        { unique: true, name: "uq_notice_acknowledgement_user" },
      ),
      acknowledgements.createIndex(
        { tenantId: 1, workspaceId: 1, acknowledgedAt: -1 },
        { name: "ix_notice_acknowledgement_scope_time" },
      ),
      acknowledgements.createIndex(
        { noticeId: 1, tenantId: 1, workspaceId: 1, acknowledgedAt: 1 },
        { name: "ix_notice_acknowledgement_notice_time" },
      ),
      notifications.createIndex(
        { noticeId: 1, recipientUserId: 1 },
        { unique: true, name: "uq_notice_notification_recipient" },
      ),
      notifications.createIndex(
        { tenantId: 1, workspaceId: 1, recipientUserId: 1, createdAt: -1, notificationId: -1 },
        { name: "ix_notice_notification_inbox" },
      ),
    ]);
  }

  async function transaction(work) {
    const session = client.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await work(session);
      });
      return result;
    } catch (error) {
      throw new Error("MongoDB Notice Board transaction failed.", { cause: error });
    } finally {
      await session.endSession();
    }
  }

  async function authorize({ actorId, tenantId, workspaceId, session }) {
    const allowed = await authorizeAdmin({ actorId, tenantId, workspaceId, session });
    if (allowed !== true) throw new Error("An active administrator is required.");
  }

  async function appendAudit(event, session) {
    await auditWriter.appendInTransaction({ event, session });
  }

  async function resolveRecipients({ tenantId, workspaceId, audience, session }) {
    const raw = await resolveAudienceRecipients({ tenantId, workspaceId, audience, session });
    return validatedUuidList(raw, "notice audience recipients");
  }

  async function enqueueNotifications({ notice, recipientIds, now, session }) {
    for (const recipientUserId of recipientIds) {
      const result = await notifications.updateOne(
        { noticeId: notice.id, recipientUserId },
        {
          $setOnInsert: {
            notificationId: randomUUID(),
            noticeId: notice.id,
            tenantId: notice.tenantId,
            workspaceId: notice.workspaceId,
            recipientUserId,
            createdAt: now,
            readAt: null,
            schemaVersion: 1,
          },
        },
        { upsert: true, session },
      );
      if (result?.acknowledged !== true) {
        throw new Error("Notice notification enqueue was not acknowledged.");
      }
    }
  }

  async function activeViewer({ userId, tenantId, workspaceId, session }) {
    const viewer = await resolveViewer({ userId, tenantId, workspaceId, session });
    if (!viewer) return null;
    const record = plainRecord(viewer, "notice viewer");
    return Object.freeze({
      roles: validatedRoleList(record.roles, "viewer.roles"),
    });
  }

  return Object.freeze({
    ensureIndexes,

    async create(input = {}) {
      const raw = plainRecord(input, "notice draft");
      const draft = createNoticeDraft(raw);
      const actorId = uuid(draft.createdBy, "createdBy");
      const tenantId = scope(draft.tenantId, "tenantId");
      const workspaceId = scope(draft.workspaceId, "workspaceId");
      const noticeId = randomUUID();
      const now = new Date();
      const document = {
        noticeId,
        tenantId,
        workspaceId,
        title: draft.title,
        body: draft.body,
        summary: draft.summary,
        category: draft.category,
        audience: draft.audience,
        publishAt: draft.publishAt ? date(draft.publishAt, "publishAt") : null,
        expiresAt: draft.expiresAt ? date(draft.expiresAt, "expiresAt") : null,
        pinned: draft.pinned,
        requiresAcknowledgement: draft.requiresAcknowledgement,
        status: draft.status,
        createdBy: actorId,
        createdAt: now,
        updatedAt: now,
        version: 1,
        schemaVersion: 1,
      };
      return transaction(async (session) => {
        await authorize({ actorId, tenantId, workspaceId, session });
        await notices.insertOne(document, { session });
        await appendAudit(
          auditEvent({
            actorId,
            action: "notice.created",
            noticeId,
            tenantId,
            workspaceId,
          }),
          session,
        );
        return noticeView(document);
      });
    },

    async getFeed({
      tenantId,
      workspaceId,
      userId,
      roles = [],
      now = new Date(),
      limit = 100,
      search = "",
    } = {}) {
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      const user = uuid(userId, "userId");
      const viewerRoles = validatedRoleList(roles);
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
        throw new RangeError("limit must be an integer from 1 to 200.");
      }
      if (typeof search !== "string" || search.length > 120 || search.trim() !== search) {
        throw new TypeError("search must be a trimmed string of at most 120 characters.");
      }
      const instant = date(now, "now");
      const audienceClauses = [
        { audience: { $exists: false } },
        { "audience.type": "all" },
        { "audience.type": "users", "audience.ids": user },
        { "audience.type": "workspaces", "audience.ids": workspace },
      ];
      if (viewerRoles.length > 0) {
        audienceClauses.push({
          "audience.type": "roles",
          "audience.ids": { $in: viewerRoles },
        });
      }
      const filter = {
        tenantId: tenant,
        workspaceId: workspace,
        status: { $in: ["scheduled", "published"] },
        $and: [
          { $or: [{ publishAt: null }, { publishAt: { $lte: instant } }] },
          { $or: [{ expiresAt: null }, { expiresAt: { $gt: instant } }] },
          { $or: audienceClauses },
        ],
      };
      if (search) {
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, (match) => String.fromCharCode(92) + match);
        filter.$and.push({
          $or: ["title", "body", "summary", "category"].map((field) => ({
            [field]: { $regex: escaped, $options: "i" },
          })),
        });
      }
      const rows = await notices
        .find(filter)
        .sort({ pinned: -1, publishAt: -1, createdAt: -1, noticeId: -1 })
        .limit(limit)
        .toArray();
      if (!Array.isArray(rows) || rows.length > limit) {
        throw new TypeError("MongoDB returned an invalid notice feed.");
      }
      const viewer = { tenantId: tenant, workspaceId: workspace, userId: user, roles: viewerRoles };
      const visible = rows.map(noticeView).filter((notice) => canViewNotice(notice, viewer, instant));
      return Object.freeze(sortNoticesForFeed(visible));
    },

    async acknowledge({ noticeId, tenantId, workspaceId, userId, now = new Date() } = {}) {
      const id = uuid(noticeId, "noticeId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      const user = uuid(userId, "userId");
      const instant = date(now, "now");
      return transaction(async (session) => {
        const stored = await notices.findOne(
          { noticeId: id, tenantId: tenant, workspaceId: workspace },
          { session },
        );
        const notice = stored ? noticeView(stored) : null;
        const viewer = await resolveViewer({
          userId: user,
          tenantId: tenant,
          workspaceId: workspace,
          session,
        });
        let viewerRoles;
        try {
          viewerRoles = validatedRoleList(plainRecord(viewer, "notice viewer").roles, "viewer.roles");
        } catch {
          return Object.freeze({ acknowledged: false, reason: "notice_not_acknowledgeable" });
        }
        if (
          !notice?.requiresAcknowledgement ||
          !canViewNotice(
            notice,
            {
              tenantId: tenant,
              workspaceId: workspace,
              userId: user,
              roles: viewerRoles,
            },
            instant,
          )
        ) {
          return Object.freeze({ acknowledged: false, reason: "notice_not_acknowledgeable" });
        }
        const receipt = createNoticeAcknowledgement({
          noticeId: id,
          tenantId: tenant,
          workspaceId: workspace,
          userId: user,
          acknowledgedAt: instant.toISOString(),
        });
        const persistedAt = date(receipt.acknowledgedAt, "acknowledgedAt");
        const result = await acknowledgements.updateOne(
          { noticeId: id, userId: user },
          {
            $setOnInsert: {
              noticeId: receipt.noticeId,
              tenantId: receipt.tenantId,
              workspaceId: receipt.workspaceId,
              userId: receipt.userId,
              acknowledgedAt: persistedAt,
              schemaVersion: 1,
            },
          },
          { upsert: true, session },
        );
        if (result?.acknowledged !== true) throw new Error("Notice acknowledgement was not acknowledged.");
        const persisted = await acknowledgements.findOne({ noticeId: id, userId: user }, { session });
        if (
          !persisted ||
          persisted.tenantId !== tenant ||
          persisted.workspaceId !== workspace ||
          persisted.userId !== user ||
          persisted.noticeId !== id
        ) {
          throw new Error("Notice acknowledgement scope could not be verified.");
        }
        const acknowledgedAt = date(persisted.acknowledgedAt, "acknowledgedAt");
        const inserted = result.upsertedCount === 1 || result.upsertedId != null || result.matchedCount === 0;
        if (inserted) {
          await appendAudit(
            auditEvent({
              actorId: user,
              action: "notice.acknowledged",
              noticeId: id,
              tenantId: tenant,
              workspaceId: workspace,
            }),
            session,
          );
        }
        return Object.freeze({
          acknowledged: true,
          replayed: !inserted,
          acknowledgedAt: acknowledgedAt.toISOString(),
        });
      });
    },


    async processLifecycleBatch({ now = new Date(), limit = 100 } = {}) {
      const instant = date(now, "now");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
        throw new RangeError("limit must be 1 to 500.");
      }
      return transaction(async (session) => {
        const candidates = await notices
          .find(
            {
              $or: [
                { status: "scheduled", publishAt: { $lte: instant } },
                { status: "published", expiresAt: { $lte: instant, $ne: null } },
              ],
            },
            { session },
          )
          .sort({ publishAt: 1, expiresAt: 1, noticeId: 1 })
          .limit(limit)
          .toArray();
        if (!Array.isArray(candidates) || candidates.length > limit) {
          throw new TypeError("MongoDB returned an invalid Notice Board lifecycle batch.");
        }
        const transitions = [];
        for (const candidate of candidates) {
          const notice = noticeView(candidate);
          const expires = notice.expiresAt ? new Date(notice.expiresAt) : null;
          const publish = notice.publishAt ? new Date(notice.publishAt) : null;
          const nextStatus =
            expires && expires <= instant
              ? "expired"
              : notice.status === "scheduled" && publish && publish <= instant
                ? "published"
                : null;
          if (!nextStatus) continue;
          const recipientIds =
            nextStatus === "published"
              ? await resolveRecipients({
                  tenantId: notice.tenantId,
                  workspaceId: notice.workspaceId,
                  audience: notice.audience,
                  session,
                })
              : [];
          const update = await notices.updateOne(
            {
              noticeId: notice.id,
              tenantId: notice.tenantId,
              workspaceId: notice.workspaceId,
              status: notice.status,
              version: candidate.version,
            },
            {
              $set: {
                status: nextStatus,
                updatedAt: instant,
                ...(nextStatus === "published"
                  ? { audienceSnapshot: recipientIds, audienceSnapshotAt: instant }
                  : {}),
              },
              $inc: { version: 1 },
            },
            { session },
          );
          if (update?.acknowledged !== true) {
            throw new Error("Notice lifecycle transition was not acknowledged.");
          }
          if (update.matchedCount !== 1) continue;
          if (nextStatus === "published") {
            await enqueueNotifications({ notice, recipientIds, now: instant, session });
          }
          await appendAudit(
            {
              actorId: null,
              action: nextStatus === "published" ? "notice.scheduled_published" : "notice.expired",
              targetReference: `notice:${notice.id}`,
              outcome: "success",
              metadata: {
                tenantId: notice.tenantId,
                workspaceId: notice.workspaceId,
                source: "lifecycle_worker",
              },
            },
            session,
          );
          transitions.push(
            Object.freeze({
              id: notice.id,
              tenantId: notice.tenantId,
              workspaceId: notice.workspaceId,
              status: nextStatus,
            }),
          );
        }
        const publishedCount = transitions.filter((item) => item.status === "published").length;
        const expiredCount = transitions.filter((item) => item.status === "expired").length;
        return Object.freeze({
          processedCount: transitions.length,
          publishedCount,
          expiredCount,
          transitions: Object.freeze(transitions),
        });
      });
    },

    async markNotificationRead({ notificationId, tenantId, workspaceId, userId, now = new Date() } = {}) {
      const id = uuid(notificationId, "notificationId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      const user = uuid(userId, "userId");
      const instant = date(now, "now");
      return transaction(async (session) => {
        const viewer = await activeViewer({
          userId: user,
          tenantId: tenant,
          workspaceId: workspace,
          session,
        });
        if (!viewer) return Object.freeze({ markedRead: false, notificationId: id, readAt: null });
        const filter = {
          notificationId: id,
          tenantId: tenant,
          workspaceId: workspace,
          recipientUserId: user,
        };
        const updated = await notifications.updateOne(
          { ...filter, readAt: null },
          { $set: { readAt: instant } },
          { session },
        );
        if (updated?.acknowledged !== true) throw new Error("Notification read update was not acknowledged.");
        const stored = await notifications.findOne(filter, { session });
        if (!stored) return Object.freeze({ markedRead: false, notificationId: id, readAt: null });
        const view = notificationView(stored);
        return Object.freeze({
          markedRead: true,
          notificationId: view.id,
          readAt: view.readAt,
        });
      });
    },

    async getNotificationInbox({ tenantId, workspaceId, userId, limit = 50 } = {}) {
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      const user = uuid(userId, "userId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be 1 to 100.");
      }
      return transaction(async (session) => {
        const viewer = await activeViewer({
          userId: user,
          tenantId: tenant,
          workspaceId: workspace,
          session,
        });
        if (!viewer) return Object.freeze([]);
        const rawNotifications = await notifications
          .find({ tenantId: tenant, workspaceId: workspace, recipientUserId: user }, { session })
          .sort({ createdAt: -1, notificationId: -1 })
          .limit(limit)
          .toArray();
        if (!Array.isArray(rawNotifications) || rawNotifications.length > limit) {
          throw new TypeError("MongoDB returned an invalid notice inbox.");
        }
        const inbox = rawNotifications.map(notificationView);
        if (inbox.length === 0) return Object.freeze([]);
        const noticeIds = [...new Set(inbox.map((item) => item.noticeId))];
        const rows = await notices
          .find(
            {
              noticeId: { $in: noticeIds },
              tenantId: tenant,
              workspaceId: workspace,
              status: "published",
            },
            { session },
          )
          .toArray();
        if (!Array.isArray(rows) || rows.length > noticeIds.length) {
          throw new TypeError("MongoDB returned invalid notice inbox references.");
        }
        const byId = new Map(
          rows.map((row) => {
            const notice = noticeView(row);
            return [notice.id, notice];
          }),
        );
        return Object.freeze(
          inbox.flatMap((item) => {
            const notice = byId.get(item.noticeId);
            if (!notice) return [];
            return [
              Object.freeze({
                id: item.id,
                noticeId: item.noticeId,
                title: notice.title,
                summary: notice.summary,
                category: notice.category,
                requiresAcknowledgement: notice.requiresAcknowledgement,
                pinned: notice.pinned,
                publishedAt: notice.publishAt,
                createdAt: item.createdAt,
                readAt: item.readAt,
              }),
            ];
          }),
        );
      });
    },

    async getAcknowledgementSummary({ noticeId, tenantId, workspaceId, actorId } = {}) {
      const id = uuid(noticeId, "noticeId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      const actor = uuid(actorId, "actorId");
      return transaction(async (session) => {
        await authorize({ actorId: actor, tenantId: tenant, workspaceId: workspace, session });
        const stored = await notices.findOne(
          { noticeId: id, tenantId: tenant, workspaceId: workspace },
          { session },
        );
        if (!stored) return Object.freeze({ found: false });
        const notice = noticeView(stored);
        const acknowledgementScope = { noticeId: id, tenantId: tenant, workspaceId: workspace };
        const acknowledgedCount = await acknowledgements.countDocuments(acknowledgementScope, { session });
        if (!Number.isSafeInteger(acknowledgedCount) || acknowledgedCount < 0) {
          throw new Error("Notice acknowledgement count is invalid.");
        }
        const audienceCount = await notifications.countDocuments(acknowledgementScope, { session });
        if (!Number.isSafeInteger(audienceCount) || audienceCount < 0) {
          throw new Error("Notice acknowledgement audience count is invalid.");
        }
        const first = await acknowledgements.findOne(acknowledgementScope, {
          session,
          sort: { acknowledgedAt: 1 },
        });
        const last = await acknowledgements.findOne(acknowledgementScope, {
          session,
          sort: { acknowledgedAt: -1 },
        });
        if ((acknowledgedCount === 0 && (first || last)) || (acknowledgedCount > 0 && (!first || !last))) {
          throw new Error("Notice acknowledgement history is inconsistent.");
        }
        const firstAcknowledgedAt = first
          ? date(first.acknowledgedAt, "firstAcknowledgedAt").toISOString()
          : null;
        const lastAcknowledgedAt = last
          ? date(last.acknowledgedAt, "lastAcknowledgedAt").toISOString()
          : null;
        const acknowledgementCoveragePercent =
          notice.requiresAcknowledgement && audienceCount > 0 && acknowledgedCount <= audienceCount
            ? Math.round((acknowledgedCount / audienceCount) * 10_000) / 100
            : null;
        return Object.freeze({
          found: true,
          requiresAcknowledgement: notice.requiresAcknowledgement,
          acknowledgedCount,
          audienceCount,
          acknowledgementCoveragePercent,
          audienceCountBasis: "publication_snapshot",
          firstAcknowledgedAt,
          lastAcknowledgedAt,
        });
      });
    },

    async listDrafts({ tenantId, workspaceId, actorId, limit = 50 } = {}) {
      const actor = uuid(actorId, "actorId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be an integer from 1 to 100.");
      }
      return transaction(async (session) => {
        await authorize({ actorId: actor, tenantId: tenant, workspaceId: workspace, session });
        const rows = await notices
          .find(
            {
              tenantId: tenant,
              workspaceId: workspace,
              status: { $in: ["draft", "scheduled"] },
            },
            { session },
          )
          .sort({ updatedAt: -1, noticeId: -1 })
          .limit(limit)
          .toArray();
        if (!Array.isArray(rows) || rows.length > limit) {
          throw new TypeError("MongoDB returned an invalid draft list.");
        }
        return Object.freeze(rows.map(noticeView));
      });
    },

    async updateDraft({ noticeId, tenantId, workspaceId, actorId, expectedUpdatedAt, input } = {}) {
      const id = uuid(noticeId, "noticeId");
      const actor = uuid(actorId, "actorId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      const expected = date(expectedUpdatedAt, "expectedUpdatedAt");
      const raw = plainRecord(input, "notice draft update");
      const draft = createNoticeDraft({
        ...raw,
        tenantId: tenant,
        workspaceId: workspace,
        createdBy: actor,
      });
      return transaction(async (session) => {
        await authorize({ actorId: actor, tenantId: tenant, workspaceId: workspace, session });
        const now = new Date();
        const result = await notices.updateOne(
          {
            noticeId: id,
            tenantId: tenant,
            workspaceId: workspace,
            status: { $in: ["draft", "scheduled"] },
            updatedAt: expected,
          },
          {
            $set: {
              title: draft.title,
              body: draft.body,
              summary: draft.summary,
              category: draft.category,
              audience: draft.audience,
              publishAt: draft.publishAt ? date(draft.publishAt, "publishAt") : null,
              expiresAt: draft.expiresAt ? date(draft.expiresAt, "expiresAt") : null,
              pinned: draft.pinned,
              requiresAcknowledgement: draft.requiresAcknowledgement,
              status: draft.status,
              updatedAt: now,
            },
            $inc: { version: 1 },
          },
          { session },
        );
        if (result?.acknowledged !== true) throw new Error("Notice update was not acknowledged.");
        if (result.matchedCount !== 1) return Object.freeze({ updated: false });
        const updated = await notices.findOne(
          { noticeId: id, tenantId: tenant, workspaceId: workspace },
          { session },
        );
        if (!updated) throw new Error("Updated notice could not be read.");
        await appendAudit(
          auditEvent({
            actorId: actor,
            action: "notice.draft.updated",
            noticeId: id,
            tenantId: tenant,
            workspaceId: workspace,
          }),
          session,
        );
        return Object.freeze({ updated: true, notice: noticeView(updated) });
      });
    },

    async publish({ noticeId, tenantId, workspaceId, actorId } = {}) {
      const id = uuid(noticeId, "noticeId");
      const actor = uuid(actorId, "actorId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      return transaction(async (session) => {
        await authorize({ actorId: actor, tenantId: tenant, workspaceId: workspace, session });
        const now = new Date();
        const stored = await notices.findOne(
          { noticeId: id, tenantId: tenant, workspaceId: workspace, status: { $in: ["draft", "scheduled"] } },
          { session },
        );
        if (!stored) return Object.freeze({ published: false });
        const current = noticeView(stored);
        const recipientIds = await resolveRecipients({
          tenantId: tenant,
          workspaceId: workspace,
          audience: current.audience,
          session,
        });
        const result = await notices.updateOne(
          {
            noticeId: id,
            tenantId: tenant,
            workspaceId: workspace,
            status: { $in: ["draft", "scheduled"] },
            version: stored.version,
          },
          {
            $set: {
              status: "published",
              publishAt: now,
              updatedAt: now,
              audienceSnapshot: recipientIds,
              audienceSnapshotAt: now,
            },
            $inc: { version: 1 },
          },
          { session },
        );
        if (result?.acknowledged !== true) throw new Error("Notice publication was not acknowledged.");
        if (result.matchedCount !== 1) return Object.freeze({ published: false });
        const published = await notices.findOne(
          { noticeId: id, tenantId: tenant, workspaceId: workspace },
          { session },
        );
        if (!published) throw new Error("Published notice could not be read.");
        await appendAudit(
          auditEvent({
            actorId: actor,
            action: "notice.published",
            noticeId: id,
            tenantId: tenant,
            workspaceId: workspace,
          }),
          session,
        );
        return Object.freeze({ published: true, notice: noticeView(published) });
      });
    },

    async archive({ noticeId, tenantId, workspaceId, actorId } = {}) {
      const id = uuid(noticeId, "noticeId");
      const actor = uuid(actorId, "actorId");
      const tenant = scope(tenantId, "tenantId");
      const workspace = scope(workspaceId, "workspaceId");
      return transaction(async (session) => {
        await authorize({ actorId: actor, tenantId: tenant, workspaceId: workspace, session });
        const result = await notices.updateOne(
          {
            noticeId: id,
            tenantId: tenant,
            workspaceId: workspace,
            status: { $ne: "archived" },
          },
          {
            $set: { status: "archived", updatedAt: new Date() },
            $inc: { version: 1 },
          },
          { session },
        );
        if (result?.acknowledged !== true) throw new Error("Notice archival was not acknowledged.");
        if (result.matchedCount === 1) {
          await appendAudit(
            auditEvent({
              actorId: actor,
              action: "notice.archived",
              noticeId: id,
              tenantId: tenant,
              workspaceId: workspace,
            }),
            session,
          );
        }
        return Object.freeze({ archived: result.matchedCount === 1 });
      });
    },
  });
}
