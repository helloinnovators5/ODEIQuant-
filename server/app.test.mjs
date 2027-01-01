import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAdminServer } from "./app.mjs";
import { createCoreRequestContext } from "./modules/core-context.mjs";

let server;
let baseUrl;
let records;

function moduleRecords() {
  return Array.from({ length: 24 }, (_, index) => ({
    id: `OQ-${String(index + 1).padStart(2, "0")}`,
    name: `Module ${index + 1}`,
    status: index === 0 ? "Verified built" : "Not started",
    owner: "Platform",
    health: "unknown",
    evidence:
      index === 0
        ? [
            "implementation_deployed",
            "unit_tests",
            "integration_tests",
            "security_review",
            "acceptance_signoff",
            "runtime_health",
          ].map((kind) => ({
            kind,
            outcome:
              kind === "acceptance_signoff" ? "approved" : kind === "runtime_health" ? "healthy" : "pass",
            reference: `ci://evidence/${kind}`,
            recordedAt: "2026-12-04T00:00:00.000Z",
          }))
        : [],
    secretValue: "must never leave the adapter",
  }));
}

async function start(options = {}) {
  server = createAdminServer({
    auditWriter: {
      write: async () => ({ auditEventId: "test-audit-id", occurredAt: "2026-12-04T00:00:00.000Z" }),
    },
    ...options,
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

beforeEach(async () => {
  records = moduleRecords();
});

afterEach(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
});

describe("administrative HTTP foundation", () => {
  it("rejects non-GET methods on read-only administrative resources with 405", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`, { method: "DELETE" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect((await response.json()).error.code).toBe("METHOD_NOT_ALLOWED");
  });

  it("serves Developer workbench calculations only after API-key authorization and quota consumption", async () => {
    const authorizeAndConsume = vi.fn(async (input) => {
      expect(input).toEqual({ token: "odq_sandbox_abc123def456.secret", requiredScope: "workbench:read" });
      return {
        allowed: true,
        tenantId: "tenant-a",
        workspaceId: "workspace-a",
        environment: "sandbox",
        quota: {
          used: 1,
          limit: 120,
          remaining: 119,
          windowStartMs: 1_800_000_000_000,
          resetAtMs: 1_800_000_060_000,
          retryAfterMs: 0,
        },
      };
    });
    await start({ developerApiKeyService: { authorizeAndConsume } });
    const response = await fetch(`${baseUrl}/v1/developer/workbench/OQ-22?requiredScope=read%3Amarket`, {
      headers: { Authorization: "Bearer odq_sandbox_abc123def456.secret" },
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("x-ratelimit-limit")).toBe("120");
    expect(response.headers.get("x-ratelimit-remaining")).toBe("119");
    expect((await response.json()).module).toBe("OQ-22");
    expect(authorizeAndConsume).toHaveBeenCalledTimes(1);
  });

  it("negotiates supported Developer API versions and rejects unsupported versions before quota use", async () => {
    const authorizeAndConsume = vi.fn(async () => ({
      allowed: true,
      tenantId: "tenant-a",
      workspaceId: "workspace-a",
      environment: "sandbox",
      quota: {
        used: 1,
        limit: 120,
        remaining: 119,
        windowStartMs: 1_800_000_000_000,
        resetAtMs: 1_800_000_060_000,
        retryAfterMs: 0,
      },
    }));
    await start({ developerApiKeyService: { authorizeAndConsume } });
    const supported = await fetch(`${baseUrl}/v1/developer/workbench/OQ-22?requiredScope=read%3Amarket`, {
      headers: {
        Authorization: "Bearer odq_sandbox_abc123def456.secret",
        "X-ODEI-API-Version": "2026-01-01",
      },
    });
    expect(supported.status).toBe(200);
    expect(supported.headers.get("x-odei-api-version")).toBe("2026-01-01");
    const unsupported = await fetch(`${baseUrl}/v1/developer/workbench/OQ-22`, {
      headers: {
        Authorization: "Bearer odq_sandbox_abc123def456.secret",
        "X-ODEI-API-Version": "2025-01-01",
      },
    });
    expect(unsupported.status).toBe(400);
    expect(unsupported.headers.get("x-odei-supported-api-versions")).toBe("2026-01-01, 2026-07-01");
    expect((await unsupported.json()).error.code).toBe("UNSUPPORTED_API_VERSION");
    expect(authorizeAndConsume).toHaveBeenCalledTimes(1);
  });

  it("fails closed for missing Developer API keys and returns retry metadata for quota exhaustion", async () => {
    const authorizeAndConsume = vi.fn(async () => ({
      allowed: false,
      reason: "quota_exceeded",
      quota: {
        used: 120,
        limit: 120,
        remaining: 0,
        windowStartMs: 1_800_000_000_000,
        resetAtMs: 1_800_000_060_000,
        retryAfterMs: 12_000,
      },
    }));
    await start({ developerApiKeyService: { authorizeAndConsume } });
    const missing = await fetch(`${baseUrl}/v1/developer/workbench/OQ-22`);
    expect(missing.status).toBe(401);
    expect(authorizeAndConsume).not.toHaveBeenCalled();
    const limited = await fetch(`${baseUrl}/v1/developer/workbench/OQ-22`, {
      headers: { Authorization: "Bearer odq_sandbox_abc123def456.secret" },
    });
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("12");
    expect((await limited.json()).error.code).toBe("API_QUOTA_EXCEEDED");
  });

  it("lists Developer Platform API keys only inside the verified active workspace", async () => {
    const principal = {
      subject: "oidc|developer-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const list = vi.fn(async (scope) => {
      expect(scope).toMatchObject({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        limit: 50,
      });
      return [{ id: "key-1", prefix: "odq_sandbox_abc123def456", scopes: ["notices:read"] }];
    });
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:developer-api-keys:read",
      developerApiKeyService: { list },
    });

    const response = await fetch(`${baseUrl}/v1/admin/developer-api-keys`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [{ id: "key-1", prefix: "odq_sandbox_abc123def456", scopes: ["notices:read"] }],
    });
    expect(list).toHaveBeenCalledOnce();
  });

  it("creates Developer Platform keys using verified scope, never client-supplied tenant data", async () => {
    const principal = {
      subject: "oidc|developer-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const issue = vi.fn(async (input) => ({
      key: { id: "key-2", tenantId: input.tenantId, workspaceId: input.workspaceId, scopes: input.scopes },
      secret: "shown-once-only",
    }));
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:developer-api-keys:manage",
      sessionSecurity: { verifyMutationCsrf: async () => true },
      developerApiKeyService: { issue },
    });

    const response = await fetch(`${baseUrl}/v1/admin/developer-api-keys`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tenantId: "attacker-tenant",
        workspaceId: "attacker-workspace",
        actorId: "attacker",
        environment: "sandbox",
        scopes: ["notices:read"],
      }),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ item: { secret: "shown-once-only" } });
    expect(issue).toHaveBeenCalledWith({
      environment: "sandbox",
      scopes: ["notices:read"],
      expiresAt: undefined,
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      actorId: principal.adminUserId,
    });
  });

  it("serves Notice Board feeds only from verified workspace context", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getFeed = vi.fn(async (scope) => {
      expect(scope).toMatchObject({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        userId: principal.adminUserId,
        roles: ["workspace_admin"],
      });
      return [{ id: "notice-1", title: "Maintenance" }];
    });
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:notice:read",
      noticeBoardStore: { getFeed },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notices`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [{ id: "notice-1", title: "Maintenance" }] });
    expect(getFeed).toHaveBeenCalledOnce();
  });

  it("lists Notice Board drafts only in the authenticated administrator's active workspace", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const listDrafts = vi.fn(async (scope) => {
      expect(scope).toEqual({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        actorId: principal.adminUserId,
        limit: 25,
      });
      return [{ id: "draft-1", title: "Draft notice", status: "draft" }];
    });
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:notice:manage",
      noticeBoardStore: { listDrafts },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notices/drafts?limit=25`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [{ id: "draft-1", title: "Draft notice", status: "draft" }],
    });
    expect(listDrafts).toHaveBeenCalledOnce();
  });

  it("rejects invalid Notice Board draft limits before querying storage", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const listDrafts = vi.fn();
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:notice:manage",
      noticeBoardStore: { listDrafts },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notices/drafts?limit=101`);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "INVALID_LIMIT" } });
    expect(listDrafts).not.toHaveBeenCalled();
  });

  it("serves Notice Board notification inboxes only for the verified active workspace", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getNotificationInbox = vi.fn(async (scope) => {
      expect(scope).toEqual({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        userId: principal.adminUserId,
        limit: 50,
      });
      return [{ id: "notification-1", title: "Maintenance" }];
    });
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:notice:read",
      noticeBoardStore: { getNotificationInbox },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notice-notifications`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [{ id: "notification-1", title: "Maintenance" }],
    });
    expect(getNotificationInbox).toHaveBeenCalledOnce();
  });

  it("marks only the authenticated user's Notice Board notification as read with CSRF protection", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const markNotificationRead = vi.fn(async (scope) => {
      expect(scope).toEqual({
        notificationId: "00000000-0000-4000-8000-000000000075",
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        userId: principal.adminUserId,
      });
      return { markedRead: true, readAt: "2026-12-27T00:00:00.000Z" };
    });
    const verifyMutationCsrf = vi.fn(async () => true);
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:notice:read",
      sessionSecurity: { verifyMutationCsrf },
      noticeBoardStore: { markNotificationRead },
    });

    const response = await fetch(
      `${baseUrl}/v1/admin/notice-notifications/00000000-0000-4000-8000-000000000075/read`,
      { method: "POST" },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      item: { markedRead: true, readAt: "2026-12-27T00:00:00.000Z" },
    });
    expect(verifyMutationCsrf).toHaveBeenCalledOnce();
    expect(markNotificationRead).toHaveBeenCalledOnce();
  });

  it("rejects invalid Notice Board notification limits before querying persistence", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getNotificationInbox = vi.fn();
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async () => true,
      noticeBoardStore: { getNotificationInbox },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notice-notifications?limit=101`);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_LIMIT");
    expect(getNotificationInbox).not.toHaveBeenCalled();
  });

  it("fails closed for Notice Board requests without a branded workspace context", async () => {
    const getFeed = vi.fn();
    await start({
      authenticate: async () => ({
        subject: "oidc|notice-admin",
        adminUserId: "00000000-0000-4000-8000-000000000061",
      }),
      authorize: async () => true,
      noticeBoardStore: { getFeed },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notices`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("WORKSPACE_CONTEXT_REQUIRED");
    expect(getFeed).not.toHaveBeenCalled();
  });

  it("rejects invalid Notice Board feed limits before querying persistence", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getFeed = vi.fn();
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async () => true,
      noticeBoardStore: { getFeed },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notices?limit=201`);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_LIMIT");
    expect(getFeed).not.toHaveBeenCalled();
  });

  it("passes a bounded Notice Board search term alongside verified workspace scope", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getFeed = vi.fn(async () => []);
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async () => true,
      noticeBoardStore: { getFeed },
    });
    const response = await fetch(`${baseUrl}/v1/admin/notices?q=maintenance`);
    expect(response.status).toBe(200);
    expect(getFeed).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        search: "maintenance",
      }),
    );
  });

  it("rejects duplicate and oversized Notice Board search terms before querying storage", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getFeed = vi.fn();
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async () => true,
      noticeBoardStore: { getFeed },
    });
    for (const query of ["?q=one&q=two", `?q=${"x".repeat(121)}`]) {
      const response = await fetch(`${baseUrl}/v1/admin/notices${query}`);
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("INVALID_SEARCH");
    }
    expect(getFeed).not.toHaveBeenCalled();
  });

  it("overrides client-supplied Notice Board scope with verified context and requires CSRF", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const create = vi.fn(async (input) => input);
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:notice:manage",
      sessionSecurity: { verifyMutationCsrf: async () => true },
      noticeBoardStore: { create },
    });

    const response = await fetch(`${baseUrl}/v1/admin/notices`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tenantId: "attacker-tenant",
        workspaceId: "attacker-workspace",
        createdBy: "attacker",
        title: "Scheduled maintenance",
        body: "The service will be unavailable briefly.",
      }),
    });
    expect(response.status).toBe(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        createdBy: principal.adminUserId,
        title: "Scheduled maintenance",
      }),
    );
  });

  it("serves acknowledgement analytics only through the active workspace and manage permission", async () => {
    const principal = {
      subject: "oidc|notice-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const getAcknowledgementSummary = vi.fn(async (scope) => {
      expect(scope).toEqual({
        noticeId: "00000000-0000-4000-8000-000000000073",
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        actorId: principal.adminUserId,
      });
      return {
        found: true,
        requiresAcknowledgement: true,
        acknowledgedCount: 2,
        firstAcknowledgedAt: "2026-12-27T00:00:00.000Z",
        lastAcknowledgedAt: "2026-12-27T01:00:00.000Z",
      };
    });
    const authorize = vi.fn(async (_principal, permission) => permission === "admin:notice:manage");
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize,
      noticeBoardStore: { getAcknowledgementSummary },
    });
    const response = await fetch(
      `${baseUrl}/v1/admin/notices/00000000-0000-4000-8000-000000000073/acknowledgements`,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ acknowledgedCount: 2, requiresAcknowledgement: true });
    expect(authorize).toHaveBeenCalledWith(principal, "admin:notice:manage");
    expect(getAcknowledgementSummary).toHaveBeenCalledOnce();
  });

  it("lists WooCommerce stores only from the verified workspace context", async () => {
    const principal = {
      subject: "oidc|woocommerce-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const listForWorkspace = vi.fn(async (scope) => {
      expect(scope).toMatchObject({
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        limit: 50,
      });
      return [{ id: "store-1", status: "active" }];
    });
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:woocommerce:read",
      woocommerceStoreRegistry: { listForWorkspace },
    });

    const response = await fetch(`${baseUrl}/v1/admin/woocommerce/stores`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ items: [{ id: "store-1", status: "active" }] });
    expect(listForWorkspace).toHaveBeenCalledOnce();
  });

  it("registers WooCommerce stores with server-derived scope and opaque secret references only", async () => {
    const principal = {
      subject: "oidc|woocommerce-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const register = vi.fn(async (input) => input);
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:woocommerce:manage",
      sessionSecurity: { verifyMutationCsrf: async () => true },
      woocommerceStoreRegistry: { register },
    });

    const response = await fetch(`${baseUrl}/v1/admin/woocommerce/stores`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tenantId: "attacker-tenant",
        workspaceId: "attacker-workspace",
        actorId: "attacker",
        storeUrl: "https://shop.example.com",
        consumerKeyReference: "vault://woocommerce/shop/key",
        consumerSecretReference: "vault://woocommerce/shop/secret",
        webhookSecretReference: "vault://woocommerce/shop/webhook",
      }),
    });
    expect(response.status).toBe(201);
    expect(register).toHaveBeenCalledWith({
      storeUrl: "https://shop.example.com",
      consumerKeyReference: "vault://woocommerce/shop/key",
      consumerSecretReference: "vault://woocommerce/shop/secret",
      webhookSecretReference: "vault://woocommerce/shop/webhook",
      tenantId: principal.tenantId,
      workspaceId: principal.workspaceId,
      actorId: principal.adminUserId,
    });
  });

  it("requires CSRF before changing a WooCommerce store status", async () => {
    const principal = {
      subject: "oidc|woocommerce-admin",
      adminUserId: "00000000-0000-4000-8000-000000000061",
      tenantId: "00000000-0000-4000-8000-000000000062",
      workspaceId: "00000000-0000-4000-8000-000000000063",
    };
    const context = createCoreRequestContext({
      principal,
      membership: {
        membershipId: "00000000-0000-4000-8000-000000000064",
        adminUserId: principal.adminUserId,
        tenantId: principal.tenantId,
        workspaceId: principal.workspaceId,
        role: "workspace_admin",
      },
    });
    const setStatus = vi.fn();
    await start({
      authenticate: async (request) => {
        request.coreContext = context;
        return principal;
      },
      authorize: async (_principal, permission) => permission === "admin:woocommerce:manage",
      sessionSecurity: { verifyMutationCsrf: async () => false },
      woocommerceStoreRegistry: { setStatus },
    });

    const response = await fetch(
      `${baseUrl}/v1/admin/woocommerce/stores/00000000-0000-4000-8000-000000000065/status`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "suspended" }),
      },
    );
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("CSRF_INVALID");
    expect(setStatus).not.toHaveBeenCalled();
  });

  it("returns the authenticated administrator's database-assigned permission snapshot", async () => {
    const principal = { subject: "oidc|verified-admin" };
    const authorize = async (_principal, permission) => permission === "admin:read";
    authorize.listPermissions = vi.fn(async (authenticatedPrincipal) => {
      expect(authenticatedPrincipal).toBe(principal);
      return ["module:read", "research:run", "config:write"];
    });
    await start({ authenticate: async () => principal, authorize });

    const response = await fetch(`${baseUrl}/v1/admin/permissions`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      permissionKeys: ["module:read", "research:run", "config:write"],
    });
    expect(authorize.listPermissions).toHaveBeenCalledOnce();
  });

  it("denies permission snapshots to principals without module-read access", async () => {
    const authorize = async () => false;
    authorize.listPermissions = vi.fn(async () => ["module:read"]);
    await start({
      authenticate: async () => ({ subject: "oidc|unprivileged" }),
      authorize,
    });

    const response = await fetch(`${baseUrl}/v1/admin/permissions`);
    expect(response.status).toBe(403);
    expect(authorize.listPermissions).not.toHaveBeenCalled();
  });

  it("serves a minimal public liveness response with security headers and request correlation", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
  });

  it("keeps readiness closed until an explicit dependency probe succeeds", async () => {
    await start({ readiness: async () => false });
    const response = await fetch(`${baseUrl}/v1/ready`);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "not_ready" });
  });

  it("does not expose administrative routes when identity adapters are absent", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("AUTHENTICATION_UNAVAILABLE");
  });

  it("fails closed when the audit writer is missing or unavailable", async () => {
    let authenticated = false;
    await start({
      auditWriter: null,
      authenticate: async () => {
        authenticated = true;
        return { subject: "admin-1" };
      },
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("AUDIT_UNAVAILABLE");
    expect(authenticated).toBe(false);
  });

  it("records unauthenticated denials before returning 401", async () => {
    const events = [];
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => null,
      authorize: async () => true,
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(401);
    expect(events).toHaveLength(1);
    expect(events[0].action).toBe("admin.read.denied");
    expect(events[0].outcome).toBe("denied");
    expect(events[0].actorId).toBeNull();
    expect(events[0].targetReference).toBe("/v1/admin/dashboard");
    expect(events[0].requestId).toBe(response.headers.get("x-request-id"));
  });

  it("records successful administrative reads before returning data", async () => {
    const events = [];
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(200);
    expect(events).toHaveLength(1);
    expect(events[0].action).toBe("admin.read.succeeded");
    expect(events[0].outcome).toBe("success");
    expect(events[0].actorId).toBe("00000000-0000-4000-8000-000000000051");
    expect(events[0].metadata.totalModules).toBe(24);
  });

  it("rejects unauthenticated administrative reads", async () => {
    await start({ authenticate: async () => null, authorize: async () => true });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("rejects principals without the administrative read permission", async () => {
    await start({ authenticate: async () => ({ subject: "user-1" }), authorize: async () => false });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("computes MAD counts from the authoritative registry and projects only approved fields", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async (_principal, permission) => permission === "admin:read",
      registry: { getModules: async () => records },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.totalModules).toBe(24);
    expect(body.verifiedBuilt).toBe(1);
    expect(body.remaining).toBe(23);
    expect(body.completionPercent).toBe(4);
    expect(body.source).toBe("authoritative-registry");
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);

    const modulesResponse = await fetch(`${baseUrl}/v1/admin/modules?q=OQ-02`);
    const modulesBody = await modulesResponse.json();
    expect(modulesBody.total).toBe(1);
    expect(modulesBody.items[0].id).toBe("OQ-02");
    expect(JSON.stringify(modulesBody)).not.toContain("must never leave");
    expect(JSON.stringify(modulesBody)).not.toContain("secretValue");
  });

  it("validates module filters and refuses malformed authoritative registries", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    const invalidFilter = await fetch(`${baseUrl}/v1/admin/modules?status=unknown`);
    expect(invalidFilter.status).toBe(400);

    records.pop();
    const invalidRegistry = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(invalidRegistry.status).toBe(503);
    expect((await invalidRegistry.json()).error.code).toBe("REGISTRY_UNAVAILABLE");
  });

  it("refuses to count a Verified built module without all six evidence categories", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    records[0].evidence = records[0].evidence.filter((item) => item.kind !== "security_review");
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("REGISTRY_UNAVAILABLE");
  });

  it("does not report readiness when identity or registry adapters are missing", async () => {
    await start({ readiness: async () => true });
    const response = await fetch(`${baseUrl}/v1/ready`);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "not_ready" });
  });

  it("does not disclose adapter exceptions in administrative responses", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      registry: {
        getModules: async () => {
          throw new Error("database password leaked");
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(body).not.toContain("database password");
    expect(body).toContain("Authoritative module data is unavailable.");
  });

  it("serves audited configuration metadata without exposing secret values", async () => {
    const events = [];
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:configuration:read",
      configurationRegistry: {
        getVariables: async () => [
          {
            name: "VERCEL_TOKEN",
            classification: "secret",
            scope: "odeiquant-admin",
            environment: "preview",
            secretReference: "secret://opaque/vercel-token",
            targets: ["vercel-preview"],
            syncState: "synced",
            lastSyncedAt: "2026-12-04T00:00:00.000Z",
            secretValue: "must-never-be-returned",
          },
        ],
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/configuration/variables`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0].secretReference).toBe("secret://opaque/vercel-token");
    expect(JSON.stringify(body)).not.toContain("must-never-be-returned");
    expect(JSON.stringify(body)).not.toContain("secretValue");
    expect(events[0].action).toBe("admin.configuration.read.succeeded");
    expect(events[0].metadata.returnedCount).toBe(1);
  });

  it("requires the dedicated configuration read permission", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async (_principal, permission) => permission === "admin:read",
      configurationRegistry: { getVariables: async () => [] },
    });
    const response = await fetch(`${baseUrl}/v1/admin/configuration/variables`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("serves audited synthetic demo-data metadata with consistent global state", async () => {
    const events = [];
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:demo-data:read",
      demoDataRegistry: {
        getSnapshot: async () => ({
          enabled: true,
          visible: false,
          datasets: [
            {
              id: "00000000-0000-4000-8000-000000000091",
              scopeId: "integration-tests",
              synthetic: true,
              state: "hidden",
              createdAt: "2026-12-04T00:00:00.000Z",
            },
          ],
        }),
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/demo-data`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.enabled).toBe(true);
    expect(body.visible).toBe(false);
    expect(body.datasets[0].synthetic).toBe(true);
    expect(events[0].action).toBe("admin.demo_data.read.succeeded");
  });

  it("rejects demo-data summaries that contradict the underlying dataset states", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      demoDataRegistry: {
        getSnapshot: async () => ({
          enabled: false,
          visible: false,
          datasets: [
            {
              id: "00000000-0000-4000-8000-000000000092",
              scopeId: "integration-tests",
              synthetic: true,
              state: "ready",
            },
          ],
        }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/admin/demo-data`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("DEMO_DATA_UNAVAILABLE");
  });

  it("serves an audited, allowlisted change-request approval queue", async () => {
    const events = [];
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:change_request:read",
      changeRequestService: {
        listRequests: async ({ state, limit }) => {
          expect(state).toBe("awaiting-approval");
          expect(limit).toBe(100);
          return [
            {
              id: "00000000-0000-4000-8000-000000000061",
              requesterId: "00000000-0000-4000-8000-000000000051",
              operation: "environment_variable.sync",
              targetReference: "vercel:preview:odei",
              requestFingerprint: "a".repeat(64),
              changeReason: "Update preview configuration after review.",
              state: "awaiting-approval",
              createdAt: "2026-12-04T00:00:00.000Z",
              updatedAt: "2026-12-04T00:00:00.000Z",
              approvalCount: 0,
              payload: { secretReference: "secret://must-not-be-returned" },
              idempotencyKey: "must-not-be-returned",
            },
          ];
        },
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/change-requests?state=awaiting-approval`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0].operation).toBe("environment_variable.sync");
    expect(JSON.stringify(body)).not.toContain("secret://");
    expect(JSON.stringify(body)).not.toContain("idempotencyKey");
    expect(events[0].action).toBe("admin.change_request.list.succeeded");
    expect(events[0].metadata.returnedCount).toBe(1);
  });

  it("rejects an unknown change-request state filter without querying the queue", async () => {
    const events = [];
    let queried = false;
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:change_request:read",
      changeRequestService: {
        listRequests: async () => {
          queried = true;
          return [];
        },
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/change-requests?state=deleted`);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("INVALID_FILTER");
    expect(queried).toBe(false);
    expect(events[0].action).toBe("admin.change_request.list.invalid_filter");
    expect(events[0].outcome).toBe("denied");
  });

  it("requires the dedicated change-request read permission", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async (_principal, permission) => permission === "admin:read",
      changeRequestService: { listRequests: async () => [] },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("fails closed on malformed change-request summaries", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      changeRequestService: {
        listRequests: async () => [
          {
            id: "not-a-uuid",
            requesterId: "00000000-0000-4000-8000-000000000051",
            operation: "environment_variable.sync",
            targetReference: "vercel:preview:odei",
            requestFingerprint: "invalid",
            changeReason: "Review the request.",
            state: "awaiting-approval",
            createdAt: "invalid",
            updatedAt: "invalid",
            approvalCount: 0,
          },
        ],
      },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("CHANGE_REQUESTS_UNAVAILABLE");
  });

  it("executes change-request creation only after session-bound CSRF verification", async () => {
    const events = [];
    const createRequest = vi.fn(async (input) => ({
      id: "00000000-0000-4000-8000-000000000061",
      requesterId: input.requesterId,
      operation: input.operation,
      state: "awaiting-approval",
    }));
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:change_request:create",
      sessionSecurity: {
        verifyMutationCsrf: async (request) => request.headers["x-odei-csrf-token"] === "valid-csrf",
      },
      changeRequestService: { createRequest, decideRequest: vi.fn(), cancelRequest: vi.fn() },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-ODEI-CSRF-Token": "valid-csrf" },
      body: JSON.stringify({
        idempotencyKey: "request-key-000001",
        operation: "environment_variable.sync",
        targetReference: "vercel:preview:odei",
        changeReason: "Update preview environment configuration.",
        payload: { environment: "preview" },
      }),
    });
    expect(response.status).toBe(200);
    expect((await response.json()).item.state).toBe("awaiting-approval");
    expect(createRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requesterId: "00000000-0000-4000-8000-000000000051",
        operation: "environment_variable.sync",
      }),
    );
    expect(events.at(-1).action).toBe("admin.change_request.mutation.succeeded");
  });

  it("rejects change-request mutations when session-bound CSRF verification fails", async () => {
    const createRequest = vi.fn();
    await start({
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async () => true,
      sessionSecurity: { verifyMutationCsrf: async () => false },
      changeRequestService: { createRequest, decideRequest: vi.fn(), cancelRequest: vi.fn() },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-ODEI-CSRF-Token": "invalid" },
      body: "{}",
    });
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("CSRF_INVALID");
    expect(createRequest).not.toHaveBeenCalled();
  });

  it("keeps every documented change-request mutation route explicitly disabled and audited", async () => {
    const events = [];
    const checkedPermissions = [];
    let serviceCalls = 0;
    const mutation = async () => {
      serviceCalls += 1;
    };
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async () => ({
        subject: "verified-admin-subject",
        adminUserId: "00000000-0000-4000-8000-000000000051",
      }),
      authorize: async (_principal, permission) => {
        checkedPermissions.push(permission);
        return true;
      },
      changeRequestService: {
        createRequest: mutation,
        decideRequest: mutation,
        cancelRequest: mutation,
      },
    });

    const paths = [
      "/v1/admin/change-requests",
      "/v1/admin/change-requests/00000000-0000-4000-8000-000000000061/decision",
      "/v1/admin/change-requests/00000000-0000-4000-8000-000000000061/cancel",
    ];
    for (const path of paths) {
      const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterId: "attacker-controlled", decision: "approved" }),
      });
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe("MUTATION_SECURITY_NOT_CONFIGURED");
    }

    expect(serviceCalls).toBe(0);
    expect(checkedPermissions).toEqual([
      "admin:change_request:create",
      "admin:change_request:decide",
      "admin:change_request:cancel",
    ]);
    expect(events).toHaveLength(3);
    expect(events.every((event) => event.actorId === "00000000-0000-4000-8000-000000000051")).toBe(true);
    expect(events.every((event) => event.action === "admin.change_request.mutation.disabled")).toBe(true);
    expect(
      events.every((event) => event.metadata.reason === "session_bound_csrf_verifier_not_configured"),
    ).toBe(true);
  });

  it("denies unauthenticated and unprivileged mutation attempts before the disabled-route response", async () => {
    const events = [];
    let serviceCalls = 0;
    await start({
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      authenticate: async (request) =>
        request.headers.authorization === "Bearer valid"
          ? { subject: "verified-admin-subject", adminUserId: "00000000-0000-4000-8000-000000000051" }
          : null,
      authorize: async (_principal, permission) => permission === "admin:change_request:create",
      changeRequestService: {
        createRequest: async () => {
          serviceCalls += 1;
        },
      },
    });

    const unauthenticated = await fetch(`${baseUrl}/v1/admin/change-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(unauthenticated.status).toBe(401);

    const forbidden = await fetch(
      `${baseUrl}/v1/admin/change-requests/00000000-0000-4000-8000-000000000061/decision`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer valid" },
        body: "{}",
      },
    );
    expect(forbidden.status).toBe(403);
    expect(serviceCalls).toBe(0);
    expect(events.map((event) => event.outcome)).toEqual(["denied", "denied"]);
    expect(events[0].metadata.reason).toBe("unauthenticated");
    expect(events[1].metadata.permission).toBe("admin:change_request:decide");
  });

  it("does not acknowledge disabled mutations when the audit writer is unavailable", async () => {
    await start({
      auditWriter: {
        write: async () => {
          throw new Error("audit unavailable");
        },
      },
      changeRequestService: {
        createRequest: async () => {
          throw new Error("must not run");
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("AUDIT_UNAVAILABLE");
  });

  it("records a MAC variable metadata change for independent approval without accepting secret values", async () => {
    const created = {
      id: "00000000-0000-4000-8000-000000000092",
      state: "awaiting-approval",
      createdAt: "2026-12-12T00:00:00.000Z",
      replayed: false,
    };
    const createRequest = vi.fn(async () => created);
    const authorize = vi.fn(async (_principal, permission) => permission === "admin:configuration:manage");
    const verifyMutationCsrf = vi.fn(async () => true);
    await start({
      authenticate: async () => ({
        adminUserId: "00000000-0000-4000-8000-000000000072",
        subject: "verified-admin-subject",
      }),
      authorize,
      sessionSecurity: { verifyMutationCsrf },
      changeRequestService: { createRequest },
    });
    const response = await fetch(`${baseUrl}/v1/admin/configuration/variable-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "configuration-variable-000001",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 34).toString("base64url"),
      },
      body: JSON.stringify({
        variableName: "API_ENDPOINT",
        classification: "confidential",
        scope: "admin-api",
        environment: "preview",
        secretReference: "secret://odei/preview/api-endpoint",
        changeReason: "Register the approved preview API endpoint reference.",
      }),
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({
      operationId: created.id,
      state: "awaiting-approval",
      acceptedAt: created.createdAt,
      replayed: false,
    });
    expect(authorize).toHaveBeenCalledWith(
      expect.objectContaining({ adminUserId: "00000000-0000-4000-8000-000000000072" }),
      "admin:configuration:manage",
    );
    expect(verifyMutationCsrf).toHaveBeenCalledOnce();
    expect(createRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: "environment_variable.set",
        targetReference: "configuration:variable:API_ENDPOINT:admin-api:preview",
        payload: {
          variableName: "API_ENDPOINT",
          classification: "confidential",
          scope: "admin-api",
          environment: "preview",
          secretReference: "secret://odei/preview/api-endpoint",
        },
      }),
    );
  });

  it("rejects plaintext configuration values before creating a change request", async () => {
    const createRequest = vi.fn(async () => ({}));
    await start({
      authenticate: async () => ({
        adminUserId: "00000000-0000-4000-8000-000000000072",
        subject: "verified-admin-subject",
      }),
      authorize: async () => true,
      sessionSecurity: { verifyMutationCsrf: async () => true },
      changeRequestService: { createRequest },
    });
    const response = await fetch(`${baseUrl}/v1/admin/configuration/variable-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "configuration-variable-000002",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 35).toString("base64url"),
      },
      body: JSON.stringify({
        variableName: "API_ENDPOINT",
        classification: "secret",
        scope: "admin-api",
        environment: "preview",
        secretReference: "plaintext-secret-value",
        changeReason: "Register the approved preview API endpoint reference.",
      }),
    });
    expect(response.status).toBe(400);
    expect(createRequest).not.toHaveBeenCalled();
  });

  it("records a Vercel environment sync approval request without executing a provider mutation", async () => {
    const created = {
      id: "00000000-0000-4000-8000-000000000091",
      state: "awaiting-approval",
      createdAt: "2026-12-12T00:00:00.000Z",
      replayed: false,
    };
    const createRequest = vi.fn(async () => created);
    const authorize = vi.fn(async (_principal, permission) => permission === "admin:configuration:sync");
    const verifyMutationCsrf = vi.fn(async () => true);
    await start({
      authenticate: async () => ({
        adminUserId: "00000000-0000-4000-8000-000000000072",
        subject: "verified-admin-subject",
      }),
      authorize,
      sessionSecurity: { verifyMutationCsrf },
      changeRequestService: { createRequest },
      configurationRegistry: {
        getVariables: async () => [
          {
            name: "MARKET_DATA_KEY",
            classification: "secret",
            scope: "odei-preview",
            environment: "preview",
            secretReference: "secret://odei/preview/api-key",
          },
        ],
      },
      allowedVercelTargets: ["prj_odeiquant_preview"],
    });
    const response = await fetch(`${baseUrl}/v1/admin/configuration/sync-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "vercel-sync-request-000001",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 31).toString("base64url"),
      },
      body: JSON.stringify({
        targetId: "prj_odeiquant_preview",
        environment: "preview",
        variableReferences: ["secret://odei/preview/api-key"],
        changeReason: "Synchronize the approved preview environment references.",
      }),
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({
      operationId: created.id,
      state: "awaiting-approval",
      acceptedAt: created.createdAt,
      replayed: false,
    });
    expect(authorize).toHaveBeenCalledWith(
      expect.objectContaining({ adminUserId: "00000000-0000-4000-8000-000000000072" }),
      "admin:configuration:sync",
    );
    expect(verifyMutationCsrf).toHaveBeenCalledOnce();
    expect(createRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        requesterId: "00000000-0000-4000-8000-000000000072",
        operation: "environment_variable.sync",
        targetReference: "vercel:project:preview:prj_odeiquant_preview",
        payload: {
          scope: "odei-preview",
          target: {
            projectId: "prj_odeiquant_preview",
            environment: "preview",
          },
          variables: [
            {
              variableName: "MARKET_DATA_KEY",
              classification: "secret",
              secretReference: "secret://odei/preview/api-key",
            },
          ],
        },
      }),
    );
  });

  it("rejects plaintext configuration values and production sync requests", async () => {
    const createRequest = vi.fn(async () => ({}));
    await start({
      authenticate: async () => ({
        adminUserId: "00000000-0000-4000-8000-000000000072",
        subject: "verified-admin-subject",
      }),
      authorize: async () => true,
      sessionSecurity: { verifyMutationCsrf: async () => true },
      changeRequestService: { createRequest },
    });
    for (const payload of [
      {
        targetId: "prj_odeiquant_preview",
        environment: "preview",
        variableReferences: ["plaintext-secret-value"],
        changeReason: "Synchronize the approved preview environment references.",
      },
      {
        targetId: "prj_odeiquant_preview",
        environment: "production",
        variableReferences: ["secret://odei/preview/api-key"],
        changeReason: "Synchronize the approved preview environment references.",
      },
    ]) {
      const response = await fetch(`${baseUrl}/v1/admin/configuration/sync-requests`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "vercel-sync-request-000002",
          "X-ODEI-CSRF-Token": Buffer.alloc(32, 32).toString("base64url"),
        },
        body: JSON.stringify(payload),
      });
      expect(response.status).toBe(400);
    }
    const notAllowlisted = await fetch(`${baseUrl}/v1/admin/configuration/sync-requests`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "vercel-sync-request-000003",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 33).toString("base64url"),
      },
      body: JSON.stringify({
        targetId: "prj_not_allowlisted",
        environment: "preview",
        variableReferences: ["secret://odei/preview/api-key"],
        changeReason: "Synchronize the approved preview environment references.",
      }),
    });
    expect(notAllowlisted.status).toBe(403);
    expect((await notAllowlisted.json()).error.code).toBe("VERCEL_TARGET_NOT_ALLOWLISTED");
    expect(createRequest).not.toHaveBeenCalled();
  });

  it("executes a CSRF-protected, permission-checked synthetic demo-data operation", async () => {
    const operation = {
      operationId: "00000000-0000-4000-8000-000000000073",
      state: "succeeded",
      acceptedAt: "2026-12-12T00:00:00.000Z",
      replayed: false,
    };
    const requestOperation = vi.fn(async () => operation);
    const authorize = vi.fn(async (_principal, permission) => permission === "admin:demo-data:manage");
    const verifyMutationCsrf = vi.fn(async () => true);
    await start({
      authenticate: async () => ({
        adminUserId: "00000000-0000-4000-8000-000000000072",
        subject: "verified-admin-subject",
      }),
      authorize,
      sessionSecurity: { verifyMutationCsrf },
      demoDataRegistry: { requestOperation },
    });
    const response = await fetch(`${baseUrl}/v1/admin/demo-data/operations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "demo-data-operation-00000001",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 25).toString("base64url"),
      },
      body: JSON.stringify({
        action: "hide",
        scopeId: "integration-test",
        datasetId: "00000000-0000-4000-8000-000000000071",
        changeReason: "Hide the synthetic integration fixture.",
      }),
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual(operation);
    expect(authorize).toHaveBeenCalledWith(
      expect.objectContaining({ adminUserId: "00000000-0000-4000-8000-000000000072" }),
      "admin:demo-data:manage",
    );
    expect(verifyMutationCsrf).toHaveBeenCalledOnce();
    expect(requestOperation).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "00000000-0000-4000-8000-000000000072",
        action: "hide",
        idempotencyKey: "demo-data-operation-00000001",
      }),
    );
  });

  it("requires separate removal permission before accepting a removal request", async () => {
    const requestOperation = vi.fn(async () => ({}));
    await start({
      authenticate: async () => ({
        adminUserId: "00000000-0000-4000-8000-000000000072",
        subject: "verified-admin-subject",
      }),
      authorize: async (_principal, permission) => permission === "admin:demo-data:manage",
      sessionSecurity: { verifyMutationCsrf: async () => true },
      demoDataRegistry: { requestOperation },
    });
    const response = await fetch(`${baseUrl}/v1/admin/demo-data/operations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "demo-data-operation-00000002",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 26).toString("base64url"),
      },
      body: JSON.stringify({
        action: "remove",
        scopeId: "integration-test",
        datasetId: "00000000-0000-4000-8000-000000000071",
        confirmation: "REMOVE 00000000-0000-4000-8000-000000000071",
        changeReason: "Remove the synthetic integration fixture.",
      }),
    });
    expect(response.status).toBe(403);
    expect(requestOperation).not.toHaveBeenCalled();
  });

  it("answers allowlisted browser preflight requests for bearer-authenticated GETs", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
      },
    });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("access-control-allow-origin")).toBe("https://admin.odeiquant.example");
    expect(response.headers.get("access-control-allow-credentials")).toBe("true");
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toContain("Authorization");
    expect(response.headers.get("access-control-max-age")).toBe("600");
    expect(response.headers.get("vary")).toContain("Access-Control-Request-Headers");
  });

  it("rejects preflight methods, headers and paths outside the read-only API surface", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const origin = "https://admin.odeiquant.example";
    const post = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "POST" },
    });
    expect(post.status).toBe(405);
    expect((await post.json()).error.code).toBe("CORS_METHOD_NOT_ALLOWED");

    for (const path of [
      "/v1/admin/configuration/sync-requests",
      "/v1/admin/configuration/variable-requests",
      "/v1/admin/demo-data/operations",
    ]) {
      const mutationPreflight = await fetch(`${baseUrl}${path}`, {
        method: "OPTIONS",
        headers: {
          Origin: origin,
          "Access-Control-Request-Method": "POST",
          "Access-Control-Request-Headers": "authorization, content-type, x-csrf-token, idempotency-key",
        },
      });
      expect(mutationPreflight.status).toBe(204);
      expect(mutationPreflight.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
      expect(mutationPreflight.headers.get("access-control-allow-headers")).toContain("X-CSRF-Token");
      expect(mutationPreflight.headers.get("access-control-allow-headers")).toContain("Idempotency-Key");
    }

    const unknownHeader = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization, x-untrusted-header",
      },
    });
    expect(unknownHeader.status).toBe(400);
    expect((await unknownHeader.json()).error.code).toBe("CORS_HEADER_NOT_ALLOWED");

    const unknownPath = await fetch(`${baseUrl}/v1/admin/write-secrets`, {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "GET" },
    });
    expect(unknownPath.status).toBe(404);
  });

  it("rejects preflight requests from origins outside the allowlist", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://attacker.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
      },
    });
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("ORIGIN_NOT_ALLOWED");
  });

  it("allows only explicitly configured browser origins", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const denied = await fetch(`${baseUrl}/v1/health`, { headers: { Origin: "https://attacker.example" } });
    expect(denied.status).toBe(403);
    const allowed = await fetch(`${baseUrl}/v1/health`, {
      headers: { Origin: "https://admin.odeiquant.example" },
    });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://admin.odeiquant.example");
    expect(allowed.headers.get("access-control-allow-credentials")).toBe("true");
  });
  it("starts OIDC login with a browser-bound HttpOnly state cookie and a pinned authorization origin", async () => {
    const state = Buffer.alloc(32, 1).toString("base64url");
    const nonce = Buffer.alloc(32, 2).toString("base64url");
    const challenge = Buffer.alloc(32, 3).toString("base64url");
    const params = new URLSearchParams({
      response_type: "code",
      client_id: "odei-admin",
      redirect_uri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
      scope: "openid",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    const events = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
        beginLogin: async () => ({
          state,
          authorizationUrl: `https://identity.example.test/authorize?${params}`,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/start`, {
      redirect: "manual",
      headers: { Origin: "https://admin.odeiquant.example" },
    });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(`https://identity.example.test/authorize?${params}`);
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((value) => value.startsWith(`__Host-odei_oidc_state=${state};`))).toBe(true);
    expect(
      cookies.some(
        (value) => value.includes("HttpOnly") && value.includes("Secure") && value.includes("SameSite=Lax"),
      ),
    ).toBe(true);
    expect(events[0].action).toBe("admin.oidc.login.started");
  });

  it("rejects duplicate OIDC authorization parameters before redirecting the browser", async () => {
    const state = Buffer.alloc(32, 11).toString("base64url");
    const nonce = Buffer.alloc(32, 12).toString("base64url");
    const challenge = Buffer.alloc(32, 13).toString("base64url");
    const params = new URLSearchParams({
      response_type: "code",
      client_id: "odei-admin",
      redirect_uri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
      scope: "openid",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    params.append("nonce", Buffer.alloc(32, 14).toString("base64url"));
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
        beginLogin: async () => ({
          state,
          authorizationUrl: `https://identity.example.test/authorize?${params}`,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/start`, { redirect: "manual" });
    expect(response.status).toBe(503);
    expect(response.headers.get("location")).toBeNull();
  });

  it("rejects an OIDC authorization redirect outside the configured provider origin", async () => {
    const state = Buffer.alloc(32, 4).toString("base64url");
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        beginLogin: async () => ({
          state,
          authorizationUrl: `https://attacker.example/authorize?state=${state}&response_type=code&code_challenge_method=S256&nonce=${state}&code_challenge=${state}`,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/start`, { redirect: "manual" });
    expect(response.status).toBe(503);
    expect(response.headers.get("location")).toBeNull();
  });

  it("binds OIDC callback to the initiating browser cookie and issues session plus readable CSRF cookies", async () => {
    const state = Buffer.alloc(32, 5).toString("base64url");
    const csrf = Buffer.alloc(32, 6).toString("base64url");
    const sessionId = Buffer.alloc(32, 7).toString("base64url");
    let callbackRequest;
    const events = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        beginLogin: async () => ({}),
        callback: {
          handle: async (request) => {
            callbackRequest = request;
            return {
              status: 200,
              headers: {
                "set-cookie": `__Host-odei_admin_session=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`,
              },
              body: {
                csrfToken: csrf,
                expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
                redirectTo: "/admin",
              },
            };
          },
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/callback?state=${state}&code=authorization-code`, {
      redirect: "manual",
      headers: {
        Origin: "https://identity.example.test",
        Cookie: `__Host-odei_oidc_state=${state}`,
      },
    });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin");
    expect(callbackRequest.headers.origin).toBeUndefined();
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((value) => value.startsWith(`__Host-odei_admin_session=${sessionId};`))).toBe(true);
    expect(
      cookies.some(
        (value) => value.startsWith(`__Host-odei_admin_csrf=${csrf};`) && !value.includes("HttpOnly"),
      ),
    ).toBe(true);
    expect(cookies.some((value) => value.startsWith("__Host-odei_oidc_state=;"))).toBe(true);
    expect(events[0].action).toBe("admin.oidc.callback.succeeded");
  });

  it("rejects missing or mismatched browser state before invoking the OIDC callback", async () => {
    const state = Buffer.alloc(32, 8).toString("base64url");
    const callback = vi.fn(async () => ({ status: 200 }));
    await start({
      auditWriter: { write: async () => ({}) },
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        beginLogin: async () => ({}),
        callback: { handle: callback },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/callback?state=${state}&code=authorization-code`, {
      redirect: "manual",
      headers: { Cookie: `__Host-odei_oidc_state=${Buffer.alloc(32, 9).toString("base64url")}` },
    });
    expect(response.status).toBe(401);
    expect(callback).not.toHaveBeenCalled();
    expect(
      response.headers.getSetCookie().some((value) => value.startsWith("__Host-odei_oidc_state=;")),
    ).toBe(true);
  });

  it("reports the authenticated server session and whether OIDC sign-in is available", async () => {
    const principal = {
      adminUserId: "00000000-0000-4000-8000-000000000024",
      selectedWorkspaceId: "00000000-0000-4000-8000-000000000021",
    };
    const authenticate = vi.fn(async (request) => {
      expect(request.headers.cookie).toContain("__Host-odei_admin_session=opaque");
      return principal;
    });
    await start({
      sessionSecurity: { authenticate },
      oidcLogin: {
        beginLogin: vi.fn(),
        callback: { handle: vi.fn() },
        authorizationOrigins: ["https://identity.odeiquant.example"],
      },
    });

    const response = await fetch(`${baseUrl}/v1/auth/session`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: true,
      loginAvailable: true,
      selectedWorkspaceId: principal.selectedWorkspaceId,
    });
    expect(authenticate).toHaveBeenCalledOnce();
  });

  it("reports a signed-out state when no session cookie or OIDC configuration exists", async () => {
    await start({ sessionSecurity: { authenticate: async () => null } });
    const response = await fetch(`${baseUrl}/v1/auth/session`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: false,
      loginAvailable: false,
      selectedWorkspaceId: null,
    });
  });

  it("returns service unavailable when session status cannot be read", async () => {
    await start({
      sessionSecurity: {
        authenticate: async () => {
          throw new Error("database unavailable");
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/session`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("ADMIN_SESSION_UNAVAILABLE");
  });

  it("lists active workspace memberships for the authenticated administrative session", async () => {
    const principal = { adminUserId: "00000000-0000-4000-8000-000000000024" };
    const snapshot = {
      items: [
        {
          tenantId: "00000000-0000-4000-8000-000000000022",
          tenantName: "Example Tenant",
          workspaceId: "00000000-0000-4000-8000-000000000021",
          workspaceName: "Research Workspace",
          membershipId: "00000000-0000-4000-8000-000000000023",
          role: "workspace_admin",
        },
      ],
      selectedWorkspaceId: "00000000-0000-4000-8000-000000000021",
      selectedWorkspaceRole: "workspace_admin",
      hasMore: false,
      nextCursor: null,
    };
    const calls = [];
    await start({
      sessionSecurity: {
        authenticate: async (request) => {
          calls.push({ action: "authenticate", cookie: request.headers.cookie });
          return principal;
        },
        listWorkspaces: async (authenticatedPrincipal, cursor) => {
          calls.push({ action: "list", principal: authenticatedPrincipal, cursor });
          return snapshot;
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(snapshot);
    expect(calls.map((call) => call.action)).toEqual(["authenticate", "list"]);
    expect(calls[1].principal).toBe(principal);
    expect(calls[1].cursor).toBeNull();
  });

  it("passes a valid workspace cursor and rejects malformed cursors", async () => {
    const cursor = "00000000-0000-4000-8000-000000000099";
    const listWorkspaces = vi.fn(async (_principal, receivedCursor) => ({
      items: [],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: true,
      nextCursor: receivedCursor,
    }));
    await start({
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
        listWorkspaces,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces?cursor=${cursor}`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: true,
      nextCursor: cursor,
    });
    expect(listWorkspaces).toHaveBeenCalledWith(
      expect.objectContaining({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
      cursor,
    );

    const malformed = await fetch(`${baseUrl}/v1/auth/workspaces?cursor=bad`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(malformed.status).toBe(400);
    expect(listWorkspaces).toHaveBeenCalledOnce();
  });

  it("requires an authenticated session for workspace discovery", async () => {
    const listWorkspaces = vi.fn(async () => ({
      items: [],
      selectedWorkspaceId: null,
      hasMore: false,
      nextCursor: null,
    }));
    await start({
      sessionSecurity: {
        authenticate: async () => null,
        listWorkspaces,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces`);
    expect(response.status).toBe(401);
    expect(listWorkspaces).not.toHaveBeenCalled();
  });

  it("allows workspace-discovery preflight only for GET", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "accept",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
  });

  it("selects a workspace from the authenticated session using CSRF and database-derived membership", async () => {
    const csrf = Buffer.alloc(32, 21).toString("base64url");
    const workspaceId = "00000000-0000-4000-8000-000000000021";
    const selected = {
      tenantId: "00000000-0000-4000-8000-000000000022",
      workspaceId,
      membershipId: "00000000-0000-4000-8000-000000000023",
      role: "workspace_admin",
    };
    const calls = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async (request) => {
          calls.push({ action: "authenticate", cookie: request.headers.cookie });
          return { adminUserId: "00000000-0000-4000-8000-000000000024" };
        },
        verifyMutationCsrf: async (request) => request.headers["x-odei-csrf-token"] === csrf,
        selectWorkspace: async (principal, selectedId) => {
          calls.push({ action: "select", principal, selectedId });
          return selectedId === workspaceId ? selected : null;
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "Content-Type": "application/json",
        "X-ODEI-CSRF-Token": csrf,
      },
      body: JSON.stringify({ workspaceId }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(selected);
    expect(calls.map((call) => call.action)).toEqual(["authenticate", "select"]);
    expect(calls[1].selectedId).toBe(workspaceId);
    expect(calls[1].principal.adminUserId).toBe("00000000-0000-4000-8000-000000000024");
  });

  it("rejects client-supplied tenant, role or extra workspace-selection fields", async () => {
    const selectWorkspace = vi.fn(async () => ({}));
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
        verifyMutationCsrf: async () => true,
        selectWorkspace,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "Content-Type": "application/json",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 22).toString("base64url"),
      },
      body: JSON.stringify({
        workspaceId: "00000000-0000-4000-8000-000000000021",
        tenantId: "00000000-0000-4000-8000-000000000022",
        role: "tenant_owner",
      }),
    });
    expect(response.status).toBe(400);
    expect(selectWorkspace).not.toHaveBeenCalled();
  });

  it("requires CSRF validation before workspace selection and rejects untrusted membership", async () => {
    const selectWorkspace = vi.fn(async () => null);
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
        verifyMutationCsrf: async () => false,
        selectWorkspace,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "Content-Type": "application/json",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 23).toString("base64url"),
      },
      body: JSON.stringify({ workspaceId: "00000000-0000-4000-8000-000000000021" }),
    });
    expect(response.status).toBe(403);
    expect(selectWorkspace).not.toHaveBeenCalled();
  });

  it("allows workspace-selection preflight only for POST and the CSRF/content-type headers", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type, x-odei-csrf-token",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toContain("Content-Type");
  });

  it("revokes an administrative session on logout only after origin and CSRF verification", async () => {
    const calls = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
        verifyMutationCsrf: async (request) =>
          request.headers["x-odei-csrf-token"] === Buffer.alloc(32, 10).toString("base64url"),
        revokeCurrentSession: async (principal) => {
          calls.push(principal);
          return true;
        },
      },
      auditWriter: {
        write: async (event) => {
          calls.push(event);
        },
      },
    });
    const csrf = Buffer.alloc(32, 10).toString("base64url");
    const response = await fetch(`${baseUrl}/v1/auth/logout`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "X-ODEI-CSRF-Token": csrf,
      },
    });
    expect(response.status).toBe(204);
    expect(calls.some((value) => value.action === "admin.session.logout.succeeded")).toBe(true);
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((value) => value.startsWith("__Host-odei_admin_session=;"))).toBe(true);
    expect(cookies.some((value) => value.startsWith("__Host-odei_admin_csrf=;"))).toBe(true);
  });

  it("does not revoke sessions when logout CSRF validation fails", async () => {
    const revoke = vi.fn(async () => true);
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
        verifyMutationCsrf: async () => false,
        revokeCurrentSession: revoke,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/logout`, {
      method: "POST",
      headers: { Origin: "https://admin.odeiquant.example", Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(403);
    expect(revoke).not.toHaveBeenCalled();
  });

  it("allows only the explicit logout POST preflight and CSRF header", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/auth/logout`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "x-odei-csrf-token",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toContain("X-ODEI-CSRF-Token");
  });
});

describe("public module reports", () => {
  it("serves all 24 module reports with passing self-checks and no credentials", async () => {
    const audited = [];
    await start({
      auditWriter: {
        write: async (event) => {
          audited.push(event);
          return { auditEventId: "test-audit-id", occurredAt: "2026-12-04T00:00:00.000Z" };
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/module-reports`);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const body = await response.json();
    expect(body.modules).toHaveLength(24);
    expect(body.summary).toMatchObject({ totalModules: 24, implemented: 24, selfChecksPassing: 24 });
    expect(body.modules.every((report) => report.selfCheck.status === "pass")).toBe(true);
    expect(audited).toEqual([]);
  });

  it("serves a single module report and rejects unknown identifiers", async () => {
    await start();
    const found = await fetch(`${baseUrl}/v1/module-reports/OQ-19`);
    expect(found.status).toBe(200);
    const report = await found.json();
    expect(report.id).toBe("OQ-19");
    expect(report.implementation.engine).toBe("server/modules/ledger.mjs");
    expect(report.selfCheck.status).toBe("pass");

    const missing = await fetch(`${baseUrl}/v1/module-reports/OQ-25`);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("NOT_FOUND");

    const traversal = await fetch(`${baseUrl}/v1/module-reports/..%2Fadmin%2Fdashboard`);
    expect(traversal.status).toBe(404);
  });

  it("refuses to mutate a read-only module report", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/module-reports`, { method: "POST" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect((await response.json()).error.code).toBe("METHOD_NOT_ALLOWED");
  });
});

describe("public module workbench", () => {
  it("calculates a served module without credentials or audit records", async () => {
    const audited = [];
    await start({
      auditWriter: {
        write: async (event) => {
          audited.push(event);
          return { auditEventId: "test-audit-id", occurredAt: "2026-12-07T00:00:00.000Z" };
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/workbench/OQ-08?x=1,2,3,4,5&y=2,4,6,8,10`);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const body = await response.json();
    expect(body.module).toBe("OQ-08");
    expect(body.result.slope).toBeCloseTo(2, 10);
    expect(audited).toEqual([]);
  });

  it("rejects an unknown module, a mutation and invalid input", async () => {
    await start();
    const missing = await fetch(`${baseUrl}/v1/workbench/OQ-25?instrument=AAPL`);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("NOT_FOUND");

    const mutation = await fetch(`${baseUrl}/v1/workbench/OQ-08`, { method: "POST" });
    expect(mutation.status).toBe(405);
    expect(mutation.headers.get("allow")).toBe("GET");

    const invalid = await fetch(`${baseUrl}/v1/workbench/OQ-08?x=1,1,1&y=1,2,3`);
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error.code).toBe("INVALID_INPUT");
  });
});

describe("provider webhook HTTP ingress", () => {
  it("passes bounded raw request bytes and normalized headers to the provider verifier", async () => {
    const receive = vi.fn(async ({ headers, rawBody }) => {
      expect(headers["x-provider-signature"]).toBe("signed-value");
      expect(Buffer.from(rawBody).toString("utf8")).toBe('{"event":"settled"}');
      return { accepted: true, status: 202, reason: null };
    });
    await start({ webhookHandlers: { "provider-a": { receive } } });
    const response = await fetch(`${baseUrl}/v1/webhooks/provider-a`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-provider-signature": "signed-value" },
      body: '{"event":"settled"}',
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ accepted: true });
    expect(receive).toHaveBeenCalledOnce();
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects unknown providers and non-POST methods", async () => {
    await start({ webhookHandlers: { "provider-a": { receive: vi.fn() } } });
    const missing = await fetch(`${baseUrl}/v1/webhooks/provider-b`, {
      method: "POST",
      body: "{}",
    });
    expect(missing.status).toBe(404);
    const method = await fetch(`${baseUrl}/v1/webhooks/provider-a`);
    expect(method.status).toBe(405);
    expect(method.headers.get("allow")).toBe("POST");
  });

  it("rejects oversized webhook bodies before invoking the provider handler", async () => {
    const receive = vi.fn();
    await start({ webhookHandlers: { "provider-a": { receive } } });
    const response = await fetch(`${baseUrl}/v1/webhooks/provider-a`, {
      method: "POST",
      body: new Uint8Array(1_048_577),
    });
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(receive).not.toHaveBeenCalled();
  });

  it("sanitizes provider handler failures and validates handler registration", async () => {
    await expect(start({ webhookHandlers: { "bad provider": { receive: vi.fn() } } })).rejects.toThrow(
      /valid ID/,
    );
    await start({
      webhookHandlers: {
        "provider-a": {
          receive: vi.fn(async () => {
            throw new Error("private verifier detail");
          }),
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/webhooks/provider-a`, {
      method: "POST",
      body: "{}",
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ accepted: false, reason: "webhook_handler_unavailable" }starts invitation OIDC from a POST body without placing the bearer token in the URL", async () => {
    const state = Buffer.alloc(32, 21).toString("base64url");
    const nonce = Buffer.alloc(32, 22).toString("base64url");
    const challenge = Buffer.alloc(32, 23).toString("base64url");
    const invitationToken = Buffer.alloc(32, 24).toString("base64url");
    const params = new URLSearchParams({
      response_type: "code",
      client_id: "odei-admin",
      redirect_uri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
      scope: "openid",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    const beginLogin = vi.fn(async () => ({
      state,
      authorizationUrl: `https://identity.example.test/authorize?${params}`,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    }));
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
        beginLogin,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/start`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ invitationToken }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual({
      authorizationUrl: `https://identity.example.test/authorize?${params}`,
    });
    expect(beginLogin).toHaveBeenCalledWith({ invitationToken });
    expect(
      response.headers.getSetCookie().some((value) => value.startsWith(`__Host-odei_oidc_state=${state};`)),
    ).toBe(true);
    expect(response.url).not.toContain(invitationToken);
  });

  it("rejects duplicate OIDC authorization parameters before redirecting the browser", async () => {
    const state = Buffer.alloc(32, 11).toString("base64url");
    const nonce = Buffer.alloc(32, 12).toString("base64url");
    const challenge = Buffer.alloc(32, 13).toString("base64url");
    const params = new URLSearchParams({
      response_type: "code",
      client_id: "odei-admin",
      redirect_uri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
      scope: "openid",
      state,
      nonce,
      code_challenge: challenge,
      code_challenge_method: "S256",
    });
    params.append("nonce", Buffer.alloc(32, 14).toString("base64url"));
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
        beginLogin: async () => ({
          state,
          authorizationUrl: `https://identity.example.test/authorize?${params}`,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/start`, { redirect: "manual" });
    expect(response.status).toBe(503);
    expect(response.headers.get("location")).toBeNull();
  });

  it("rejects an OIDC authorization redirect outside the configured provider origin", async () => {
    const state = Buffer.alloc(32, 4).toString("base64url");
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        beginLogin: async () => ({
          state,
          authorizationUrl: `https://attacker.example/authorize?state=${state}&response_type=code&code_challenge_method=S256&nonce=${state}&code_challenge=${state}`,
          expiresAt: new Date(Date.now() + 300_000).toISOString(),
        }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/start`, { redirect: "manual" });
    expect(response.status).toBe(503);
    expect(response.headers.get("location")).toBeNull();
  });

  it("binds OIDC callback to the initiating browser cookie and issues session plus readable CSRF cookies", async () => {
    const state = Buffer.alloc(32, 5).toString("base64url");
    const csrf = Buffer.alloc(32, 6).toString("base64url");
    const sessionId = Buffer.alloc(32, 7).toString("base64url");
    let callbackRequest;
    const events = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      auditWriter: {
        write: async (event) => {
          events.push(event);
        },
      },
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        beginLogin: async () => ({}),
        callback: {
          handle: async (request) => {
            callbackRequest = request;
            return {
              status: 200,
              headers: {
                "set-cookie": `__Host-odei_admin_session=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`,
              },
              body: {
                csrfToken: csrf,
                expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
                redirectTo: "/admin",
              },
            };
          },
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/callback?state=${state}&code=authorization-code`, {
      redirect: "manual",
      headers: {
        Origin: "https://identity.example.test",
        Cookie: `__Host-odei_oidc_state=${state}`,
      },
    });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/admin");
    expect(callbackRequest.headers.origin).toBeUndefined();
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((value) => value.startsWith(`__Host-odei_admin_session=${sessionId};`))).toBe(true);
    expect(
      cookies.some(
        (value) => value.startsWith(`__Host-odei_admin_csrf=${csrf};`) && !value.includes("HttpOnly"),
      ),
    ).toBe(true);
    expect(cookies.some((value) => value.startsWith("__Host-odei_oidc_state=;"))).toBe(true);
    expect(events[0].action).toBe("admin.oidc.callback.succeeded");
  });

  it("rejects missing or mismatched browser state before invoking the OIDC callback", async () => {
    const state = Buffer.alloc(32, 8).toString("base64url");
    const callback = vi.fn(async () => ({ status: 200 }));
    await start({
      auditWriter: { write: async () => ({}) },
      oidcLogin: {
        authorizationOrigins: ["https://identity.example.test"],
        beginLogin: async () => ({}),
        callback: { handle: callback },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/oidc/callback?state=${state}&code=authorization-code`, {
      redirect: "manual",
      headers: { Cookie: `__Host-odei_oidc_state=${Buffer.alloc(32, 9).toString("base64url")}` },
    });
    expect(response.status).toBe(401);
    expect(callback).not.toHaveBeenCalled();
    expect(
      response.headers.getSetCookie().some((value) => value.startsWith("__Host-odei_oidc_state=;")),
    ).toBe(true);
  });

  it("reports the authenticated server session and whether OIDC sign-in is available", async () => {
    const principal = {
      adminUserId: "00000000-0000-4000-8000-000000000024",
      selectedWorkspaceId: "00000000-0000-4000-8000-000000000021",
    };
    const authenticate = vi.fn(async (request) => {
      expect(request.headers.cookie).toContain("__Host-odei_admin_session=opaque");
      return principal;
    });
    await start({
      sessionSecurity: { authenticate },
      oidcLogin: {
        beginLogin: vi.fn(),
        callback: { handle: vi.fn() },
        authorizationOrigins: ["https://identity.odeiquant.example"],
      },
    });

    const response = await fetch(`${baseUrl}/v1/auth/session`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: true,
      loginAvailable: true,
      selectedWorkspaceId: principal.selectedWorkspaceId,
    });
    expect(authenticate).toHaveBeenCalledOnce();
  });

  it("reports a signed-out state when no session cookie or OIDC configuration exists", async () => {
    await start({ sessionSecurity: { authenticate: async () => null } });
    const response = await fetch(`${baseUrl}/v1/auth/session`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      authenticated: false,
      loginAvailable: false,
      selectedWorkspaceId: null,
    });
  });

  it("returns service unavailable when session status cannot be read", async () => {
    await start({
      sessionSecurity: {
        authenticate: async () => {
          throw new Error("database unavailable");
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/session`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("ADMIN_SESSION_UNAVAILABLE");
  });

  it("lists active workspace memberships for the authenticated administrative session", async () => {
    const principal = { adminUserId: "00000000-0000-4000-8000-000000000024" };
    const snapshot = {
      items: [
        {
          tenantId: "00000000-0000-4000-8000-000000000022",
          tenantName: "Example Tenant",
          workspaceId: "00000000-0000-4000-8000-000000000021",
          workspaceName: "Research Workspace",
          membershipId: "00000000-0000-4000-8000-000000000023",
          role: "workspace_admin",
        },
      ],
      selectedWorkspaceId: "00000000-0000-4000-8000-000000000021",
      selectedWorkspaceRole: "workspace_admin",
      hasMore: false,
      nextCursor: null,
    };
    const calls = [];
    await start({
      sessionSecurity: {
        authenticate: async (request) => {
          calls.push({ action: "authenticate", cookie: request.headers.cookie });
          return principal;
        },
        listWorkspaces: async (authenticatedPrincipal, cursor) => {
          calls.push({ action: "list", principal: authenticatedPrincipal, cursor });
          return snapshot;
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(snapshot);
    expect(calls.map((call) => call.action)).toEqual(["authenticate", "list"]);
    expect(calls[1].principal).toBe(principal);
    expect(calls[1].cursor).toBeNull();
  });

  it("passes a valid workspace cursor and rejects malformed cursors", async () => {
    const cursor = "00000000-0000-4000-8000-000000000099";
    const listWorkspaces = vi.fn(async (_principal, receivedCursor) => ({
      items: [],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: true,
      nextCursor: receivedCursor,
    }));
    await start({
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
        listWorkspaces,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces?cursor=${cursor}`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      items: [],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: true,
      nextCursor: cursor,
    });
    expect(listWorkspaces).toHaveBeenCalledWith(
      expect.objectContaining({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
      cursor,
    );

    const malformed = await fetch(`${baseUrl}/v1/auth/workspaces?cursor=bad`, {
      headers: { Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(malformed.status).toBe(400);
    expect(listWorkspaces).toHaveBeenCalledOnce();
  });

  it("requires an authenticated session for workspace discovery", async () => {
    const listWorkspaces = vi.fn(async () => ({
      items: [],
      selectedWorkspaceId: null,
      hasMore: false,
      nextCursor: null,
    }));
    await start({
      sessionSecurity: {
        authenticate: async () => null,
        listWorkspaces,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces`);
    expect(response.status).toBe(401);
    expect(listWorkspaces).not.toHaveBeenCalled();
  });

  it("allows workspace-discovery preflight only for GET", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/auth/workspaces`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "accept",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
  });

  it("selects a workspace from the authenticated session using CSRF and database-derived membership", async () => {
    const csrf = Buffer.alloc(32, 21).toString("base64url");
    const workspaceId = "00000000-0000-4000-8000-000000000021";
    const selected = {
      tenantId: "00000000-0000-4000-8000-000000000022",
      workspaceId,
      membershipId: "00000000-0000-4000-8000-000000000023",
      role: "workspace_admin",
    };
    const calls = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async (request) => {
          calls.push({ action: "authenticate", cookie: request.headers.cookie });
          return { adminUserId: "00000000-0000-4000-8000-000000000024" };
        },
        verifyMutationCsrf: async (request) => request.headers["x-odei-csrf-token"] === csrf,
        selectWorkspace: async (principal, selectedId) => {
          calls.push({ action: "select", principal, selectedId });
          return selectedId === workspaceId ? selected : null;
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "Content-Type": "application/json",
        "X-ODEI-CSRF-Token": csrf,
      },
      body: JSON.stringify({ workspaceId }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(selected);
    expect(calls.map((call) => call.action)).toEqual(["authenticate", "select"]);
    expect(calls[1].selectedId).toBe(workspaceId);
    expect(calls[1].principal.adminUserId).toBe("00000000-0000-4000-8000-000000000024");
  });

  it("rejects client-supplied tenant, role or extra workspace-selection fields", async () => {
    const selectWorkspace = vi.fn(async () => ({}));
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
        verifyMutationCsrf: async () => true,
        selectWorkspace,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "Content-Type": "application/json",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 22).toString("base64url"),
      },
      body: JSON.stringify({
        workspaceId: "00000000-0000-4000-8000-000000000021",
        tenantId: "00000000-0000-4000-8000-000000000022",
        role: "tenant_owner",
      }),
    });
    expect(response.status).toBe(400);
    expect(selectWorkspace).not.toHaveBeenCalled();
  });

  it("requires CSRF validation before workspace selection and rejects untrusted membership", async () => {
    const selectWorkspace = vi.fn(async () => null);
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000024" }),
        verifyMutationCsrf: async () => false,
        selectWorkspace,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "Content-Type": "application/json",
        "X-ODEI-CSRF-Token": Buffer.alloc(32, 23).toString("base64url"),
      },
      body: JSON.stringify({ workspaceId: "00000000-0000-4000-8000-000000000021" }),
    });
    expect(response.status).toBe(403);
    expect(selectWorkspace).not.toHaveBeenCalled();
  });

  it("allows workspace-selection preflight only for POST and the CSRF/content-type headers", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-selection`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type, x-odei-csrf-token",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toContain("Content-Type");
  });

  it("revokes an administrative session on logout only after origin and CSRF verification", async () => {
    const calls = [];
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
        verifyMutationCsrf: async (request) =>
          request.headers["x-odei-csrf-token"] === Buffer.alloc(32, 10).toString("base64url"),
        revokeCurrentSession: async (principal) => {
          calls.push(principal);
          return true;
        },
      },
      auditWriter: {
        write: async (event) => {
          calls.push(event);
        },
      },
    });
    const csrf = Buffer.alloc(32, 10).toString("base64url");
    const response = await fetch(`${baseUrl}/v1/auth/logout`, {
      method: "POST",
      headers: {
        Origin: "https://admin.odeiquant.example",
        Cookie: "__Host-odei_admin_session=opaque",
        "X-ODEI-CSRF-Token": csrf,
      },
    });
    expect(response.status).toBe(204);
    expect(calls.some((value) => value.action === "admin.session.logout.succeeded")).toBe(true);
    const cookies = response.headers.getSetCookie();
    expect(cookies.some((value) => value.startsWith("__Host-odei_admin_session=;"))).toBe(true);
    expect(cookies.some((value) => value.startsWith("__Host-odei_admin_csrf=;"))).toBe(true);
  });

  it("does not revoke sessions when logout CSRF validation fails", async () => {
    const revoke = vi.fn(async () => true);
    await start({
      allowedOrigins: ["https://admin.odeiquant.example"],
      sessionSecurity: {
        authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
        verifyMutationCsrf: async () => false,
        revokeCurrentSession: revoke,
      },
    });
    const response = await fetch(`${baseUrl}/v1/auth/logout`, {
      method: "POST",
      headers: { Origin: "https://admin.odeiquant.example", Cookie: "__Host-odei_admin_session=opaque" },
    });
    expect(response.status).toBe(403);
    expect(revoke).not.toHaveBeenCalled();
  });

  it("allows only the explicit logout POST preflight and CSRF header", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/auth/logout`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "x-odei-csrf-token",
      },
    });
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-methods")).toBe("POST, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toContain("X-ODEI-CSRF-Token");
  });
});

describe("public module reports", () => {
  it("serves all 24 module reports with passing self-checks and no credentials", async () => {
    const audited = [];
    await start({
      auditWriter: {
        write: async (event) => {
          audited.push(event);
          return { auditEventId: "test-audit-id", occurredAt: "2026-12-04T00:00:00.000Z" };
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/module-reports`);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const body = await response.json();
    expect(body.modules).toHaveLength(24);
    expect(body.summary).toMatchObject({ totalModules: 24, implemented: 24, selfChecksPassing: 24 });
    expect(body.modules.every((report) => report.selfCheck.status === "pass")).toBe(true);
    expect(audited).toEqual([]);
  });

  it("serves a single module report and rejects unknown identifiers", async () => {
    await start();
    const found = await fetch(`${baseUrl}/v1/module-reports/OQ-19`);
    expect(found.status).toBe(200);
    const report = await found.json();
    expect(report.id).toBe("OQ-19");
    expect(report.implementation.engine).toBe("server/modules/ledger.mjs");
    expect(report.selfCheck.status).toBe("pass");

    const missing = await fetch(`${baseUrl}/v1/module-reports/OQ-25`);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("NOT_FOUND");

    const traversal = await fetch(`${baseUrl}/v1/module-reports/..%2Fadmin%2Fdashboard`);
    expect(traversal.status).toBe(404);
  });

  it("refuses to mutate a read-only module report", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/module-reports`, { method: "POST" });
    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET");
    expect((await response.json()).error.code).toBe("METHOD_NOT_ALLOWED");
  });
});

describe("public module workbench", () => {
  it("calculates a served module without credentials or audit records", async () => {
    const audited = [];
    await start({
      auditWriter: {
        write: async (event) => {
          audited.push(event);
          return { auditEventId: "test-audit-id", occurredAt: "2026-12-07T00:00:00.000Z" };
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/workbench/OQ-08?x=1,2,3,4,5&y=2,4,6,8,10`);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    const body = await response.json();
    expect(body.module).toBe("OQ-08");
    expect(body.result.slope).toBeCloseTo(2, 10);
    expect(audited).toEqual([]);
  });

  it("rejects an unknown module, a mutation and invalid input", async () => {
    await start();
    const missing = await fetch(`${baseUrl}/v1/workbench/OQ-25?instrument=AAPL`);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("NOT_FOUND");

    const mutation = await fetch(`${baseUrl}/v1/workbench/OQ-08`, { method: "POST" });
    expect(mutation.status).toBe(405);
    expect(mutation.headers.get("allow")).toBe("GET");

    const invalid = await fetch(`${baseUrl}/v1/workbench/OQ-08?x=1,1,1&y=1,2,3`);
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error.code).toBe("INVALID_INPUT");
  });
});

describe("provider webhook HTTP ingress", () => {
  it("passes bounded raw request bytes and normalized headers to the provider verifier", async () => {
    const receive = vi.fn(async ({ headers, rawBody }) => {
      expect(headers["x-provider-signature"]).toBe("signed-value");
      expect(Buffer.from(rawBody).toString("utf8")).toBe('{"event":"settled"}');
      return { accepted: true, status: 202, reason: null };
    });
    await start({ webhookHandlers: { "provider-a": { receive } } });
    const response = await fetch(`${baseUrl}/v1/webhooks/provider-a`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-provider-signature": "signed-value" },
      body: '{"event":"settled"}',
    });
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ accepted: true });
    expect(receive).toHaveBeenCalledOnce();
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("rejects unknown providers and non-POST methods", async () => {
    await start({ webhookHandlers: { "provider-a": { receive: vi.fn() } } });
    const missing = await fetch(`${baseUrl}/v1/webhooks/provider-b`, {
      method: "POST",
      body: "{}",
    });
    expect(missing.status).toBe(404);
    const method = await fetch(`${baseUrl}/v1/webhooks/provider-a`);
    expect(method.status).toBe(405);
    expect(method.headers.get("allow")).toBe("POST");
  });

  it("rejects oversized webhook bodies before invoking the provider handler", async () => {
    const receive = vi.fn();
    await start({ webhookHandlers: { "provider-a": { receive } } });
    const response = await fetch(`${baseUrl}/v1/webhooks/provider-a`, {
      method: "POST",
      body: new Uint8Array(1_048_577),
    });
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(receive).not.toHaveBeenCalled();
  });

  it("sanitizes provider handler failures and validates handler registration", async () => {
    await expect(start({ webhookHandlers: { "bad provider": { receive: vi.fn() } } })).rejects.toThrow(
      /valid ID/,
    );
    await start({
      webhookHandlers: {
        "provider-a": {
          receive: vi.fn(async () => {
            throw new Error("private verifier detail");
          }),
        },
      },
    });
    const response = await fetch(`${baseUrl}/v1/webhooks/provider-a`, {
      method: "POST",
      body: "{}",
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ accepted: false, reason: "webhook_handler_unavailable" });
  });
  it("scopes workspace invitation list, create and revoke to the selected workspace admin", async () => {
    const ids = {
      actor: "11111111-1111-4111-8111-111111111111",
      tenant: "22222222-2222-4222-8222-222222222222",
      workspace: "33333333-3333-4333-8333-333333333333",
      invitation: "44444444-4444-4444-8444-444444444444",
    };
    const principal = {
      adminUserId: ids.actor,
      issuer: "https://identity.example.test",
      subject: "workspace-admin-subject",
      selectedWorkspaceId: ids.workspace,
    };
    const sessionSecurity = {
      authenticate: vi.fn(async () => principal),
      listWorkspaces: vi.fn(async () => ({
        selectedWorkspaceId: ids.workspace,
        items: [{ tenantId: ids.tenant, workspaceId: ids.workspace, role: "workspace_admin" }],
      })),
      verifyMutationCsrf: vi.fn(async () => true),
    };
    const workspaceInvitations = {
      list: vi.fn(async () => [
        { invitationId: ids.invitation, email: "member@example.test", role: "workspace_viewer" },
      ]),
      create: vi.fn(async () => ({
        invitationId: ids.invitation,
        email: "member@example.test",
        role: "workspace_viewer",
        expiresAt: "2026-12-31T12:05:00.000Z",
        deliveryState: "not_configured",
        token: Buffer.alloc(32, 4).toString("base64url"),
      })),
      revoke: vi.fn(async () => true),
    };
    await start({ sessionSecurity, workspaceInvitations });
    const listed = await fetch(`${baseUrl}/v1/auth/workspace-invitations`);
    expect(listed.status).toBe(200);
    expect(await listed.json()).toMatchObject({ items: [{ invitationId: ids.invitation }] });

    const created = await fetch(`${baseUrl}/v1/auth/workspace-invitations`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-odei-csrf-token": "valid-csrf-token" },
      body: JSON.stringify({ email: "Member@Example.test", role: "workspace_viewer" }),
    });
    expect(created.status).toBe(201);
    const createdBody = await created.json();
    expect(createdBody.invitationToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(createdBody.deliveryState).toBe("not_configured");
    expect(workspaceInvitations.create).toHaveBeenCalledWith({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer: principal.issuer,
      email: "Member@Example.test",
      role: "workspace_viewer",
    });

    const revoked = await fetch(`${baseUrl}/v1/auth/workspace-invitations/${ids.invitation}`, {
      method: "DELETE",
      headers: { "x-odei-csrf-token": "valid-csrf-token" },
    });
    expect(revoked.status).toBe(200);
    expect(await revoked.json()).toEqual({ revoked: true });
    expect(workspaceInvitations.revoke).toHaveBeenCalledWith({
      tenantId: ids.tenant,
      workspaceId: ids.workspace,
      actorId: ids.actor,
      issuer: principal.issuer,
      invitationId: ids.invitation,
    });
    expect(sessionSecurity.verifyMutationCsrf).toHaveBeenCalledTimes(2);
  });

  it("denies invitation administration to non-admin workspace members", async () => {
    const sessionSecurity = {
      authenticate: vi.fn(async () => ({
        adminUserId: "11111111-1111-4111-8111-111111111111",
        issuer: "https://identity.example.test",
        selectedWorkspaceId: "33333333-3333-4333-8333-333333333333",
      })),
      listWorkspaces: vi.fn(async () => ({
        selectedWorkspaceId: "33333333-3333-4333-8333-333333333333",
        items: [
          {
            tenantId: "22222222-2222-4222-8222-222222222222",
            workspaceId: "33333333-3333-4333-8333-333333333333",
            role: "workspace_viewer",
          },
        ],
      })),
      verifyMutationCsrf: vi.fn(async () => true),
    };
    const workspaceInvitations = {
      list: vi.fn(),
      create: vi.fn(),
      revoke: vi.fn(),
    };
    await start({ sessionSecurity, workspaceInvitations });
    const response = await fetch(`${baseUrl}/v1/auth/workspace-invitations`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("WORKSPACE_ADMIN_REQUIRED");
    expect(workspaceInvitations.list).not.toHaveBeenCalled();
  });
});
