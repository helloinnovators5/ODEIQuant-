const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PERMISSION_KEY = /^[a-z][a-z0-9:_-]{1,127}$/;

function subjectOf(principal) {
  const subject = principal?.subject;
  if (
    typeof subject !== "string" ||
    subject.length < 1 ||
    subject.length > 255 ||
    /[\u0000-\u001f\u007f]/.test(subject)
  ) {
    return null;
  }
  return subject;
}

function readBoundedRows(rows, label, maximum) {
  if (!Array.isArray(rows) || rows.length > maximum) {
    throw new TypeError(`MongoDB ${label} result is invalid.`);
  }
  return rows;
}

/**
 * MongoDB-native RBAC resolver equivalent to the transitional PostgreSQL
 * authorizer. It derives permissions only from a verified external subject
 * and active persisted role assignments; browser-supplied IDs are ignored.
 */
export function createMongoAuthorizer({ adminUsers, roleAssignments, rolePermissions, permissions } = {}) {
  const collections = [adminUsers, roleAssignments, rolePermissions, permissions];
  if (
    collections.some(
      (collection) =>
        !collection ||
        typeof collection.createIndex !== "function" ||
        typeof collection.findOne !== "function" ||
        typeof collection.find !== "function",
    )
  ) {
    throw new TypeError(
      "MongoDB RBAC requires admin, assignment, role-permission and permission collections.",
    );
  }

  async function ensureIndexes() {
    await Promise.all([
      adminUsers.createIndex({ externalSubject: 1 }, { unique: true, name: "uq_admin_external_subject" }),
      roleAssignments.createIndex(
        { userId: 1, roleId: 1 },
        { unique: true, name: "uq_user_role_assignment" },
      ),
      rolePermissions.createIndex(
        { roleId: 1, permissionId: 1 },
        { unique: true, name: "uq_role_permission" },
      ),
      permissions.createIndex({ permissionKey: 1 }, { unique: true, name: "uq_permission_key" }),
    ]);
  }

  async function resolvePermissionKeys(subject) {
    const admin = await adminUsers.findOne({ externalSubject: subject, active: true });
    if (!admin || typeof admin.id !== "string" || !UUID.test(admin.id)) return [];
    const assignments = readBoundedRows(
      await roleAssignments.find({ userId: admin.id }).limit(257).toArray(),
      "role assignment",
      256,
    );
    const roleIds = [...new Set(assignments.map((item) => item?.roleId))];
    if (roleIds.some((id) => typeof id !== "string" || !UUID.test(id))) {
      throw new TypeError("MongoDB role assignment contains an invalid role ID.");
    }
    if (roleIds.length === 0) return [];
    const grants = readBoundedRows(
      await rolePermissions
        .find({ roleId: { $in: roleIds } })
        .limit(2_049)
        .toArray(),
      "role permission",
      2_048,
    );
    const permissionIds = [...new Set(grants.map((item) => item?.permissionId))];
    if (permissionIds.some((id) => typeof id !== "string" || !UUID.test(id))) {
      throw new TypeError("MongoDB role permission contains an invalid permission ID.");
    }
    if (permissionIds.length === 0) return [];
    const catalog = readBoundedRows(
      await permissions
        .find({ id: { $in: permissionIds } })
        .limit(2_049)
        .toArray(),
      "permission catalog",
      2_048,
    );
    const keys = catalog.map((item) => item?.permissionKey);
    if (keys.some((key) => typeof key !== "string" || !PERMISSION_KEY.test(key))) {
      throw new TypeError("MongoDB permission catalog contains an invalid permission key.");
    }
    return [...new Set(keys)].sort();
  }

  const authorize = async function authorize(principal, permissionKey) {
    const subject = subjectOf(principal);
    if (!subject || typeof permissionKey !== "string" || !PERMISSION_KEY.test(permissionKey)) {
      return false;
    }
    try {
      return (await resolvePermissionKeys(subject)).includes(permissionKey);
    } catch {
      throw new Error("Administrative permission lookup failed.");
    }
  };

  authorize.listPermissions = async function listPermissions(principal) {
    const subject = subjectOf(principal);
    if (!subject) return Object.freeze([]);
    try {
      return Object.freeze(await resolvePermissionKeys(subject));
    } catch {
      throw new Error("Administrative permission lookup failed.");
    }
  };

  authorize.ensureIndexes = ensureIndexes;
  return authorize;
}
