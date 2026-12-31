import { describe, expect, it, vi } from "vitest";
import { createMongoAdminSessionWorkspaceService } from "./mongodb-admin-session-workspaces.mjs";
import { createHash } from "node:crypto";

const ids = {
  user: "33333333-3333-4333-8333-333333333333",
  tenant: "11111111-1111-4111-8111-111111111111",
  workspace: "22222222-2222-4222-8222-222222222222",
  membership: "55555555-5555-4555-8555-555555555555",
};
const sessionId = Buffer.alloc(32, 7).toString("base64url");
const hash = createHash("sha256").update(sessionId).digest("hex");

function setup() {
  const current = {
    id: "66666666-6666-4666-8666-666666666666",
    adminUserId: ids.user,
    issuer: "https://identity.example.test",
    subject: "oidc-subject",
    sessionIdHash: hash,
    selectedWorkspaceId: null,
    revokedAt: null,
    expiresAt: new Date("2027-01-01T00:00:00.000Z"),
    idleExpiresAt: new Date("2026-12-31T00:00:00.000Z"),
  };
  const sessions = {
    findOne: vi.fn(async () => current),
    updateOne: vi.fn(async (_filter, update) => {
      Object.assign(current, update.$set);
      return { modifiedCount: 1 };
    }),
  };
  const adminUsers = {
    findOne: vi.fn(async () => ({
      id: ids.user,
      externalIssuer: "https://identity.example.test",
      externalSubject: "oidc-subject",
      active: true,
    })),
  };
  const memberships = {
    find: vi.fn(() => ({
      sort: () => ({
        limit: () => ({
          toArray: async () => [
            {
              id: ids.membership,
              tenantId: ids.tenant,
              workspaceId: ids.workspace,
              adminUserId: ids.user,
              roleKey: "workspace_admin",
              state: "active",
            },
          ],
        }),
      }),
    })),
    findOne: vi.fn(async () => ({
      id: ids.membership,
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      adminUserId: ids.user,
      roleKey: "workspace_admin",
      state: "active",
    })),
  };
  const tenants = {
    findOne: vi.fn(async () => ({ id: ids.tenant, state: "active", displayName: "Tenant" })),
  };
  const workspaces = {
    findOne: vi.fn(async () => ({
      id: ids.workspace,
      tenantId: ids.tenant,
      state: "active",
      displayName: "Workspace",
    })),
  };
  const transaction = { withTransaction: vi.fn(async (callback) => callback()), endSession: vi.fn() };
  const client = { startSession: vi.fn(() => transaction) };
  const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
  const service = createMongoAdminSessionWorkspaceService({
    client,
    sessions,
    adminUsers,
    memberships,
    tenants,
    workspaces,
    auditWriter,
    now: () => Date.parse("2026-12-30T12:00:00.000Z"),
  });
  return { service, current, sessions, transaction, auditWriter };
}

describe("MongoDB session workspace selection", () => {
  it("lists active memberships and reports the persisted selected role", async () => {
    const { service } = setup();
    const result = await service.listWorkspaces({ sessionId, actorId: ids.user });
    expect(result.items[0]).toMatchObject({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      role: "workspace_admin",
    });
    expect(result.selectedWorkspaceRole).toBeNull();
  });

  it("selects only an active membership and audits the choice in the same transaction", async () => {
    const { service, current, transaction, auditWriter } = setup();
    const result = await service.selectWorkspace({
      sessionId,
      actorId: ids.user,
      workspaceId: ids.workspace,
    });
    expect(result).toMatchObject({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      role: "workspace_admin",
    });
    expect(current.selectedWorkspaceId).toBe(ids.workspace);
    expect(transaction.withTransaction).toHaveBeenCalledOnce();
    expect(auditWriter.appendInTransaction).toHaveBeenCalledOnce();
  });

  it("rejects invalid session tokens before querying MongoDB", async () => {
    const { service, sessions } = setup();
    await expect(service.listWorkspaces({ sessionId: "bad", actorId: ids.user })).rejects.toThrow(
      /identifier is invalid/,
    );
    expect(sessions.findOne).not.toHaveBeenCalled();
  });
});
