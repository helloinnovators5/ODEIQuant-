import { describe, expect, it, vi } from "vitest";
import { createAdminOidcRuntimeLogin } from "./admin-oidc-runtime.mjs";

const issuer = "https://identity.example.test";
const redirectUri = "https://admin.example.test/v1/auth/oidc/callback";

describe("complete OIDC runtime composition", () => {
  it("composes PostgreSQL transactions, KMS, confidential client and session bootstrap without network access", async () => {
    const pool = { connect: vi.fn(), query: vi.fn() };
    const kms = { encrypt: vi.fn(), decrypt: vi.fn() };
    const clientSecretProvider = { getSecret: vi.fn() };
    const sessionBootstrap = { establish: vi.fn() };
    const login = createAdminOidcRuntimeLogin({
      pool,
      sessionBootstrap,
      allowedOrigins: ["https://admin.example.test"],
      kms,
      clientSecretProvider,
      issuer,
      clientId: "odei-admin",
      authorizationEndpoint: `${issuer}/authorize`,
      tokenEndpoint: `${issuer}/token`,
      jwksUri: `${issuer}/jwks`,
      redirectUri,
      authorizationOrigins: [issuer],
      requiredAcr: "urn:odei:mfa",
    });
    expect(login.authorizationOrigins).toEqual([issuer]);
    expect(login.redirectUri).toBe(redirectUri);
    expect(typeof login.beginLogin).toBe("function");
    expect(typeof login.callback.handle).toBe("function");
    expect(pool.connect).not.toHaveBeenCalled();
    expect(kms.encrypt).not.toHaveBeenCalled();
    expect(clientSecretProvider.getSecret).not.toHaveBeenCalled();
  });

  it("fails closed when any server-only dependency is absent", () => {
    expect(() =>
      createAdminOidcRuntimeLogin({
        pool: { connect: vi.fn(), query: vi.fn() },
        sessionBootstrap: { establish: vi.fn() },
        allowedOrigins: ["https://admin.example.test"],
        issuer,
        clientId: "odei-admin",
        authorizationEndpoint: `${issuer}/authorize`,
        tokenEndpoint: `${issuer}/token`,
        jwksUri: `${issuer}/jwks`,
        redirectUri,
        authorizationOrigins: [issuer],
        requiredAcr: "urn:odei:mfa",
      }),
    ).toThrow(/KMS and client-secret providers/);
  });
});
