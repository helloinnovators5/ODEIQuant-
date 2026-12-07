import { createHash, createDecipheriv, createCipheriv, randomBytes } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createPostgresAdminOidcTransactionStore } from "./postgres-admin-oidc-transactions.mjs";

const issuer = "https://identity.example.test";
const redirectUri = "https://admin.example.test/v1/auth/oidc/callback";
const authorizationEndpoint = "https://identity.example.test/authorize";
const key = randomBytes(32);
const keyReference = "kms://test/oidc-login-key";

function createKms() {
  return {
    encrypt: vi.fn(async ({ plaintext, context }) => {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(Buffer.from(JSON.stringify(context)));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
      return { ciphertext: Buffer.concat([iv, ciphertext]), keyReference };
    }),
    decrypt: vi.fn(async ({ ciphertext, context, keyReference: reference }) => {
      if (reference !== keyReference) throw new Error("wrong key");
      const bytes = Buffer.from(ciphertext);
      const iv = bytes.subarray(0, 12);
      const tag = bytes.subarray(bytes.length - 16);
      const decipher = createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAAD(Buffer.from(JSON.stringify(context)));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]);
    }),
  };
}

function createPool() {
  const rows = new Map();
  const audit = [];
  const client = {
    query: vi.fn(async (sql, params = []) => {
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [] };
      if (sql.includes("INSERT INTO control_plane.admin_oidc_login_transactions")) {
        const [id, stateHash, issuerValue, redirect, encrypted, keyRef, expiry] = params;
        rows.set(stateHash, {
          id,
          state_hash: stateHash,
          issuer: issuerValue,
          redirect_uri: redirect,
          encrypted_payload: encrypted,
          encryption_key_reference: keyRef,
          expires_at: new Date(expiry * 1000),
          consumed_at: null,
        });
        return { rows: [] };
      }
      if (sql.includes("SELECT id, state_hash, issuer")) {
        return { rows: rows.has(params[0]) ? [rows.get(params[0])] : [] };
      }
      if (sql.includes("UPDATE control_plane.admin_oidc_login_transactions")) {
        const row = [...rows.values()].find((item) => item.id === params[0]);
        if (!row || row.consumed_at || row.expires_at.getTime() <= params[1] * 1000) return { rows: [] };
        row.consumed_at = new Date(params[1] * 1000);
        return { rows: [{ id: row.id }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        audit.push(params);
        return { rows: [{ id: "audit-id", occurred_at: new Date() }] };
      }
      throw new Error(`Unexpected SQL in test: ${sql}`);
    }),
    release: vi.fn(),
  };
  return { connect: vi.fn(async () => client), client, rows, audit };
}

describe("PostgreSQL OIDC authorization transactions", () => {
  it("creates a random state/nonce/PKCE challenge and persists only state hash plus KMS ciphertext", async () => {
    const pool = createPool();
    const kms = createKms();
    const store = createPostgresAdminOidcTransactionStore(pool, {
      kms,
      clientId: "odei-admin",
      issuer,
      redirectUri,
      authorizationEndpoint,
      now: () => 1_800_000_000,
    });
    const result = await store.beginLogin();
    const url = new URL(result.authorizationUrl);
    const state = url.searchParams.get("state");
    const nonce = url.searchParams.get("nonce");
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(url.searchParams.get("client_id")).toBe("odei-admin");
    expect(url.searchParams.get("max_age")).toBe("300");
    const row = [...pool.rows.values()][0];
    expect(row.state_hash).toBe(createHash("sha256").update(state).digest("hex"));
    expect(row.state_hash).not.toBe(state);
    expect(Buffer.from(row.encrypted_payload).toString("utf8")).not.toContain(nonce);
    expect(Buffer.from(row.encrypted_payload).toString("utf8")).not.toContain(state);
    expect(row.encryption_key_reference).toBe(keyReference);
    expect(result.expiresAt).toBe(new Date(1_800_000_300_000).toISOString());
  });

  it("atomically consumes state once and decrypts PKCE verifier and nonce with bound context", async () => {
    const pool = createPool();
    const kms = createKms();
    const store = createPostgresAdminOidcTransactionStore(pool, {
      kms,
      clientId: "odei-admin",
      issuer,
      redirectUri,
      authorizationEndpoint,
      now: () => 1_800_000_000,
    });
    const { authorizationUrl } = await store.beginLogin();
    const state = new URL(authorizationUrl).searchParams.get("state");
    const stateHash = createHash("sha256").update(state).digest("hex");
    const consumed = await store.consumeState({ stateHash, now: 1_800_000_010 });
    expect(consumed.issuer).toBe(issuer);
    expect(consumed.redirectUri).toBe(redirectUri);
    expect(consumed.nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(consumed.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(kms.decrypt).toHaveBeenCalledTimes(1);
    expect(await store.consumeState({ stateHash, now: 1_800_000_011 })).toBeNull();
    expect(kms.decrypt).toHaveBeenCalledTimes(1);
  });

  it("rejects expired, malformed, tampered and untrusted transaction data", async () => {
    const pool = createPool();
    const kms = createKms();
    const store = createPostgresAdminOidcTransactionStore(pool, {
      kms,
      clientId: "odei-admin",
      issuer,
      redirectUri,
      authorizationEndpoint,
      now: () => 1_800_000_000,
    });
    const { authorizationUrl } = await store.beginLogin();
    const state = new URL(authorizationUrl).searchParams.get("state");
    const stateHash = createHash("sha256").update(state).digest("hex");
    expect(await store.consumeState({ stateHash, now: 1_800_000_301 })).toBeNull();
    await expect(store.consumeState({ stateHash: "not-a-hash", now: 1_800_000_001 })).rejects.toThrow(
      /lookup input is invalid/,
    );
    expect(() =>
      createPostgresAdminOidcTransactionStore(pool, {
        kms,
        clientId: "odei-admin",
        issuer: "http://identity.example.test",
        redirectUri,
        authorizationEndpoint,
      }),
    ).toThrow(/HTTPS URL/);
  });

  it("burns a consumed transaction when authenticated decryption detects tampering", async () => {
    const pool = createPool();
    const kms = createKms();
    const store = createPostgresAdminOidcTransactionStore(pool, {
      kms,
      clientId: "odei-admin",
      issuer,
      redirectUri,
      authorizationEndpoint,
      now: () => 1_800_000_000,
    });
    const { authorizationUrl } = await store.beginLogin();
    const state = new URL(authorizationUrl).searchParams.get("state");
    const stateHash = createHash("sha256").update(state).digest("hex");
    pool.rows.get(stateHash).issuer = "https://attacker.example";
    await expect(store.consumeState({ stateHash, now: 1_800_000_001 })).rejects.toThrow(
      /could not be decrypted/,
    );
    expect(pool.rows.get(stateHash).consumed_at).toBeTruthy();
    expect(await store.consumeState({ stateHash, now: 1_800_000_002 })).toBeNull();
    expect(kms.decrypt).toHaveBeenCalledTimes(1);
  });

  it("fails closed when KMS cannot encrypt or transaction storage fails", async () => {
    const pool = createPool();
    const brokenKms = {
      encrypt: vi.fn(async () => {
        throw new Error("secret failure");
      }),
      decrypt: vi.fn(),
    };
    const store = createPostgresAdminOidcTransactionStore(pool, {
      kms: brokenKms,
      clientId: "odei-admin",
      issuer,
      redirectUri,
      authorizationEndpoint,
    });
    await expect(store.beginLogin()).rejects.toThrow(/encryption is unavailable/);
    const failingPool = {
      connect: vi.fn(async () => ({
        query: vi.fn(async () => {
          throw new Error("database secret");
        }),
        release() {},
      })),
    };
    const failingStore = createPostgresAdminOidcTransactionStore(failingPool, {
      kms: createKms(),
      clientId: "odei-admin",
      issuer,
      redirectUri,
      authorizationEndpoint,
    });
    await expect(failingStore.beginLogin()).rejects.toThrow(/persistence failed/);
  });

  it("rejects invalid TTL, scope and missing KMS", () => {
    expect(() =>
      createPostgresAdminOidcTransactionStore(createPool(), {
        clientId: "odei-admin",
        issuer,
        redirectUri,
        authorizationEndpoint,
      }),
    ).toThrow(/KMS adapters/);
    expect(() =>
      createPostgresAdminOidcTransactionStore(createPool(), {
        kms: createKms(),
        clientId: "odei-admin",
        issuer,
        redirectUri,
        authorizationEndpoint,
        ttlSeconds: 10,
      }),
    ).toThrow(/policy is invalid/);
  });
});
