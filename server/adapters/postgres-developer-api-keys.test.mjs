import { describe, expect, it } from "vitest";
import { createPostgresDeveloperApiKeyRepository } from "./postgres-developer-api-keys.mjs";
import { createDeveloperApiKeyService } from "../modules/developer-api-keys.mjs";

const adminId = "00000000-0000-4000-8000-000000000071";
const now = new Date("2026-12-27T00:00:00.000Z");

function fakePool({ activeAdmin = true, failAudit = false, quotaRowOverride = null } = {}) {
  const records = new Map();
  const quotaUsage = new Map();
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
      if (sql.includes("FROM control_plane.admin_users")) {
        return { rows: activeAdmin ? [{ id: adminId }] : [] };
      }
      if (sql.includes("INSERT INTO control_plane.developer_api_keys")) {
        const row = {
          id: values[0],
          prefix: values[1],
          token_hash: values[2],
          environment: values[3],
          tenant_id: values[4],
          workspace_id: values[5],
          scopes: values[6],
          created_by: values[7],
          created_at: values[8],
          expires_at: values[9],
          revoked_at: null,
        };
        records.set(row.id, row);
        return { rows: [row] };
      }
      if (sql.includes("UPDATE control_plane.developer_api_keys")) {
        const row = records.get(values[0]);
        if (!row || row.revoked_at) return { rows: [] };
        row.revoked_at = sql.includes("clock_timestamp") ? now : values[1];
        return {
          rows: [
            {
              id: row.id,
              environment: row.environment,
              tenant_id: row.tenant_id,
              workspace_id: row.workspace_id,
              scopes: row.scopes,
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        if (failAudit) throw new Error("audit unavailable");
        return { rows: [{ id: "00000000-0000-4000-8000-000000000074", occurred_at: now }] };
      }
      throw new Error("Unexpected SQL in developer API key test.");
    },
    release() {
      released = true;
    },
  };
  return {
    pool: {
      connect: async () => client,
      query: async (sql, values = []) => {
        calls.push({ sql, values });
        let row;
        if (sql.includes("INSERT INTO control_plane.developer_api_quota_usage")) {
          const [keyId, windowStartMs, windowDurationMs, quotaLimit, updatedAt] = values;
          const key = records.get(keyId);
          if (!key || key.revoked_at || (key.expires_at && new Date(key.expires_at) <= new Date(updatedAt))) {
            return { rows: [] };
          }
          let usage = quotaUsage.get(keyId);
          let allowed = true;
          if (!usage) {
            usage = {
              key_id: keyId,
              window_start_ms: windowStartMs,
              window_duration_ms: windowDurationMs,
              quota_limit: quotaLimit,
              used: 1,
              last_request_allowed: true,
              updated_at: updatedAt,
            };
          } else if (windowStartMs > usage.window_start_ms) {
            usage = {
              ...usage,
              window_start_ms: windowStartMs,
              window_duration_ms: windowDurationMs,
              quota_limit: quotaLimit,
              used: 1,
              last_request_allowed: true,
              updated_at: updatedAt,
            };
          } else if (windowStartMs === usage.window_start_ms && usage.used < quotaLimit) {
            usage = {
              ...usage,
              window_duration_ms: windowDurationMs,
              quota_limit: quotaLimit,
              used: usage.used + 1,
              last_request_allowed: true,
              updated_at: updatedAt,
            };
          } else {
            allowed = false;
            usage = { ...usage, last_request_allowed: false };
          }
          quotaUsage.set(keyId, usage);
          return {
            rows: [{ ...usage, last_request_allowed: allowed, ...(quotaRowOverride ?? {}) }],
          };
        }
        if (sql.includes("WHERE prefix = $1")) {
          row = [...records.values()].find((record) => record.prefix === values[0]);
          return { rows: row ? [row] : [] };
        }
        if (sql.includes("JOIN control_plane.developer_api_quota_usage")) {
          const rows = [...quotaUsage.values()]
            .map((usage) => ({ usage, key: records.get(usage.key_id) }))
            .filter(
              ({ key }) =>
                key?.tenant_id === values[0] && key?.workspace_id === values[1],
            )
            .slice(0, values[2])
            .map(({ usage }) => ({
              key_id: usage.key_id,
              used: usage.used,
              quota_limit: usage.quota_limit,
              window_start_ms: usage.window_start_ms,
              window_duration_ms: usage.window_duration_ms,
              last_request_allowed: usage.last_request_allowed,
            }));
          return { rows };
        }
        if (sql.includes("WHERE tenant_id = $1 AND workspace_id = $2")) {
          const rows = [...records.values()]
            .filter((record) => record.tenant_id === values[0] && record.workspace_id === values[1])
            .sort((left, right) => right.created_at.localeCompare(left.created_at))
            .slice(0, values[2]);
          return { rows };
        }
        if (sql.includes("WHERE id = $1")) {
          row = records.get(values[0]);
        }
        return { rows: row ? [row] : [] };
      },
    },
    records,
    quotaUsage,
    calls,
    wasReleased: () => released,
  };
}

const allowedScopes = ["commerce:orders:read", "notices:read"];

describe("PostgreSQL Developer Platform API-key repository", () => {
  it("stores only a 32-byte digest and supports scoped credential authorization", async () => {
    const mock = fakePool();
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => now,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });

    const stored = mock.records.get(issued.key.id);
    await expect(repository.findById(issued.key.id)).resolves.toMatchObject({
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
    });
    expect(
      mock.calls.some(
        (call) =>
          call.sql.includes("WHERE id = $1") &&
          call.sql.includes("tenant_id") &&
          call.sql.includes("workspace_id"),
      ),
    ).toBe(true);
    expect(stored.token_hash).toBeInstanceOf(Buffer);
    expect(stored.token_hash).toHaveLength(32);
    expect(stored.token).toBeUndefined();
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        environment: "sandbox",
      }),
    ).resolves.toMatchObject({ allowed: true, keyId: issued.key.id });
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "commerce:orders:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        environment: "sandbox",
      }),
    ).resolves.toEqual({ allowed: false, reason: "scope_missing" });
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.wasReleased()).toBe(true);
  });

  it("lists only metadata for the selected tenant and workspace", async () => {
    const mock = fakePool();
    const service = createDeveloperApiKeyService({
      repository: createPostgresDeveloperApiKeyRepository(mock.pool),
      allowedScopes,
      clock: () => now,
    });
    const first = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });
    await service.issue({
      environment: "production",
      tenantId: "tenant-a",
      workspaceId: "workspace-b",
      scopes: ["notices:read"],
      actorId: adminId,
    });
    const listed = await service.list({ tenantId: "tenant-a", workspaceId: "workspace-a" });
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({
      id: first.key.id,
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
    });
    expect(listed[0]).not.toHaveProperty("tokenHash");
    expect(listed[0]).not.toHaveProperty("secret");
  });

  it("lists current quota usage for workspace keys without exposing key digests", async () => {
    const mock = fakePool();
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => now,
      resolveQuota: async () => ({ limit: 25, windowDurationMs: 60_000 }),
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });
    await service.authorizeAndConsume({
      token: issued.secret,
      requiredScope: "notices:read",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      environment: "sandbox",
    });
    const listed = await service.list({ tenantId: "tenant-a", workspaceId: "workspace-a" });
    expect(listed[0].quotaUsage).toMatchObject({
      keyId: issued.key.id,
      used: 1,
      limit: 25,
      remaining: 24,
      windowStartMs: Math.floor(now.getTime() / 60_000) * 60_000,
      resetAtMs: Math.floor(now.getTime() / 60_000) * 60_000 + 60_000,
      lastRequestAllowed: true,
    });
    expect(listed[0]).not.toHaveProperty("tokenHash");
    expect(mock.calls.some((call) => call.sql.includes("JOIN control_plane.developer_api_quota_usage"))).toBe(
      true,
    );
  });

  it("revokes keys immediately and records the lifecycle audit event", async () => {
    const mock = fakePool();
    const service = createDeveloperApiKeyService({
      repository: createPostgresDeveloperApiKeyRepository(mock.pool),
      allowedScopes,
      clock: () => now,
    });
    const issued = await service.issue({
      environment: "production",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });

    await expect(service.revoke({ keyId: issued.key.id, actorId: adminId })).resolves.toEqual({
      revoked: true,
    });
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toEqual({ allowed: false, reason: "invalid_credential" });
    expect(mock.calls.some((call) => call.sql.includes("SET revoked_at = $2"))).toBe(true);
  });

  it("rotates atomically, invalidating the old token and authorizing the replacement", async () => {
    const mock = fakePool();
    const service = createDeveloperApiKeyService({
      repository: createPostgresDeveloperApiKeyRepository(mock.pool),
      allowedScopes,
      clock: () => now,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });
    const rotated = await service.rotate({ keyId: issued.key.id, actorId: adminId });

    expect(rotated.key.id).not.toBe(issued.key.id);
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toMatchObject({ allowed: false });
    await expect(
      service.authorize({
        token: rotated.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toMatchObject({ allowed: true, keyId: rotated.key.id });
    expect(mock.calls.some((call) => call.sql.includes("clock_timestamp"))).toBe(true);
  });

  it("fails closed when the actor is not an active administrator", async () => {
    const mock = fakePool({ activeAdmin: false });
    const service = createDeveloperApiKeyService({
      repository: createPostgresDeveloperApiKeyRepository(mock.pool),
      allowedScopes,
      clock: () => now,
    });
    await expect(
      service.issue({
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        scopes: ["notices:read"],
        actorId: adminId,
      }),
    ).rejects.toThrow(/could not be persisted/);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.developer_api_keys"))).toBe(
      false,
    );
  });

  it("rejects accessor-backed key records and scopes before opening a database connection", async () => {
    const mock = fakePool();
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    let getterCalled = false;
    const unsafe = {
      prefix: "odq_sandbox_abc123def456",
      tokenHash: Buffer.alloc(32),
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      createdBy: adminId,
      createdAt: now,
      expiresAt: null,
    };
    Object.defineProperty(unsafe, "createdBy", {
      enumerable: true,
      get() {
        getterCalled = true;
        return adminId;
      },
    });
    await expect(repository.create(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.calls).toHaveLength(0);

    const accessorScopes = [];
    Object.defineProperty(accessorScopes, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "notices:read";
      },
    });
    accessorScopes.length = 1;
    getterCalled = false;
    const safeRecord = {
      prefix: "odq_sandbox_abc123def456",
      tokenHash: Buffer.alloc(32),
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: accessorScopes,
      createdBy: adminId,
      createdAt: now,
      expiresAt: null,
    };
    await expect(repository.create(safeRecord)).rejects.toThrow(/dense own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.calls).toHaveLength(0);
  });

  it("rejects inherited listing and accessor-backed lifecycle options before database access", async () => {
    const mock = fakePool();
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    const inherited = Object.assign(Object.create({ tenantId: "tenant-a" }), {
      workspaceId: "workspace-a",
    });
    await expect(repository.listForWorkspace(inherited)).rejects.toThrow(/plain data record/);
    expect(mock.calls).toHaveLength(0);

    let getterCalled = false;
    const unsafe = {
      keyId: "00000000-0000-4000-8000-000000000075",
      revokedAt: now,
      auditEvent: { actorId: adminId },
    };
    Object.defineProperty(unsafe, "revokedAt", {
      enumerable: true,
      get() {
        getterCalled = true;
        return now;
      },
    });
    await expect(repository.revoke(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.calls).toHaveLength(0);
  });

  it("atomically enforces a shared quota window and resets at the exact boundary", async () => {
    const mock = fakePool();
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => now,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });

    const concurrent = await Promise.all(
      Array.from({ length: 12 }, () =>
        repository.consumeQuota({
          keyId: issued.key.id,
          limit: 4,
          windowDurationMs: 60_000,
          nowMs: now.getTime(),
        }),
      ),
    );
    expect(concurrent.filter((decision) => decision.allowed)).toHaveLength(4);
    expect(concurrent.filter((decision) => !decision.allowed)).toHaveLength(8);
    expect(concurrent.at(-1)).toMatchObject({
      allowed: false,
      used: 4,
      limit: 4,
      remaining: 0,
      resetAtMs: now.getTime() - (now.getTime() % 60_000) + 60_000,
      reason: "quota_exceeded",
    });
    expect(
      mock.calls.filter((call) => call.sql.includes("INSERT INTO control_plane.developer_api_quota_usage")),
    ).toHaveLength(12);

    const nextWindow = await repository.consumeQuota({
      keyId: issued.key.id,
      limit: 4,
      windowDurationMs: 60_000,
      nowMs: now.getTime() - (now.getTime() % 60_000) + 60_000,
    });
    expect(nextWindow).toMatchObject({ allowed: true, used: 1, remaining: 3 });

    const staleRequest = await repository.consumeQuota({
      keyId: issued.key.id,
      limit: 4,
      windowDurationMs: 60_000,
      nowMs: now.getTime(),
    });
    expect(staleRequest).toMatchObject({ allowed: false, used: 1, reason: "stale_window" });
  });

  it("rejects unsafe quota options and refuses metering revoked keys", async () => {
    const mock = fakePool();
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => now,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });

    let getterCalled = false;
    const unsafe = {
      keyId: issued.key.id,
      limit: 10,
      windowDurationMs: 60_000,
      nowMs: now.getTime(),
    };
    Object.defineProperty(unsafe, "limit", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    await expect(repository.consumeQuota(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.calls.some((call) => call.sql.includes("developer_api_quota_usage"))).toBe(false);

    await service.revoke({ keyId: issued.key.id, actorId: adminId });
    await expect(
      repository.consumeQuota({
        keyId: issued.key.id,
        limit: 10,
        windowDurationMs: 60_000,
        nowMs: now.getTime(),
      }),
    ).rejects.toThrow(/could not be consumed/);
  });

  it("rejects malformed persisted quota decision fields instead of returning a misleading denial", async () => {
    const mock = fakePool({ quotaRowOverride: { last_request_allowed: "false" } });
    const repository = createPostgresDeveloperApiKeyRepository(mock.pool);
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => now,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: adminId,
    });

    await expect(
      repository.consumeQuota({
        keyId: issued.key.id,
        limit: 10,
        windowDurationMs: 60_000,
        nowMs: now.getTime(),
      }),
    ).rejects.toThrow(/could not be consumed/);
  });

  it("rolls back issuance if its audit event cannot be persisted", async () => {
    const mock = fakePool({ failAudit: true });
    const service = createDeveloperApiKeyService({
      repository: createPostgresDeveloperApiKeyRepository(mock.pool),
      allowedScopes,
      clock: () => now,
    });
    await expect(
      service.issue({
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        scopes: ["notices:read"],
        actorId: adminId,
      }),
    ).rejects.toThrow(/could not be persisted/);
    expect(mock.calls.some((call) => call.sql === "ROLLBACK")).toBe(true);
    expect(mock.calls.some((call) => call.sql === "COMMIT")).toBe(false);
  });
});
