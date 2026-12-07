import { describe, expect, it, vi } from "vitest";
import { createAdminSessionBootstrap } from "./admin-session-bootstrap.mjs";

const now = 1_800_000_000;
const identity = {
  adminUserId: "11111111-1111-4111-8111-111111111111",
  issuer: "https://identity.example.test",
  subject: "verified-admin-subject",
  authTime: now - 30,
  mfaContext: "urn:odei:mfa",
};
const sessionId = Buffer.alloc(32, 7).toString("base64url");
const csrfToken = Buffer.alloc(32, 8).toString("base64url");

function createBootstrap(overrides = {}) {
  const sessionService = {
    createSession: vi.fn(async () => ({
      sessionId,
      csrfToken,
      session: {
        adminUserId: identity.adminUserId,
        issuer: identity.issuer,
        subject: identity.subject,
        expiresAt: new Date((now + 3_600) * 1000).toISOString(),
      },
    })),
    ...overrides,
  };
  return {
    sessionService,
    bootstrap: createAdminSessionBootstrap({ sessionService, now: () => now }),
  };
}

describe("administrative session bootstrap boundary", () => {
  it("issues only a secure opaque cookie and session-bound CSRF token from verified recent MFA identity", async () => {
    const { bootstrap, sessionService } = createBootstrap();
    const result = await bootstrap.establish(identity);
    expect(result.setCookie).toBe(
      `__Host-odei_admin_session=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600`,
    );
    expect(result.csrfToken).toBe(csrfToken);
    expect(result.expiresAt).toBe(new Date((now + 3_600) * 1000).toISOString());
    expect(result).not.toHaveProperty("sessionId");
    expect(Object.keys(result).sort()).toEqual(["csrfToken", "expiresAt", "setCookie"]);
    expect(sessionService.createSession).toHaveBeenCalledWith(identity);
  });

  it("caps cookie lifetime at the supported maximum", async () => {
    const { bootstrap } = createBootstrap({
      createSession: vi.fn(async () => ({
        sessionId,
        csrfToken,
        session: { ...identity, expiresAt: new Date((now + 86_400) * 1000).toISOString() },
      })),
    });
    const result = await bootstrap.establish(identity);
    expect(result.setCookie).toContain("Max-Age=43200");
  });

  it("rejects missing, stale, future, malformed and non-HTTPS identities before persistence", async () => {
    const { bootstrap, sessionService } = createBootstrap();
    const invalid = [
      null,
      { ...identity, authTime: null },
      { ...identity, authTime: now - 301 },
      { ...identity, authTime: now + 31 },
      { ...identity, issuer: "http://identity.example.test" },
      { ...identity, subject: "bad\nsubject" },
      { ...identity, mfaContext: "" },
      { ...identity, adminUserId: "not-a-uuid" },
    ];
    for (const candidate of invalid) {
      await expect(bootstrap.establish(candidate)).rejects.toThrow();
    }
    expect(sessionService.createSession).not.toHaveBeenCalled();
  });

  it("sanitizes session persistence failures", async () => {
    const { bootstrap } = createBootstrap({
      createSession: vi.fn(async () => {
        throw new Error("database password");
      }),
    });
    await expect(bootstrap.establish(identity)).rejects.toThrow(
      "Administrative session establishment failed.",
    );
  });

  it("rejects malformed or mismatched session material returned by persistence", async () => {
    for (const created of [
      {
        sessionId: "bad",
        csrfToken,
        session: { ...identity, expiresAt: new Date((now + 60) * 1000).toISOString() },
      },
      {
        sessionId,
        csrfToken: "bad",
        session: { ...identity, expiresAt: new Date((now + 60) * 1000).toISOString() },
      },
      {
        sessionId,
        csrfToken,
        session: {
          ...identity,
          adminUserId: "22222222-2222-4222-8222-222222222222",
          expiresAt: new Date((now + 60) * 1000).toISOString(),
        },
      },
      { sessionId, csrfToken, session: { ...identity, expiresAt: new Date((now - 1) * 1000).toISOString() } },
    ]) {
      const { bootstrap } = createBootstrap({ createSession: vi.fn(async () => created) });
      await expect(bootstrap.establish(identity)).rejects.toThrow(/invalid session material/);
    }
  });

  it("rejects unsafe bootstrap policy configuration", () => {
    const sessionService = { createSession: vi.fn() };
    expect(() => createAdminSessionBootstrap({ sessionService, maxAuthenticationAgeSeconds: 30 })).toThrow(
      /policy is invalid/,
    );
    expect(() => createAdminSessionBootstrap({ sessionService, now: "not-a-clock" })).toThrow(
      /policy is invalid/,
    );
  });
});
