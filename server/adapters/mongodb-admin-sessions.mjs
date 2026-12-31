import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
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

function validateToken(value, label) {
  if (typeof value !== "string" || !TOKEN.test(value)) throw new TypeError(`${label} is invalid.`);
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== 32 || decoded.toString("base64url") !== value) {
    throw new TypeError(`${label} is invalid.`);
  }
}

function validateIdentity(identity) {
  if (
    !identity ||
    typeof identity.adminUserId !== "string" ||
    !UUID.test(identity.adminUserId) ||
    typeof identity.issuer !== "string" ||
    identity.issuer.length < 1 ||
    identity.issuer.length > 500 ||
    !identity.issuer.startsWith("https://") ||
    /[\u0000-\u0020]/.test(identity.issuer) ||
    typeof identity.subject !== "string" ||
    identity.subject.length < 1 ||
    identity.subject.length > 255 ||
    /[\u0000-\u001f]/.test(identity.subject) ||
    !Number.isSafeInteger(identity.authTime) ||
    identity.authTime < 1 ||
    identity.authTime > Math.floor(Date.now() / 1000) + 30 ||
    typeof identity.mfaContext !== "string" ||
    identity.mfaContext.length < 1 ||
    identity.mfaContext.length > 256 ||
    /[\u0000-\u001f]/.test(identity.mfaContext)
  ) {
    throw new TypeError("Verified administrative session identity is invalid.");
  }
}

function asDate(value, label) {
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${label} is invalid.`);
  return date;
}

function mapSession(row) {
  return Object.freeze({
    id: row.id,
    adminUserId: row.adminUserId,
    issuer: row.issuer,
    subject: row.subject,
    authTime: row.authTime,
    mfaContext: row.mfaContext,
    selectedWorkspaceId: row.selectedWorkspaceId ?? null,
    createdAt: asDate(row.createdAt, "createdAt").toISOString(),
    lastSeenAt: asDate(row.lastSeenAt, "lastSeenAt").toISOString(),
    idleExpiresAt: asDate(row.idleExpiresAt, "idleExpiresAt").toISOString(),
    expiresAt: asDate(row.expiresAt, "expiresAt").toISOString(),
  });
}

/** MongoDB-native opaque browser sessions; raw tokens are never persisted. */
export function createMongoAdminSessionService({
  client,
  sessions,
  adminUsers,
  auditWriter,
  idleTimeoutSeconds = 900,
  absoluteTimeoutSeconds = 28_800,
  maxAuthenticationAgeSeconds = 300,
  now = () => Date.now(),
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !sessions ||
    typeof sessions.createIndex !== "function" ||
    typeof sessions.findOne !== "function" ||
    typeof sessions.insertOne !== "function" ||
    typeof sessions.updateOne !== "function" ||
    !adminUsers ||
    typeof adminUsers.findOne !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function"
  ) {
    throw new TypeError("MongoDB session service requires transaction, identity, session and audit stores.");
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
    maxAuthenticationAgeSeconds > 900 ||
    typeof now !== "function"
  ) {
    throw new TypeError("MongoDB administrative session timeout policy is invalid.");
  }

  async function ensureIndexes() {
    await Promise.all([
      sessions.createIndex({ sessionIdHash: 1 }, { unique: true, name: "uq_admin_session_hash" }),
      sessions.createIndex(
        { adminUserId: 1, revokedAt: 1, expiresAt: 1 },
        { name: "ix_admin_sessions_user_state" },
      ),
      sessions.createIndex({ expiresAt: 1 }, { name: "ix_admin_sessions_expiry" }),
    ]);
  }

  return Object.freeze({
    ensureIndexes,

    async createSession(identity) {
      validateIdentity(identity);
      const nowMs = now();
      if (!Number.isSafeInteger(nowMs) || nowMs < 1) throw new Error("Session clock is invalid.");
      if (Math.floor(nowMs / 1000) - identity.authTime > maxAuthenticationAgeSeconds) {
        throw new Error("Administrative session requires recent MFA authentication.");
      }
      const sessionId = randomBytes(32).toString("base64url");
      const csrfToken = randomBytes(32).toString("base64url");
      const id = randomUUID();
      const createdAt = new Date(nowMs);
      const expiresAt = new Date(nowMs + absoluteTimeoutSeconds * 1000);
      const idleExpiresAt = new Date(Math.min(expiresAt.getTime(), nowMs + idleTimeoutSeconds * 1000));
      const session = client.startSession();
      try {
        let created;
        await session.withTransaction(async () => {
          const admin = await adminUsers.findOne(
            {
              id: identity.adminUserId,
              externalIssuer: identity.issuer,
              externalSubject: identity.subject,
              active: true,
            },
            { session },
          );
          if (!admin) throw new Error("ACTIVE_IDENTITY_REQUIRED");
          const document = {
            id,
            adminUserId: identity.adminUserId,
            issuer: identity.issuer,
            subject: identity.subject,
            sessionIdHash: digest(sessionId),
            csrfTokenHash: digest(csrfToken),
            authTime: identity.authTime,
            mfaContext: identity.mfaContext,
            selectedWorkspaceId: null,
            createdAt,
            lastSeenAt: createdAt,
            idleExpiresAt,
            expiresAt,
            revokedAt: null,
            revocationReason: null,
          };
          const inserted = await sessions.insertOne(document, { session });
          if (inserted?.acknowledged !== true) throw new Error("SESSION_INSERT_NOT_ACKNOWLEDGED");
          await auditWriter.appendInTransaction({
            session,
            event: {
              actorId: identity.adminUserId,
              action: "admin.session.created",
              targetReference: `admin-session:${id}`,
              outcome: "success",
              metadata: {
                issuer: identity.issuer,
                mfaContext: identity.mfaContext,
                expiresAt: expiresAt.toISOString(),
              },
            },
          });
          created = mapSession(document);
        });
        return Object.freeze({ sessionId, csrfToken, session: created });
      } catch {
        throw new Error("Administrative session creation failed.");
      } finally {
        await session.endSession();
      }
    },

    async getSession(sessionId) {
      validateToken(sessionId, "Session identifier");
      const nowMs = now();
      if (!Number.isSafeInteger(nowMs) || nowMs < 1) throw new Error("Session clock is invalid.");
      try {
        const current = await sessions.findOne({
          sessionIdHash: digest(sessionId),
          revokedAt: null,
          expiresAt: { $gt: new Date(nowMs) },
          idleExpiresAt: { $gt: new Date(nowMs) },
        });
        if (!current) return null;
        const admin = await adminUsers.findOne({
          id: current.adminUserId,
          externalIssuer: current.issuer,
          externalSubject: current.subject,
          active: true,
        });
        if (!admin) return null;
        const nextIdleExpiry = new Date(
          Math.min(
            asDate(current.expiresAt, "expiresAt").getTime(),
            Math.max(
              asDate(current.idleExpiresAt, "idleExpiresAt").getTime(),
              nowMs + idleTimeoutSeconds * 1000,
            ),
          ),
        );
        const updated = await sessions.updateOne(
          {
            id: current.id,
            sessionIdHash: digest(sessionId),
            revokedAt: null,
            expiresAt: { $gt: new Date(nowMs) },
            idleExpiresAt: { $gt: new Date(nowMs) },
          },
          { $set: { lastSeenAt: new Date(nowMs), idleExpiresAt: nextIdleExpiry } },
        );
        if (updated?.matchedCount !== 1) return null;
        const refreshed = await sessions.findOne({ id: current.id, revokedAt: null });
        if (!refreshed) return null;
        const stillActive = await adminUsers.findOne({
          id: refreshed.adminUserId,
          externalIssuer: refreshed.issuer,
          externalSubject: refreshed.subject,
          active: true,
        });
        return stillActive ? mapSession(refreshed) : null;
      } catch {
        throw new Error("Administrative session lookup failed.");
      }
    },

    async verifyCsrfToken(sessionId, csrfToken) {
      validateToken(sessionId, "Session identifier");
      validateToken(csrfToken, "CSRF token");
      const nowMs = now();
      try {
        const current = await sessions.findOne({
          sessionIdHash: digest(sessionId),
          revokedAt: null,
          expiresAt: { $gt: new Date(nowMs) },
          idleExpiresAt: { $gt: new Date(nowMs) },
        });
        if (!current) return false;
        const admin = await adminUsers.findOne({
          id: current.adminUserId,
          externalIssuer: current.issuer,
          externalSubject: current.subject,
          active: true,
        });
        if (
          !admin ||
          typeof current.csrfTokenHash !== "string" ||
          !/^[0-9a-f]{64}$/.test(current.csrfTokenHash)
        ) {
          return false;
        }
        const expected = Buffer.from(current.csrfTokenHash, "hex");
        const supplied = Buffer.from(digest(csrfToken), "hex");
        return expected.length === supplied.length && timingSafeEqual(expected, supplied);
      } catch {
        throw new Error("Administrative CSRF verification is unavailable.");
      }
    },

    async revokeSession({ sessionId, actorId, reason } = {}) {
      validateToken(sessionId, "Session identifier");
      if (typeof actorId !== "string" || !UUID.test(actorId) || !REVOCATION_REASONS.has(reason)) {
        throw new TypeError("Administrative session revocation input is invalid.");
      }
      const transaction = client.startSession();
      try {
        let revoked = false;
        await transaction.withTransaction(async () => {
          const actor = await adminUsers.findOne({ id: actorId, active: true }, { session: transaction });
          if (!actor) throw new Error("ACTIVE_REVOKER_REQUIRED");
          const current = await sessions.findOne(
            { sessionIdHash: digest(sessionId), revokedAt: null },
            { session: transaction },
          );
          if (!current) return;
          const timestamp = new Date(now());
          const update = await sessions.updateOne(
            { id: current.id, sessionIdHash: digest(sessionId), revokedAt: null },
            { $set: { revokedAt: timestamp, revocationReason: reason } },
            { session: transaction },
          );
          if (update?.modifiedCount !== 1) return;
          await auditWriter.appendInTransaction({
            session: transaction,
            event: {
              actorId,
              action: "admin.session.revoked",
              targetReference: `admin-session:${current.id}`,
              outcome: "success",
              metadata: { reason, sessionOwnerId: current.adminUserId },
            },
          });
          revoked = true;
        });
        return revoked;
      } catch {
        throw new Error("Administrative session revocation failed.");
      } finally {
        await transaction.endSession();
      }
    },
  });
}
