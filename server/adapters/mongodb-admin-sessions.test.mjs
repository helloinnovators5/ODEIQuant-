import { describe, expect, it, vi } from "vitest";
import { createMongoAdminSessionService } from "./mongodb-admin-sessions.mjs";

const ids = {
  user: "33333333-3333-4333-8333-333333333333",
  actor: "44444444-4444-4444-8444-444444444444",
};

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === "object" && "$gt" in value) return document[key] > value.$gt;
    return document[key] === value;
  });
}

function setup() {
  let now = Date.parse("2026-12-30T12:00:00.000Z");
  const rows = [];
  const sessions = {
    createIndex: vi.fn(),
    insertOne: vi.fn(async (document) => {
      rows.push(document);
      return { acknowledged: true, insertedId: document.id };
    }),
    findOne: vi.fn(async (filter) => rows.find((row) => matches(row, filter)) ?? null),
    updateOne: vi.fn(async (filter, update) => {
      const row = rows.find((item) => matches(item, filter));
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(row, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const adminUsers = {
    findOne: vi.fn(async ({ id, externalIssuer, externalSubject, active }) => {
      if (id === ids.actor && active === true) return { id, active: true };
      return id === ids.user &&
        externalIssuer === "https://identity.example.test" &&
        externalSubject === "oidc-subject" &&
        active === true
        ? { id, externalSubject, active: true }
        : null;
    }),
  };
  const transaction = {
    withTransaction: vi.fn(async (callback) => callback()),
    endSession: vi.fn(),
  };
  const client = { startSession: vi.fn(() => transaction) };
  const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
  const store = createMongoAdminSessionService({
    client,
    sessions,
    adminUsers,
    auditWriter,
    now: () => now,
  });
  return {
    store,
    sessions,
    rows,
    adminUsers,
    transaction,
    auditWriter,
    setNow: (value) => {
      now = value;
    },
  };
}

const identity = {
  adminUserId: ids.user,
  issuer: "https://identity.example.test",
  subject: "oidc-subject",
  authTime: Math.floor(Date.parse("2026-12-30T11:59:00.000Z") / 1000),
  mfaContext: "mfa:webauthn",
};

describe("MongoDB administrative sessions", () => {
  it("requires transaction and identity collections", () => {
    expect(() => createMongoAdminSessionService({})).toThrow(/MongoDB session service/);
  });

  it("stores only token digests and creates the session with an atomic audit event", async () => {
    const { store, rows, transaction, auditWriter } = setup();
    const result = await store.createSession(identity);
    expect(transaction.withTransaction).toHaveBeenCalledOnce();
    expect(rows).toHaveLength(1);
    expect(rows[0].sessionIdHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0].csrfTokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0]).not.toHaveProperty("sessionId");
    expect(rows[0]).not.toHaveProperty("csrfToken");
    expect(result.session).toMatchObject({ adminUserId: ids.user, subject: identity.subject });
    expect(auditWriter.appendInTransaction).toHaveBeenCalledOnce();
    expect(transaction.endSession).toHaveBeenCalledOnce();
  });

  it("binds session creation to the exact OIDC issuer and subject", async () => {
    const { store } = setup();
    await expect(
      store.createSession({
        ...identity,
        issuer: "https://attacker.example.test",
      }),
    ).rejects.toThrow(/creation failed/);
  });

  it("refreshes idle expiry, verifies CSRF in constant time and revokes transactionally", async () => {
    const { store, rows, auditWriter } = setup();
    const created = await store.createSession(identity);
    const session = await store.getSession(created.sessionId);
    expect(session).toMatchObject({ adminUserId: ids.user, selectedWorkspaceId: null });
    expect(rows[0].lastSeenAt).toBeInstanceOf(Date);
    expect(await store.verifyCsrfToken(created.sessionId, created.csrfToken)).toBe(true);
    expect(await store.verifyCsrfToken(created.sessionId, "A".repeat(43))).toBe(false);
    expect(
      await store.revokeSession({
        sessionId: created.sessionId,
        actorId: ids.actor,
        reason: "administrator_revocation",
      }),
    ).toBe(true);
    expect(rows[0].revokedAt).toBeInstanceOf(Date);
    expect(auditWriter.appendInTransaction).toHaveBeenCalledTimes(2);
    expect(await store.getSession(created.sessionId)).toBeNull();
  });

  it("rejects stale MFA and malformed opaque credentials", async () => {
    const { store } = setup();
    await expect(store.createSession({ ...identity, authTime: 1 })).rejects.toThrow(
      /recent MFA authentication/,
    );
    await expect(store.getSession("not-a-token")).rejects.toThrow(/Session identifier is invalid/);
  });
});
