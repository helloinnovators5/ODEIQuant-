/**
 * Database-backed RBAC permission resolver.
 * Authentication is supplied separately; principal.subject must be the
 * validated external identity-provider subject, never a browser-provided ID.
 */
export function createPostgresAuthorizer(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new Error("A PostgreSQL pool with connect() is required.");
  }

  const authorize = async function authorize(principal, permissionKey) {
    const subject = principal?.subject;
    if (
      typeof subject !== "string" ||
      subject.length < 1 ||
      subject.length > 255 ||
      typeof permissionKey !== "string" ||
      !/^[a-z][a-z0-9:_-]{1,127}$/.test(permissionKey)
    ) {
      return false;
    }

    let client;
    try {
      client = await pool.connect();
      const result = await client.query(
        `SELECT EXISTS (
           SELECT 1
             FROM control_plane.admin_users AS admin
             INNER JOIN control_plane.role_assignments AS assignment
               ON assignment.user_id = admin.id
             INNER JOIN control_plane.role_permissions AS role_permission
               ON role_permission.role_id = assignment.role_id
             INNER JOIN control_plane.permissions AS permission
               ON permission.id = role_permission.permission_id
            WHERE admin.external_subject = $1
              AND admin.active = TRUE
              AND permission.permission_key = $2
         ) AS permitted`,
        [subject, permissionKey],
      );
      return result.rows[0]?.permitted === true;
    } catch {
      throw new Error("Administrative permission lookup failed.");
    } finally {
      client?.release();
    }
  };

  authorize.listPermissions = async function listPermissions(principal) {
    const subject = principal?.subject;
    if (
      typeof subject !== "string" ||
      subject.length < 1 ||
      subject.length > 255 ||
      /[\\u0000-\\u001f\\u007f]/.test(subject)
    ) {
      return Object.freeze([]);
    }

    let client;
    try {
      client = await pool.connect();
      const result = await client.query(
        `SELECT DISTINCT permission.permission_key
           FROM control_plane.admin_users AS admin
           INNER JOIN control_plane.role_assignments AS assignment
             ON assignment.user_id = admin.id
           INNER JOIN control_plane.role_permissions AS role_permission
             ON role_permission.role_id = assignment.role_id
           INNER JOIN control_plane.permissions AS permission
             ON permission.id = role_permission.permission_id
          WHERE admin.external_subject = $1
            AND admin.active = TRUE
          ORDER BY permission.permission_key`,
        [subject],
      );
      const permissionKeys = result.rows.map((row) => row.permission_key);
      if (
        permissionKeys.some(
          (key) => typeof key !== "string" || !/^[a-z][a-z0-9:_-]{1,127}$/.test(key),
        )
      ) {
        throw new Error("Administrative permission catalog result is invalid.");
      }
      return Object.freeze([...new Set(permissionKeys)]);
    } catch {
      throw new Error("Administrative permission lookup failed.");
    } finally {
      client?.release();
    }
  };

  return authorize;
}
