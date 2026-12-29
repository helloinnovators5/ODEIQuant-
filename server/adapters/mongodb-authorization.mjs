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

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`MongoDB ${label} document is invalid.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      !allowedKeys.has(key) ||
      !descriptor.enumerable ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError(`MongoDB ${label} document contains unsupported or accessor-backed properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function readBoundedDataRows(rows, label, maximum, allowedKeys) {
  if (!Array.isArray(rows) || rows.length > maximum) {
    throw new TypeError(`MongoDB ${label} result is invalid.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(rows);
  if (
    Reflect.ownKeys(descriptors).length !== rows.length + 1 ||
    Reflect.ownKeys(descriptors).some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= rows.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`MongoDB ${label} result contains sparse or accessor-backed entries.`);
  }
  return rows.map((row) => readOwnDataRecord(row, label, allowedKeys));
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

  async function resolvePermissionKeys(subject, session) {
    const admin = await adminUsers.findOne(
      { externalSubject: subject, active: true },
      session ? { session } : undefined,
    );
    if (!admin) return [];
    const trustedAdmin = readOwnDataRecord(
      admin,
      "active administrator",
      new Set(["id", "externalSubject", "active"]),
    );
    if (
      typeof trustedAdmin.id !== "string" ||
      !UUID.test(trustedAdmin.id) ||
      trustedAdmin.externalSubject !== subject ||
      trustedAdmin.active !== true
    ) {
      throw new TypeError("MongoDB active administrator identity is inconsistent.");
    }
    const assignments = readBoundedDataRows(
      await roleAssignments
        .find({ userId: trustedAdmin.id }, session ? { session } : undefined)
        .limit(257)
        .toArray(),
      "role assignment",
      256,
      new Set(["userId", "roleId"]),
    );
    if (assignments.some((item) => item.userId !== trustedAdmin.id)) {
      throw new TypeError("MongoDB role assignment does not belong to the active administrator.");
    }
    const roleIds = [...new Set(assignments.map((item) => item.roleId))];
    if (roleIds.some((id) => typeof id !== "string" || !UUID.test(id))) {
      throw new TypeError("MongoDB role assignment contains an invalid role ID.");
    }
    if (roleIds.length === 0) return [];
    const grants = readBoundedDataRows(
      await rolePermissions
        .find({ roleId: { $in: roleIds } }, session ? { session } : undefined)
        .limit(2_049)
        .toArray(),
      "role permission",
      2_048,
      new Set(["roleId", "permissionId"]),
    );
    if (grants.some((item) => !roleIds.includes(item.roleId))) {
      throw new TypeError("MongoDB permission grant references an unassigned role.");
    }
    const permissionIds = [...new Set(grants.map((item) => item.permissionId))];
    if (permissionIds.some((id) => typeof id !== "string" || !UUID.test(id))) {
      throw new TypeError("MongoDB role permission contains an invalid permission ID.");
    }
    if (permissionIds.length === 0) return [];
    const catalog = readBoundedDataRows(
      await permissions
        .find({ id: { $in: permissionIds } }, session ? { session } : undefined)
        .limit(2_049)
        .toArray(),
      "permission catalog",
      2_048,
      new Set(["id", "permissionKey"]),
    );
    if (catalog.some((item) => !permissionIds.includes(item.id))) {
      throw new TypeError("MongoDB permission catalog returned an unrequested permission.");
    }
    const keys = catalog.map((item) => item.permissionKey);
    if (keys.some((key) => typeof key !== "string" || !PERMISSION_KEY.test(key))) {
      throw new TypeError("MongoDB permission catalog contains an invalid permission key.");
    }
    return [...new Set(keys)].sort();
  }

  const authorize = async function authorize(principal, permissionKey, { session } = {}) {
    const subject = subjectOf(principal);
    if (!subject || typeof permissionKey !== "string" || !PERMISSION_KEY.test(permissionKey)) {
      return false;
    }
    try {
      return (await resolvePermissionKeys(subject, session)).includes(permissionKey);
    } catch {
      throw new Error("Administrative permission lookup failed.");
    }
  };

  authorize.listPermissions = async function listPermissions(principal, { session } = {}) {
    const subject = subjectOf(principal);
    if (!subject) return Object.freeze([]);
    try {
      return Object.freeze(await resolvePermissionKeys(subject, session));
    } catch {
      throw new Error("Administrative permission lookup failed.");
    }
  };

  authorize.ensureIndexes = ensureIndexes;
  return authorize;
}
