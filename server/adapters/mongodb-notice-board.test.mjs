import { describe, expect, it, vi } from "vitest";
import { createMongoNoticeBoardStore } from "./mongodb-notice-board.mjs";

function harness(seed = []) {
  const records = new Map(seed.map((item) => [item.noticeId, structuredClone(item)]));
  const notices = {
    createIndex: vi.fn(async () => "ok"),
    insertOne: vi.fn(async (document) => {
      records.set(document.noticeId, structuredClone(document));
      return { acknowledged: true, insertedId: document.noticeId };
    }),
    find: vi.fn((filter) => ({
      sort() {
        return this;
      },
      limit(count) {
        this.count = count;
        return this;
      },
      async toArray() {
        return [...records.values()]
          .filter(
            (item) =>
              item.tenantId === filter.tenantId &&
              item.workspaceId === filter.workspaceId &&
              filter.status.$in.includes(item.status),
          )
          .sort((a, b) => b.updatedAt - a.updatedAt || b.noticeId.localeCompare(a.noticeId))
          .slice(0, this.count);
      },
    })),
    findOne: vi.fn(async (filter) => {
      const item = records.get(filter.noticeId);
      return item && item.tenantId === filter.tenantId && item.workspaceId === filter.workspaceId
        ? structuredClone(item)
        : null;
    }),
    updateOne: vi.fn(async (filter, update) => {
      const item = records.get(filter.noticeId);
      if (!item || item.tenantId !== filter.tenantId || item.workspaceId !== filter.workspaceId) {
        return { acknowledged: true, matchedCount: 0 };
      }
      if (filter.status?.$in && !filter.status.$in.includes(item.status)) {
        return { acknowledged: true, matchedCount: 0 };
      }
      if (filter.status?.$ne && item.status === filter.status.$ne) {
        return { acknowledged: true, matchedCount: 0 };
      }
      if (typeof filter.status === "string" && item.status !== filter.status) {
        return { acknowledged: true, matchedCount: 0 };
      }
      if (filter.version !== undefined && item.version !== filter.version) {
        return { acknowledged: true, matchedCount: 0 };
      }
      if (filter.updatedAt && item.updatedAt.getTime() !== filter.updatedAt.getTime()) {
        return { acknowledged: true, matchedCount: 0 };
      }
      Object.assign(item, structuredClone(update.$set));
      item.version += update.$inc.version;
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const notificationRecords = new Map();
  const notifications = {
    createIndex: vi.fn(async () => "ok"),
    updateOne: vi.fn(async (filter, update, options) => {
      const key = `${filter.noticeId}:${filter.recipientUserId}`;
      const existing = filter.notificationId
        ? [...notificationRecords.values()].find((record) => record.notificationId === filter.notificationId)
        : notificationRecords.get(key);
      if (existing) {
        if (filter.readAt === null && update.$set?.readAt) existing.readAt = update.$set.readAt;
        return { acknowledged: true, matchedCount: 1, upsertedCount: 0 };
      }
      if (options?.upsert) {
        notificationRecords.set(key, structuredClone(update.$setOnInsert));
        return { acknowledged: true, matchedCount: 0, upsertedCount: 1 };
      }
      return { acknowledged: true, matchedCount: 0, upsertedCount: 0 };
    }),
    findOne: vi.fn(async (filter) => {
      const item = [...notificationRecords.values()].find(
        (record) =>
          record.notificationId === filter.notificationId &&
          record.tenantId === filter.tenantId &&
          record.workspaceId === filter.workspaceId &&
          record.recipientUserId === filter.recipientUserId,
      );
      return item ? structuredClone(item) : null;
    }),
    find: vi.fn((filter) => ({
      sort() {
        return this;
      },
      limit(count) {
        this.count = count;
        return this;
      },
      async toArray() {
        return [...notificationRecords.values()]
          .filter(
            (record) =>
              record.tenantId === filter.tenantId &&
              record.workspaceId === filter.workspaceId &&
              record.recipientUserId === filter.recipientUserId,
          )
          .slice(0, this.count);
      },
    })),
    countDocuments: vi.fn(
      async (filter) =>
        [...notificationRecords.values()].filter(
          (record) =>
            record.noticeId === filter.noticeId &&
            record.tenantId === filter.tenantId &&
            record.workspaceId === filter.workspaceId,
        ).length,
    ),
  };
  const acknowledgementRecords = new Map();
  const acknowledgements = {
    createIndex: vi.fn(async () => "ok"),
    updateOne: vi.fn(async (filter, update, options) => {
      const key = `${filter.noticeId}:${filter.userId}`;
      const existing = acknowledgementRecords.get(key);
      if (existing) return { acknowledged: true, matchedCount: 1, upsertedCount: 0 };
      if (options?.upsert) {
        acknowledgementRecords.set(key, structuredClone(update.$setOnInsert));
        return { acknowledged: true, matchedCount: 0, upsertedCount: 1, upsertedId: key };
      }
      return { acknowledged: true, matchedCount: 0, upsertedCount: 0 };
    }),
    findOne: vi.fn(async (filter) => {
      const item = [...acknowledgementRecords.values()].find(
        (record) =>
          record.noticeId === filter.noticeId &&
          (filter.userId === undefined || record.userId === filter.userId) &&
          (filter.tenantId === undefined || record.tenantId === filter.tenantId) &&
          (filter.workspaceId === undefined || record.workspaceId === filter.workspaceId),
      );
      return item ? structuredClone(item) : null;
    }),
    countDocuments: vi.fn(
      async (filter) =>
        [...acknowledgementRecords.values()].filter(
          (record) =>
            record.noticeId === filter.noticeId &&
            record.tenantId === filter.tenantId &&
            record.workspaceId === filter.workspaceId,
        ).length,
    ),
  };
  const session = {
    withTransaction: vi.fn(async (callback) => callback()),
    endSession: vi.fn(async () => {}),
  };
  const client = { startSession: vi.fn(() => session) };
  const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
  const authorizeAdmin = vi.fn(async () => true);
  const resolveViewer = vi.fn(async () => ({ roles: ["operator"] }));
  const resolveAudienceRecipients = vi.fn(async () => [actorId]);
  const store = createMongoNoticeBoardStore({
    client,
    notices,
    acknowledgements,
    notifications,
    auditWriter,
    authorizeAdmin,
    resolveViewer,
    resolveAudienceRecipients,
  });
  return {
    store,
    notices,
    acknowledgements,
    notifications,
    notificationRecords,
    acknowledgementRecords,
    records,
    session,
    client,
    auditWriter,
    authorizeAdmin,
    resolveViewer,
    resolveAudienceRecipients,
  };
}

const actorId = "11111111-1111-4111-8111-111111111111";
const tenantId = "22222222-2222-4222-8222-222222222222";
const workspaceId = "33333333-3333-4333-8333-333333333333";
const noticeId = "44444444-4444-4444-8444-444444444444";

describe("MongoDB-native Notice Board store", () => {
  it("publishes due scheduled notices once with an immutable recipient snapshot, inbox rows and audit", async () => {
    const now = new Date("2027-01-02T12:00:00.000Z");
    const scheduled = {
      noticeId,
      tenantId,
      workspaceId,
      title: "Scheduled maintenance",
      body: "Maintenance begins now.",
      summary: "Maintenance",
      category: "operations",
      audience: { type: "all", ids: [] },
      publishAt: new Date("2027-01-02T11:00:00.000Z"),
      expiresAt: new Date("2027-01-02T13:00:00.000Z"),
      pinned: false,
      requiresAcknowledgement: true,
      status: "scheduled",
      createdBy: actorId,
      createdAt: new Date("2027-01-01T00:00:00.000Z"),
      updatedAt: new Date("2027-01-01T00:00:00.000Z"),
      version: 1,
    };
    const h = harness([scheduled]);
    h.notices.find.mockImplementation(() => ({
      sort() {
        return this;
      },
      limit() {
        return this;
      },
      async toArray() {
        return [structuredClone(scheduled)];
      },
    }));
    h.resolveAudienceRecipients.mockResolvedValue([actorId]);
    const result = await h.store.processLifecycleBatch({ now, limit: 10 });
    expect(result).toMatchObject({ processedCount: 1, publishedCount: 1, expiredCount: 0 });
    expect(h.records.get(noticeId)).toMatchObject({
      status: "published",
      audienceSnapshot: [actorId],
      audienceSnapshotAt: now,
    });
    expect(h.notificationRecords.size).toBe(1);
    expect(h.auditWriter.appendInTransaction).toHaveBeenCalledWith({
      event: expect.objectContaining({ action: "notice.scheduled_published", actorId: null }),
      session: h.session,
    });
  });

  it("expires due published notices without creating duplicate notifications", async () => {
    const now = new Date("2027-01-02T12:00:00.000Z");
    const expired = {
      noticeId,
      tenantId,
      workspaceId,
      title: "Expired notice",
      body: "No longer current.",
      summary: "",
      category: "general",
      audience: { type: "all", ids: [] },
      publishAt: new Date("2027-01-01T00:00:00.000Z"),
      expiresAt: new Date("2027-01-02T11:00:00.000Z"),
      pinned: false,
      requiresAcknowledgement: false,
      status: "published",
      createdBy: actorId,
      createdAt: new Date("2027-01-01T00:00:00.000Z"),
      updatedAt: new Date("2027-01-01T00:00:00.000Z"),
      version: 1,
    };
    const h = harness([expired]);
    h.notices.find.mockImplementation(() => ({
      sort() {
        return this;
      },
      limit() {
        return this;
      },
      async toArray() {
        return [structuredClone(expired)];
      },
    }));
    const result = await h.store.processLifecycleBatch({ now });
    expect(result).toMatchObject({ processedCount: 1, publishedCount: 0, expiredCount: 1 });
    expect(h.records.get(noticeId).status).toBe("expired");
    expect(h.notificationRecords.size).toBe(0);
    expect(h.auditWriter.appendInTransaction).toHaveBeenCalledWith({
      event: expect.objectContaining({ action: "notice.expired" }),
      session: h.session,
    });
  });

  it("returns a scoped inbox and marks a recipient notification read idempotently", async () => {
    const notificationId = "55555555-5555-4555-8555-555555555555";
    const now = new Date("2027-01-02T12:00:00.000Z");
    const published = {
      noticeId,
      tenantId,
      workspaceId,
      title: "Published notice",
      body: "A current notice.",
      summary: "Current",
      category: "operations",
      audience: { type: "all", ids: [] },
      publishAt: now,
      expiresAt: null,
      pinned: true,
      requiresAcknowledgement: true,
      status: "published",
      createdBy: actorId,
      createdAt: now,
      updatedAt: now,
      version: 1,
    };
    const h = harness([published]);
    h.notificationRecords.set(`${noticeId}:${actorId}`, {
      notificationId,
      noticeId,
      tenantId,
      workspaceId,
      recipientUserId: actorId,
      createdAt: now,
      readAt: null,
      schemaVersion: 1,
    });
    h.notices.find.mockImplementation((filter) => ({
      async toArray() {
        return filter.noticeId?.$in ? [structuredClone(published)] : [];
      },
    }));
    await expect(h.store.getNotificationInbox({ tenantId, workspaceId, userId: actorId })).resolves.toEqual([
      {
        id: notificationId,
        noticeId,
        title: "Published notice",
        summary: "Current",
        category: "operations",
        requiresAcknowledgement: true,
        pinned: true,
        publishedAt: now.toISOString(),
        createdAt: now.toISOString(),
        readAt: null,
      },
    ]);
    await expect(
      h.store.markNotificationRead({ notificationId, tenantId, workspaceId, userId: actorId, now }),
    ).resolves.toEqual({ markedRead: true, notificationId, readAt: now.toISOString() });
    expect(h.notificationRecords.get(`${noticeId}:${actorId}`).readAt).toEqual(now);
  });

  it("creates a scoped draft and appends its audit event in the same transaction", async () => {
    const h = harness();
    const result = await h.store.create({
      tenantId,
      workspaceId,
      createdBy: actorId,
      title: "Operations update",
      body: "A durable notice.",
    });
    expect(result).toMatchObject({ tenantId, workspaceId, title: "Operations update", status: "draft" });
    expect(h.notices.insertOne).toHaveBeenCalledOnce();
    const session = h.notices.insertOne.mock.calls[0][1].session;
    expect(h.auditWriter.appendInTransaction).toHaveBeenCalledWith({
      event: expect.objectContaining({ action: "notice.created", actorId, outcome: "success" }),
      session,
    });
    expect(h.session.endSession).toHaveBeenCalledOnce();
  });

  it("requires active admin authorization before persisting a draft", async () => {
    const h = harness();
    h.authorizeAdmin.mockResolvedValue(false);
    await expect(
      h.store.create({
        tenantId,
        workspaceId,
        createdBy: actorId,
        title: "Blocked",
        body: "No write.",
      }),
    ).rejects.toThrow(/transaction failed/);
    expect(h.notices.insertOne).not.toHaveBeenCalled();
    expect(h.auditWriter.appendInTransaction).not.toHaveBeenCalled();
  });

  it("returns only published, in-scope, audience-visible feed items and applies bounded search", async () => {
    const published = (id, overrides = {}) => ({
      noticeId: id,
      tenantId,
      workspaceId,
      title: "Operations maintenance",
      body: "Planned maintenance window",
      summary: "Service update",
      category: "operations",
      audience: { type: "all", ids: [] },
      publishAt: null,
      expiresAt: null,
      pinned: false,
      requiresAcknowledgement: false,
      status: "published",
      createdBy: actorId,
      createdAt: new Date("2026-12-28T00:00:00.000Z"),
      updatedAt: new Date("2026-12-28T00:00:00.000Z"),
      version: 1,
      ...overrides,
    });
    const h = harness([
      published(noticeId),
      published("55555555-5555-4555-8555-555555555555", {
        title: "Private announcement",
        audience: { type: "users", ids: ["66666666-6666-4666-8666-666666666666"] },
      }),
      published("77777777-7777-4777-8777-777777777777", {
        title: "Expired maintenance",
        expiresAt: new Date("2026-12-28T00:00:00.000Z"),
      }),
      published("88888888-8888-4888-8888-888888888888", {
        tenantId: "other-tenant",
      }),
    ]);
    h.notices.find.mockImplementation((filter) => ({
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      async toArray() {
        expect(filter).toMatchObject({
          tenantId,
          workspaceId,
          status: { $in: ["scheduled", "published"] },
        });
        expect(filter.$and).toHaveLength(4);
        expect(filter.$and[2].$or).toHaveLength(5);
        expect(filter.$and[3].$or[0].title.$options).toBe("i");
        return [h.records.get(noticeId)];
      },
    }));
    const result = await h.store.getFeed({
      tenantId,
      workspaceId,
      userId: actorId,
      roles: ["operator"],
      now: new Date("2026-12-29T00:00:00.000Z"),
      search: "maintenance",
      limit: 20,
    });
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: noticeId, title: "Operations maintenance" });
    expect(h.notices.find).toHaveBeenCalledOnce();
  });

  it("rejects malformed feed search and viewer input before querying MongoDB", async () => {
    const h = harness();
    await expect(h.store.getFeed({ tenantId, workspaceId, userId: actorId, search: " " })).rejects.toThrow(
      /search/,
    );
    await expect(h.store.getFeed({ tenantId, workspaceId, userId: actorId, roles: [""] })).rejects.toThrow(
      /roles/,
    );
    expect(h.notices.find).not.toHaveBeenCalled();
  });

  it("accepts viewer role arrays with two-digit indexes up to the documented bound", async () => {
    const roles = Array.from({ length: 12 }, (_, index) => `role-${index}`);
    const h = harness([
      {
        noticeId,
        tenantId,
        workspaceId,
        title: "Role-targeted notice",
        body: "Visible to role ten.",
        summary: "",
        category: "operations",
        audience: { type: "roles", ids: ["role-10"] },
        publishAt: new Date("2026-12-28T00:00:00.000Z"),
        expiresAt: null,
        pinned: false,
        requiresAcknowledgement: false,
        status: "published",
        createdBy: actorId,
        createdAt: new Date("2026-12-28T00:00:00.000Z"),
        updatedAt: new Date("2026-12-28T00:00:00.000Z"),
        version: 1,
      },
    ]);

    const result = await h.store.getFeed({
      tenantId,
      workspaceId,
      userId: actorId,
      roles,
      now: new Date("2026-12-29T00:00:00.000Z"),
    });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe(noticeId);
  });

  it("rejects sparse and accessor-backed viewer roles without invoking getters", async () => {
    const sparse = [];
    sparse.length = 1;
    const h = harness();
    await expect(h.store.getFeed({ tenantId, workspaceId, userId: actorId, roles: sparse })).rejects.toThrow(
      /dense data array/,
    );
    expect(h.notices.find).not.toHaveBeenCalled();

    const accessor = [];
    const getter = vi.fn(() => "operator");
    Object.defineProperty(accessor, "0", { enumerable: true, get: getter });
    accessor.length = 1;
    await expect(
      h.store.getFeed({ tenantId, workspaceId, userId: actorId, roles: accessor }),
    ).rejects.toThrow(/dense data array/);
    expect(getter).not.toHaveBeenCalled();
  });

  it("fails closed for accessor-backed roles returned by the membership resolver", async () => {
    const h = harness([
      {
        noticeId,
        tenantId,
        workspaceId,
        title: "Required policy update",
        body: "Please acknowledge this policy.",
        summary: "",
        category: "policy",
        audience: { type: "roles", ids: ["operator"] },
        publishAt: new Date("2026-12-28T00:00:00.000Z"),
        expiresAt: null,
        pinned: false,
        requiresAcknowledgement: true,
        status: "published",
        createdBy: actorId,
        createdAt: new Date("2026-12-28T00:00:00.000Z"),
        updatedAt: new Date("2026-12-28T00:00:00.000Z"),
        version: 1,
      },
    ]);
    const roles = [];
    const getter = vi.fn(() => "operator");
    Object.defineProperty(roles, "0", { enumerable: true, get: getter });
    roles.length = 1;
    h.resolveViewer.mockResolvedValue({ roles });
    await expect(h.store.acknowledge({ noticeId, tenantId, workspaceId, userId: actorId })).resolves.toEqual({
      acknowledged: false,
      reason: "notice_not_acknowledgeable",
    });
    expect(getter).not.toHaveBeenCalled();
    expect(h.acknowledgements.updateOne).not.toHaveBeenCalled();
    expect(h.auditWriter.appendInTransaction).not.toHaveBeenCalled();
  });

  it("persists an acknowledgement once and returns the original receipt on replay", async () => {
    const createdAt = new Date("2026-12-28T00:00:00.000Z");
    const h = harness([
      {
        noticeId,
        tenantId,
        workspaceId,
        title: "Required policy update",
        body: "Please acknowledge this policy.",
        summary: "",
        category: "policy",
        audience: { type: "roles", ids: ["operator"] },
        publishAt: new Date("2026-12-28T00:00:00.000Z"),
        expiresAt: null,
        pinned: false,
        requiresAcknowledgement: true,
        status: "published",
        createdBy: actorId,
        createdAt,
        updatedAt: createdAt,
        version: 1,
      },
    ]);
    const now = new Date("2026-12-29T12:00:00.000Z");
    const first = await h.store.acknowledge({ noticeId, tenantId, workspaceId, userId: actorId, now });
    const replay = await h.store.acknowledge({
      noticeId,
      tenantId,
      workspaceId,
      userId: actorId,
      now: new Date(now.getTime() + 5000),
    });
    expect(first).toEqual({ acknowledged: true, replayed: false, acknowledgedAt: now.toISOString() });
    expect(replay).toEqual({
      acknowledged: true,
      replayed: true,
      acknowledgedAt: now.toISOString(),
    });
    expect(h.acknowledgements.updateOne).toHaveBeenCalledTimes(2);
    expect(h.auditWriter.appendInTransaction).toHaveBeenCalledOnce();
    expect(h.auditWriter.appendInTransaction).toHaveBeenCalledWith({
      event: expect.objectContaining({ action: "notice.acknowledged", actorId, outcome: "success" }),
      session: h.session,
    });
  });

  it("refuses acknowledgements without active membership or audience visibility", async () => {
    const createdAt = new Date("2026-12-28T00:00:00.000Z");
    const h = harness([
      {
        noticeId,
        tenantId,
        workspaceId,
        title: "Restricted policy",
        body: "Restricted.",
        summary: "",
        category: "policy",
        audience: { type: "roles", ids: ["tenant_admin"] },
        publishAt: new Date("2026-12-28T00:00:00.000Z"),
        expiresAt: null,
        pinned: false,
        requiresAcknowledgement: true,
        status: "published",
        createdBy: actorId,
        createdAt,
        updatedAt: createdAt,
        version: 1,
      },
    ]);
    await expect(
      h.store.acknowledge({
        noticeId,
        tenantId,
        workspaceId,
        userId: actorId,
        now: new Date("2026-12-29T12:00:00.000Z"),
      }),
    ).resolves.toEqual({ acknowledged: false, reason: "notice_not_acknowledgeable" });
    h.resolveViewer.mockResolvedValue(null);
    await expect(
      h.store.acknowledge({
        noticeId,
        tenantId,
        workspaceId,
        userId: actorId,
        now: new Date("2026-12-29T12:00:00.000Z"),
      }),
    ).resolves.toEqual({ acknowledged: false, reason: "notice_not_acknowledgeable" });
    expect(h.acknowledgements.updateOne).not.toHaveBeenCalled();
    expect(h.auditWriter.appendInTransaction).not.toHaveBeenCalled();
  });

  it("reports acknowledgement coverage against the immutable publication audience snapshot", async () => {
    const createdAt = new Date("2026-12-28T00:00:00.000Z");
    const h = harness([
      {
        noticeId,
        tenantId,
        workspaceId,
        title: "Required policy update",
        body: "Please acknowledge this policy.",
        summary: "",
        category: "policy",
        audience: { type: "all", ids: [] },
        publishAt: new Date("2026-12-28T00:00:00.000Z"),
        expiresAt: null,
        pinned: false,
        requiresAcknowledgement: true,
        status: "published",
        createdBy: actorId,
        createdAt,
        updatedAt: createdAt,
        version: 1,
      },
    ]);
    const now = new Date("2026-12-29T12:00:00.000Z");
    const snapshotRecipients = [
      { userId: actorId, notificationId: "55555555-5555-4555-8555-555555555555" },
      {
        userId: "66666666-6666-4666-8666-666666666666",
        notificationId: "77777777-7777-4777-8777-777777777777",
      },
      {
        userId: "88888888-8888-4888-8888-888888888888",
        notificationId: "99999999-9999-4999-8999-999999999999",
      },
      {
        userId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        notificationId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      },
    ];
    for (const { userId, notificationId } of snapshotRecipients) {
      h.notificationRecords.set(`${noticeId}:${userId}`, {
        notificationId,
        noticeId,
        tenantId,
        workspaceId,
        recipientUserId: userId,
        createdAt: now,
        readAt: null,
        schemaVersion: 1,
      });
    }
    await h.store.acknowledge({ noticeId, tenantId, workspaceId, userId: actorId, now });
    const summary = await h.store.getAcknowledgementSummary({
      noticeId,
      tenantId,
      workspaceId,
      actorId,
    });
    expect(summary).toEqual({
      found: true,
      requiresAcknowledgement: true,
      acknowledgedCount: 1,
      audienceCount: 4,
      acknowledgementCoveragePercent: 25,
      audienceCountBasis: "publication_snapshot",
      firstAcknowledgedAt: now.toISOString(),
      lastAcknowledgedAt: now.toISOString(),
    });
    expect(h.authorizeAdmin).toHaveBeenCalledWith({
      actorId,
      tenantId,
      workspaceId,
      session: h.session,
    });
    expect(h.notifications.countDocuments).toHaveBeenCalledWith(
      { noticeId, tenantId, workspaceId },
      { session: h.session },
    );
  });

  it("lists drafts only inside the requested tenant and workspace", async () => {
    const h = harness();
    const result = await h.store.listDrafts({ tenantId, workspaceId, actorId, limit: 10 });
    expect(result).toEqual([]);
    expect(h.authorizeAdmin).toHaveBeenCalledWith({
      actorId,
      tenantId,
      workspaceId,
      session: h.session,
    });
    expect(h.notices.find).toHaveBeenCalledWith(
      {
        tenantId,
        workspaceId,
        status: { $in: ["draft", "scheduled"] },
      },
      { session: h.session },
    );
  });

  it("updates a draft with tenant scope and expected timestamp, auditing only a successful update", async () => {
    const h = harness();
    const createdAt = new Date("2026-12-28T00:00:00.000Z");
    h.records.set(noticeId, {
      noticeId,
      tenantId,
      workspaceId,
      title: "Before",
      body: "Before",
      summary: "",
      category: "general",
      audience: { type: "all", ids: [] },
      publishAt: null,
      expiresAt: null,
      pinned: false,
      requiresAcknowledgement: false,
      status: "draft",
      createdBy: actorId,
      createdAt,
      updatedAt: createdAt,
      version: 1,
    });
    const result = await h.store.updateDraft({
      noticeId,
      tenantId,
      workspaceId,
      actorId,
      expectedUpdatedAt: createdAt,
      input: { title: "After", body: "Updated body" },
    });
    expect(result.updated).toBe(true);
    expect(result.notice.title).toBe("After");
    expect(h.auditWriter.appendInTransaction).toHaveBeenCalledWith({
      event: expect.objectContaining({ action: "notice.draft.updated" }),
      session: h.session,
    });
    expect(h.notices.updateOne.mock.calls[0][0]).toMatchObject({
      noticeId,
      tenantId,
      workspaceId,
      status: { $in: ["draft", "scheduled"] },
      updatedAt: createdAt,
    });
  });

  it("returns an optimistic conflict for stale edits without an audit write", async () => {
    const h = harness();
    const result = await h.store.updateDraft({
      noticeId,
      tenantId,
      workspaceId,
      actorId,
      expectedUpdatedAt: "2026-12-28T00:00:00.000Z",
      input: { title: "After", body: "Updated body" },
    });
    expect(result).toEqual({ updated: false });
    expect(h.auditWriter.appendInTransaction).not.toHaveBeenCalled();
  });

  it("rejects malformed optimistic timestamps before opening a transaction", async () => {
    const h = harness();
    await expect(
      h.store.updateDraft({
        noticeId,
        tenantId,
        workspaceId,
        actorId,
        expectedUpdatedAt: "not-a-date",
        input: { title: "After", body: "Updated body" },
      }),
    ).rejects.toThrow(/expectedUpdatedAt/);
    expect(h.client.startSession).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed and inherited stored notice fields without invoking getters", async () => {
    const makeStoredNotice = () => ({
      noticeId,
      tenantId,
      workspaceId,
      body: "A durable notice.",
      summary: "",
      category: "general",
      audience: { type: "all", ids: [] },
      publishAt: null,
      expiresAt: null,
      pinned: false,
      requiresAcknowledgement: false,
      status: "draft",
      createdBy: actorId,
      createdAt: new Date("2026-12-28T00:00:00.000Z"),
      updatedAt: new Date("2026-12-28T00:00:00.000Z"),
      version: 1,
    });
    const getter = vi.fn(() => "Unsafe title");
    const accessorHarness = harness();
    const accessorRecord = makeStoredNotice();
    Object.defineProperty(accessorRecord, "title", { enumerable: true, get: getter });
    accessorHarness.records.set(noticeId, accessorRecord);
    await expect(accessorHarness.store.listDrafts({ tenantId, workspaceId, actorId })).rejects.toThrow(
      /transaction failed/,
    );
    expect(getter).not.toHaveBeenCalled();

    const inheritedHarness = harness();
    const inheritedRecord = Object.assign(Object.create({ title: "Inherited title" }), makeStoredNotice());
    inheritedHarness.records.set(noticeId, inheritedRecord);
    await expect(inheritedHarness.store.listDrafts({ tenantId, workspaceId, actorId })).rejects.toThrow(
      /transaction failed/,
    );
  });

  it("creates required compound indexes", async () => {
    const h = harness();
    await h.store.ensureIndexes();
    expect(h.notices.createIndex).toHaveBeenCalledTimes(3);
    expect(h.acknowledgements.createIndex).toHaveBeenCalledTimes(3);
    expect(h.notices.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, status: 1, updatedAt: -1, noticeId: -1 },
      { name: "ix_notice_scope_drafts" },
    );
  });
});
