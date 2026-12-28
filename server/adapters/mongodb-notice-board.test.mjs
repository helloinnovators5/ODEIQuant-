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
      if (filter.updatedAt && item.updatedAt.getTime() !== filter.updatedAt.getTime()) {
        return { acknowledged: true, matchedCount: 0 };
      }
      Object.assign(item, structuredClone(update.$set));
      item.version += update.$inc.version;
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const session = {
    withTransaction: vi.fn(async (callback) => callback()),
    endSession: vi.fn(async () => {}),
  };
  const client = { startSession: vi.fn(() => session) };
  const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
  const authorizeAdmin = vi.fn(async () => true);
  const store = createMongoNoticeBoardStore({ client, notices, auditWriter, authorizeAdmin });
  return { store, notices, records, session, client, auditWriter, authorizeAdmin };
}

const actorId = "11111111-1111-4111-8111-111111111111";
const tenantId = "22222222-2222-4222-8222-222222222222";
const workspaceId = "33333333-3333-4333-8333-333333333333";
const noticeId = "44444444-4444-4444-8444-444444444444";

describe("MongoDB-native Notice Board store", () => {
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
    await expect(
      accessorHarness.store.listDrafts({ tenantId, workspaceId, actorId }),
    ).rejects.toThrow(/transaction failed/);
    expect(getter).not.toHaveBeenCalled();

    const inheritedHarness = harness();
    const inheritedRecord = Object.assign(Object.create({ title: "Inherited title" }), makeStoredNotice());
    inheritedHarness.records.set(noticeId, inheritedRecord);
    await expect(
      inheritedHarness.store.listDrafts({ tenantId, workspaceId, actorId }),
    ).rejects.toThrow(/transaction failed/);
  });

  it("creates required compound indexes", async () => {
    const h = harness();
    await h.store.ensureIndexes();
    expect(h.notices.createIndex).toHaveBeenCalledTimes(3);
    expect(h.notices.createIndex).toHaveBeenCalledWith(
      { tenantId: 1, workspaceId: 1, status: 1, updatedAt: -1, noticeId: -1 },
      { name: "ix_notice_scope_drafts" },
    );
  });
});
