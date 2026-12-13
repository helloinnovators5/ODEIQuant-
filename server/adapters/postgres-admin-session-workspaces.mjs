import { createHash } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

function digest(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function validateToken(value) {
  if (typeof value !== "string" || !TOKEN.test(value)) {
    throw new TypeError("Administrative session identifier is invalid.");
  }
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== 32 || decoded.toString("base64url") !== value) {
    throw new TypeError("Administrative session identifier is invalid.");
  }
}

function validateUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new TypeError(`${label} must be a UUID.`);
  }
}

/**
 * Persist a workspace choice against the authenticated server-side session.
 * The session credential is accepted only by this server adapter; callers
 * must obtain it from the session-security adapter's private principal binding,
 * never from a browser request field.
 */
export function createPostgresAdminSessionWorkspaceService(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new Error("A PostgreSQL pool with connect() is required.");
  }

  return Object.freeze({
    async listWorkspaces({ sessionId, actorId, cursor } = {}) {
      validateToken(sessionId);
      validateUuid(actorId, "actorId");
      if (cursor !== undefined && cursor !== null) validateUuid(cursor, "cursor");

      let client;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        const sessionResult = await client.query(
          `SELECT session.id,
                  CASE
                    WHEN tenant.id IS NOT NULL AND workspace.id IS NOT NULL
                    THEN membership.role_key
                    ELSE NULL
                  END AS selected_workspace_role
             FROM control_plane.admin_sessions AS session
             INNER JOIN control_plane.admin_users AS admin
               ON admin.id = session.admin_user_id
              AND admin.external_subject = session.external_subject
             LEFT JOIN control_plane.tenant_workspace_memberships AS membership
               ON membership.admin_user_id = admin.id
              AND membership.workspace_id = session.selected_workspace_id
              AND membership.state = 'active'
             LEFT JOIN control_plane.tenants AS tenant
               ON tenant.id = membership.tenant_id
              AND tenant.state = 'active'
             LEFT JOIN control_plane.workspaces AS workspace
               ON workspace.id = membership.workspace_id
              AND workspace.tenant_id = tenant.id
              AND workspace.state = 'active'
            WHERE session.session_id_hash = $1
              AND session.admin_user_id = $2
              AND admin.active = TRUE
              AND session.revoked_at IS NULL
              AND session.expires_at > clock_timestamp()
              AND session.idle_expires_at > clock_timestamp()
            FOR UPDATE OF session, admin`,
          [digest(sessionId), actorId],
        );
        if (!sessionResult.rows[0]) throw new Error("Authenticated administrative session is unavailable.");

        const result = await client.query(
          `SELECT tenant.id AS tenant_id,
                  tenant.display_name AS tenant_name,
                  workspace.id AS workspace_id,
                  workspace.display_name AS workspace_name,
                  membership.id AS membership_id,
                  membership.role_key
             FROM control_plane.tenant_workspace_memberships AS membership
             INNER JOIN control_plane.tenants AS tenant
               ON tenant.id = membership.tenant_id
              AND tenant.state = 'active'
             INNER JOIN control_plane.workspaces AS workspace
               ON workspace.id = membership.workspace_id
              AND workspace.tenant_id = tenant.id
              AND workspace.state = 'active'
            WHERE membership.admin_user_id = $1
              AND membership.state = 'active'
              AND ($2::uuid IS NULL OR workspace.id > $2::uuid)
            ORDER BY workspace.id
            LIMIT 101
            FOR SHARE OF membership, tenant, workspace`,
          [actorId, cursor ?? null],
        );
        const roles = new Set([
          "tenant_owner",
          "tenant_admin",
          "workspace_admin",
          "workspace_member",
          "workspace_viewer",
        ]);
        const hasMore = result.rows.length > 100;
        const items = result.rows.slice(0, 100).map((row) => {
          if (
            ![row.tenant_id, row.workspace_id, row.membership_id].every((value) => UUID.test(value ?? "")) ||
            typeof row.tenant_name !== "string" ||
            row.tenant_name.trim().length < 1 ||
            row.tenant_name.length > 160 ||
            typeof row.workspace_name !== "string" ||
            row.workspace_name.trim().length < 1 ||
            row.workspace_name.length > 160 ||
            !roles.has(row.role_key)
          ) {
            throw new Error("Workspace membership record is invalid.");
          }
          return Object.freeze({
            tenantId: row.tenant_id,
            tenantName: row.tenant_name,
            workspaceId: row.workspace_id,
            workspaceName: row.workspace_name,
            membershipId: row.membership_id,
            role: row.role_key,
          });
        });
        await client.query("COMMIT");
        return Object.freeze({
          items: Object.freeze(items),
          hasMore,
          nextCursor: hasMore ? (items.at(-1)?.workspaceId ?? null) : null,
          selectedWorkspaceRole: sessionResult.rows[0].selected_workspace_role ?? null,
        });
      } catch {
        try {
          await client?.query("ROLLBACK");
        } catch {
          /* preserve sanitized failure */
        }
        throw new Error("Administrative workspace discovery failed.");
      } finally {
        client?.release();
      }
    },
    async selectWorkspace({ sessionId, actorId, workspaceId } = {}) {
      validateToken(sessionId);
      validateUuid(actorId, "actorId");
      validateUuid(workspaceId, "workspaceId");

      let client;
      try {
        client = await pool.connect();
        await client.query("BEGIN");

        const sessionResult = await client.query(
          `SELECT session.id
             FROM control_plane.admin_sessions AS session
             INNER JOIN control_plane.admin_users AS admin
               ON admin.id = session.admin_user_id
              AND admin.external_subject = session.external_subject
            WHERE session.session_id_hash = $1
              AND session.admin_user_id = $2
              AND admin.active = TRUE
              AND session.revoked_at IS NULL
              AND session.expires_at > clock_timestamp()
              AND session.idle_expires_at > clock_timestamp()
            FOR UPDATE OF session, admin`,
          [digest(sessionId), actorId],
        );
        const session = sessionResult.rows[0];
        if (!session) throw new Error("Authenticated administrative session is unavailable.");

        const membershipResult = await client.query(
          `SELECT tenant.id AS tenant_id,
                  workspace.id AS workspace_id,
                  membership.id AS membership_id,
                  membership.role_key
             FROM control_plane.tenant_workspace_memberships AS membership
             INNER JOIN control_plane.tenants AS tenant
               ON tenant.id = membership.tenant_id
              AND tenant.state = 'active'
             INNER JOIN control_plane.workspaces AS workspace
               ON workspace.id = membership.workspace_id
              AND workspace.tenant_id = tenant.id
              AND workspace.state = 'active'
            WHERE membership.admin_user_id = $1
              AND membership.workspace_id = $2
              AND membership.state = 'active'
            LIMIT 2
            FOR SHARE OF membership, tenant, workspace`,
          [actorId, workspaceId],
        );
        if (membershipResult.rows.length !== 1) {
          throw new Error("An active workspace membership is required.");
        }
        const membership = membershipResult.rows[0];
        if (
          ![membership.tenant_id, membership.workspace_id, membership.membership_id].every((value) =>
            UUID.test(value ?? ""),
          ) ||
          typeof membership.role_key !== "string"
        ) {
          throw new Error("Workspace membership identity is invalid.");
        }

        const updated = await client.query(
          `UPDATE control_plane.admin_sessions
              SET selected_workspace_id = $2
            WHERE id = $1
            RETURNING selected_workspace_id`,
          [session.id, membership.workspace_id],
        );
        if (updated.rows[0]?.selected_workspace_id !== membership.workspace_id) {
          throw new Error("Workspace selection was not persisted.");
        }

        await insertPostgresAuditEvent(client, {
          actorId,
          action: "admin.session.workspace.selected",
          targetReference: `admin-session:${session.id}`,
          outcome: "success",
          metadata: {
            tenantId: membership.tenant_id,
            workspaceId: membership.workspace_id,
            membershipId: membership.membership_id,
            role: membership.role_key,
          },
        });
        await client.query("COMMIT");
        return Object.freeze({
          tenantId: membership.tenant_id,
          workspaceId: membership.workspace_id,
          membershipId: membership.membership_id,
          role: membership.role_key,
        });
      } catch {
        try {
          await client?.query("ROLLBACK");
        } catch {
          /* preserve sanitized failure */
        }
        throw new Error("Administrative workspace selection failed.");
      } finally {
        client?.release();
      }
    },
  });
}
