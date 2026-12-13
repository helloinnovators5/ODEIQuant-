import { describe, expect, it, vi } from "vitest";
import { createAdminSessionRequestSecurity } from "./admin-session-request-security.mjs";

const sessionId = Buffer.alloc(32, 9).toString("base64url");
const csrfToken = Buffer.alloc(32, 8).toString("base64url");
const cookie = `__Host-odei_admin_session=${sessionId}`;
const origin = "https://admin.odeiquant.example";
const session = {
  adminUserId: "11111111-1111-4111-8111-111111111111",
  subject: "verified-oidc-subject",
  issuer: "https://identity.example.test",
  authTime: Math.floor(Date.now() / 1000) - 5,
  mfaContext: "urn:odei:mfa",
  selectedWorkspaceId: null,
};

function createSecurity(overrides = {}, workspaceSelectionService) {
  const sessionService = {
    getSession: vi.fn(async () => session),
    verifyCsrfToken: vi.fn(async () => true),
    revokeSession: vi.fn(async () => true),
    ...overrides,
  };
  return {
    sessionService,
    security: createAdminSessionRequestSecurity({
      sessionService,
      workspaceSelectionService,
      allowedOrigins: [origin],
    }),
  };
}

describe("administrative session request security", () => {
  it("authenticates only a valid opaque cookie backed by an active session", async () => {
    const { security, sessionService } = createSecurity();
    const principal = await security.authenticate({ headers: { cookie } });
    expect(principal).toMatchObject({
      adminUserId: session.adminUserId,
      subject: session.subject,
      issuer: session.issuer,
      mfaContext: session.mfaContext,
      selectedWorkspaceId: null,
    });
    expect(sessionService.getSession).toHaveBeenCalledWith(sessionId);
    expect(JSON.stringify(principal)).not.toContain(sessionId);
  });

  it("lists only workspaces returned by the session-bound membership service", async () => {
    const item = {
      tenantId: "22222222-2222-4222-8222-222222222222",
      tenantName: "Example Tenant",
      workspaceId: "33333333-3333-4333-8333-333333333333",
      workspaceName: "Research Workspace",
      membershipId: "44444444-4444-4444-8444-444444444444",
      role: "workspace_admin",
    };
    const workspaceSelectionService = {
      listWorkspaces: vi.fn(async () => ({
        items: [item],
        hasMore: false,
        nextCursor: null,
        selectedWorkspaceRole: null,
      })),
    };
    const { security } = createSecurity({}, workspaceSelectionService);
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(security.listWorkspaces(principal)).resolves.toEqual({
      items: [item],
      selectedWorkspaceId: null,
      selectedWorkspaceRole: null,
      hasMore: false,
      nextCursor: null,
    });
    expect(workspaceSelectionService.listWorkspaces).toHaveBeenCalledWith({
      sessionId,
      actorId: session.adminUserId,
      cursor: null,
    });
    await expect(security.listWorkspaces({ ...principal })).resolves.toBeNull();
    await expect(security.listWorkspaces(principal, "not-a-uuid")).resolves.toBeNull();
  });

  it("returns the selected membership role from the authenticated session, independent of pagination", async () => {
    const workspaceSelectionService = {
      listWorkspaces: vi.fn(async () => ({
        items: [],
        hasMore: false,
        nextCursor: null,
        selectedWorkspaceRole: "workspace_viewer",
      })),
    };
    const { security } = createSecurity(
      {
        getSession: vi.fn(async () => ({
          ...session,
          selectedWorkspaceId: "33333333-3333-4333-8333-333333333333",
        })),
      },
      workspaceSelectionService,
    );
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(security.listWorkspaces(principal)).resolves.toMatchObject({
      selectedWorkspaceId: "33333333-3333-4333-8333-333333333333",
      selectedWorkspaceRole: "workspace_viewer",
    });
  });

  it("rejects malformed workspace discovery results and database failures", async () => {
    const malformed = createSecurity(
      {},
      {
        listWorkspaces: vi.fn(async () => ({
          items: [{ tenantId: "bad" }],
          hasMore: false,
          selectedWorkspaceRole: null,
        })),
      },
    );
    const principal = await malformed.security.authenticate({ headers: { cookie } });
    await expect(malformed.security.listWorkspaces(principal)).rejects.toThrow(
      "Administrative workspace discovery is unavailable.",
    );

    const unavailable = createSecurity(
      {},
      {
        listWorkspaces: vi.fn(async () => {
          throw new Error("private database detail");
        }),
      },
    );
    const unavailablePrincipal = await unavailable.security.authenticate({ headers: { cookie } });
    await expect(unavailable.security.listWorkspaces(unavailablePrincipal)).rejects.toThrow(
      "Administrative workspace discovery is unavailable.",
    );
  });

  it("exposes only database-selected workspace state and binds selection to the authenticated cookie principal", async () => {
    const selection = {
      tenantId: "22222222-2222-4222-8222-222222222222",
      workspaceId: "33333333-3333-4333-8333-333333333333",
      membershipId: "44444444-4444-4444-8444-444444444444",
      role: "workspace_admin",
    };
    const workspaceSelectionService = {
      selectWorkspace: vi.fn(async () => selection),
    };
    const { security } = createSecurity({}, workspaceSelectionService);
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(security.selectWorkspace(principal, selection.workspaceId)).resolves.toEqual(selection);
    expect(workspaceSelectionService.selectWorkspace).toHaveBeenCalledWith({
      sessionId,
      actorId: session.adminUserId,
      workspaceId: selection.workspaceId,
    });
    await expect(security.selectWorkspace({ ...principal }, selection.workspaceId)).resolves.toBeNull();
    await expect(security.selectWorkspace(principal, "not-a-uuid")).resolves.toBeNull();

    const persisted = createSecurity({
      getSession: vi.fn(async () => ({ ...session, selectedWorkspaceId: selection.workspaceId })),
    });
    await expect(persisted.security.authenticate({ headers: { cookie } })).resolves.toMatchObject({
      selectedWorkspaceId: selection.workspaceId,
    });
  });

  it("fails closed when session-bound workspace selection persistence is unavailable", async () => {
    const workspaceSelectionService = {
      selectWorkspace: vi.fn(async () => {
        throw new Error("database detail");
      }),
    };
    const { security } = createSecurity({}, workspaceSelectionService);
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(security.selectWorkspace(principal, "33333333-3333-4333-8333-333333333333")).rejects.toThrow(
      "Administrative workspace selection is unavailable.",
    );
  });

  it("rejects malformed persisted identity and authentication metadata", async () => {
    for (const invalidSession of [
      { ...session, adminUserId: "not-a-uuid" },
      { ...session, subject: "" },
      { ...session, subject: "bad\nsubject" },
      { ...session, issuer: "http://identity.example.test" },
      { ...session, issuer: "https://identity.example.test/path?unexpected=1" },
      { ...session, authTime: new Date().toISOString() },
      { ...session, authTime: Math.floor(Date.now() / 1000) + 3_600 },
      { ...session, mfaContext: "" },
    ]) {
      const { security } = createSecurity({ getSession: vi.fn(async () => invalidSession) });
      await expect(security.authenticate({ headers: { cookie } })).resolves.toBeNull();
    }
  });

  it("does not query the session store for missing or malformed cookies", async () => {
    const { security, sessionService } = createSecurity();
    await expect(security.authenticate({ headers: {} })).resolves.toBeNull();
    await expect(
      security.authenticate({ headers: { cookie: "__Host-odei_admin_session=bad" } }),
    ).resolves.toBeNull();
    expect(sessionService.getSession).not.toHaveBeenCalled();
  });

  it("rejects expired, revoked, or otherwise unavailable sessions", async () => {
    const { security } = createSecurity({ getSession: vi.fn(async () => null) });
    await expect(security.authenticate({ headers: { cookie } })).resolves.toBeNull();
  });

  it("requires the same authenticated principal, cookie, trusted origin and CSRF token", async () => {
    const { security, sessionService } = createSecurity();
    const principal = await security.authenticate({ headers: { cookie } });
    const request = {
      method: "POST",
      headers: {
        cookie,
        origin,
        "sec-fetch-site": "same-origin",
        "x-odei-csrf-token": csrfToken,
      },
    };
    await expect(security.verifyMutationCsrf(request, principal)).resolves.toBe(true);
    expect(sessionService.verifyCsrfToken).toHaveBeenCalledWith(sessionId, csrfToken);
    await expect(security.verifyMutationCsrf(request, { ...principal })).resolves.toBe(false);
  });

  it("rejects missing or untrusted origin, cross-site fetches, token and cookie mismatches", async () => {
    const { security, sessionService } = createSecurity();
    const principal = await security.authenticate({ headers: { cookie } });
    const valid = {
      method: "POST",
      headers: { cookie, origin, "x-odei-csrf-token": csrfToken },
    };
    for (const request of [
      { ...valid, headers: { ...valid.headers, origin: undefined } },
      { ...valid, headers: { ...valid.headers, origin: "https://attacker.example" } },
      { ...valid, headers: { ...valid.headers, "sec-fetch-site": "cross-site" } },
      { ...valid, headers: { ...valid.headers, "x-odei-csrf-token": "bad" } },
      { ...valid, headers: { ...valid.headers, "x-odei-csrf-token": `${"A".repeat(42)}B` } },
      { ...valid, headers: { ...valid.headers, cookie: "__Host-odei_admin_session=bad" } },
    ]) {
      await expect(security.verifyMutationCsrf(request, principal)).resolves.toBe(false);
    }
    expect(sessionService.verifyCsrfToken).not.toHaveBeenCalled();
  });

  it("rejects non-mutating methods and principals from another authenticator", async () => {
    const { security } = createSecurity();
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(
      security.verifyMutationCsrf(
        {
          method: "GET",
          headers: { cookie, origin, "x-odei-csrf-token": csrfToken },
        },
        principal,
      ),
    ).resolves.toBe(false);
    await expect(
      security.verifyMutationCsrf(
        {
          method: "POST",
          headers: { cookie, origin, "x-odei-csrf-token": csrfToken },
        },
        {},
      ),
    ).resolves.toBe(false);
  });

  it("fails closed when session lookup or CSRF persistence is unavailable", async () => {
    const lookup = createSecurity({
      getSession: vi.fn(async () => {
        throw new Error("db details");
      }),
    });
    await expect(lookup.security.authenticate({ headers: { cookie } })).rejects.toThrow(
      "Administrative session authentication is unavailable.",
    );

    const csrf = createSecurity({
      verifyCsrfToken: vi.fn(async () => {
        throw new Error("db details");
      }),
    });
    const principal = await csrf.security.authenticate({ headers: { cookie } });
    await expect(
      csrf.security.verifyMutationCsrf(
        {
          method: "POST",
          headers: { cookie, origin, "x-odei-csrf-token": csrfToken },
        },
        principal,
      ),
    ).rejects.toThrow("Administrative CSRF verification is unavailable.");
  });

  it("revokes only the session bound to the authenticated principal", async () => {
    const { security, sessionService } = createSecurity();
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(security.revokeCurrentSession(principal)).resolves.toBe(true);
    expect(sessionService.revokeSession).toHaveBeenCalledWith({
      sessionId,
      actorId: session.adminUserId,
      reason: "administrator_logout",
    });
    await expect(security.revokeCurrentSession({ ...principal })).resolves.toBe(false);
  });

  it("fails closed when session revocation persistence is unavailable", async () => {
    const { security } = createSecurity({
      revokeSession: vi.fn(async () => {
        throw new Error("db details");
      }),
    });
    const principal = await security.authenticate({ headers: { cookie } });
    await expect(security.revokeCurrentSession(principal)).rejects.toThrow(
      "Administrative session revocation is unavailable.",
    );
  });
  it("rejects unsafe origin configuration", () => {
    const sessionService = { getSession: vi.fn(), verifyCsrfToken: vi.fn() };
    expect(() => createAdminSessionRequestSecurity({ sessionService, allowedOrigins: [] })).toThrow();
    expect(() =>
      createAdminSessionRequestSecurity({
        sessionService,
        allowedOrigins: ["https://admin.example/path"],
      }),
    ).toThrow();
    expect(() =>
      createAdminSessionRequestSecurity({
        sessionService,
        allowedOrigins: ["http://admin.example"],
      }),
    ).toThrow();
  });
});
