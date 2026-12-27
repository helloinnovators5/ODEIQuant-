import { describe, expect, it, vi } from "vitest";
import { createPostgresTelegramAccountLinkStore } from "./postgres-telegram-account-links.mjs";

const tenantId = "00000000-0000-4000-8000-000000000001";
const workspaceId = "00000000-0000-4000-8000-000000000002";
const adminUserId = "00000000-0000-4000-8000-000000000003";
const challengeId = "00000000-0000-4000-8000-000000000004";
const tokenDigest = "a".repeat(64);
const nowMs = Date.parse("2026-12-27T00:00:00.000Z");

function mockPool({ activeMembership = true, existingLinkRows = [], consumeRows = [] } = {}) {
  const calls = [];
  const client = {
    query: vi.fn(async (sql, values = []) => {
      calls.push({ sql, values });
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("SELECT membership.admin_user_id")) {
        return { rows: activeMembership ? [{ admin_user_id: adminUserId }] : [] };
      }
      if (sql.includes("SELECT id") && sql.includes("telegram_user_id IS NOT NULL")) {
        return { rows: existingLinkRows };
      }
      if (
        sql.includes("UPDATE control_plane.telegram_account_link_challenges") &&
        sql.includes("revoked_at = to_timestamp")
      ) {
        return { rows: [] };
      }
      if (sql.includes("INSERT INTO control_plane.telegram_account_link_challenges")) return { rows: [] };
      throw new Error("Unexpected Telegram account-link transaction query.");
    }),
    release: vi.fn(),
  };
  const pool = {
    connect: vi.fn(async () => client),
    query: vi.fn(async (sql, values = []) => {
      calls.push({ sql, values });
      if (
        sql.includes("UPDATE control_plane.telegram_account_link_challenges") &&
        sql.includes("telegram_user_id = $2")
      ) {
        return { rows: consumeRows };
      }
      if (sql.includes("SELECT id, telegram_user_id")) return { rows: consumeRows };
      if (sql.includes("SET revoked_at = COALESCE")) return { rows: consumeRows };
      throw new Error("Unexpected Telegram account-link pool query.");
    }),
  };
  return { pool, client, calls };
}

describe("PostgreSQL Telegram account-link store", () => {
  it("creates a challenge only for an active workspace member and invalidates earlier pending challenges", async () => {
    const mock = mockPool();
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    await expect(
      store.createChallenge({
        challengeId,
        tokenDigest,
        tenantId,
        workspaceId,
        adminUserId,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + 600_000,
      }),
    ).resolves.toEqual({ created: true, challengeId });
    expect(mock.calls.some((call) => call.sql.includes("member.active = TRUE"))).toBe(true);
    expect(mock.calls.some((call) => call.sql.includes("SET revoked_at = to_timestamp"))).toBe(true);
    expect(mock.client.release).toHaveBeenCalledOnce();
  });

  it("does not issue a challenge when the ODEI account is already linked", async () => {
    const mock = mockPool({ existingLinkRows: [{ id: challengeId }] });
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    await expect(
      store.createChallenge({
        challengeId,
        tokenDigest,
        tenantId,
        workspaceId,
        adminUserId,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + 600_000,
      }),
    ).resolves.toEqual({ created: false, reason: "account_already_linked" });
    expect(
      mock.calls.some((call) =>
        call.sql.includes("INSERT INTO control_plane.telegram_account_link_challenges"),
      ),
    ).toBe(false);
    expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("does not create challenges for inactive memberships", async () => {
    const mock = mockPool({ activeMembership: false });
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    await expect(
      store.createChallenge({
        challengeId,
        tokenDigest,
        tenantId,
        workspaceId,
        adminUserId,
        createdAtMs: nowMs,
        expiresAtMs: nowMs + 600_000,
      }),
    ).resolves.toEqual({ created: false, reason: "membership_inactive" });
    expect(
      mock.calls.some((call) =>
        call.sql.includes("INSERT INTO control_plane.telegram_account_link_challenges"),
      ),
    ).toBe(false);
    expect(mock.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("consumes a valid challenge atomically and returns the linked ODEI account", async () => {
    const row = {
      id: challengeId,
      tenant_id: tenantId,
      workspace_id: workspaceId,
      admin_user_id: adminUserId,
      telegram_user_id: "123456789",
      telegram_username: "odei_user",
      linked_at: new Date(nowMs),
    };
    const mock = mockPool({ consumeRows: [row] });
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    await expect(
      store.consumeChallenge({
        tokenDigest,
        telegramUserId: "123456789",
        telegramUsername: "odei_user",
        consumedAtMs: nowMs,
      }),
    ).resolves.toMatchObject({ linked: true, adminUserId, telegramUserId: "123456789" });
    expect(mock.calls[0].sql).toContain("consumed_at IS NULL");
    expect(mock.calls[0].sql).toContain("expires_at > to_timestamp");
    expect(mock.calls[0].sql).toContain("membership.state = 'active'");
    expect(mock.calls[0].sql).toContain("member.active = TRUE");
  });

  it("returns a generic invalid/expired/used result and handles duplicate links safely", async () => {
    const empty = mockPool();
    const store = createPostgresTelegramAccountLinkStore(empty.pool);
    await expect(
      store.consumeChallenge({
        tokenDigest,
        telegramUserId: "123",
        telegramUsername: null,
        consumedAtMs: nowMs,
      }),
    ).resolves.toEqual({ linked: false, reason: "invalid_expired_or_used_token" });

    const duplicate = mockPool();
    duplicate.pool.query = vi.fn(async () => {
      throw Object.assign(new Error("unique violation"), { code: "23505" });
    });
    const duplicateStore = createPostgresTelegramAccountLinkStore(duplicate.pool);
    await expect(
      duplicateStore.consumeChallenge({
        tokenDigest,
        telegramUserId: "123",
        telegramUsername: null,
        consumedAtMs: nowMs,
      }),
    ).resolves.toEqual({ linked: false, reason: "account_already_linked" });
  });

  it("scopes lookup and unlink to the authenticated tenant, workspace and user", async () => {
    const row = {
      id: challengeId,
      telegram_user_id: "123456789",
      telegram_username: "odei_user",
      linked_at: new Date(nowMs),
    };
    const mock = mockPool({ consumeRows: [row] });
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    await expect(store.getLinkedAccount({ tenantId, workspaceId, adminUserId })).resolves.toMatchObject({
      linked: true,
      telegramUserId: "123456789",
    });
    await expect(store.unlinkAccount({ tenantId, workspaceId, adminUserId, nowMs })).resolves.toEqual({
      unlinked: true,
    });
    expect(mock.calls.some((call) => call.sql.includes("admin_user_id = $3"))).toBe(true);
  });

  it("rejects accessor-backed lookup and unlink scope records before querying", async () => {
    const mock = mockPool();
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    let getterCalled = false;
    const unsafe = { workspaceId, adminUserId, nowMs };
    Object.defineProperty(unsafe, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return tenantId;
      },
    });
    await expect(store.getLinkedAccount(unsafe)).rejects.toThrow(/own data properties/);
    await expect(store.unlinkAccount(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.pool.query).not.toHaveBeenCalled();
  });

  it("rejects malformed or accessor-backed persistence records before database access", async () => {
    const mock = mockPool();
    const store = createPostgresTelegramAccountLinkStore(mock.pool);
    let getterCalled = false;
    const unsafe = {
      challengeId,
      tokenDigest,
      workspaceId,
      adminUserId,
      createdAtMs: nowMs,
      expiresAtMs: nowMs + 600_000,
    };
    Object.defineProperty(unsafe, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return tenantId;
      },
    });
    await expect(store.createChallenge(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.pool.connect).not.toHaveBeenCalled();
  });
});
