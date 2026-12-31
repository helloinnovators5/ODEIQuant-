import { describe, expect, it, vi } from "vitest";
import { createMongoWorkspaceMemberStore } from "./mongodb-workspace-members.mjs";

const ids = {
  tenant: "11111111-1111-4111-8111-111111111111",
  workspace: "22222222-2222-4222-8222-222222222222",
  user: "33333333-3333-4333-8333-333333333333",
  actor: "44444444-4444-4444-8444-444444444444",
};
function collection() {
  return {
    createIndex: vi.fn(),
    findOne: vi.fn(),
    find: vi.fn(() => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) })),
    insertOne: vi.fn(),
    updateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
  };
}
function setup() {
  const adminUsers = collection(),
    memberships = collection(),
    tenants = collection(),
    workspaces = collection();
  const session = { withTransaction: vi.fn(async (fn) => fn()), endSession: vi.fn() };
  const client = { startSession: vi.fn(() => session) };
  return {
    store: createMongoWorkspaceMemberStore({ client, adminUsers, memberships, tenants, workspaces }),
    adminUsers,
    memberships,
    tenants,
    workspaces,
    session,
  };
}
describe("Mongo workspace member store", () => {
  it("requires transaction-capable MongoDB collections", () => {
    expect(() => createMongoWorkspaceMemberStore({})).toThrow(/MongoDB transactions/);
  });
  it("lists safe summaries for persisted active identities", async () => {
    const { store, memberships, adminUsers } = setup();
    memberships.find.mockReturnValue({
      sort: () => ({
        limit: () => ({
          toArray: async () => [
            {
              id: "55555555-5555-4555-8555-555555555555",
              adminUserId: ids.user,
              roleKey: "workspace_member",
              state: "active",
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
        }),
      }),
    });
    adminUsers.findOne.mockResolvedValue({
      id: ids.user,
      active: true,
      email: "member@example.test",
      displayName: "Member",
      externalSubject: "never-return-this",
    });
    const rows = await store.list({ tenantId: ids.tenant, workspaceId: ids.workspace });
    expect(rows[0]).toMatchObject({
      email: "member@example.test",
      role: "workspace_member",
      state: "active",
    });
    expect(rows[0]).not.toHaveProperty("externalSubject");
  });
  it("assigns an existing active identity transactionally", async () => {
    const { store, memberships, tenants, workspaces, adminUsers, session } = setup();
    tenants.findOne.mockResolvedValue({ id: ids.tenant, state: "active" });
    workspaces.findOne.mockResolvedValue({ id: ids.workspace, tenantId: ids.tenant, state: "active" });
    adminUsers.findOne.mockResolvedValue({ id: ids.user, active: true });
    memberships.findOne.mockResolvedValue(null);
    const result = await store.assign({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      adminUserId: ids.user,
      actorId: ids.actor,
      role: "workspace_viewer",
    });
    expect(session.withTransaction).toHaveBeenCalledOnce();
    expect(memberships.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({ adminUserId: ids.user, roleKey: "workspace_viewer", state: "active" }),
      { session },
    );
    expect(result).toMatchObject({ role: "workspace_viewer", state: "active" });
    expect(session.endSession).toHaveBeenCalledOnce();
  });
  it("does not reactivate through the state endpoint", async () => {
    const { store } = setup();
    await expect(
      store.setState({
        tenantId: ids.tenant,
        workspaceId: ids.workspace,
        membershipId: ids.user,
        actorId: ids.actor,
        state: "active",
      }),
    ).rejects.toThrow(/governed assignment/);
  });
  it("rejects privileged role escalation", async () => {
    const { store } = setup();
    await expect(
      store.assign({
        tenantId: ids.tenant,
        workspaceId: ids.workspace,
        adminUserId: ids.user,
        actorId: ids.actor,
        role: "tenant_owner",
      }),
    ).rejects.toThrow(/assignment is invalid/);
  });
});
