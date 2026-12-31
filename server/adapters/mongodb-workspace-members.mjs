import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ROLES = new Set(["workspace_admin", "workspace_member", "workspace_viewer"]);
const STATES = new Set(["active", "suspended", "revoked"]);
const validId = (value) => typeof value === "string" && UUID.test(value);

/** Workspace-scoped membership administration for identities already provisioned by trusted OIDC. */
export function createMongoWorkspaceMemberStore({
  client,
  adminUsers,
  memberships,
  tenants,
  workspaces,
} = {}) {
  const collections = [adminUsers, memberships, tenants, workspaces];
  if (
    !client ||
    typeof client.startSession !== "function" ||
    collections.some(
      (collection) =>
        !collection ||
        typeof collection.createIndex !== "function" ||
        typeof collection.findOne !== "function" ||
        typeof collection.find !== "function" ||
        typeof collection.insertOne !== "function" ||
        typeof collection.updateOne !== "function",
    )
  ) {
    throw new TypeError(
      "Workspace member administration requires MongoDB transactions and identity collections.",
    );
  }
  async function ensureIndexes() {
    await Promise.all([
      memberships.createIndex(
        { adminUserId: 1, workspaceId: 1 },
        { unique: true, name: "uq_membership_user_workspace" },
      ),
      memberships.createIndex(
        { tenantId: 1, workspaceId: 1, state: 1 },
        { name: "ix_workspace_members_state" },
      ),
    ]);
  }
  async function list({ tenantId, workspaceId, limit = 100 } = {}) {
    if (!validId(tenantId) || !validId(workspaceId) || !Number.isInteger(limit) || limit < 1 || limit > 200)
      throw new TypeError("Workspace member query is invalid.");
    const rows = await memberships
      .find({ tenantId, workspaceId })
      .sort({ createdAt: 1, id: 1 })
      .limit(limit)
      .toArray();
    const result = [];
    for (const row of rows) {
      if (
        !row ||
        !validId(row.adminUserId) ||
        !validId(row.id) ||
        !ROLES.has(row.roleKey) ||
        !STATES.has(row.state)
      )
        throw new Error("Workspace membership record is invalid.");
      const user = await adminUsers.findOne({ id: row.adminUserId, active: true });
      if (!user) continue;
      result.push(
        Object.freeze({
          membershipId: row.id,
          adminUserId: row.adminUserId,
          displayName: typeof user.displayName === "string" ? user.displayName : null,
          email: typeof user.email === "string" ? user.email : null,
          role: row.roleKey,
          state: row.state,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        }),
      );
    }
    return Object.freeze(result);
  }
  async function assign({ tenantId, workspaceId, adminUserId, role, actorId } = {}) {
    if (![tenantId, workspaceId, adminUserId, actorId].every(validId) || !ROLES.has(role))
      throw new TypeError("Workspace member assignment is invalid.");
    const session = client.startSession();
    const membershipId = randomUUID();
    const now = new Date().toISOString();
    try {
      let result;
      await session.withTransaction(async () => {
        const [tenant, workspace, user] = await Promise.all([
          tenants.findOne({ id: tenantId, state: "active" }, { session }),
          workspaces.findOne({ id: workspaceId, tenantId, state: "active" }, { session }),
          adminUsers.findOne({ id: adminUserId, active: true }, { session }),
        ]);
        if (!tenant || !workspace || !user) throw new Error("ACTIVE_TENANT_WORKSPACE_AND_IDENTITY_REQUIRED");
        const existing = await memberships.findOne({ adminUserId, workspaceId }, { session });
        if (existing?.state === "active") throw new Error("MEMBERSHIP_ALREADY_ACTIVE");
        if (existing) {
          await memberships.updateOne(
            { id: existing.id, adminUserId, workspaceId, tenantId },
            { $set: { roleKey: role, state: "active", updatedAt: now, revokedAt: null, updatedBy: actorId } },
            { session },
          );
          result = { membershipId: existing.id, role, state: "active" };
        } else {
          await memberships.insertOne(
            {
              id: membershipId,
              adminUserId,
              tenantId,
              workspaceId,
              roleKey: role,
              state: "active",
              createdAt: now,
              updatedAt: now,
              createdBy: actorId,
              updatedBy: actorId,
            },
            { session },
          );
          result = { membershipId, role, state: "active" };
        }
      });
      return Object.freeze(result);
    } finally {
      await session.endSession();
    }
  }
  async function setState({ tenantId, workspaceId, membershipId, state, actorId } = {}) {
    if (![tenantId, workspaceId, membershipId, actorId].every(validId) || !STATES.has(state))
      throw new TypeError("Workspace membership state change is invalid.");
    if (state === "active") throw new TypeError("Reactivation must use the governed assignment operation.");
    const now = new Date().toISOString();
    const result = await memberships.updateOne(
      { id: membershipId, tenantId, workspaceId, state: { $ne: "revoked" } },
      { $set: { state, updatedAt: now, updatedBy: actorId, revokedAt: state === "revoked" ? now : null } },
    );
    return Object.freeze({ changed: result.modifiedCount === 1, state });
  }
  return Object.freeze({ ensureIndexes, list, assign, setState });
}
