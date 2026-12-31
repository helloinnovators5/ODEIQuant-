import { describe, expect, it, vi } from "vitest";
import { createMongoWorkspaceInvitationStore } from "./mongodb-workspace-invitations.mjs";

const ids = {
  actor: "11111111-1111-4111-8111-111111111111",
  tenant: "22222222-2222-4222-8222-222222222222",
  workspace: "33333333-3333-4333-8333-333333333333",
  actorMembership: "44444444-4444-4444-8444-444444444444",
};
const issuer = "https://identity.example.test/realms/odei";
const identity = {
  issuer,
  subject: "new-member-subject",
  email: "Member@Example.test",
  emailVerified: true,
  displayName: "New Member",
};

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === "object" && "$gt" in value) return document[key] > value.$gt;
    return document[key] === value;
  });
}

function setup() {
  let now = Date.parse("2026-12-31T12:00:00.000Z");
  const invitationRows = [];
  const users = [
    {
      id: ids.actor,
      active: true,
      externalSubject: "workspace-admin-subject",
      externalIssuer: issuer,
      email: "admin@example.test",
    },
  ];
  const membershipRows = [
    {
      id: ids.actorMembership,
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      adminUserId: ids.actor,
      roleKey: "workspace_admin",
      state: "active",
    },
  ];
  const invitations = {
    createIndex: vi.fn(),
    findOne: vi.fn(async (filter) => invitationRows.find((row) => matches(row, filter)) ?? null),
    insertOne: vi.fn(async (row) => {
      invitationRows.push(row);
      return { acknowledged: true, insertedId: row.id };
    }),
    updateOne: vi.fn(async (filter, update) => {
      const row = invitationRows.find((item) => matches(item, filter));
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(row, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }),
    find: vi.fn(() => ({
      sort: () => ({
        limit: () => ({ toArray: async () => invitationRows.filter((row) => row.status === "pending") }),
      }),
    })),
  };
  const adminUsers = {
    findOne: vi.fn(async (filter) => users.find((row) => matches(row, filter)) ?? null),
    insertOne: vi.fn(async (row) => {
      users.push(row);
      return { acknowledged: true, insertedId: row.id };
    }),
  };
  const memberships = {
    findOne: vi.fn(async (filter) => membershipRows.find((row) => matches(row, filter)) ?? null),
    insertOne: vi.fn(async (row) => {
      membershipRows.push(row);
      return { acknowledged: true, insertedId: row.id };
    }),
    updateOne: vi.fn(async (filter, update) => {
      const row = membershipRows.find((item) => matches(item, filter));
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(row, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const tenants = { findOne: vi.fn(async () => ({ id: ids.tenant, state: "active" })) };
  const workspaces = {
    findOne: vi.fn(async () => ({ id: ids.workspace, tenantId: ids.tenant, state: "active" })),
  };
  const transaction = { withTransaction: vi.fn(async (callback) => callback()), endSession: vi.fn() };
  const client = { startSession: vi.fn(() => transaction) };
  const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
  const store = createMongoWorkspaceInvitationStore({
    client,
    invitations,
    adminUsers,
    memberships,
    tenants,
    workspaces,
    auditWriter,
    now: () => now,
  });
  return {
    store,
    invitations,
    users,
    membershipRows,
    transaction,
    auditWriter,
    setNow: (value) => {
      now = value;
    },
  };
}

describe("MongoDB workspace invitations", () => {
  it("uses a partial unique token index so consumed null digests never collide", async () => {
    const { store, invitations } = setup();
    await store.ensureIndexes();
    expect(invitations.createIndex).toHaveBeenCalledWith(
      { tokenHash: 1 },
      expect.objectContaining({
        unique: true,
        partialFilterExpression: { tokenHash: { $type: "string" } },
      }),
    );
  });

  it("creates a hashed, issuer-bound, expiring invitation for a workspace admin", async () => {
    const { store, invitations, auditWriter } = setup();
    const result = await store.create({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer,
      email: "Member@Example.test",
      role: "workspace_member",
    });
    expect(result).toMatchObject({
      email: "member@example.test",
      role: "workspace_member",
      deliveryState: "not_configured",
    });
    expect(invitations.insertOne).toHaveBeenCalledOnce();
    const saved = invitations.insertOne.mock.calls[0][0];
    expect(saved.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(saved.tokenHash).not.toBe(result.token);
    expect(saved.issuer).toBe(issuer);
    expect(auditWriter.appendInTransaction).toHaveBeenCalledOnce();
  });

  it("accepts only a verified matching OIDC identity and consumes the token once", async () => {
    const { store, invitations, users, membershipRows, auditWriter } = setup();
    const created = await store.create({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer,
      email: identity.email,
      role: "workspace_viewer",
    });
    const accepted = await store.accept({ token: created.token, verifiedIdentity: identity });
    expect(accepted).toMatchObject({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      role: "workspace_viewer",
    });
    expect(users.some((user) => user.externalSubject === identity.subject && user.active)).toBe(true);
    expect(
      membershipRows.some((row) => row.adminUserId === accepted.adminUserId && row.state === "active"),
    ).toBe(true);
    const saved = invitations.insertOne.mock.calls[0][0];
    expect(saved.status).toBe("accepted");
    expect(saved.tokenHash).toBeNull();
    expect(auditWriter.appendInTransaction).toHaveBeenCalledTimes(2);
    await expect(store.accept({ token: created.token, verifiedIdentity: identity })).rejects.toThrow(
      /acceptance failed/,
    );
  });

  it("accepts a pre-hashed invitation token from encrypted OIDC transaction state", async () => {
    const { store, invitations } = setup();
    await store.create({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer,
      email: identity.email,
      role: "workspace_viewer",
    });
    const tokenHash = invitations.insertOne.mock.calls[0][0].tokenHash;
    const accepted = await store.accept({ tokenHash, verifiedIdentity: identity });
    expect(accepted).toMatchObject({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      role: "workspace_viewer",
    });
    expect(invitations.insertOne.mock.calls[0][0].tokenHash).toBeNull();
  });

  it("rejects unverified email, issuer mismatch and expired tokens", async () => {
    const { store, setNow } = setup();
    const created = await store.create({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer,
      email: identity.email,
      role: "workspace_member",
    });
    await expect(
      store.accept({
        token: created.token,
        verifiedIdentity: { ...identity, emailVerified: false },
      }),
    ).rejects.toThrow(/verified OIDC identity/);
    await expect(
      store.accept({
        token: created.token,
        verifiedIdentity: { ...identity, issuer: "https://attacker.example.test" },
      }),
    ).rejects.toThrow(/acceptance failed/);
    setNow(Date.parse(created.expiresAt) + 1);
    await expect(store.accept({ token: created.token, verifiedIdentity: identity })).rejects.toThrow(
      /acceptance failed/,
    );
  });

  it("revokes an invitation and invalidates its token", async () => {
    const { store, invitations } = setup();
    const created = await store.create({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer,
      email: identity.email,
      role: "workspace_member",
    });
    const invitation = invitations.insertOne.mock.calls[0][0];
    expect(
      await store.revoke({
        tenantId: ids.tenant,
        workspaceId: ids.workspace,
        actorId: ids.actor,
        issuer,
        invitationId: created.invitationId,
      }),
    ).toBe(true);
    expect(invitation.status).toBe("revoked");
    expect(invitation.tokenHash).toBeNull();
    await expect(store.accept({ token: created.token, verifiedIdentity: identity })).rejects.toThrow(
      /acceptance failed/,
    );
  });
});
