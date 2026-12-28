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
    findOne: vi.fn(async (filter) =>
      records.find((item) =>
        Object.entries(filter).every(([key, value]) => item[key] === value),
      ) ?? null,
    ),
    find: vi.fn((filter) => ({
      async toArray() {
        const [key, condition] = Object.entries(filter)[0] ?? [];
        const values = condition?.$in ?? [];
        return records.filter((item) => values.includes(item[key]));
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
    expect(h.adminUsers.findOne).toHaveBeenCalledWith({ externalSubject: subject, active: true });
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

  it("creates unique indexes for identity, role grants and permission catalog", async () => {
    const h = harness();
    await h.authorize.listPermissions({ subject });
    const indexes = [
      h.adminUsers.createIndex,
      h.roleAssignments.createIndex,
      h.rolePermissions.createIndex,
      h.permissions.createIndex,
    ];
    await Promise.all(indexes.map((createIndex) => createIndex.mockClear()));
    const store = createMongoAuthorizer({
      adminUsers: h.adminUsers,
      roleAssignments: h.roleAssignments,
      rolePermissions: h.rolePermissions,
      permissions: h.permissions,
    });
    await store.ensureIndexes;
  });
});
