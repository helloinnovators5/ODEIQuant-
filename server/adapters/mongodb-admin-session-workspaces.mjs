import { createHash } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ROLES = new Set([
  "tenant_owner",
  "tenant_admin",
  "workspace_admin",
  "workspace_member",
  "workspace_viewer",
]);
const digest = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const validUuid = (value) => typeof value === "string" && UUID.test(value);

function validateToken(value) {
  if (typeof value !== "string" || !TOKEN.test(value))
    throw new TypeError("Administrative session identifier is invalid.");
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== 32 || decoded.toString("base64url") !== value) {
    throw new TypeError("Administrative session identifier is invalid.");
  }
}

function validSession(row, now) {
  return Boolean(
    row &&
      row.revokedAt === null &&
      row.expiresAt instanceof Date &&
      row.expiresAt > now &&
      row.idleExpiresAt instanceof Date &&
      row.idleExpiresAt > now,
  );
}

/** MongoDB-native, session-bound workspace discovery and selection. */
export function createMongoAdminSessionWorkspaceService({
  client,
  sessions,
  adminUsers,
  memberships,
  tenants,
  workspaces,
  auditWriter,
  now = () => Date.now(),
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !sessions ||
    typeof sessions.findOne !== "function" ||
    typeof sessions.updateOne !== "function" ||
    !adminUsers ||
    typeof adminUsers.findOne !== "function" ||
    !memberships ||
    typeof memberships.find !== "function" ||
    typeof memberships.findOne !== "function" ||
    !tenants ||
    typeof tenants.findOne !== "function" ||
    !workspaces ||
    typeof workspaces.findOne !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function"
  ) {
    throw new TypeError(
      "MongoDB workspace selection requires session, identity, membership and audit stores.",
    );
  }

  async function authenticatedSession(sessionId, actorId, transaction) {
    const currentTime = new Date(now());
    const session = await sessions.findOne(
      {
        sessionIdHash: digest(sessionId),
        adminUserId: actorId,
        revokedAt: null,
        expiresAt: { $gt: currentTime },
        idleExpiresAt: { $gt: currentTime },
      },
      { session: transaction },
    );
    if (!validSession(session, currentTime)) return null;
    const admin = await adminUsers.findOne(
      { id: actorId, externalIssuer: session.issuer, externalSubject: session.subject, active: true },
      { session: transaction },
    );
    return admin ? session : null;
  }

  async function listWorkspaces({ sessionId, actorId, cursor = null } = {}) {
    validateToken(sessionId);
    if (!validUuid(actorId) || (cursor !== null && !validUuid(cursor)))
      throw new TypeError("Workspace discovery input is invalid.");
    try {
      const current = await authenticatedSession(sessionId, actorId);
      if (!current) throw new Error("SESSION_NOT_ACTIVE");
      const query = {
        adminUserId: actorId,
        state: "active",
        ...(cursor ? { workspaceId: { $gt: cursor } } : {}),
      };
      const rows = await memberships.find(query).sort({ workspaceId: 1 }).limit(101).toArray();
      if (!Array.isArray(rows) || rows.length > 101) throw new Error("MEMBERSHIP_QUERY_INVALID");
      const items = [];
      for (const membership of rows.slice(0, 100)) {
        if (
          !validUuid(membership.tenantId) ||
          !validUuid(membership.workspaceId) ||
          !validUuid(membership.id) ||
          !ROLES.has(membership.roleKey)
        ) {
          throw new Error("MEMBERSHIP_RECORD_INVALID");
        }
        const [tenant, workspace] = await Promise.all([
          tenants.findOne({ id: membership.tenantId, state: "active" }),
          workspaces.findOne({ id: membership.workspaceId, tenantId: membership.tenantId, state: "active" }),
        ]);
        if (!tenant || !workspace) continue;
        if (
          typeof tenant.displayName !== "string" ||
          tenant.displayName.trim().length < 1 ||
          tenant.displayName.length > 160 ||
          typeof workspace.displayName !== "string" ||
          workspace.displayName.trim().length < 1 ||
          workspace.displayName.length > 160
        )
          throw new Error("WORKSPACE_LABEL_INVALID");
        items.push(
          Object.freeze({
            tenantId: tenant.id,
            tenantName: tenant.displayName,
            workspaceId: workspace.id,
            workspaceName: workspace.displayName,
            membershipId: membership.id,
            role: membership.roleKey,
          }),
        );
      }
      const hasMore = rows.length > 100;
      const selectedMembership = current.selectedWorkspaceId
        ? await memberships.findOne({
            adminUserId: actorId,
            workspaceId: current.selectedWorkspaceId,
            state: "active",
          })
        : null;
      return Object.freeze({
        items: Object.freeze(items),
        hasMore,
        nextCursor: hasMore ? (items.at(-1)?.workspaceId ?? null) : null,
        selectedWorkspaceRole: selectedMembership?.roleKey ?? null,
      });
    } catch {
      throw new Error("Administrative workspace discovery failed.");
    }
  }

  async function selectWorkspace({ sessionId, actorId, workspaceId } = {}) {
    validateToken(sessionId);
    if (!validUuid(actorId) || !validUuid(workspaceId))
      throw new TypeError("Workspace selection input is invalid.");
    const transaction = client.startSession();
    try {
      let selected = null;
      await transaction.withTransaction(async () => {
        const current = await authenticatedSession(sessionId, actorId, transaction);
        if (!current) throw new Error("SESSION_NOT_ACTIVE");
        const membership = await memberships.findOne(
          { adminUserId: actorId, workspaceId, state: "active" },
          { session: transaction },
        );
        if (
          !membership ||
          !validUuid(membership.id) ||
          !validUuid(membership.tenantId) ||
          !ROLES.has(membership.roleKey)
        ) {
          throw new Error("ACTIVE_MEMBERSHIP_REQUIRED");
        }
        const [tenant, workspace] = await Promise.all([
          tenants.findOne({ id: membership.tenantId, state: "active" }, { session: transaction }),
          workspaces.findOne(
            { id: workspaceId, tenantId: membership.tenantId, state: "active" },
            { session: transaction },
          ),
        ]);
        if (!tenant || !workspace) throw new Error("ACTIVE_TENANT_WORKSPACE_REQUIRED");
        const updated = await sessions.updateOne(
          { id: current.id, sessionIdHash: digest(sessionId), revokedAt: null },
          { $set: { selectedWorkspaceId: workspaceId } },
          { session: transaction },
        );
        if (updated?.modifiedCount !== 1 && current.selectedWorkspaceId !== workspaceId) {
          throw new Error("WORKSPACE_SELECTION_NOT_PERSISTED");
        }
        await auditWriter.appendInTransaction({
          session: transaction,
          event: {
            actorId,
            action: "admin.session.workspace.selected",
            targetReference: `admin-session:${current.id}`,
            outcome: "success",
            metadata: {
              tenantId: tenant.id,
              workspaceId,
              membershipId: membership.id,
              role: membership.roleKey,
            },
          },
        });
        selected = Object.freeze({
          tenantId: tenant.id,
          workspaceId,
          membershipId: membership.id,
          role: membership.roleKey,
        });
      });
      return selected;
    } catch {
      throw new Error("Administrative workspace selection failed.");
    } finally {
      await transaction.endSession();
    }
  }

  return Object.freeze({ listWorkspaces, selectWorkspace });
}
