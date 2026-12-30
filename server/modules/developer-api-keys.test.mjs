import { describe, expect, it, vi } from "vitest";
import { createDeveloperApiKeyService } from "./developer-api-keys.mjs";

function createMemoryRepository() {
  const records = new Map();
  const auditEvents = [];
  let sequence = 0;
  return {
    records,
    auditEvents,
    async create(record, auditEvent) {
      const saved = { ...record, id: `key-${++sequence}` };
      auditEvents.push(auditEvent);
      records.set(saved.id, saved);
      return saved;
    },
    async findByPrefix(prefix) {
      return [...records.values()].find((record) => record.prefix === prefix) ?? null;
    },
    async findById(id) {
      return records.get(id) ?? null;
    },
    async revoke({ keyId, revokedAt, auditEvent }) {
      const record = records.get(keyId);
      if (!record || record.revokedAt) return { revoked: false };
      record.revokedAt = revokedAt;
      auditEvents.push(auditEvent);
      return { revoked: true };
    },
    async rotate({ oldKeyId, replacement, auditEvent }) {
      const current = records.get(oldKeyId);
      if (!current || current.revokedAt) throw new Error("key is not active");
      current.revokedAt = new Date().toISOString();
      const saved = { ...replacement, id: `key-${++sequence}` };
      records.set(saved.id, saved);
      auditEvents.push(auditEvent);
      return saved;
    },
  };
}

const allowedScopes = ["orders:read", "orders:write", "notices:read"];

describe("developer API key lifecycle", () => {
  it("issues a one-time secret and stores only its digest", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const result = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });

    expect(result.secret).toMatch(/^odq_sandbox_[a-f0-9]{12}\.[A-Za-z0-9_-]+$/);
    expect(result.key.id).toBe("key-1");
    expect(repository.records.get("key-1").tokenHash).toBeInstanceOf(Buffer);
    expect(repository.records.get("key-1").secret).toBeUndefined();
    expect(repository.records.get("key-1").token).toBeUndefined();
  });

  it("authorizes exact scope and environment and rejects altered credentials", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read", "orders:write"],
      actorId: "admin-1",
    });

    expect(
      (
        await service.authorize({
          token: issued.secret,
          requiredScope: "orders:read",
          tenantId: "tenant-a",
          workspaceId: "workspace-a",
          environment: "sandbox",
        })
      ).allowed,
    ).toBe(true);
    expect(
      await service.authorize({
        token: issued.secret,
        requiredScope: "orders:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        environment: "production",
      }),
    ).toEqual({ allowed: false, reason: "environment_mismatch" });
    expect(
      await service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).toEqual({ allowed: false, reason: "scope_missing" });
    expect(
      await service.authorize({
        token: `${issued.secret}tampered`,
        requiredScope: "orders:read",
      }),
    ).toEqual({ allowed: false, reason: "invalid_credential" });
  });

  it("revokes credentials immediately and emits audit events", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "production",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });

    expect(await service.revoke({ keyId: issued.key.id, actorId: "admin-2" })).toEqual({
      revoked: true,
    });
    expect(
      (
        await service.authorize({
          token: issued.secret,
          requiredScope: "orders:read",
          tenantId: "tenant-a",
          workspaceId: "workspace-a",
        })
      ).allowed,
    ).toBe(false);
    expect(repository.auditEvents.map((event) => event.action)).toEqual([
      "developer_api_key.created",
      "developer_api_key.revoked",
    ]);
  });

  it("rotates a key atomically through the repository contract", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    const rotated = await service.rotate({ keyId: issued.key.id, actorId: "admin-2" });

    expect(rotated.key.id).not.toBe(issued.key.id);
    expect(
      (
        await service.authorize({
          token: issued.secret,
          requiredScope: "orders:read",
          tenantId: "tenant-a",
          workspaceId: "workspace-a",
        })
      ).allowed,
    ).toBe(false);
    expect(
      (
        await service.authorize({
          token: rotated.secret,
          requiredScope: "orders:read",
          tenantId: "tenant-a",
          workspaceId: "workspace-a",
        })
      ).allowed,
    ).toBe(true);
  });

  it("uses credential-bound tenant/workspace scope when context is omitted and enforces supplied scope", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["notices:read"],
      actorId: "admin-1",
    });

    await expect(
      service.authorize({ token: issued.secret, requiredScope: "notices:read" }),
    ).resolves.toMatchObject({
      allowed: true,
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
    });
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
      }),
    ).resolves.toEqual({ allowed: false, reason: "scope_context_required" });
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-b",
        workspaceId: "workspace-a",
      }),
    ).resolves.toEqual({ allowed: false, reason: "tenant_mismatch" });
    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "notices:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-b",
      }),
    ).resolves.toEqual({ allowed: false, reason: "workspace_mismatch" });
  });

  it("fails closed when the authorization clock or persisted expiry is invalid", async () => {
    const repository = createMemoryRepository();
    let currentTime = new Date("2026-12-27T00:00:00.000Z");
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => currentTime,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
      expiresAt: "2026-12-27T01:00:00.000Z",
    });
    const context = {
      token: issued.secret,
      requiredScope: "orders:read",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
    };

    currentTime = new Date(Number.NaN);
    await expect(service.authorize(context)).resolves.toEqual({
      allowed: false,
      reason: "authorization_clock_unavailable",
    });

    currentTime = new Date("2026-12-27T00:30:00.000Z");
    repository.records.get(issued.key.id).expiresAt = "not-a-date";
    await expect(service.authorize(context)).resolves.toEqual({
      allowed: false,
      reason: "credential_expiry_invalid",
    });
  });

  it("exposes durable quota consumption through the API-key service", async () => {
    const repository = createMemoryRepository();
    repository.consumeQuota = async (input) => ({
      allowed: true,
      used: 1,
      limit: input.limit,
      remaining: input.limit - 1,
    });
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    await expect(
      service.consumeQuota({ keyId: "key-1", limit: 10, windowDurationMs: 60_000 }),
    ).resolves.toEqual({ allowed: true, used: 1, limit: 10, remaining: 9 });
  });

  it("fails closed when the repository has no durable quota capability", async () => {
    const service = createDeveloperApiKeyService({
      repository: createMemoryRepository(),
      allowedScopes,
    });
    await expect(service.consumeQuota({ keyId: "key-1", limit: 10 })).rejects.toThrow(/unavailable/);
  });

  it("authenticates a key and atomically consumes its trusted server-side quota policy", async () => {
    const repository = createMemoryRepository();
    const resolveQuota = async (context) => {
      expect(context).toMatchObject({
        keyId: "key-1",
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        requiredScope: "orders:read",
      });
      return { limit: 25, windowDurationMs: 60_000 };
    };
    repository.consumeQuota = async (input) => {
      expect(input).toEqual({
        keyId: "key-1",
        limit: 25,
        windowDurationMs: 60_000,
        nowMs: 120_000,
      });
      return {
        allowed: true,
        used: 4,
        limit: 25,
        remaining: 21,
        windowStartMs: 120_000,
        resetAtMs: 180_000,
        retryAfterMs: 0,
        reason: null,
      };
    };
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => new Date(120_000),
      resolveQuota,
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    await expect(
      service.authorizeAndConsume({
        token: issued.secret,
        requiredScope: "orders:read",
        environment: "sandbox",
      }),
    ).resolves.toMatchObject({
      allowed: true,
      keyId: "key-1",
      quota: {
        used: 4,
        limit: 25,
        remaining: 21,
        windowStartMs: 120_000,
        resetAtMs: 180_000,
        retryAfterMs: 0,
      },
    });
  });

  it("returns a quota denial when the trusted limit is reduced below usage already recorded in the current window", async () => {
    const issuedRepository = createMemoryRepository();
    const issuedService = createDeveloperApiKeyService({
      repository: issuedRepository,
      allowedScopes,
    });
    const issued = await issuedService.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    const repository = {
      ...createMemoryRepository(),
      findByPrefix: issuedRepository.findByPrefix.bind(issuedRepository),
      async consumeQuota() {
        return {
          allowed: false,
          reason: "quota_exceeded",
          used: 8,
          limit: 5,
          remaining: 0,
          windowStartMs: 120_000,
          resetAtMs: 180_000,
          retryAfterMs: 60_000,
        };
      },
    };
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock: () => new Date(120_000),
      resolveQuota: async () => ({ limit: 5, windowDurationMs: 60_000 }),
    });
    await expect(
      service.authorizeAndConsume({
        token: issued.secret,
        requiredScope: "orders:read",
        environment: "sandbox",
        nowMs: 120_000,
      }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: "quota_exceeded",
      quota: { used: 8, limit: 5, remaining: 0, retryAfterMs: 60_000 },
    });
  });

  it("does not invoke overridden getTime getters on injected clocks across issuance, authorization and quota", async () => {
    let getterCalls = 0;
    const clock = () => {
      const value = new Date("2026-12-27T00:00:00.000Z");
      Object.defineProperty(value, "getTime", {
        configurable: true,
        get() {
          getterCalls += 1;
          throw new Error("overridden Date getTime getter executed");
        },
      });
      return value;
    };
    const repository = createMemoryRepository();
    repository.consumeQuota = async (input) => ({
      allowed: true,
      used: 1,
      limit: input.limit,
      remaining: input.limit - 1,
      windowStartMs: input.nowMs,
      resetAtMs: input.nowMs + input.windowDurationMs,
      retryAfterMs: 0,
      reason: null,
    });
    const service = createDeveloperApiKeyService({
      repository,
      allowedScopes,
      clock,
      resolveQuota: async () => ({ limit: 5, windowDurationMs: 60_000 }),
    });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
      expiresAt: "2026-12-27T01:00:00.000Z",
    });

    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "orders:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toMatchObject({ allowed: true });

    await expect(
      service.authorizeAndConsume({
        token: issued.secret,
        requiredScope: "orders:read",
        environment: "sandbox",
      }),
    ).resolves.toMatchObject({
      allowed: true,
      quota: { used: 1, limit: 5, remaining: 4, retryAfterMs: 0 },
    });
    expect(getterCalls).toBe(0);
  });

  it("fails closed when the durable quota repository returns unsafe or inconsistent data", async () => {
    const issuedRepository = createMemoryRepository();
    const issuedService = createDeveloperApiKeyService({
      repository: issuedRepository,
      allowedScopes,
    });
    const issued = await issuedService.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });

    const unsafeResults = [
      Object.defineProperty(
        {
          allowed: true,
          used: 1,
          limit: 10,
          remaining: 9,
          windowStartMs: 0,
          resetAtMs: 60_000,
          retryAfterMs: 0,
        },
        "used",
        {
          enumerable: true,
          get() {
            throw new Error("quota getter must not run");
          },
        },
      ),
      {
        allowed: true,
        used: 11,
        limit: 10,
        remaining: 0,
        windowStartMs: 0,
        resetAtMs: 60_000,
        retryAfterMs: 0,
      },
      {
        allowed: true,
        used: 1,
        limit: 9,
        remaining: 8,
        windowStartMs: 0,
        resetAtMs: 60_000,
        retryAfterMs: 0,
      },
      {
        allowed: true,
        used: 1,
        limit: 10,
        remaining: 8,
        windowStartMs: 0,
        resetAtMs: 60_000,
        retryAfterMs: 0,
      },
      {
        allowed: true,
        used: 1,
        limit: 10,
        remaining: 9,
        windowStartMs: 60_000,
        resetAtMs: 60_000,
        retryAfterMs: 0,
      },
      {
        allowed: true,
        used: 1,
        limit: 10,
        remaining: 9,
        windowStartMs: 0,
        resetAtMs: 60_000,
        retryAfterMs: -1,
      },
      {
        allowed: false,
        used: 10,
        limit: 10,
        remaining: 0,
        windowStartMs: 120_000,
        resetAtMs: 180_000,
        retryAfterMs: 0,
      },
      {
        allowed: true,
        used: 1,
        limit: 10,
        remaining: 9,
        windowStartMs: 120_000,
        resetAtMs: 180_000,
        retryAfterMs: 1,
      },
      {
        allowed: true,
        used: 1,
        limit: 10,
        remaining: 9,
        windowStartMs: 0,
        resetAtMs: 60_000,
        retryAfterMs: 0,
        injected: true,
      },
    ];

    for (const unsafeResult of unsafeResults) {
      const repository = {
        ...createMemoryRepository(),
        async consumeQuota() {
          return unsafeResult;
        },
      };
      repository.findByPrefix = issuedRepository.findByPrefix.bind(issuedRepository);
      const service = createDeveloperApiKeyService({
        repository,
        allowedScopes,
        resolveQuota: async () => ({ limit: 10, windowDurationMs: 60_000 }),
      });

      await expect(
        service.authorizeAndConsume({
          token: issued.secret,
          requiredScope: "orders:read",
          tenantId: "tenant-a",
          workspaceId: "workspace-a",
          nowMs: 120_000,
        }),
      ).rejects.toThrow(
        /Durable quota repository returned an invalid decision|own data properties|unsupported/,
      );
    }
  });

  it("fails closed when no trusted quota policy is configured", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    await expect(
      service.authorizeAndConsume({
        token: issued.secret,
        requiredScope: "orders:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toMatchObject({ allowed: false, reason: "quota_policy_unavailable", quota: null });
  });

  it("does not resolve or consume quota for an invalid credential", async () => {
    const repository = createMemoryRepository();
    const resolveQuota = vi.fn(async () => ({ limit: 10, windowDurationMs: 60_000 }));
    repository.consumeQuota = vi.fn();
    const service = createDeveloperApiKeyService({ repository, allowedScopes, resolveQuota });
    await expect(
      service.authorizeAndConsume({
        token: "odq_sandbox_000000000000.invalid",
        requiredScope: "orders:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toMatchObject({ allowed: false, reason: "invalid_credential", quota: null });
    expect(resolveQuota).not.toHaveBeenCalled();
    expect(repository.consumeQuota).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed quota authorization input without invoking getters", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    let getterCalled = false;
    const input = {
      token: "odq_sandbox_000000000000.invalid",
      requiredScope: "orders:read",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
    };
    Object.defineProperty(input, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "tenant-a";
      },
    });
    await expect(service.authorizeAndConsume(input)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects sparse, accessor-backed and malformed scope arrays without invoking getters", async () => {
    const service = createDeveloperApiKeyService({
      repository: createMemoryRepository(),
      allowedScopes,
    });
    const sparse = [];
    sparse.length = 1;
    let getterCalled = false;
    const accessor = [];
    Object.defineProperty(accessor, "0", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "orders:read";
      },
    });
    accessor.length = 1;
    for (const scopes of [sparse, accessor, ["orders read"]]) {
      await expect(
        service.issue({
          environment: "sandbox",
          tenantId: "tenant-a",
          workspaceId: "workspace-a",
          scopes,
          actorId: "admin-1",
        }),
      ).rejects.toThrow(/scopes|scope/);
    }
    expect(getterCalled).toBe(false);
  });

  it("rejects unsafe allowed-scope policy arrays during service construction", () => {
    const accessor = [];
    Object.defineProperty(accessor, "0", { get: () => "orders:read", enumerable: true });
    accessor.length = 1;
    expect(() =>
      createDeveloperApiKeyService({
        repository: createMemoryRepository(),
        allowedScopes: accessor,
      }),
    ).toThrow(/allowedScopes/);
  });

  it("rejects unsupported scopes, empty scope sets and invalid expiry", async () => {
    const service = createDeveloperApiKeyService({
      repository: createMemoryRepository(),
      allowedScopes,
    });
    await expect(
      service.issue({
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        scopes: ["admin:root"],
        actorId: "admin-1",
      }),
    ).rejects.toThrow(/not permitted/);
    await expect(
      service.issue({
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        scopes: [],
        actorId: "admin-1",
      }),
    ).rejects.toThrow(/scopes/);
    await expect(
      service.issue({
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        scopes: ["orders:read"],
        actorId: "admin-1",
        expiresAt: "2000-01-01T00:00:00Z",
      }),
    ).rejects.toThrow(/future/);
  });
  it("rejects object-coercive API-key expiry values before persistence", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    let coercionCalled = false;
    const unsafeExpiry = {
      valueOf() {
        coercionCalled = true;
        throw new Error("untrusted expiry coercion executed");
      },
    };

    await expect(
      service.issue({
        environment: "sandbox",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        scopes: ["orders:read"],
        actorId: "admin-1",
        expiresAt: unsafeExpiry,
      }),
    ).rejects.toThrow(/Date, string or numeric timestamp/);

    expect(coercionCalled).toBe(false);
    expect(repository.records.size).toBe(0);
  });

  it("fails closed on accessor-backed durable API-key lookup records without invoking getters", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    const stored = repository.records.get(issued.key.id);
    let getterCalled = false;
    const unsafeRecord = { ...stored };
    Object.defineProperty(unsafeRecord, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "tenant-a";
      },
    });
    repository.findByPrefix = async () => unsafeRecord;

    await expect(
      service.authorize({
        token: issued.secret,
        requiredScope: "orders:read",
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
      }),
    ).resolves.toEqual({ allowed: false, reason: "invalid_credential" });
    expect(getterCalled).toBe(false);
  });

  it("includes validated current-window quota usage without exposing credential material", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    repository.listForWorkspace = async () => [repository.records.get(issued.key.id)];
    repository.listQuotaUsageForWorkspace = async () => [
      {
        keyId: issued.key.id,
        used: 12,
        limit: 25,
        windowStartMs: 120_000,
        windowDurationMs: 60_000,
        lastRequestAllowed: true,
      },
    ];
    const listed = await service.list({ tenantId: "tenant-a", workspaceId: "workspace-a" });
    expect(listed[0].quotaUsage).toEqual({
      keyId: issued.key.id,
      used: 12,
      limit: 25,
      remaining: 13,
      windowStartMs: 120_000,
      resetAtMs: 180_000,
      lastRequestAllowed: true,
    });
    expect(listed[0]).not.toHaveProperty("tokenHash");
    expect(listed[0]).not.toHaveProperty("secret");
  });

  it("rejects accessor-backed durable API-key listing records without invoking getters", async () => {
    const repository = createMemoryRepository();
    const service = createDeveloperApiKeyService({ repository, allowedScopes });
    const issued = await service.issue({
      environment: "sandbox",
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      scopes: ["orders:read"],
      actorId: "admin-1",
    });
    const stored = repository.records.get(issued.key.id);
    let getterCalled = false;
    const unsafeRecord = { ...stored };
    Object.defineProperty(unsafeRecord, "workspaceId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "workspace-a";
      },
    });
    repository.listForWorkspace = async () => [unsafeRecord];

    await expect(service.list({ tenantId: "tenant-a", workspaceId: "workspace-a" })).rejects.toThrow(
      /own data properties/,
    );
    expect(getterCalled).toBe(false);
  });
});
