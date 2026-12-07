import { describe, expect, it, vi } from "vitest";
import { createAdminOidcLogin } from "./admin-oidc-login.mjs";

const issuer = "https://identity.example.test";
const redirectUri = "https://admin.example.test/v1/auth/oidc/callback";

describe("administrative OIDC login composition", () => {
  it("composes durable transactions, verified OIDC client and session bootstrap", async () => {
    const transactionStore = {
      beginLogin: vi.fn(async () => ({
        state: "state",
        authorizationUrl: "https://identity.example.test/authorize",
      })),
      consumeState: vi.fn(async () => null),
    };
    const oidcClient = { exchangeAndVerify: vi.fn() };
    const sessionBootstrap = { establish: vi.fn() };
    const login = createAdminOidcLogin({
      transactionStore,
      oidcClient,
      sessionBootstrap,
      allowedOrigins: ["https://admin.example.test"],
      trustedIssuers: [issuer],
      redirectUri,
      authorizationOrigins: ["https://identity.example.test"],
    });
    await login.beginLogin();
    expect(transactionStore.beginLogin).toHaveBeenCalledOnce();
    expect(login.callback).toBeDefined();
    expect(login.authorizationOrigins).toEqual(["https://identity.example.test"]);
  });

  it("rejects a callback path that the HTTP server does not register", () => {
    expect(() =>
      createAdminOidcLogin({
        transactionStore: { beginLogin: vi.fn(), consumeState: vi.fn() },
        oidcClient: { exchangeAndVerify: vi.fn() },
        sessionBootstrap: { establish: vi.fn() },
        allowedOrigins: ["https://admin.example.test"],
        trustedIssuers: [issuer],
        redirectUri,
        authorizationOrigins: [issuer],
        callbackPath: "/custom/oidc/callback",
      }),
    ).toThrow(/Durable OIDC transactions/);
  });

  it("rejects missing transaction adapters and non-HTTPS authorization origins", () => {
    expect(() =>
      createAdminOidcLogin({
        transactionStore: {},
        oidcClient: { exchangeAndVerify: vi.fn() },
        sessionBootstrap: { establish: vi.fn() },
        allowedOrigins: ["https://admin.example.test"],
        trustedIssuers: [issuer],
        redirectUri,
        authorizationOrigins: ["https://identity.example.test"],
      }),
    ).toThrow(/Durable OIDC transactions/);
    expect(() =>
      createAdminOidcLogin({
        transactionStore: { beginLogin: vi.fn(), consumeState: vi.fn() },
        oidcClient: { exchangeAndVerify: vi.fn() },
        sessionBootstrap: { establish: vi.fn() },
        allowedOrigins: ["https://admin.example.test"],
        trustedIssuers: [issuer],
        redirectUri,
        authorizationOrigins: ["http://identity.example.test"],
      }),
    ).toThrow(/authorization endpoint origins/);
  });
});
