import { describe, expect, it } from "vitest";
import { createPostgresTenantWorkspaceResolver } from "./postgres-tenant-workspaces.mjs";

const principal = { subject: "oidc|verified-subject" };
const workspaceId = "00000000-0000-4000-8000-000000000101";
const row = {
  admin_user_id: "00000000-0000-4000-8000-000000000041",
  tenant_id: "00000000-0000-4000-8000-000000000100",
  workspace_id: workspaceId,
  membership_id: "00000000-0000-4000-8000-000000000102",
  role_key: "workspace_admin",
};

describe("PostgreSQL tenant/workspace membership resolver", () => {
  it("derives tenant identity from active server-side membership and workspace records", async () => {
    let captured;
    let released = false;
    const resolve = createPostgresTenantWorkspaceResolver({
      connect: async () => ({
        query: async (sql, values) => {
          captured = { sql, values };
          return { rows: [row] };
        },
        release() {
          released = true;
        },
      }),
    });
    const result = await resolve(principal, workspaceId);
    expect(result).toEqual({
      adminUserId: row.admin_user_id,
      tenantId: row.tenant_id,
      workspaceId,
      membershipId: row.membership_id,
      role: "workspace_admin",
    });
    expect(Object.isFrozen(result)).toBe(true);
    expect(captured.values).toEqual([principal.subject, workspaceId]);
    expect(captured.sql).toContain("membership.state = 'active'");
    expect(captured.sql).toContain("tenant.state = 'active'");
    expect(captured.sql).toContain("workspace.state = 'active'");
    expect(captured.sql).toContain("admin.active = TRUE");
    expect(released).toBe(true);
  });

  it("fails closed for absent, malformed or control-character principals and invalid workspace selectors", async () => {
    let connections = 0;
    const resolve = createPostgresTenantWorkspaceResolver({
      connect: async () => {
        connections += 1;
        return { query: async () => ({ rows: [row] }), release() {} };
      },
    });
    expect(await resolve(null, workspaceId)).toBeNull();
    expect(await resolve({ subject: "bad\nsubject" }, workspaceId)).toBeNull();
    expect(await resolve({ subject: "subject" }, "not-a-uuid")).toBeNull();
    expect(connections).toBe(0);
  });

  it("fails closed when membership is missing or ambiguous", async () => {
    for (const rows of [[], [row, { ...row, membership_id: "00000000-0000-4000-8000-000000000103" }]]) {
      const resolve = createPostgresTenantWorkspaceResolver({
        connect: async () => ({ query: async () => ({ rows }), release() {} }),
      });
      expect(await resolve(principal, workspaceId)).toBeNull();
    }
  });

  it("fails closed when the database returns an invalid administrator identity or role", async () => {
    for (const invalidRow of [
      { ...row, admin_user_id: "not-a-uuid" },
      { ...row, role_key: "superuser" },
    ]) {
      const resolve = createPostgresTenantWorkspaceResolver({
        connect: async () => ({ query: async () => ({ rows: [invalidRow] }), release() {} }),
      });
      expect(await resolve(principal, workspaceId)).toBeNull();
    }
  });

  it("sanitizes database errors and releases the connection", async () => {
    let released = false;
    const resolve = createPostgresTenantWorkspaceResolver({
      connect: async () => ({
        query: async () => {
          throw new Error("private database credentials");
        },
        release() {
          released = true;
        },
      }),
    });
    await expect(resolve(principal, workspaceId)).rejects.toThrow(
      "Tenant/workspace membership lookup failed.",
    );
    expect(released).toBe(true);
  });

  it("requires a pool-like connection interface", () => {
    expect(() => createPostgresTenantWorkspaceResolver(null)).toThrow("connect()");
  });
});
