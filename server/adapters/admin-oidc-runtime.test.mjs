import { describe, expect, it, vi } from "vitest";
import { createAdminOidcRuntimeLogin, createMongoAdminOidcRuntimeLogin } from "./admin-oidc-runtime.mjs";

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

  it("composes MongoDB transactions, verified identity resolution and invite acceptance", async () => {
    const rows = [];
    const transaction = { withTransaction: vi.fn(async (callback) => callback()), endSession: vi.fn() };
    const client = { startSession: vi.fn(() => transaction) };
    const transactions = {
      createIndex: vi.fn(),
      insertOne: vi.fn(async (row) => {
        rows.push(row);
        return { acknowledged: true, insertedId: row.id };
      }),
      findOne: vi.fn(),
      updateOne: vi.fn(),
    };
    const adminUsers = { findOne: vi.fn(async () => null) };
    const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
    const workspaceInvitations = { accept: vi.fn() };
    const kms = {
      encrypt: vi.fn(async () => ({ ciphertext: Buffer.alloc(32, 4), keyReference: "test-key-v1" })),
      decrypt: vi.fn(),
    };
    const clientSecretProvider = { getSecret: vi.fn(async () => "server-only-secret") };
    const sessionBootstrap = { establish: vi.fn() };
    const login = createMongoAdminOidcRuntimeLogin({
      client,
      transactions,
      adminUsers,
      auditWriter,
      sessionBootstrap,
      workspaceInvitations,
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
      now: () => 1_798_684_800,
    });
    const invitationToken = Buffer.alloc(32, 5).toString("base64url");
    const started = await login.beginLogin({ invitationToken });
    expect(started.authorizationUrl).toContain("code_challenge_method=S256");
    expect(rows).toHaveLength(1);
    expect(rows[0]).not.toHaveProperty("invitationToken");
    expect(kms.encrypt).toHaveBeenCalledOnce();
    expect(auditWriter.appendInTransaction).toHaveBeenCalledOnce();
    expect(login.authorizationOrigins).toEqual([issuer]);
    expect(typeof login.callback.handle).toBe("function");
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
