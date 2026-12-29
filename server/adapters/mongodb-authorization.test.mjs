import { describe, expect, it, vi } from "vitest";
import { createMongoAuthorizer } from "./mongodb-authorization.mjs";

const adminId = "11111111-1111-4111-8111-111111111111";
const roleId = "22222222-2222-4222-8222-222222222222";
const permissionId = "33333333-3333-4333-8333-333333333333";
const subject = "trusted-oidc-subject";

function collection(records = []) {
  return {
    records,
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
        const [key, condition] = Object.entries(filter)[0] ?? [];
        return records
          .filter((item) =>
            condition && typeof condition === "object" && "$in" in condition
              ? condition.$in.includes(item[key])
              : item[key] === condition,
          )
          .slice(0, this.count);
      },
    })),
  };
}

function harness({ active = true } = {}) {
  const adminUsers = collection([{ id: adminId, externalSubject: subject, active }]);
  const roleAssignments = collection([{ userId: adminId, roleId }]);
  const rolePermissions = collection([{ roleId, permissionId }]);
  const permissions = collection([{ id: permissionId, permissionKey: "admin:notice:manage" }]);
  const authorize = createMongoAuthorizer({ adminUsers, roleAssignments, rolePermissions, permissions });
  return { authorize, adminUsers, roleAssignments, rolePermissions, permissions };
}

describe("MongoDB-native RBAC authorizer", () => {
  it("resolves permissions from the trusted external subject and active role grants", async () => {
    const h = harness();
    await expect(h.authorize({ subject }, "admin:notice:manage")).resolves.toBe(true);
    await expect(h.authorize.listPermissions({ subject })).resolves.toEqual(["admin:notice:manage"]);
    expect(h.adminUsers.findOne).toHaveBeenCalledWith({ externalSubject: subject, active: true }, undefined);
  });

  it("denies inactive administrators and unknown permissions", async () => {
    const h = harness({ active: false });
    await expect(h.authorize({ subject }, "admin:notice:manage")).resolves.toBe(false);
    await expect(h.authorize({ subject }, "admin:system:root")).resolves.toBe(false);
  });

  it("rejects malformed or browser-selected subjects without database access", async () => {
    const h = harness();
    await expect(h.authorize({ subject: "bad\nsubject" }, "admin:notice:manage")).resolves.toBe(false);
    await expect(h.authorize({ id: adminId }, "admin:notice:manage")).resolves.toBe(false);
    expect(h.adminUsers.findOne).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed administrator, role and permission records without invoking getters", async () => {
    const adminHarness = harness();
    const admin = adminHarness.adminUsers.records[0];
    const adminGetter = vi.fn(() => adminId);
    Object.defineProperty(admin, "id", { enumerable: true, get: adminGetter });
    await expect(adminHarness.authorize({ subject }, "admin:notice:manage")).rejects.toThrow(
      /Administrative permission lookup failed/,
    );
    expect(adminGetter).not.toHaveBeenCalled();

    const roleHarness = harness();
    const assignment = roleHarness.roleAssignments.records[0];
    const roleGetter = vi.fn(() => roleId);
    Object.defineProperty(assignment, "roleId", { enumerable: true, get: roleGetter });
    await expect(roleHarness.authorize({ subject }, "admin:notice:manage")).rejects.toThrow(
      /Administrative permission lookup failed/,
    );
    expect(roleGetter).not.toHaveBeenCalled();

    const permissionHarness = harness();
    const permission = permissionHarness.permissions.records[0];
    const permissionGetter = vi.fn(() => "admin:notice:manage");
    Object.defineProperty(permission, "permissionKey", {
      enumerable: true,
      get: permissionGetter,
    });
    await expect(permissionHarness.authorize({ subject }, "admin:notice:manage")).rejects.toThrow(
      /Administrative permission lookup failed/,
    );
    expect(permissionGetter).not.toHaveBeenCalled();
  });

  it("rejects role grants that reference an unassigned role and mismatched assignment owners", async () => {
    const wrongOwner = harness();
    wrongOwner.roleAssignments.records[0].userId = "44444444-4444-4444-8444-444444444444";
    wrongOwner.roleAssignments.find = vi.fn(() => ({
      limit() {
        return this;
      },
      toArray: async () => wrongOwner.roleAssignments.records,
    }));
    await expect(wrongOwner.authorize({ subject }, "admin:notice:manage")).rejects.toThrow(
      /Administrative permission lookup failed/,
    );

    const wrongRole = harness();
    wrongRole.rolePermissions.records[0].roleId = "44444444-4444-4444-8444-444444444444";
    wrongRole.rolePermissions.find = vi.fn(() => ({
      limit() {
        return this;
      },
      toArray: async () => wrongRole.rolePermissions.records,
    }));
    await expect(wrongRole.authorize({ subject }, "admin:notice:manage")).rejects.toThrow(
      /Administrative permission lookup failed/,
    );
  });

  it("uses the caller transaction session for every RBAC read", async () => {
    const h = harness();
    const session = {};
    await expect(h.authorize({ subject }, "admin:notice:manage", { session })).resolves.toBe(true);
    expect(h.adminUsers.findOne).toHaveBeenCalledWith(
      { externalSubject: subject, active: true },
      { session },
    );
    expect(h.roleAssignments.find).toHaveBeenCalledWith({ userId: adminId }, { session });
    expect(h.rolePermissions.find).toHaveBeenCalledWith({ roleId: { $in: [roleId] } }, { session });
    expect(h.permissions.find).toHaveBeenCalledWith({ id: { $in: [permissionId] } }, { session });
  });

  it("creates unique indexes for identity, role grants and permission catalog", async () => {
    const h = harness();
    await h.authorize.ensureIndexes();
    expect(h.adminUsers.createIndex).toHaveBeenCalledWith(
      { externalSubject: 1 },
      { unique: true, name: "uq_admin_external_subject" },
    );
    expect(h.roleAssignments.createIndex).toHaveBeenCalledOnce();
    expect(h.rolePermissions.createIndex).toHaveBeenCalledOnce();
    expect(h.permissions.createIndex).toHaveBeenCalledOnce();
  });
});
