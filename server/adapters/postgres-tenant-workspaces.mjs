const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MEMBERSHIP_ROLES = new Set([
  "tenant_owner",
  "tenant_admin",
  "workspace_admin",
  "workspace_member",
  "workspace_viewer",
]);

/**
 * Resolve one explicitly selected workspace from authoritative server-side
 * membership records. The workspace ID is only a selector; tenant identity
 * and authorization are always derived from the database.
 */
export function createPostgresTenantWorkspaceResolver(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new Error("A PostgreSQL pool with connect() is required.");
  }

  return async function resolveTenantWorkspace(principal, workspaceId) {
    const subject = principal?.subject;
    if (
      typeof subject !== "string" ||
      subject.length < 1 ||
      subject.length > 255 ||
      /[\u0000-\u001f\u007f]/.test(subject) ||
      !UUID.test(workspaceId ?? "")
    ) {
      return null;
    }

    let client;
    try {
      client = await pool.connect();
      const result = await client.query(
        `SELECT admin.id AS admin_user_id,
                tenant.id AS tenant_id,
                workspace.id AS workspace_id,
                membership.id AS membership_id,
                membership.role_key
           FROM control_plane.admin_users AS admin
           INNER JOIN control_plane.tenant_workspace_memberships AS membership
             ON membership.admin_user_id = admin.id
            AND membership.state = 'active'
           INNER JOIN control_plane.tenants AS tenant
             ON tenant.id = membership.tenant_id
            AND tenant.state = 'active'
           INNER JOIN control_plane.workspaces AS workspace
             ON workspace.id = membership.workspace_id
            AND workspace.tenant_id = tenant.id
            AND workspace.state = 'active'
          WHERE admin.external_subject = $1
            AND admin.active = TRUE
            AND workspace.id = $2
          LIMIT 2`,
        [subject, workspaceId],
      );
      if (result.rows.length !== 1) return null;
      const row = result.rows[0];
      if (
        ![row.admin_user_id, row.tenant_id, row.workspace_id, row.membership_id].every((value) =>
          UUID.test(value ?? ""),
        ) ||
        !MEMBERSHIP_ROLES.has(row.role_key)
      )
        return null;
      return Object.freeze({
        adminUserId: row.admin_user_id,
        tenantId: row.tenant_id,
        workspaceId: row.workspace_id,
        membershipId: row.membership_id,
        role: row.role_key,
      });
    } catch {
      throw new Error("Tenant/workspace membership lookup failed.");
    } finally {
      client?.release();
    }
  };
}
