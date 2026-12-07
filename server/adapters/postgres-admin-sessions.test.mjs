import { describe, expect, it } from "vitest";
import { createPostgresAdminSessionService } from "./postgres-admin-sessions.mjs";

function serviceWithoutDatabase() {
  return createPostgresAdminSessionService({
    async connect() {
      throw new Error("Database must not be reached for invalid credentials.");
    },
    async query() {
      throw new Error("Database must not be reached for invalid credentials.");
    },
  });
}

describe("PostgreSQL administrative session credential validation", () => {
  it("rejects missing or stale MFA authentication before opening a database connection", async () => {
    const service = serviceWithoutDatabase();
    const identity = {
      adminUserId: "11111111-1111-4111-8111-111111111111",
      issuer: "https://identity.example.test",
      subject: "admin-subject",
      authTime: Math.floor(Date.now() / 1000) - 301,
      mfaContext: "urn:odei:mfa",
    };

    await expect(service.createSession(identity)).rejects.toThrow(/recent MFA-authenticated login/);
    await expect(service.createSession({ ...identity, authTime: null })).rejects.toThrow(
      /authentication time is invalid/,
    );
  });

  it("rejects unsafe authentication-age policy configuration", () => {
    const pool = {
      async connect() {
        throw new Error("Database must not be reached.");
      },
      async query() {
        throw new Error("Database must not be reached.");
      },
    };
    expect(() => createPostgresAdminSessionService(pool, { maxAuthenticationAgeSeconds: 30 })).toThrow(
      /timeout policy is invalid/,
    );
    expect(() => createPostgresAdminSessionService(pool, { maxAuthenticationAgeSeconds: 901 })).toThrow(
      /timeout policy is invalid/,
    );
  });
  it("rejects non-canonical 256-bit base64url session and CSRF tokens before database access", async () => {
    const service = serviceWithoutDatabase();

    // A 43-character base64url string can still be non-canonical when its
    // unused trailing bits are non-zero. Buffer's decoder accepts that alias.
    const nonCanonicalToken = `${"A".repeat(42)}B`;
    expect(nonCanonicalToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    await expect(service.getSession(nonCanonicalToken)).rejects.toThrow(/canonical 256-bit base64url token/);
    await expect(service.verifyCsrfToken("A".repeat(43), nonCanonicalToken)).rejects.toThrow(
      /canonical 256-bit base64url token/,
    );
    await expect(service.verifyCsrfToken(nonCanonicalToken, "A".repeat(43))).rejects.toThrow(
      /canonical 256-bit base64url token/,
    );
  });

  it("rejects malformed token lengths and alphabets before database access", async () => {
    const service = serviceWithoutDatabase();

    await expect(service.getSession("short")).rejects.toThrow(/256-bit base64url token/);
    await expect(service.verifyCsrfToken("A".repeat(43), `${"A".repeat(42)}!`)).rejects.toThrow(
      /256-bit base64url token/,
    );
  });
});
