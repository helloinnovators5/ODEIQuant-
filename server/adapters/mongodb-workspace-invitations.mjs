import { createHash, randomBytes, randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const ROLES = new Set(["workspace_admin", "workspace_member", "workspace_viewer"]);
const digest = (value) => createHash("sha256").update(value, "utf8").digest("hex");
const validId = (value) => typeof value === "string" && UUID.test(value);

function normalizeEmail(value) {
  if (
    typeof value !== "string" ||
    value.length > 254 ||
    value.trim() !== value ||
    !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(
      value,
    )
  ) {
    throw new TypeError("Invitation email address is invalid.");
  }
  return value.toLowerCase();
}

function validateIssuer(value) {
  if (typeof value !== "string" || value.length > 500) throw new TypeError("OIDC issuer is invalid.");
  const url = new URL(value);
  const normalized = value.replace(/\/$/, "");
  if (
    url.protocol !== "https:" ||
    url.href.replace(/\/$/, "") !== normalized ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new TypeError("OIDC issuer must be an exact HTTPS issuer URL.");
  }
  return value;
}

function validateToken(value) {
  if (typeof value !== "string" || !TOKEN.test(value)) throw new TypeError("Invitation token is invalid.");
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== 32 || decoded.toString("base64url") !== value) {
    throw new TypeError("Invitation token is invalid.");
  }
}

function validDisplayName(value) {
  if (value === undefined || value === null || value === "") return null;
  if (
    typeof value !== "string" ||
    value.trim() !== value ||
    value.length > 160 ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new TypeError("Verified identity display name is invalid.");
  }
  return value;
}

/**
 * Single-use, expiring, issuer-bound workspace invitations.
 * Only SHA-256 token digests are persisted. Delivery is intentionally an
 * injected concern; create() returns the raw token once for a trusted sender.
 */
export function createMongoWorkspaceInvitationStore({
  client,
  invitations,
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
    !invitations ||
    typeof invitations.createIndex !== "function" ||
    typeof invitations.findOne !== "function" ||
    typeof invitations.insertOne !== "function" ||
    typeof invitations.updateOne !== "function" ||
    typeof invitations.find !== "function" ||
    !adminUsers ||
    typeof adminUsers.findOne !== "function" ||
    typeof adminUsers.insertOne !== "function" ||
    !memberships ||
    typeof memberships.findOne !== "function" ||
    typeof memberships.insertOne !== "function" ||
    typeof memberships.updateOne !== "function" ||
    !tenants ||
    typeof tenants.findOne !== "function" ||
    !workspaces ||
    typeof workspaces.findOne !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function" ||
    typeof now !== "function"
  ) {
    throw new TypeError(
      "MongoDB workspace invitations require transactional identity, membership and audit stores.",
    );
  }

  async function ensureIndexes() {
    await Promise.all([
      invitations.createIndex(
        { tokenHash: 1 },
        {
          unique: true,
          name: "uq_workspace_invitation_token_hash",
          partialFilterExpression: { tokenHash: { $type: "string" } },
        },
      ),
      invitations.createIndex(
        { tenantId: 1, workspaceId: 1, normalizedEmail: 1, status: 1 },
        {
          unique: true,
          name: "uq_workspace_pending_invitation_email",
          partialFilterExpression: { status: "pending" },
        },
      ),
      invitations.createIndex(
        { tenantId: 1, workspaceId: 1, status: 1, createdAt: -1 },
        { name: "ix_workspace_invitations_status" },
      ),
    ]);
  }

  async function requireWorkspaceAdmin({ tenantId, workspaceId, actorId, issuer, transaction }) {
    if (![tenantId, workspaceId, actorId].every(validId))
      throw new TypeError("Workspace invitation scope is invalid.");
    const trustedIssuer = validateIssuer(issuer);
    // MongoDB does not support parallel operations on one transaction session.
    const tenant = await tenants.findOne({ id: tenantId, state: "active" }, { session: transaction });
    const workspace = await workspaces.findOne(
      { id: workspaceId, tenantId, state: "active" },
      { session: transaction },
    );
    const actor = await adminUsers.findOne({ id: actorId, active: true }, { session: transaction });
    const membership = await memberships.findOne(
      { tenantId, workspaceId, adminUserId: actorId, state: "active", roleKey: "workspace_admin" },
      { session: transaction },
    );
    if (!tenant || !workspace || !actor || actor.externalIssuer !== trustedIssuer || !membership)
      throw new Error("ACTIVE_WORKSPACE_ADMIN_REQUIRED");
    return trustedIssuer;
  }

  return Object.freeze({
    ensureIndexes,

    async create({ tenantId, workspaceId, actorId, issuer, email, role, expiresInSeconds = 86_400 } = {}) {
      const normalizedEmail = normalizeEmail(email);
      const trustedIssuer = validateIssuer(issuer);
      if (![tenantId, workspaceId, actorId].every(validId) || !ROLES.has(role)) {
        throw new TypeError("Workspace invitation request is invalid.");
      }
      if (!Number.isInteger(expiresInSeconds) || expiresInSeconds < 3_600 || expiresInSeconds > 604_800) {
        throw new RangeError("Workspace invitation expiry must be between one hour and seven days.");
      }
      const nowMs = now();
      if (!Number.isSafeInteger(nowMs) || nowMs < 1) throw new Error("Invitation clock is invalid.");
      const token = randomBytes(32).toString("base64url");
      const id = randomUUID();
      const createdAt = new Date(nowMs);
      const expiresAt = new Date(nowMs + expiresInSeconds * 1000);
      const transaction = client.startSession();
      try {
        await transaction.withTransaction(async () => {
          await requireWorkspaceAdmin({ tenantId, workspaceId, actorId, issuer: trustedIssuer, transaction });
          const existingIdentity = await adminUsers.findOne(
            { email: normalizedEmail, active: true },
            { session: transaction },
          );
          if (existingIdentity) {
            const existingMembership = await memberships.findOne(
              { tenantId, workspaceId, adminUserId: existingIdentity.id, state: "active" },
              { session: transaction },
            );
            if (existingMembership) throw new Error("IDENTITY_ALREADY_HAS_ACTIVE_MEMBERSHIP");
          }
          const existingInvitation = await invitations.findOne(
            { tenantId, workspaceId, normalizedEmail, status: "pending" },
            { session: transaction },
          );
          if (existingInvitation?.expiresAt instanceof Date && existingInvitation.expiresAt > createdAt) {
            throw new Error("PENDING_INVITATION_ALREADY_EXISTS");
          }
          if (existingInvitation) {
            await invitations.updateOne(
              { id: existingInvitation.id, status: "pending" },
              { $set: { status: "expired", tokenHash: null } },
              { session: transaction },
            );
          }
          const inserted = await invitations.insertOne(
            {
              id,
              tenantId,
              workspaceId,
              normalizedEmail,
              roleKey: role,
              issuer: trustedIssuer,
              tokenHash: digest(token),
              status: "pending",
              deliveryState: "not_configured",
              invitedBy: actorId,
              createdAt,
              expiresAt,
              acceptedAt: null,
              acceptedBy: null,
              revokedAt: null,
            },
            { session: transaction },
          );
          if (inserted?.acknowledged !== true) throw new Error("INVITATION_INSERT_NOT_ACKNOWLEDGED");
          await auditWriter.appendInTransaction({
            session: transaction,
            event: {
              actorId,
              action: "workspace.invitation.created",
              targetReference: `workspace-invitation:${id}`,
              outcome: "success",
              metadata: { tenantId, workspaceId, normalizedEmail, role, expiresAt: expiresAt.toISOString() },
            },
          });
        });
        return Object.freeze({
          invitationId: id,
          token,
          email: normalizedEmail,
          role,
          expiresAt: expiresAt.toISOString(),
          deliveryState: "not_configured",
        });
      } catch {
        throw new Error("Workspace invitation creation failed.");
      } finally {
        await transaction.endSession();
      }
    },

    async list({ tenantId, workspaceId, actorId, issuer, limit = 100 } = {}) {
      const trustedIssuer = validateIssuer(issuer);
      if (
        ![tenantId, workspaceId, actorId].every(validId) ||
        !Number.isInteger(limit) ||
        limit < 1 ||
        limit > 100
      ) {
        throw new TypeError("Workspace invitation query is invalid.");
      }
      try {
        await requireWorkspaceAdmin({ tenantId, workspaceId, actorId, issuer: trustedIssuer });
        const rows = await invitations
          .find({ tenantId, workspaceId, issuer: trustedIssuer, status: "pending" })
          .sort({ createdAt: -1, id: 1 })
          .limit(limit)
          .toArray();
        return Object.freeze(
          rows.map((row) =>
            Object.freeze({
              invitationId: row.id,
              email: row.normalizedEmail,
              role: row.roleKey,
              status: row.status,
              createdAt: row.createdAt,
              expiresAt: row.expiresAt,
              deliveryState: row.deliveryState,
            }),
          ),
        );
      } catch {
        throw new Error("Workspace invitation listing failed.");
      }
    },

    async revoke({ tenantId, workspaceId, actorId, issuer, invitationId } = {}) {
      const trustedIssuer = validateIssuer(issuer);
      if (![tenantId, workspaceId, actorId, invitationId].every(validId))
        throw new TypeError("Workspace invitation revocation is invalid.");
      const transaction = client.startSession();
      try {
        let revoked = false;
        await transaction.withTransaction(async () => {
          await requireWorkspaceAdmin({ tenantId, workspaceId, actorId, issuer: trustedIssuer, transaction });
          const invitation = await invitations.findOne(
            { id: invitationId, tenantId, workspaceId, issuer: trustedIssuer, status: "pending" },
            { session: transaction },
          );
          if (!invitation) return;
          const timestamp = new Date(now());
          const updated = await invitations.updateOne(
            { id: invitationId, tenantId, workspaceId, status: "pending" },
            { $set: { status: "revoked", tokenHash: null, revokedAt: timestamp, revokedBy: actorId } },
            { session: transaction },
          );
          if (updated?.modifiedCount !== 1) return;
          await auditWriter.appendInTransaction({
            session: transaction,
            event: {
              actorId,
              action: "workspace.invitation.revoked",
              targetReference: `workspace-invitation:${invitationId}`,
              outcome: "success",
              metadata: { tenantId, workspaceId, normalizedEmail: invitation.normalizedEmail },
            },
          });
          revoked = true;
        });
        return revoked;
      } catch {
        throw new Error("Workspace invitation revocation failed.");
      } finally {
        await transaction.endSession();
      }
    },

    async accept({ token, tokenHash, verifiedIdentity } = {}) {
      let invitationTokenHash;
      if (token !== undefined) {
        validateToken(token);
        invitationTokenHash = digest(token);
      } else if (typeof tokenHash === "string" && /^[0-9a-f]{64}$/i.test(tokenHash)) {
        invitationTokenHash = tokenHash.toLowerCase();
      } else {
        throw new TypeError("Invitation token digest is invalid.");
      }
      if (
        !verifiedIdentity ||
        verifiedIdentity.emailVerified !== true ||
        typeof verifiedIdentity.subject !== "string" ||
        verifiedIdentity.subject.length < 1 ||
        verifiedIdentity.subject.length > 255 ||
        /[\u0000-\u001f\u007f]/.test(verifiedIdentity.subject)
      ) {
        throw new TypeError("A verified OIDC identity with verified email is required.");
      }
      const issuer = validateIssuer(verifiedIdentity.issuer);
      const normalizedEmail = normalizeEmail(verifiedIdentity.email);
      const displayName = validDisplayName(verifiedIdentity.displayName);
      const nowMs = now();
      if (!Number.isSafeInteger(nowMs) || nowMs < 1) throw new Error("Invitation clock is invalid.");
      const transaction = client.startSession();
      try {
        let accepted;
        await transaction.withTransaction(async () => {
          const invitation = await invitations.findOne(
            {
              tokenHash: invitationTokenHash,
              issuer,
              normalizedEmail,
              status: "pending",
              expiresAt: { $gt: new Date(nowMs) },
            },
            { session: transaction },
          );
          if (
            !invitation ||
            !validId(invitation.tenantId) ||
            !validId(invitation.workspaceId) ||
            !ROLES.has(invitation.roleKey)
          ) {
            throw new Error("INVITATION_NOT_VALID");
          }
          // Keep transaction-session operations sequential; the Node driver does not support
          // concurrent commands within one transaction.
          const tenant = await tenants.findOne(
            { id: invitation.tenantId, state: "active" },
            { session: transaction },
          );
          const workspace = await workspaces.findOne(
            { id: invitation.workspaceId, tenantId: invitation.tenantId, state: "active" },
            { session: transaction },
          );
          if (!tenant || !workspace) throw new Error("INVITATION_WORKSPACE_NOT_ACTIVE");
          let user = await adminUsers.findOne(
            { externalIssuer: issuer, externalSubject: verifiedIdentity.subject },
            { session: transaction },
          );
          if (user) {
            if (
              user.externalIssuer !== issuer ||
              typeof user.email !== "string" ||
              user.email.toLowerCase() !== normalizedEmail ||
              user.active !== true
            )
              throw new Error("OIDC_IDENTITY_BINDING_CONFLICT");
          } else {
            const emailOwner = await adminUsers.findOne(
              { email: normalizedEmail, active: true },
              { session: transaction },
            );
            if (emailOwner) throw new Error("EMAIL_ALREADY_BOUND_TO_DIFFERENT_IDENTITY");
            user = {
              id: randomUUID(),
              externalSubject: verifiedIdentity.subject,
              externalIssuer: issuer,
              email: normalizedEmail,
              displayName,
              active: true,
              createdAt: new Date(nowMs),
              updatedAt: new Date(nowMs),
            };
            const insertedUser = await adminUsers.insertOne(user, { session: transaction });
            if (insertedUser?.acknowledged !== true) throw new Error("IDENTITY_INSERT_NOT_ACKNOWLEDGED");
          }
          const existingMembership = await memberships.findOne(
            { adminUserId: user.id, workspaceId: invitation.workspaceId },
            { session: transaction },
          );
          const timestamp = new Date(nowMs).toISOString();
          let membershipId;
          if (existingMembership) {
            if (existingMembership.state === "active") throw new Error("MEMBERSHIP_ALREADY_ACTIVE");
            membershipId = existingMembership.id;
            const update = await memberships.updateOne(
              { id: membershipId, adminUserId: user.id, workspaceId: invitation.workspaceId },
              {
                $set: {
                  tenantId: invitation.tenantId,
                  roleKey: invitation.roleKey,
                  state: "active",
                  updatedAt: timestamp,
                  updatedBy: invitation.invitedBy,
                  revokedAt: null,
                },
              },
              { session: transaction },
            );
            if (update?.modifiedCount !== 1) throw new Error("MEMBERSHIP_REACTIVATION_FAILED");
          } else {
            membershipId = randomUUID();
            const insertedMembership = await memberships.insertOne(
              {
                id: membershipId,
                adminUserId: user.id,
                tenantId: invitation.tenantId,
                workspaceId: invitation.workspaceId,
                roleKey: invitation.roleKey,
                state: "active",
                createdAt: timestamp,
                updatedAt: timestamp,
                createdBy: invitation.invitedBy,
                updatedBy: invitation.invitedBy,
              },
              { session: transaction },
            );
            if (insertedMembership?.acknowledged !== true)
              throw new Error("MEMBERSHIP_INSERT_NOT_ACKNOWLEDGED");
          }
          const consumed = await invitations.updateOne(
            {
              id: invitation.id,
              tokenHash: invitationTokenHash,
              status: "pending",
              expiresAt: { $gt: new Date(nowMs) },
            },
            {
              $set: { status: "accepted", tokenHash: null, acceptedAt: new Date(nowMs), acceptedBy: user.id },
            },
            { session: transaction },
          );
          if (consumed?.modifiedCount !== 1) throw new Error("INVITATION_REPLAY_OR_CONCURRENT_ACCEPTANCE");
          await auditWriter.appendInTransaction({
            session: transaction,
            event: {
              actorId: user.id,
              action: "workspace.invitation.accepted",
              targetReference: `workspace-invitation:${invitation.id}`,
              outcome: "success",
              metadata: {
                tenantId: invitation.tenantId,
                workspaceId: invitation.workspaceId,
                membershipId,
                role: invitation.roleKey,
              },
            },
          });
          accepted = Object.freeze({
            adminUserId: user.id,
            tenantId: invitation.tenantId,
            workspaceId: invitation.workspaceId,
            membershipId,
            role: invitation.roleKey,
          });
        });
        return accepted;
      } catch {
        throw new Error("Workspace invitation acceptance failed.");
      } finally {
        await transaction.endSession();
      }
    },
  });
}
