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
  it("rejects non-canonical 256-bit base64url session and CSRF tokens before database access", async () => {
    const service = serviceWithoutDatabase();

    // A 43-character base64url string can still be non-canonical when its
    // unused trailing bits are non-zero. Buffer's decoder accepts that alias.
    const nonCanonicalToken = `${"A".repeat(42)}B`;
    expect(nonCanonicalToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    await expect(service.getSession(nonCanonicalToken))
      .rejects.toThrow(/canonical 256-bit base64url token/);
    await expect(service.verifyCsrfToken("A".repeat(43), nonCanonicalToken))
      .rejects.toThrow(/canonical 256-bit base64url token/);
    await expect(service.verifyCsrfToken(nonCanonicalToken, "A".repeat(43)))
      .rejects.toThrow(/canonical 256-bit base64url token/);
  });

  it("rejects malformed token lengths and alphabets before database access", async () => {
    const service = serviceWithoutDatabase();

    await expect(service.getSession("short"))
      .rejects.toThrow(/256-bit base64url token/);
    await expect(service.verifyCsrfToken("A".repeat(43), `${"A".repeat(42)}!`))
      .rejects.toThrow(/256-bit base64url token/);
  });
});
