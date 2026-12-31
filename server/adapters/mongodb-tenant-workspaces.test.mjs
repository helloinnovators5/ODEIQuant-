import { describe, expect, it, vi } from "vitest";
import { createMongoTenantWorkspaceResolver } from "./mongodb-tenant-workspaces.mjs";

const adminId = "11111111-1111-4111-8111-111111111111";
const tenantId = "22222222-2222-4222-8222-222222222222";
const workspaceId = "33333333-3333-4333-8333-333333333333";
const membershipId = "44444444-4444-4444-8444-444444444444";
const subject = "trusted-oidc-subject";
const issuer = "https://identity.example.test";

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

function harness({
  active = true,
  tenantState = "active",
  workspaceState = "active",
  memberships,
  adminRecords,
  tenantRecords,
  workspaceRecords,
} = {}) {
  const adminUsers = collection(
    adminRecords ?? [{ id: adminId, externalIssuer: issuer, externalSubject: subject, active }],
  );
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
  const tenants = collection(tenantRecords ?? [{ id: tenantId, state: tenantState }]);
  const workspaces = collection(workspaceRecords ?? [{ id: workspaceId, tenantId, state: workspaceState }]);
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
    await expect(h.resolver({ subject, issuer }, workspaceId)).resolves.toEqual({
      adminUserId: adminId,
      tenantId,
      workspaceId,
      membershipId,
      role: "workspace_admin",
    });
    expect(h.adminUsers.findOne).toHaveBeenCalledWith(
      { externalIssuer: issuer, externalSubject: subject, active: true },
      undefined,
    );
  });

  it("rejects inactive users, tenants, workspaces and missing memberships", async () => {
    await expect(harness({ active: false }).resolver({ subject, issuer }, workspaceId)).resolves.toBeNull();
    await expect(
      harness({ tenantState: "suspended" }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    await expect(
      harness({ workspaceState: "archived" }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    await expect(harness({ memberships: [] }).resolver({ subject, issuer }, workspaceId)).resolves.toBeNull();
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
    await expect(
      harness({ memberships: duplicate }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    await expect(
      harness({
        memberships: [
          { id: membershipId, adminUserId: adminId, tenantId, workspaceId, roleKey: "root", state: "active" },
        ],
      }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
  });

  it("rejects malformed selectors and untrusted principal IDs before database access", async () => {
    const h = harness();
    await expect(h.resolver({ id: adminId }, workspaceId)).resolves.toBeNull();
    await expect(h.resolver({ subject, issuer }, "not-a-uuid")).resolves.toBeNull();
    expect(h.adminUsers.findOne).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed persisted identity and membership records without invoking getters", async () => {
    const getter = vi.fn(() => adminId);
    const unsafeAdmin = { externalIssuer: issuer, externalSubject: subject, active: true };
    Object.defineProperty(unsafeAdmin, "id", { enumerable: true, get: getter });
    await expect(
      harness({ adminRecords: [unsafeAdmin] }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    expect(getter).not.toHaveBeenCalled();

    const unsafeMembership = {
      id: membershipId,
      adminUserId: adminId,
      tenantId,
      workspaceId,
      roleKey: "workspace_admin",
      state: "active",
    };
    Object.defineProperty(unsafeMembership, "tenantId", { enumerable: true, get: getter });
    await expect(
      harness({ memberships: [unsafeMembership] }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    expect(getter).not.toHaveBeenCalled();

    const unsafeTenant = Object.assign(Object.create({ id: tenantId }), { state: "active" });
    await expect(
      harness({ tenantRecords: [unsafeTenant] }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    expect(getter).not.toHaveBeenCalled();

    const unsafeWorkspace = Object.assign(Object.create({ id: workspaceId }), { tenantId, state: "active" });
    await expect(
      harness({ workspaceRecords: [unsafeWorkspace] }).resolver({ subject, issuer }, workspaceId),
    ).resolves.toBeNull();
    expect(getter).not.toHaveBeenCalled();
  });

  it("uses the caller transaction session for every membership graph read", async () => {
    const h = harness();
    const session = {};
    await expect(h.resolver({ subject, issuer }, workspaceId, { session })).resolves.toMatchObject({
      adminUserId: adminId,
      tenantId,
      workspaceId,
    });
    expect(h.adminUsers.findOne).toHaveBeenCalledWith(
      { externalIssuer: issuer, externalSubject: subject, active: true },
      { session },
    );
    expect(h.memberships.find).toHaveBeenCalledWith(
      { adminUserId: adminId, workspaceId, state: "active" },
      { session },
    );
    expect(h.tenants.findOne).toHaveBeenCalledWith({ id: tenantId, state: "active" }, { session });
    expect(h.workspaces.findOne).toHaveBeenCalledWith(
      { id: workspaceId, tenantId, state: "active" },
      { session },
    );
  });

  it("creates uniqueness and lookup indexes for the membership graph", async () => {
    const h = harness();
    await h.resolver.ensureIndexes();
    expect(h.memberships.createIndex).toHaveBeenCalledTimes(2);
    expect(h.tenants.createIndex).toHaveBeenCalledOnce();
    expect(h.workspaces.createIndex).toHaveBeenCalledOnce();
  });
});
