import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPAQUE_TOKEN = /^[A-Za-z0-9_-]{43}$/;
const REVOCATION_REASONS = new Set([
  "administrator_logout",
  "administrator_revocation",
  "security_event",
  "credential_compromise",
  "account_deactivated",
]);

function digest(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function validateOpaqueToken(value, label) {
  if (typeof value !== "string" || !OPAQUE_TOKEN.test(value)) {
    throw new Error(`${label} must be a 256-bit base64url token.`);
  }
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== 32 || decoded.toString("base64url") !== value) {
    throw new Error(`${label} must be a canonical 256-bit base64url token.`);
  }
}

function validateIdentity({ adminUserId, issuer, subject, authTime, mfaContext }) {
  if (typeof adminUserId !== "string" || !UUID.test(adminUserId)) {
    throw new Error("Administrative session user ID must be a UUID.");
  }
  if (
    typeof issuer !== "string" ||
    issuer.length < 1 ||
    issuer.length > 500 ||
    !issuer.startsWith("https://") ||
    /[\u0000-\u0020]/.test(issuer)
  ) {
    throw new Error("Administrative session issuer is invalid.");
  }
  if (
    typeof subject !== "string" ||
    subject.length < 1 ||
    subject.length > 255 ||
    /[\u0000-\u001f]/.test(subject)
  ) {
    throw new Error("Administrative session subject is invalid.");
  }
  if (
    typeof authTime !== "number" ||
    !Number.isSafeInteger(authTime) ||
    authTime < 1 ||
    authTime > Math.floor(Date.now() / 1000) + 30
  ) {
    throw new Error("Administrative session authentication time is invalid.");
  }
  if (
    typeof mfaContext !== "string" ||
    mfaContext.length < 1 ||
    mfaContext.length > 256 ||
    /[\u0000-\u001f]/.test(mfaContext)
  ) {
    throw new Error("Administrative session MFA context is invalid.");
  }
}

function mapSession(row) {
  return {
    id: row.id,
    adminUserId: row.admin_user_id,
    issuer: row.issuer,
    subject: row.external_subject,
    authTime: Math.floor(new Date(row.auth_time).getTime() / 1000),
    mfaContext: row.mfa_context,
    selectedWorkspaceId: row.selected_workspace_id ?? null,
    createdAt: new Date(row.created_at).toISOString(),
    lastSeenAt: new Date(row.last_seen_at).toISOString(),
    idleExpiresAt: new Date(row.idle_expires_at).toISOString(),
    expiresAt: new Date(row.expires_at).toISOString(),
  };
}

/**
 * Server-side opaque administrative session repository.
 * The caller must provide identity metadata only after trusted OIDC/MFA
 * validation. Raw credentials are returned once and never persisted or audited.
 */
export function createPostgresAdminSessionService(
  pool,
  { idleTimeoutSeconds = 900, absoluteTimeoutSeconds = 28_800, maxAuthenticationAgeSeconds = 300 } = {},
) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") {
    throw new Error("A PostgreSQL pool with connect() and query() is required.");
  }
  if (
    !Number.isInteger(idleTimeoutSeconds) ||
    idleTimeoutSeconds < 60 ||
    idleTimeoutSeconds > 3_600 ||
    !Number.isInteger(absoluteTimeoutSeconds) ||
    absoluteTimeoutSeconds < 300 ||
    absoluteTimeoutSeconds > 43_200 ||
    idleTimeoutSeconds > absoluteTimeoutSeconds ||
    !Number.isInteger(maxAuthenticationAgeSeconds) ||
    maxAuthenticationAgeSeconds < 60 ||
    maxAuthenticationAgeSeconds > 900
  ) {
    throw new Error("Administrative session timeout policy is invalid.");
  }

  return {
    async createSession(identity) {
      validateIdentity(identity);
      const now = Math.floor(Date.now() / 1000);
      if (now - identity.authTime > maxAuthenticationAgeSeconds) {
        throw new Error("Administrative session requires a recent MFA-authenticated login.");
      }
      const sessionId = randomBytes(32).toString("base64url");
      const csrfToken = randomBytes(32).toString("base64url");
      const id = randomUUID();
      let client;

      try {
        client = await pool.connect();
        await client.query("BEGIN");
        const result = await client.query(
          `INSERT INTO control_plane.admin_sessions
             (id, admin_user_id, issuer, external_subject, session_id_hash,
              csrf_token_hash, auth_time, mfa_context, idle_expires_at, expires_at)
           SELECT $1, admin.id, $2, admin.external_subject, $3, $4, $5, $6,
                  clock_timestamp() + ($7 * interval '1 second'),
                  clock_timestamp() + ($8 * interval '1 second')
             FROM control_plane.admin_users AS admin
            WHERE admin.id = $9
              AND admin.external_subject = $10
              AND admin.active = TRUE
           RETURNING id, admin_user_id, issuer, external_subject, auth_time,
                     mfa_context, selected_workspace_id, created_at, last_seen_at, idle_expires_at, expires_at`,
          [
            id,
            identity.issuer,
            digest(sessionId),
            digest(csrfToken),
            new Date(identity.authTime * 1000),
            identity.mfaContext,
            idleTimeoutSeconds,
            absoluteTimeoutSeconds,
            identity.adminUserId,
            identity.subject,
          ],
        );
        const row = result.rows[0];
        if (!row) throw new Error("Active administrator identity was not found.");

        await insertPostgresAuditEvent(client, {
          actorId: identity.adminUserId,
          action: "admin.session.created",
          targetReference: `admin-session:${id}`,
          outcome: "success",
          metadata: {
            issuer: identity.issuer,
            mfaContext: identity.mfaContext,
            expiresAt: new Date(row.expires_at).toISOString(),
          },
        });
        await client.query("COMMIT");
        return { sessionId, csrfToken, session: mapSession(row) };
      } catch {
        try {
          await client?.query("ROLLBACK");
        } catch {
          /* preserve sanitized failure */
        }
        throw new Error("Administrative session creation failed.");
      } finally {
        client?.release();
      }
    },

    async getSession(sessionId) {
      validateOpaqueToken(sessionId, "Session identifier");
      try {
        const result = await pool.query(
          `UPDATE control_plane.admin_sessions AS session
              SET last_seen_at = GREATEST(session.last_seen_at, clock_timestamp()),
                  idle_expires_at = LEAST(
                    session.expires_at,
                    GREATEST(session.idle_expires_at,
                      clock_timestamp() + ($2 * interval '1 second'))
                  )
             FROM control_plane.admin_users AS admin
            WHERE session.session_id_hash = $1
              AND session.admin_user_id = admin.id
              AND session.external_subject = admin.external_subject
              AND admin.active = TRUE
              AND session.revoked_at IS NULL
              AND session.expires_at > clock_timestamp()
              AND session.idle_expires_at > clock_timestamp()
           RETURNING session.id, session.admin_user_id, session.issuer,
                     session.external_subject, session.auth_time, session.mfa_context,
                     session.selected_workspace_id, session.created_at, session.last_seen_at,
                     session.idle_expires_at, session.expires_at`,
          [digest(sessionId), idleTimeoutSeconds],
        );
        return result.rows[0] ? mapSession(result.rows[0]) : null;
      } catch {
        throw new Error("Administrative session lookup failed.");
      }
    },

    async verifyCsrfToken(sessionId, csrfToken) {
      validateOpaqueToken(sessionId, "Session identifier");
      validateOpaqueToken(csrfToken, "CSRF token");
      try {
        const result = await pool.query(
          `SELECT session.csrf_token_hash
             FROM control_plane.admin_sessions AS session
             INNER JOIN control_plane.admin_users AS admin
               ON admin.id = session.admin_user_id
              AND admin.external_subject = session.external_subject
            WHERE session.session_id_hash = $1
              AND session.revoked_at IS NULL
              AND session.expires_at > clock_timestamp()
              AND session.idle_expires_at > clock_timestamp()
              AND admin.active = TRUE
            LIMIT 1`,
          [digest(sessionId)],
        );
        const stored = result.rows[0]?.csrf_token_hash;
        if (typeof stored !== "string" || !/^[0-9a-f]{64}$/.test(stored)) return false;
        const expected = Buffer.from(stored, "hex");
        const supplied = Buffer.from(digest(csrfToken), "hex");
        return expected.length === supplied.length && timingSafeEqual(expected, supplied);
      } catch {
        throw new Error("Administrative CSRF verification is unavailable.");
      }
    },

    async revokeSession({ sessionId, actorId, reason }) {
      validateOpaqueToken(sessionId, "Session identifier");
      if (typeof actorId !== "string" || !UUID.test(actorId) || !REVOCATION_REASONS.has(reason)) {
        throw new Error("Administrative session revocation input is invalid.");
      }

      let client;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        const actor = await client.query(
          "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
          [actorId],
        );
        if (!actor.rows[0]) throw new Error("Revoking administrator is not active.");

        const result = await client.query(
          `UPDATE control_plane.admin_sessions
              SET revoked_at = clock_timestamp(), revocation_reason = $2
            WHERE session_id_hash = $1
              AND revoked_at IS NULL
           RETURNING id, admin_user_id`,
          [digest(sessionId), reason],
        );
        const row = result.rows[0];
        if (!row) {
          await client.query("COMMIT");
          return false;
        }

        await insertPostgresAuditEvent(client, {
          actorId,
          action: "admin.session.revoked",
          targetReference: `admin-session:${row.id}`,
          outcome: "success",
          metadata: { reason, sessionOwnerId: row.admin_user_id },
        });
        await client.query("COMMIT");
        return true;
      } catch {
        try {
          await client?.query("ROLLBACK");
        } catch {
          /* preserve sanitized failure */
        }
        throw new Error("Administrative session revocation failed.");
      } finally {
        client?.release();
      }
    },
  };
}
