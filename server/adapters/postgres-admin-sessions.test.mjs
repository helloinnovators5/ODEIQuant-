import assert from "node:assert/strict";
import test from "node:test";
import { createPostgresAdminSessionService } from "./postgres-admin-sessions.mjs";

test("administrative session credentials must use canonical 256-bit base64url encoding", async () => {
  const service = createPostgresAdminSessionService({
    async connect() {
      throw new Error("Database must not be reached for invalid credentials.");
    },
    async query() {
      throw new Error("Database must not be reached for invalid credentials.");
    },
  });

  // A 43-character base64url string can still be non-canonical when its
  // unused trailing bits are non-zero. Buffer's decoder accepts that alias.
  const nonCanonicalToken = `${"A".repeat(42)}B`;
  assert.match(nonCanonicalToken, /^[A-Za-z0-9_-]{43}$/);

  await assert.rejects(
    service.getSession(nonCanonicalToken),
    /canonical 256-bit base64url token/,
  );
  await assert.rejects(
    service.verifyCsrfToken("A".repeat(43), nonCanonicalToken),
    /canonical 256-bit base64url token/,
  );
  await assert.rejects(
    service.verifyCsrfToken(nonCanonicalToken, "A".repeat(43)),
    /canonical 256-bit base64url token/,
  );
});

test("administrative session credentials reject malformed token lengths and alphabets", async () => {
  const service = createPostgresAdminSessionService({
    async connect() {
      throw new Error("Database must not be reached for invalid credentials.");
    },
    async query() {
      throw new Error("Database must not be reached for invalid credentials.");
    },
  });

  await assert.rejects(service.getSession("short"), /256-bit base64url token/);
  await assert.rejects(
    service.verifyCsrfToken("A".repeat(43), `${"A".repeat(42)}!`),
    /256-bit base64url token/,
  );
});
