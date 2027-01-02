import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { MongoClient } from "mongodb";
import { createMongoAuditWriter } from "./mongodb-audit.mjs";
import { createMongoNoticeBoardStore } from "./mongodb-notice-board.mjs";

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = `odei_notice_feed_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
const tenantId = randomUUID();
const workspaceId = randomUUID();
const viewerId = randomUUID();
const otherUserId = randomUUID();
const authorId = randomUUID();
let client;
let database;

after(async () => {
  if (database) {
    try {
      await database.dropDatabase();
    } catch {
      // Preserve the assertion or connection failure.
    }
  }
  if (client) await client.close();
});

test("replica-set Notice Board feed enforces tenant, workspace, audience, lifecycle and literal search", {
  skip: !uri,
}, async () => {
  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    maxPoolSize: 5,
    retryWrites: true,
  });
  await client.connect();
  database = client.db(databaseName);
  await database.command({ ping: 1 });

  const notices = database.collection("notices");
  const acknowledgements = database.collection("notice_acknowledgements");
  const notifications = database.collection("notice_user_notifications");
  const memberships = database.collection("tenant_workspace_memberships");
  const adminUsers = database.collection("admin_users");
  const auditCollection = database.collection("audit_events");
  const auditWriter = createMongoAuditWriter({ collection: auditCollection });
  await auditWriter.ensureIndexes();
  const store = createMongoNoticeBoardStore({
    client,
    notices,
    acknowledgements,
    notifications,
    auditWriter,
    authorizeAdmin: async () => true,
    resolveViewer: async () => ({ roles: ["operator"] }),
    resolveAudienceRecipients: async ({
      tenantId: scopedTenant,
      workspaceId: scopedWorkspace,
      audience,
      session,
    }) => {
      const audienceFilter = {
        tenantId: scopedTenant,
        workspaceId: scopedWorkspace,
        state: "active",
      };
      if (audience.type === "roles") audienceFilter.roleKey = { $in: audience.ids };
      else if (audience.type === "users") audienceFilter.adminUserId = { $in: audience.ids };
      else if (audience.type === "workspaces") audienceFilter.workspaceId = { $in: audience.ids };
      const memberRows = await memberships
        .find(audienceFilter, session ? { session } : undefined)
        .project({ adminUserId: 1, _id: 0 })
        .toArray();
      const memberIds = [...new Set(memberRows.map((row) => row.adminUserId))];
      if (memberIds.length === 0) return [];
      const activeRows = await adminUsers
        .find({ id: { $in: memberIds }, active: true }, session ? { session } : undefined)
        .project({ id: 1, _id: 0 })
        .toArray();
      return activeRows.map((row) => row.id);
    },
  });
  await store.ensureIndexes();

  const now = new Date("2026-12-29T12:00:00.000Z");
  const base = {
    tenantId,
    workspaceId,
    body: "Planned maintenance window",
    summary: "Service update",
    category: "operations",
    publishAt: new Date("2026-12-29T10:00:00.000Z"),
    expiresAt: null,
    pinned: false,
    requiresAcknowledgement: false,
    status: "published",
    createdBy: authorId,
    createdAt: new Date("2026-12-29T09:00:00.000Z"),
    updatedAt: new Date("2026-12-29T09:00:00.000Z"),
    version: 1,
    schemaVersion: 1,
  };
  const docs = [
    { ...base, noticeId: randomUUID(), title: "Maintenance notice", audience: { type: "all", ids: [] } },
    {
      ...base,
      noticeId: randomUUID(),
      title: "User-only notice",
      audience: { type: "users", ids: [viewerId] },
    },
    {
      ...base,
      noticeId: randomUUID(),
      title: "Role-only notice",
      audience: { type: "roles", ids: ["operator"] },
    },
    {
      ...base,
      noticeId: randomUUID(),
      title: "Other-user notice",
      audience: { type: "users", ids: [otherUserId] },
    },
    {
      ...base,
      noticeId: randomUUID(),
      title: "Expired maintenance",
      expiresAt: new Date("2026-12-29T11:59:59.999Z"),
      audience: { type: "all", ids: [] },
    },
    {
      ...base,
      noticeId: randomUUID(),
      tenantId: randomUUID(),
      title: "Other tenant maintenance",
      audience: { type: "all", ids: [] },
    },
    {
      ...base,
      noticeId: randomUUID(),
      workspaceId: randomUUID(),
      title: "Other workspace maintenance",
      audience: { type: "all", ids: [] },
    },
  ];
  await notices.insertMany(docs);
  await adminUsers.insertMany([
    { id: viewerId, active: true },
    { id: otherUserId, active: true },
    { id: authorId, active: false },
  ]);
  await memberships.insertMany([
    { adminUserId: viewerId, tenantId, workspaceId, state: "active", roleKey: "operator" },
    { adminUserId: otherUserId, tenantId, workspaceId, state: "active", roleKey: "workspace_member" },
    { adminUserId: authorId, tenantId, workspaceId, state: "active", roleKey: "operator" },
  ]);
  const acknowledgeableNoticeId = docs[0].noticeId;
  await notifications.insertMany([
    {
      notificationId: randomUUID(),
      noticeId: acknowledgeableNoticeId,
      tenantId,
      workspaceId,
      recipientUserId: viewerId,
      createdAt: base.publishAt,
      readAt: null,
      schemaVersion: 1,
    },
    {
      notificationId: randomUUID(),
      noticeId: acknowledgeableNoticeId,
      tenantId,
      workspaceId,
      recipientUserId: otherUserId,
      createdAt: base.publishAt,
      readAt: null,
      schemaVersion: 1,
    },
  ]);
  await notices.updateOne({ noticeId: acknowledgeableNoticeId }, { $set: { requiresAcknowledgement: true } });
  const acknowledgementTime = new Date("2026-12-29T12:30:00.000Z");
  const firstAcknowledgement = await store.acknowledge({
    noticeId: acknowledgeableNoticeId,
    tenantId,
    workspaceId,
    userId: viewerId,
    now: acknowledgementTime,
  });
  const replayedAcknowledgement = await store.acknowledge({
    noticeId: acknowledgeableNoticeId,
    tenantId,
    workspaceId,
    userId: viewerId,
    now: new Date(acknowledgementTime.getTime() + 60_000),
  });
  assert.deepEqual(firstAcknowledgement, {
    acknowledged: true,
    replayed: false,
    acknowledgedAt: acknowledgementTime.toISOString(),
  });
  assert.deepEqual(replayedAcknowledgement, {
    acknowledged: true,
    replayed: true,
    acknowledgedAt: acknowledgementTime.toISOString(),
  });
  const persistedReceipt = await acknowledgements.findOne({
    noticeId: acknowledgeableNoticeId,
    userId: viewerId,
  });
  assert.equal(persistedReceipt.tenantId, tenantId);
  assert.equal(persistedReceipt.workspaceId, workspaceId);
  assert.equal(persistedReceipt.acknowledgedAt.toISOString(), acknowledgementTime.toISOString());
  assert.equal(await auditCollection.countDocuments({ action: "notice.acknowledged", actorId: viewerId }), 1);
  const summary = await store.getAcknowledgementSummary({
    noticeId: acknowledgeableNoticeId,
    tenantId,
    workspaceId,
    actorId: viewerId,
  });
  assert.deepEqual(summary, {
    found: true,
    requiresAcknowledgement: true,
    acknowledgedCount: 1,
    audienceCount: 2,
    acknowledgementCoveragePercent: 50,
    audienceCountBasis: "publication_snapshot",
    firstAcknowledgedAt: acknowledgementTime.toISOString(),
    lastAcknowledgedAt: acknowledgementTime.toISOString(),
  });

  const concurrentNoticeId = docs[1].noticeId;
  await notices.updateOne({ noticeId: concurrentNoticeId }, { $set: { requiresAcknowledgement: true } });
  const concurrentTime = new Date("2026-12-29T12:45:00.000Z");
  const concurrentResults = await Promise.all([
    store.acknowledge({
      noticeId: concurrentNoticeId,
      tenantId,
      workspaceId,
      userId: viewerId,
      now: concurrentTime,
    }),
    store.acknowledge({
      noticeId: concurrentNoticeId,
      tenantId,
      workspaceId,
      userId: viewerId,
      now: concurrentTime,
    }),
  ]);
  assert.equal(concurrentResults.length, 2);
  assert.ok(concurrentResults.every((result) => result.acknowledged === true));
  assert.deepEqual(concurrentResults.map((result) => result.replayed).sort(), [false, true]);
  assert.ok(concurrentResults.every((result) => result.acknowledgedAt === concurrentTime.toISOString()));
  assert.equal(await auditCollection.countDocuments({ action: "notice.acknowledged", actorId: viewerId }), 2);

  const feed = await store.getFeed({
    tenantId,
    workspaceId,
    userId: viewerId,
    roles: ["operator"],
    now,
    search: "maintenance",
    limit: 20,
  });
  assert.deepEqual(
    feed.map((notice) => notice.title).sort(),
    ["Maintenance notice", "Role-only notice", "User-only notice"].sort(),
  );
  assert.ok(feed.every((notice) => notice.tenantId === tenantId && notice.workspaceId === workspaceId));

  const literalSearch = await store.getFeed({
    tenantId,
    workspaceId,
    userId: viewerId,
    roles: ["operator"],
    now,
    search: "maint.*",
    limit: 20,
  });
  assert.deepEqual(literalSearch, []);

  const bounded = await store.getFeed({
    tenantId,
    workspaceId,
    userId: viewerId,
    roles: ["operator"],
    now,
    limit: 2,
  });
  assert.equal(bounded.length, 2);

  const scheduledNoticeId = randomUUID();
  const expiredNoticeId = randomUUID();
  await notices.insertMany([
    {
      ...base,
      noticeId: scheduledNoticeId,
      title: "Scheduled lifecycle notice",
      status: "scheduled",
      publishAt: new Date("2026-12-29T11:00:00.000Z"),
      expiresAt: new Date("2026-12-29T13:00:00.000Z"),
      audience: { type: "all", ids: [] },
    },
    {
      ...base,
      noticeId: expiredNoticeId,
      title: "Expired lifecycle notice",
      status: "published",
      expiresAt: new Date("2026-12-29T11:30:00.000Z"),
      audience: { type: "all", ids: [] },
    },
  ]);
  const lifecycle = await store.processLifecycleBatch({ now, limit: 10 });
  assert.equal(lifecycle.publishedCount, 1);
  assert.equal(lifecycle.expiredCount, 2);
  assert.equal(lifecycle.processedCount, 3);
  assert.equal((await notices.findOne({ noticeId: scheduledNoticeId })).status, "published");
  assert.equal((await notices.findOne({ noticeId: expiredNoticeId })).status, "expired");
  assert.equal(await notifications.countDocuments({ noticeId: scheduledNoticeId, tenantId, workspaceId }), 2);
  const inbox = await store.getNotificationInbox({ tenantId, workspaceId, userId: viewerId });
  const scheduledInboxItem = inbox.find((item) => item.noticeId === scheduledNoticeId);
  assert.ok(scheduledInboxItem);
  assert.equal(scheduledInboxItem.readAt, null);
  const readResult = await store.markNotificationRead({
    notificationId: scheduledInboxItem.id,
    tenantId,
    workspaceId,
    userId: viewerId,
    now,
  });
  assert.deepEqual(readResult, {
    markedRead: true,
    notificationId: scheduledInboxItem.id,
    readAt: now.toISOString(),
  });
  const replayedRead = await store.markNotificationRead({
    notificationId: scheduledInboxItem.id,
    tenantId,
    workspaceId,
    userId: viewerId,
    now: new Date(now.getTime() + 60_000),
  });
  assert.equal(replayedRead.readAt, now.toISOString());
  const replayedLifecycle = await store.processLifecycleBatch({ now, limit: 10 });
  assert.equal(replayedLifecycle.processedCount, 0);
  assert.equal(await notifications.countDocuments({ noticeId: scheduledNoticeId, tenantId, workspaceId }), 2);

  const concurrentLifecycleNoticeId = randomUUID();
  await notices.insertOne({
    ...base,
    noticeId: concurrentLifecycleNoticeId,
    title: "Concurrent lifecycle notice",
    status: "scheduled",
    publishAt: new Date("2026-12-29T11:00:00.000Z"),
    expiresAt: new Date("2026-12-29T13:00:00.000Z"),
    audience: { type: "all", ids: [] },
  });
  const concurrentLifecycleResults = await Promise.all([
    store.processLifecycleBatch({ now, limit: 10 }),
    store.processLifecycleBatch({ now, limit: 10 }),
  ]);
  assert.equal(
    concurrentLifecycleResults.reduce((total, result) => total + result.publishedCount, 0),
    1,
  );
  assert.equal(
    await notifications.countDocuments({
      noticeId: concurrentLifecycleNoticeId,
      tenantId,
      workspaceId,
    }),
    2,
  );
  assert.equal(
    await auditCollection.countDocuments({
      action: "notice.scheduled_published",
      targetReference: `notice:${concurrentLifecycleNoticeId}`,
    }),
    1,
  );

});
