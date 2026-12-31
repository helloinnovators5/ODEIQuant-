const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MEMBERSHIP_ROLES = new Set([
  "tenant_owner",
  "tenant_admin",
  "workspace_admin",
  "workspace_member",
  "workspace_viewer",
]);

function validIdentity(principal) {
  const subject = principal?.subject;
  const issuer = principal?.issuer;
  if (
    typeof subject !== "string" ||
    subject.length < 1 ||
    subject.length > 255 ||
    /[\u0000-\u001f\u007f]/.test(subject) ||
    typeof issuer !== "string" ||
    issuer.length > 500 ||
    !issuer.startsWith("https://") ||
    /[\u0000-\u0020]/.test(issuer)
  ) {
    return null;
  }
  return Object.freeze({ subject, issuer });
}

function validUuid(value) {
  return typeof value === "string" && UUID.test(value);
}

function isPlainOwnDataRecord(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    return false;
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      return false;
    }
  }
  return true;
}

/**
 * Resolve an explicitly selected workspace from canonical MongoDB identity,
 * tenant, workspace and membership documents. The workspace ID is a selector;
 * tenant identity and role are always derived from active persisted records.
 */
export function createMongoTenantWorkspaceResolver({ adminUsers, memberships, tenants, workspaces } = {}) {
  const collections = [adminUsers, memberships, tenants, workspaces];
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
      "MongoDB workspace resolution requires admin, membership, tenant and workspace collections.",
    );
  }

  async function ensureIndexes() {
    await Promise.all([
      adminUsers.createIndex({ externalSubject: 1 }, { unique: true, name: "uq_admin_external_subject" }),
      memberships.createIndex(
        { adminUserId: 1, workspaceId: 1 },
        { unique: true, name: "uq_membership_user_workspace" },
      ),
      memberships.createIndex(
        { tenantId: 1, workspaceId: 1, state: 1 },
        { name: "ix_membership_workspace_state" },
      ),
      tenants.createIndex({ id: 1 }, { unique: true, name: "uq_tenant_id" }),
      workspaces.createIndex({ id: 1 }, { unique: true, name: "uq_workspace_id" }),
    ]);
  }

  const resolveTenantWorkspace = async function resolveTenantWorkspace(
    principal,
    workspaceId,
    { session } = {},
  ) {
    const identity = validIdentity(principal);
    if (!identity || !validUuid(workspaceId)) return null;
    try {
      const admin = await adminUsers.findOne(
        { externalIssuer: identity.issuer, externalSubject: identity.subject, active: true },
        session ? { session } : undefined,
      );
      if (!isPlainOwnDataRecord(admin) || !validUuid(admin.id)) return null;
      const membershipRows = await memberships
        .find(
          { adminUserId: admin.id, workspaceId: workspaceId.toLowerCase(), state: "active" },
          session ? { session } : undefined,
        )
        .limit(2)
        .toArray();
      if (!Array.isArray(membershipRows) || membershipRows.length !== 1) return null;
      const membership = membershipRows[0];
      if (
        !isPlainOwnDataRecord(membership) ||
        membership.adminUserId !== admin.id ||
        !validUuid(membership.id) ||
        !validUuid(membership.tenantId) ||
        !validUuid(membership.workspaceId) ||
        membership.workspaceId.toLowerCase() !== workspaceId.toLowerCase() ||
        !MEMBERSHIP_ROLES.has(membership.roleKey)
      ) {
        return null;
      }
      const tenant = await tenants.findOne(
        { id: membership.tenantId, state: "active" },
        session ? { session } : undefined,
      );
      if (!isPlainOwnDataRecord(tenant) || !validUuid(tenant.id)) return null;
      const workspace = await workspaces.findOne(
        {
          id: membership.workspaceId,
          tenantId: tenant.id,
          state: "active",
        },
        session ? { session } : undefined,
      );
      if (
        !isPlainOwnDataRecord(workspace) ||
        workspace.tenantId !== tenant.id ||
        workspace.id !== membership.workspaceId
      ) {
        return null;
      }
      return Object.freeze({
        adminUserId: admin.id,
        tenantId: tenant.id,
        workspaceId: workspace.id,
        membershipId: membership.id,
        role: membership.roleKey,
      });
    } catch {
      throw new Error("Tenant/workspace membership lookup failed.");
    }
  };
  resolveTenantWorkspace.ensureIndexes = ensureIndexes;
  return resolveTenantWorkspace;
}
