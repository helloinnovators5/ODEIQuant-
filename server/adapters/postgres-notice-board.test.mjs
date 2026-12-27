import { describe, expect, it } from "vitest";
import { createPostgresNoticeBoardStore } from "./postgres-notice-board.mjs";

const adminId = "00000000-0000-4000-8000-000000000071";
const userId = "00000000-0000-4000-8000-000000000072";
const noticeId = "00000000-0000-4000-8000-000000000073";
const tenantId = "tenant-a";
const workspaceId = "workspace-a";
const createdAt = new Date("2026-12-27T00:00:00.000Z");

function noticeRow(overrides = {}) {
  return {
    id: noticeId,
    tenant_id: tenantId,
    workspace_id: workspaceId,
    title: "Important update",
    body: "A platform update is available.",
    summary: "",
    category: "general",
    audience: { type: "all", ids: [] },
    publish_at: createdAt,
    expires_at: null,
    pinned: false,
    requires_acknowledgement: true,
    status: "published",
    created_by: adminId,
    created_at: createdAt,
    updated_at: createdAt,
    ...overrides,
  };
}

function mockPool({ selectedNotice = noticeRow(), insertedReceipt = { acknowledged_at: createdAt } } = {}) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
      if (sql.includes("FROM control_plane.admin_users")) return { rows: [{ id: adminId }] };
      if (sql.includes("INSERT INTO control_plane.notices")) {
        return {
          rows: [
            noticeRow({
              id: values[0],
              title: values[3],
              body: values[4],
              summary: values[5],
              category: values[6],
              audience: JSON.parse(values[7]),
              publish_at: values[8],
              expires_at: values[9],
              pinned: values[10],
              requires_acknowledgement: values[11],
              status: values[12],
              created_by: values[13],
            }),
          ],
        };
      }
      if (sql.includes("UPDATE control_plane.notices")) {
        return { rows: [noticeRow({ status: values[0] === noticeId ? "published" : "archived" })] };
      }
      if (sql.includes("FROM control_plane.notices")) return { rows: selectedNotice ? [selectedNotice] : [] };
      if (sql.includes("INSERT INTO control_plane.notice_acknowledgements")) {
        return { rows: insertedReceipt ? [insertedReceipt] : [] };
      }
      if (sql.includes("FROM control_plane.notice_acknowledgements")) return { rows: [insertedReceipt] };
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: "00000000-0000-4000-8000-000000000074", occurred_at: createdAt }] };
      }
      throw new Error("Unexpected SQL in notice board test.");
    },
    release() {
      released = true;
    },
  };
  return {
    pool: {
      connect: async () => client,
      query: async (sql, values = []) => {
        calls.push({ sql, values });
        if (sql.includes("FROM control_plane.notices"))
          return { rows: selectedNotice ? [selectedNotice] : [] };
        throw new Error("Unexpected pool query in notice board test.");
      },
    },
    calls,
    wasReleased: () => released,
  };
}

describe("PostgreSQL Notice Board persistence", () => {
  it("persists a tenant/workspace-scoped draft and audit event in one transaction", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    const result = await store.create({
      tenantId,
      workspaceId,
      title: "Important update",
      body: "A platform update is available.",
      createdBy: adminId,
      requiresAcknowledgement: true,
    });

    expect(result.tenantId).toBe(tenantId);
    expect(result.workspaceId).toBe(workspaceId);
    expect(result.status).toBe("draft");
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.notices"))).toBe(true);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("rejects non-UUID administrator identities before database writes", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.create({
        tenantId,
        workspaceId,
        title: "Important update",
        body: "A platform update is available.",
        createdBy: "not-a-uuid",
      }),
    ).rejects.toThrow(/UUID/);
    expect(mock.calls).toHaveLength(0);
  });

  it("returns only published notices visible to the selected tenant, workspace and audience", async () => {
    const visible = noticeRow();
    const roleRestricted = noticeRow({
      id: "00000000-0000-4000-8000-000000000075",
      audience: { type: "roles", ids: ["operator"] },
    });
    const mock = mockPool({ selectedNotice: visible });
    mock.pool.query = async () => ({ rows: [visible, roleRestricted] });
    const store = createPostgresNoticeBoardStore(mock.pool);

    const feed = await store.getFeed({
      tenantId,
      workspaceId,
      userId,
      roles: ["viewer"],
      now: createdAt,
    });
    expect(feed.map((notice) => notice.id)).toEqual([noticeId]);
  });

  it("persists idempotent acknowledgement receipts and audits the first acknowledgement", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.acknowledge({
        noticeId,
        tenantId,
        workspaceId,
        userId,
        now: createdAt,
      }),
    ).resolves.toEqual({
      acknowledged: true,
      replayed: false,
      acknowledgedAt: createdAt.toISOString(),
    });
    expect(mock.calls.some((call) => call.sql.includes("ON CONFLICT (notice_id, user_id) DO NOTHING"))).toBe(
      true,
    );
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });

  it("does not acknowledge notices outside the viewer audience", async () => {
    const restricted = noticeRow({ audience: { type: "users", ids: [adminId] } });
    const mock = mockPool({ selectedNotice: restricted });
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.acknowledge({ noticeId, tenantId, workspaceId, userId, now: createdAt }),
    ).resolves.toEqual({ acknowledged: false, reason: "notice_not_acknowledgeable" });
    expect(
      mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.notice_acknowledgements")),
    ).toBe(false);
  });
});
