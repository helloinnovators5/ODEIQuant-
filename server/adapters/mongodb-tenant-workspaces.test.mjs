import { describe, expect, it, vi } from "vitest";
import { createMongoTenantWorkspaceResolver } from "./mongodb-tenant-workspaces.mjs";

const adminId = "11111111-1111-4111-8111-111111111111";
const tenantId = "22222222-2222-4222-8222-222222222222";
const workspaceId = "33333333-3333-4333-8333-333333333333";
const membershipId = "44444444-4444-4444-8444-444444444444";
const subject = "trusted-oidc-subject";

function collection(records = []) {
  return {
    createIndex: vi.fn(async () => "ok"),
    findOne: vi.fn(
      async (filter) =>
        records.find((item) => Object.entries(filter).every(([key, value]) => item[key] === value)) ?? null,
    ),
    find: vi.fn((filter) => ({
      limit(count) {
        this.count = count;
        return this;
      },
      async toArray() {
        return records
          .filter((item) => Object.entries(filter).every(([key, value]) => item[key] === value))
          .slice(0, this.count);
      },
    })),
  };
}

function harness({ active = true, tenantState = "active", workspaceState = "active", memberships } = {}) {
  const adminUsers = collection([{ id: adminId, externalSubject: subject, active }]);
  const membershipCollection = collection(
    memberships ?? [
      {
        id: membershipId,
        adminUserId: adminId,
        tenantId,
        workspaceId,
        roleKey: "workspace_admin",
        state: "active",
      },
    ],
  );
  const tenants = collection([{ id: tenantId, state: tenantState }]);
  const workspaces = collection([{ id: workspaceId, tenantId, state: workspaceState }]);
  const resolver = createMongoTenantWorkspaceResolver({
    adminUsers,
    memberships: membershipCollection,
    tenants,
    workspaces,
  });
  return { resolver, adminUsers, memberships: membershipCollection, tenants, workspaces };
}

describe("MongoDB-native tenant/workspace resolver", () => {
  it("derives tenant, workspace and role from active membership records", async () => {
    const h = harness();
    await expect(h.resolver({ subject }, workspaceId)).resolves.toEqual({
      adminUserId: adminId,
      tenantId,
      workspaceId,
      membershipId,
      role: "workspace_admin",
    });
    expect(h.adminUsers.findOne).toHaveBeenCalledWith({ externalSubject: subject, active: true });
  });

  it("rejects inactive users, tenants, workspaces and missing memberships", async () => {
    await expect(harness({ active: false }).resolver({ subject }, workspaceId)).resolves.toBeNull();
    await expect(
      harness({ tenantState: "suspended" }).resolver({ subject }, workspaceId),
    ).resolves.toBeNull();
    await expect(
      harness({ workspaceState: "archived" }).resolver({ subject }, workspaceId),
    ).resolves.toBeNull();
    await expect(harness({ memberships: [] }).resolver({ subject }, workspaceId)).resolves.toBeNull();
  });

  it("fails closed when membership lookup is ambiguous or has an invalid role", async () => {
    const duplicate = [
      {
        id: membershipId,
        adminUserId: adminId,
        tenantId,
        workspaceId,
        roleKey: "workspace_admin",
        state: "active",
      },
      {
        id: "55555555-5555-4555-8555-555555555555",
        adminUserId: adminId,
        tenantId,
        workspaceId,
        roleKey: "workspace_admin",
        state: "active",
      },
    ];
    await expect(harness({ memberships: duplicate }).resolver({ subject }, workspaceId)).resolves.toBeNull();
    await expect(
      harness({
        memberships: [
          { id: membershipId, adminUserId: adminId, tenantId, workspaceId, roleKey: "root", state: "active" },
        ],
      }).resolver({ subject }, workspaceId),
    ).resolves.toBeNull();
  });

  it("rejects malformed selectors and untrusted principal IDs before database access", async () => {
    const h = harness();
    await expect(h.resolver({ id: adminId }, workspaceId)).resolves.toBeNull();
    await expect(h.resolver({ subject }, "not-a-uuid")).resolves.toBeNull();
    expect(h.adminUsers.findOne).not.toHaveBeenCalled();
  });

  it("creates uniqueness and lookup indexes for the membership graph", async () => {
    const h = harness();
    await h.resolver.ensureIndexes();
    expect(h.memberships.createIndex).toHaveBeenCalledTimes(2);
    expect(h.tenants.createIndex).toHaveBeenCalledOnce();
    expect(h.workspaces.createIndex).toHaveBeenCalledOnce();
  });
});
