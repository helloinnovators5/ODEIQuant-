import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createAdminOidcCallback } from "./admin-oidc-callback.mjs";

const state = Buffer.alloc(32, 3).toString("base64url");
const nonce = Buffer.alloc(32, 4).toString("base64url");
const codeVerifier = Buffer.alloc(32, 5).toString("base64url");
const issuer = "https://identity.example.test";
const redirectUri = "https://admin.example.test/v1/auth/oidc/callback";
const identity = {
  issuer,
  nonce,
  adminUserId: "11111111-1111-4111-8111-111111111111",
  subject: "verified-subject",
  authTime: 1_800_000_000,
  mfaContext: "urn:odei:mfa",
};
const established = {
  setCookie:
    "__Host-odei_admin_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600",
  csrfToken: Buffer.alloc(32, 6).toString("base64url"),
  expiresAt: new Date(1_800_003_600_000).toISOString(),
};

function setup(overrides = {}) {
  const transactionStore = {
    consumeState: vi.fn(async () => ({
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
      expiresAt: 1_800_000_100,
    })),
    ...overrides.transactionStore,
  };
  const oidcClient = {
    exchangeAndVerify: vi.fn(async () => identity),
    ...overrides.oidcClient,
  };
  const sessionBootstrap = {
    establish: vi.fn(async () => established),
    ...overrides.sessionBootstrap,
  };
  const callback = createAdminOidcCallback({
    transactionStore,
    oidcClient,
    sessionBootstrap,
    workspaceInvitations: overrides.workspaceInvitations,
    allowedOrigins: ["https://admin.example.test"],
    trustedIssuers: [issuer],
    redirectUri,
    now: () => 1_800_000_000,
  });
  return { callback, transactionStore, oidcClient, sessionBootstrap };
}

const request = (query = `state=${state}&code=authorization-code`, headers = {}) => ({
  method: "GET",
  url: `/v1/auth/oidc/callback?${query}`,
  headers,
});

describe("OIDC authorization-code callback boundary", () => {
  it("consumes state once, binds PKCE and nonce, then issues a secure session cookie", async () => {
    const { callback, transactionStore, oidcClient, sessionBootstrap } = setup();
    const result = await callback.handle(request());
    expect(result.status).toBe(200);
    expect(transactionStore.consumeState).toHaveBeenCalledWith({
      stateHash: createHash("sha256").update(state).digest("hex"),
      now: 1_800_000_000,
    });
    expect(oidcClient.exchangeAndVerify).toHaveBeenCalledWith({
      code: "authorization-code",
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
    expect(sessionBootstrap.establish).toHaveBeenCalledWith(identity);
    expect(result.headers["set-cookie"]).toContain("HttpOnly; Secure; SameSite=Lax");
    expect(result.headers["cache-control"]).toBe("no-store");
    expect(result.body.csrfToken).toBe(established.csrfToken);
    expect(JSON.stringify(result)).not.toContain("authorization-code");
  });

  it("atomically accepts an issuer-verified invitation before creating the first session", async () => {
    const invitationTokenHash = "a".repeat(64);
    const invitedIdentity = {
      ...identity,
      adminUserId: null,
      email: "member@example.test",
      emailVerified: true,
      displayName: "Member",
    };
    const newAdminUserId = "22222222-2222-4222-8222-222222222222";
    const workspaceInvitations = {
      accept: vi.fn(async () => ({ adminUserId: newAdminUserId })),
    };
    const { callback, sessionBootstrap } = setup({
      transactionStore: {
        consumeState: vi.fn(async () => ({
          codeVerifier,
          nonce,
          issuer,
          redirectUri,
          invitationTokenHash,
          expiresAt: 1_800_000_100,
        })),
      },
      oidcClient: { exchangeAndVerify: vi.fn(async () => invitedIdentity) },
      workspaceInvitations,
    });
    const result = await callback.handle(request());
    expect(result.status).toBe(200);
    expect(workspaceInvitations.accept).toHaveBeenCalledWith({
      tokenHash: invitationTokenHash,
      verifiedIdentity: invitedIdentity,
    });
    expect(sessionBootstrap.establish).toHaveBeenCalledWith({
      ...invitedIdentity,
      adminUserId: newAdminUserId,
    });
  });

  it("accepts opaque authorization codes containing visible ASCII punctuation", async () => {
    const { callback, oidcClient } = setup();
    const code = "authorization+code/opaque==";
    const query = new URLSearchParams({ state, code }).toString();
    const result = await callback.handle(request(query));
    expect(result.status).toBe(200);
    expect(oidcClient.exchangeAndVerify).toHaveBeenCalledWith({
      code,
      codeVerifier,
      nonce,
      issuer,
      redirectUri,
    });
  });

  it("rejects wrong methods, paths, origins, duplicate parameters and provider error responses", async () => {
    const { callback, transactionStore } = setup();
    expect((await callback.handle({ ...request(), method: "POST" })).status).toBe(405);
    expect((await callback.handle({ ...request(), url: `/wrong?state=${state}&code=x` })).status).toBe(404);
    expect((await callback.handle(request(undefined, { origin: "https://evil.example" }))).status).toBe(403);
    expect((await callback.handle(request(`state=${state}&state=${state}&code=x`))).status).toBe(400);
    expect((await callback.handle(request(`state=${state}&error=access_denied`))).status).toBe(400);
    expect(transactionStore.consumeState).not.toHaveBeenCalled();
  });

  it("hashes state before atomic lookup and fails closed for missing or expired transactions", async () => {
    const { callback, transactionStore, oidcClient } = setup({
      transactionStore: { consumeState: vi.fn(async () => null) },
    });
    expect((await callback.handle(request())).status).toBe(401);
    expect(transactionStore.consumeState).toHaveBeenCalledTimes(1);
    expect(oidcClient.exchangeAndVerify).not.toHaveBeenCalled();
  });

  it("rejects nonce or issuer mismatch before session creation", async () => {
    for (const candidate of [
      { ...identity, nonce: "different-nonce" },
      { ...identity, issuer: "https://attacker.example" },
    ]) {
      const { callback, sessionBootstrap } = setup({
        oidcClient: { exchangeAndVerify: vi.fn(async () => candidate) },
      });
      expect((await callback.handle(request())).status).toBe(401);
      expect(sessionBootstrap.establish).not.toHaveBeenCalled();
    }
  });

  it("sanitizes transaction, token-exchange and session errors", async () => {
    for (const overrides of [
      {
        transactionStore: {
          consumeState: vi.fn(async () => {
            throw new Error("database secret");
          }),
        },
      },
      {
        oidcClient: {
          exchangeAndVerify: vi.fn(async () => {
            throw new Error("provider secret");
          }),
        },
      },
      {
        sessionBootstrap: {
          establish: vi.fn(async () => {
            throw new Error("database secret");
          }),
        },
      },
    ]) {
      const { callback } = setup(overrides);
      const result = await callback.handle(request());
      expect([401, 503]).toContain(result.status);
      expect(JSON.stringify(result)).not.toMatch(/secret|password|provider/i);
    }
  });

  it("rejects malformed transaction material and unsafe callback configuration", async () => {
    const { callback } = setup({
      transactionStore: {
        consumeState: vi.fn(async () => ({
          codeVerifier: "short",
          nonce,
          issuer,
          redirectUri,
          expiresAt: 1_800_000_100,
        })),
      },
    });
    expect((await callback.handle(request())).status).toBe(401);
    expect(() =>
      createAdminOidcCallback({
        transactionStore: { consumeState: vi.fn() },
        oidcClient: { exchangeAndVerify: vi.fn() },
        sessionBootstrap: { establish: vi.fn() },
        allowedOrigins: ["http://admin.example.test"],
        trustedIssuers: [issuer],
        redirectUri,
      }),
    ).toThrow(/trusted HTTPS origins/);
  });
});
