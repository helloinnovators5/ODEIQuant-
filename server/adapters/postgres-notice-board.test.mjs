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

function mockPool({
  selectedNotice = noticeRow(),
  insertedReceipt = { acknowledged_at: createdAt },
  lifecycleTransitions = [],
  audienceCount = 5,
  notificationRows = [],
  activeMembership = true,
} = {}) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
      if (sql.includes("FROM control_plane.tenant_workspace_memberships AS membership")) {
        return { rows: activeMembership ? [{ admin_user_id: userId }] : [] };
      }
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
      if (sql.includes("INSERT INTO control_plane.notice_user_notifications")) return { rows: [] };
      if (sql.includes("UPDATE control_plane.notice_user_notifications")) {
        return { rows: [{ id: values[0], read_at: createdAt }] };
      }
      if (sql.includes("WITH due AS")) return { rows: lifecycleTransitions };
      if (sql.includes("UPDATE control_plane.notices")) {
        return { rows: [noticeRow({ status: values[0] === noticeId ? "published" : "archived" })] };
      }
      if (sql.includes("COUNT(*)::text AS acknowledged_count")) {
        return {
          rows: [
            {
              acknowledged_count: "3",
              first_acknowledged_at: createdAt,
              last_acknowledged_at: new Date(createdAt.getTime() + 60_000),
            },
          ],
        };
      }
      if (sql.includes("COUNT(DISTINCT recipient_user_id)::text AS audience_count")) {
        return { rows: [{ audience_count: String(audienceCount) }] };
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
        if (sql.includes("UPDATE control_plane.notice_user_notifications")) {
          return { rows: [{ id: values[0], read_at: createdAt }] };
        }
        if (sql.includes("FROM control_plane.notice_user_notifications")) return { rows: notificationRows };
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
  it("lists only tenant/workspace-scoped draft and scheduled notices for an active administrator", async () => {
    const draft = noticeRow({ status: "draft", publish_at: null });
    const mock = mockPool({ selectedNotice: draft });
    const store = createPostgresNoticeBoardStore(mock.pool);
    const result = await store.listDrafts({ tenantId, workspaceId, actorId: adminId, limit: 25 });

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: noticeId, status: "draft", tenantId, workspaceId });
    const query = mock.calls.find((call) => call.sql.includes("status IN ('draft', 'scheduled')"));
    expect(query.values).toEqual([tenantId, workspaceId, 25]);
    expect(query.sql).toContain("ORDER BY updated_at DESC, id DESC");
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("rejects invalid draft-list limits before opening a database connection", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(store.listDrafts({ tenantId, workspaceId, actorId: adminId, limit: 101 })).rejects.toThrow(
      /limit must be an integer/,
    );
    expect(mock.calls).toHaveLength(0);
  });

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

  it("searches visible notices by title, body, summary or category using a bound query", async () => {
    const visible = noticeRow({ title: "Planned maintenance" });
    const mock = mockPool({ selectedNotice: visible });
    mock.pool.query = async (sql, values) => {
      mock.calls.push({ sql, values });
      return { rows: [visible] };
    };
    const store = createPostgresNoticeBoardStore(mock.pool);
    const feed = await store.getFeed({
      tenantId,
      workspaceId,
      userId,
      roles: ["viewer"],
      now: createdAt,
      search: "maintenance",
    });
    expect(feed.map((notice) => notice.id)).toEqual([noticeId]);
    const query = mock.calls.find((call) => call.sql.includes("POSITION(LOWER($4)"));
    expect(query.values).toEqual([tenantId, workspaceId, createdAt, "maintenance", 100, userId]);
  });

  it("scopes Notice Board feeds to active tenant/workspace members in SQL", async () => {
    const mock = mockPool();
    let captured;
    mock.pool.query = async (sql, values) => {
      captured = { sql, values };
      return { rows: [] };
    };
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.getFeed({ tenantId, workspaceId, userId, roles: ["viewer"], now: createdAt }),
    ).resolves.toEqual([]);
    expect(captured.sql).toContain("FROM control_plane.tenant_workspace_memberships AS membership");
    expect(captured.sql).toContain("AND membership.admin_user_id = $6");
    expect(captured.sql).toContain("AND member.active = TRUE");
    expect(captured.values).toEqual([tenantId, workspaceId, createdAt, "", 100, userId]);
  });

  it("rejects untrimmed or oversized Notice Board searches before querying", async () => {
    for (const search of [" maintenance", "x".repeat(121)]) {
      const mock = mockPool();
      const store = createPostgresNoticeBoardStore(mock.pool);
      await expect(store.getFeed({ tenantId, workspaceId, userId, search })).rejects.toThrow(/search/);
      expect(mock.calls).toHaveLength(0);
    }
  });

  it("rejects sparse, accessor-backed and malformed viewer roles before querying", async () => {
    const sparse = [];
    sparse.length = 1;
    const accessor = [];
    Object.defineProperty(accessor, "0", { get: () => "admin", enumerable: true });
    accessor.length = 1;
    const malformed = ["admin role"];
    for (const roles of [sparse, accessor, malformed]) {
      const mock = mockPool();
      const store = createPostgresNoticeBoardStore(mock.pool);
      await expect(store.getFeed({ tenantId, workspaceId, userId, roles, now: createdAt })).rejects.toThrow(
        /roles|role/,
      );
      expect(mock.calls).toHaveLength(0);
    }
  });

  it("accepts bounded role identifiers for audience filtering", async () => {
    const visible = noticeRow({
      audience: { type: "roles", ids: ["workspace_admin"] },
    });
    const mock = mockPool({ selectedNotice: visible });
    mock.pool.query = async () => ({ rows: [visible] });
    const store = createPostgresNoticeBoardStore(mock.pool);
    const feed = await store.getFeed({
      tenantId,
      workspaceId,
      userId,
      roles: ["workspace_admin"],
      now: createdAt,
    });
    expect(feed.map((notice) => notice.id)).toEqual([noticeId]);
  });

  it("publishes due notices and expires notices atomically with audit events", async () => {
    const mock = mockPool({
      lifecycleTransitions: [
        {
          id: noticeId,
          tenant_id: tenantId,
          workspace_id: workspaceId,
          status: "published",
        },
        {
          id: "00000000-0000-4000-8000-000000000076",
          tenant_id: tenantId,
          workspace_id: workspaceId,
          status: "expired",
        },
      ],
    });
    const store = createPostgresNoticeBoardStore(mock.pool);
    const result = await store.processLifecycleBatch({ now: createdAt, limit: 25 });

    expect(result).toMatchObject({
      processedCount: 2,
      publishedCount: 1,
      expiredCount: 1,
    });
    expect(mock.calls.some((call) => call.sql.includes("FOR UPDATE SKIP LOCKED"))).toBe(true);
    const lifecycleUpdate = mock.calls.find((call) => call.sql.includes("FOR UPDATE SKIP LOCKED"))?.sql ?? "";
    expect(lifecycleUpdate).toContain(
      "notice.expires_at IS NOT NULL AND notice.expires_at <= $1 THEN 'expired'",
    );
    expect(lifecycleUpdate.indexOf("notice.expires_at IS NOT NULL")).toBeLessThan(
      lifecycleUpdate.indexOf("notice.status = 'scheduled'"),
    );
    expect(
      mock.calls.filter((call) => call.sql.includes("INSERT INTO control_plane.notice_user_notifications")),
    ).toHaveLength(1);
    expect(
      mock.calls.filter((call) => call.sql.includes("INSERT INTO control_plane.audit_events")),
    ).toHaveLength(2);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("creates recipient inbox notifications atomically when an administrator publishes a notice", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(store.publish({ noticeId, tenantId, workspaceId, actorId: adminId })).resolves.toMatchObject(
      {
        published: true,
      },
    );
    const enqueue = mock.calls.find((call) =>
      call.sql.includes("INSERT INTO control_plane.notice_user_notifications"),
    );
    expect(enqueue.values).toEqual([noticeId]);
    expect(enqueue.sql).toContain("membership.state = 'active'");
    expect(enqueue.sql).toContain("member.active = TRUE");
    expect(enqueue.sql).toContain("ON CONFLICT (notice_id, recipient_user_id) DO NOTHING");
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });

  it("marks only the recipient's tenant/workspace-scoped notification as read idempotently", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.markNotificationRead({
        notificationId: "00000000-0000-4000-8000-000000000075",
        tenantId,
        workspaceId,
        userId,
      }),
    ).resolves.toEqual({
      markedRead: true,
      notificationId: "00000000-0000-4000-8000-000000000075",
      readAt: createdAt.toISOString(),
    });
    const update = mock.calls.find((call) =>
      call.sql.includes("UPDATE control_plane.notice_user_notifications"),
    );
    expect(update.values).toEqual(["00000000-0000-4000-8000-000000000075", tenantId, workspaceId, userId]);
    expect(update.sql).toContain("recipient_user_id = $4");
    expect(update.sql).toContain("membership.state = 'active'");
    expect(update.sql).toContain("member.active = TRUE");
    expect(update.sql).toContain("COALESCE(read_at, clock_timestamp())");
  });

  it("returns only the current user's tenant/workspace-scoped notification inbox", async () => {
    const mock = mockPool({
      notificationRows: [
        {
          notification_id: "00000000-0000-4000-8000-000000000075",
          notice_id: noticeId,
          notification_created_at: createdAt,
          read_at: null,
          title: "Important update",
          summary: "A platform update is available.",
          category: "platform",
          requires_acknowledgement: true,
          pinned: true,
          publish_at: createdAt,
        },
      ],
    });
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(store.getNotificationInbox({ tenantId, workspaceId, userId, limit: 20 })).resolves.toEqual([
      {
        id: "00000000-0000-4000-8000-000000000075",
        noticeId,
        title: "Important update",
        summary: "A platform update is available.",
        category: "platform",
        requiresAcknowledgement: true,
        pinned: true,
        publishedAt: createdAt.toISOString(),
        createdAt: createdAt.toISOString(),
        readAt: null,
      },
    ]);
    const query = mock.calls.find((call) =>
      call.sql.includes("FROM control_plane.notice_user_notifications"),
    );
    expect(query.values).toEqual([tenantId, workspaceId, userId, 20]);
    expect(query.sql).toContain("notification.recipient_user_id = $3");
    expect(query.sql).toContain("membership.state = 'active'");
    expect(query.sql).toContain("member.active = TRUE");
  });

  it("rejects accessor-backed persisted inbox rows without invoking getters", async () => {
    let getterCalls = 0;
    const unsafeRow = {
      notification_id: "00000000-0000-4000-8000-000000000075",
      notice_id: noticeId,
      notification_created_at: createdAt,
      read_at: null,
      summary: "A platform update is available.",
      category: "platform",
      requires_acknowledgement: true,
      pinned: true,
      publish_at: createdAt,
    };
    Object.defineProperty(unsafeRow, "title", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return "Unsafe title";
      },
    });
    const mock = mockPool({ notificationRows: [unsafeRow] });
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(store.getNotificationInbox({ tenantId, workspaceId, userId })).rejects.toThrow(
      /own data properties/,
    );
    expect(getterCalls).toBe(0);
  });

  it("rejects malformed persisted inbox identifiers, flags and timestamps", async () => {
    const invalidRows = [
      { notification_created_at: null },
      { notification_id: "not-a-uuid" },
      { notification_created_at: "not-a-date" },
      { requires_acknowledgement: "true" },
    ];
    for (const override of invalidRows) {
      const row = {
        notification_id: "00000000-0000-4000-8000-000000000075",
        notice_id: noticeId,
        notification_created_at: createdAt,
        read_at: null,
        title: "Important update",
        summary: "A platform update is available.",
        category: "platform",
        requires_acknowledgement: true,
        pinned: true,
        publish_at: createdAt,
        ...override,
      };
      const mock = mockPool({ notificationRows: [row] });
      const store = createPostgresNoticeBoardStore(mock.pool);
      await expect(store.getNotificationInbox({ tenantId, workspaceId, userId })).rejects.toThrow();
    }
  });

  it("rejects invalid inbox limits before querying", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(store.getNotificationInbox({ tenantId, workspaceId, userId, limit: 101 })).rejects.toThrow(
      /1 to 100/,
    );
    expect(mock.calls).toHaveLength(0);
  });

  it("rejects invalid lifecycle worker bounds before opening a transaction", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(store.processLifecycleBatch({ limit: 0 })).rejects.toThrow(/1 to 500/);
    expect(mock.calls).toHaveLength(0);
  });

  it("returns tenant/workspace-scoped acknowledgement analytics to active administrators", async () => {
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.getAcknowledgementSummary({ noticeId, tenantId, workspaceId, actorId: adminId }),
    ).resolves.toEqual({
      found: true,
      requiresAcknowledgement: true,
      acknowledgedCount: 3,
      audienceCount: 5,
      acknowledgementCoveragePercent: 60,
      audienceCountBasis: "publication_snapshot",
      firstAcknowledgedAt: createdAt.toISOString(),
      lastAcknowledgedAt: new Date(createdAt.getTime() + 60_000).toISOString(),
    });
    const aggregate = mock.calls.find((call) => call.sql.includes("COUNT(*)::text AS acknowledged_count"));
    expect(aggregate.values).toEqual([noticeId, tenantId, workspaceId]);
    expect(aggregate.sql).toContain("notice_id = $1 AND tenant_id = $2 AND workspace_id = $3");
    const audienceQuery = mock.calls.find((call) =>
      call.sql.includes("COUNT(DISTINCT recipient_user_id)::text AS audience_count"),
    );
    expect(audienceQuery.values).toEqual([noticeId, tenantId, workspaceId]);
    expect(audienceQuery.sql).toContain("FROM control_plane.notice_user_notifications");
    expect(audienceQuery.sql).toContain("notice_id = $1 AND tenant_id = $2 AND workspace_id = $3");
    expect(mock.calls.some((call) => call.sql.includes("FROM control_plane.admin_users"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("returns no coverage percentage when the publication snapshot is empty or smaller than historical receipts", async () => {
    for (const audienceCount of [0, 2]) {
      const mock = mockPool({ audienceCount });
      const store = createPostgresNoticeBoardStore(mock.pool);
      const result = await store.getAcknowledgementSummary({
        noticeId,
        tenantId,
        workspaceId,
        actorId: adminId,
      });
      expect(result.audienceCount).toBe(audienceCount);
      expect(result.acknowledgementCoveragePercent).toBeNull();
      expect(result.audienceCountBasis).toBe("publication_snapshot");
    }
  });

  it("does not query acknowledgement analytics for an inactive administrator", async () => {
    const mock = mockPool();
    mock.pool.connect = async () => ({
      query: async (sql, values = []) => {
        mock.calls.push({ sql, values });
        if (["BEGIN", "ROLLBACK"].includes(sql)) return { rows: [] };
        if (sql.includes("FROM control_plane.admin_users")) return { rows: [] };
        throw new Error("Unexpected query after failed administrator check.");
      },
      release: () => {},
    });
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.getAcknowledgementSummary({ noticeId, tenantId, workspaceId, actorId: adminId }),
    ).rejects.toThrow(/summary could not be retrieved/);
    expect(mock.calls.some((call) => call.sql.includes("COUNT(*)::text"))).toBe(false);
    expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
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

  it("does not acknowledge notices for users without an active workspace membership", async () => {
    const mock = mockPool({ activeMembership: false });
    const store = createPostgresNoticeBoardStore(mock.pool);
    await expect(
      store.acknowledge({ noticeId, tenantId, workspaceId, userId, now: createdAt }),
    ).resolves.toEqual({ acknowledged: false, reason: "notice_not_acknowledgeable" });
    expect(
      mock.calls.some((call) => call.sql.includes("FROM control_plane.notices")),
    ).toBe(false);
    expect(
      mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.notice_acknowledgements")),
    ).toBe(false);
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

  it("rejects object-coercive clocks before Notice Board database access", async () => {
    let coercionCalls = 0;
    const unsafeClock = {
      valueOf() {
        coercionCalls += 1;
        throw new Error("untrusted valueOf executed");
      },
      [Symbol.toPrimitive]() {
        coercionCalls += 1;
        throw new Error("untrusted primitive conversion executed");
      },
    };
    const mock = mockPool();
    const store = createPostgresNoticeBoardStore(mock.pool);

    await expect(store.getFeed({ tenantId, workspaceId, userId, now: unsafeClock })).rejects.toThrow(
      /string, numeric timestamp or Date instance/,
    );
    await expect(store.processLifecycleBatch({ now: unsafeClock })).rejects.toThrow(
      /string, numeric timestamp or Date instance/,
    );
    await expect(
      store.acknowledge({ noticeId, tenantId, workspaceId, userId, now: unsafeClock }),
    ).rejects.toThrow(/string, numeric timestamp or Date instance/);

    expect(coercionCalls).toBe(0);
    expect(mock.calls).toHaveLength(0);
  });
});
