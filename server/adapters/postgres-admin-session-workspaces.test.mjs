import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createPostgresAdminSessionWorkspaceService } from "./postgres-admin-session-workspaces.mjs";

const sessionId = Buffer.alloc(32, 7).toString("base64url");
const actorId = "11111111-1111-4111-8111-111111111111";
const workspaceId = "22222222-2222-4222-8222-222222222222";
const membership = {
  tenant_id: "33333333-3333-4333-8333-333333333333",
  workspace_id: workspaceId,
  membership_id: "44444444-4444-4444-8444-444444444444",
  role_key: "workspace_admin",
  tenant_name: "Example Tenant",
  workspace_name: "Research Workspace",
};

function createPool({
  sessionRows = [{ id: "55555555-5555-4555-8555-555555555555", selected_workspace_role: null }],
  membershipRows = [membership],
  failAudit = false,
} = {}) {
  const calls = [];
  let released = false;
  const client = {
    query: vi.fn(async (sql, values) => {
      calls.push({ sql, values });
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("FROM control_plane.admin_sessions AS session")) return { rows: sessionRows };
      if (sql.includes("FROM control_plane.tenant_workspace_memberships AS membership"))
        return { rows: membershipRows };
      if (sql.includes("UPDATE control_plane.admin_sessions"))
        return { rows: [{ selected_workspace_id: workspaceId }] };
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        if (failAudit) throw new Error("private audit database detail");
        return { rows: [{ id: "66666666-6666-4666-8666-666666666666", occurred_at: new Date() }] };
      }
      throw new Error(`Unexpected SQL in test: ${sql}`);
    }),
    release() {
      released = true;
    },
  };
  return {
    pool: { connect: vi.fn(async () => client) },
    calls,
    client,
    wasReleased: () => released,
  };
}

describe("PostgreSQL session-bound workspace selection", () => {
  it("lists only active workspaces for the authenticated administrator and bounds the result", async () => {
    const mock = createPool();
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    const result = await service.listWorkspaces({ sessionId, actorId });

    expect(result).toEqual({
      items: [
        {
          tenantId: membership.tenant_id,
          tenantName: "Example Tenant",
          workspaceId,
          workspaceName: "Research Workspace",
          membershipId: membership.membership_id,
          role: "workspace_admin",
        },
      ],
      hasMore: false,
      nextCursor: null,
      selectedWorkspaceRole: null,
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result.items)).toBe(true);
    expect(mock.calls[0].sql).toBe("BEGIN");
    const sessionCall = mock.calls.find((call) =>
      call.sql.includes("FROM control_plane.admin_sessions AS session"),
    );
    expect(sessionCall.values).toEqual([createHash("sha256").update(sessionId).digest("hex"), actorId]);
    const membershipsCall = mock.calls.find((call) =>
      call.sql.includes("FROM control_plane.tenant_workspace_memberships AS membership"),
    );
    expect(membershipsCall.values).toEqual([actorId, null]);
    expect(membershipsCall.sql).toContain("membership.state = 'active'");
    expect(membershipsCall.sql).toContain("tenant.state = 'active'");
    expect(membershipsCall.sql).toContain("workspace.state = 'active'");
    expect(membershipsCall.sql).toContain("LIMIT 101");
    expect(membershipsCall.sql).toContain("workspace.id > $2::uuid");
    expect(membershipsCall.sql).toContain("ORDER BY workspace.id");
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("returns the active role for the currently selected workspace even when it is outside the first page", async () => {
    const mock = createPool({
      sessionRows: [
        { id: "55555555-5555-4555-8555-555555555555", selected_workspace_role: "workspace_viewer" },
      ],
      membershipRows: [],
    });
    const result = await createPostgresAdminSessionWorkspaceService(mock.pool).listWorkspaces({
      sessionId,
      actorId,
    });
    expect(result.selectedWorkspaceRole).toBe("workspace_viewer");
  });

  it("returns a stable next cursor when another workspace page exists", async () => {
    const rows = Array.from({ length: 101 }, (_, index) => ({
      ...membership,
      workspace_id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      membership_id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
    }));
    const mock = createPool({ membershipRows: rows });
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    const result = await service.listWorkspaces({ sessionId, actorId });

    expect(result.items).toHaveLength(100);
    expect(result.hasMore).toBe(true);
    expect(result.nextCursor).toBe(result.items[99].workspaceId);
  });

  it("uses a validated cursor to fetch the following workspace page", async () => {
    const cursor = "00000000-0000-4000-8000-000000000010";
    const mock = createPool();
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    await service.listWorkspaces({ sessionId, actorId, cursor });

    const membershipsCall = mock.calls.find((call) =>
      call.sql.includes("FROM control_plane.tenant_workspace_memberships AS membership"),
    );
    expect(membershipsCall.values).toEqual([actorId, cursor]);
  });
  it("does not disclose workspace memberships when the session or membership records are invalid", async () => {
    const expired = createPool({ sessionRows: [] });
    await expect(
      createPostgresAdminSessionWorkspaceService(expired.pool).listWorkspaces({ sessionId, actorId }),
    ).rejects.toThrow("Administrative workspace discovery failed.");
    expect(expired.calls.at(-1).sql).toBe("ROLLBACK");

    const malformed = createPool({ membershipRows: [{ ...membership, workspace_name: "" }] });
    await expect(
      createPostgresAdminSessionWorkspaceService(malformed.pool).listWorkspaces({ sessionId, actorId }),
    ).rejects.toThrow("Administrative workspace discovery failed.");
    expect(malformed.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("selects only an active membership in the authenticated administrator's live session and audits atomically", async () => {
    const mock = createPool();
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    const result = await service.selectWorkspace({ sessionId, actorId, workspaceId });

    expect(result).toEqual({
      tenantId: membership.tenant_id,
      workspaceId,
      membershipId: membership.membership_id,
      role: "workspace_admin",
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(mock.calls[0].sql).toBe("BEGIN");
    const sessionCall = mock.calls.find((call) =>
      call.sql.includes("FROM control_plane.admin_sessions AS session"),
    );
    expect(sessionCall.values).toEqual([createHash("sha256").update(sessionId).digest("hex"), actorId]);
    expect(sessionCall.sql).toContain("session.revoked_at IS NULL");
    expect(sessionCall.sql).toContain("session.expires_at > clock_timestamp()");
    expect(sessionCall.sql).toContain("FOR UPDATE OF session, admin");
    const membershipCall = mock.calls.find((call) =>
      call.sql.includes("FROM control_plane.tenant_workspace_memberships AS membership"),
    );
    expect(membershipCall.values).toEqual([actorId, workspaceId]);
    expect(membershipCall.sql).toContain("membership.state = 'active'");
    expect(membershipCall.sql).toContain("tenant.state = 'active'");
    expect(membershipCall.sql).toContain("workspace.state = 'active'");
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("rejects malformed credentials and identifiers before opening a connection", async () => {
    const mock = createPool();
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    await expect(service.selectWorkspace({ sessionId: "bad", actorId, workspaceId })).rejects.toThrow();
    await expect(service.selectWorkspace({ sessionId, actorId: "bad", workspaceId })).rejects.toThrow();
    await expect(service.selectWorkspace({ sessionId, actorId, workspaceId: "bad" })).rejects.toThrow();
    await expect(service.listWorkspaces({ sessionId, actorId, cursor: "bad" })).rejects.toThrow();
    expect(mock.pool.connect).not.toHaveBeenCalled();
  });

  it("fails closed when the session is expired, revoked, inactive or belongs to another administrator", async () => {
    const mock = createPool({ sessionRows: [] });
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    await expect(service.selectWorkspace({ sessionId, actorId, workspaceId })).rejects.toThrow(
      "Administrative workspace selection failed.",
    );
    expect(mock.calls.some((call) => call.sql.includes("tenant_workspace_memberships"))).toBe(false);
    expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
    expect(mock.wasReleased()).toBe(true);
  });

  it("rejects missing or ambiguous active membership without persisting selection", async () => {
    for (const rows of [
      [],
      [membership, { ...membership, membership_id: "77777777-7777-4777-8777-777777777777" }],
    ]) {
      const mock = createPool({ membershipRows: rows });
      const service = createPostgresAdminSessionWorkspaceService(mock.pool);
      await expect(service.selectWorkspace({ sessionId, actorId, workspaceId })).rejects.toThrow(
        "Administrative workspace selection failed.",
      );
      expect(mock.calls.some((call) => call.sql.includes("UPDATE control_plane.admin_sessions"))).toBe(false);
      expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
    }
  });

  it("rolls back selection when immutable audit persistence fails", async () => {
    const mock = createPool({ failAudit: true });
    const service = createPostgresAdminSessionWorkspaceService(mock.pool);
    await expect(service.selectWorkspace({ sessionId, actorId, workspaceId })).rejects.toThrow(
      "Administrative workspace selection failed.",
    );
    expect(mock.calls.some((call) => call.sql.includes("UPDATE control_plane.admin_sessions"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
    expect(mock.wasReleased()).toBe(true);
  });

  it("requires a PostgreSQL connection pool", () => {
    expect(() => createPostgresAdminSessionWorkspaceService(null)).toThrow(/connect\(\)/);
  });
});
