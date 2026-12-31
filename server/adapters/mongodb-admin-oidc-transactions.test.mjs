import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createMongoAdminOidcTransactionStore } from "./mongodb-admin-oidc-transactions.mjs";

function createKms() {
  const key = Buffer.alloc(32, 9);
  return {
    encrypt: vi.fn(async ({ plaintext, context }) => {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(Buffer.from(JSON.stringify(context), "utf8"));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return {
        ciphertext: Buffer.concat([iv, cipher.getAuthTag(), ciphertext]),
        keyReference: "test-key-v1",
      };
    }),
    decrypt: vi.fn(async ({ ciphertext, keyReference, context }) => {
      if (keyReference !== "test-key-v1") throw new Error("unknown key");
      const bytes = Buffer.from(ciphertext);
      const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      decipher.setAAD(Buffer.from(JSON.stringify(context), "utf8"));
      decipher.setAuthTag(bytes.subarray(12, 28));
      return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    }),
  };
}

function matches(document, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (value && typeof value === "object" && "$gt" in value) return document[key] > value.$gt;
    return document[key] === value;
  });
}

function setup() {
  let now = 1_798_684_800;
  const rows = [];
  const transactions = {
    createIndex: vi.fn(),
    insertOne: vi.fn(async (row) => {
      rows.push(row);
      return { acknowledged: true, insertedId: row.id };
    }),
    findOne: vi.fn(async (filter) => rows.find((row) => matches(row, filter)) ?? null),
    updateOne: vi.fn(async (filter, update) => {
      const row = rows.find((item) => matches(item, filter));
      if (!row) return { matchedCount: 0, modifiedCount: 0 };
      Object.assign(row, update.$set);
      return { matchedCount: 1, modifiedCount: 1 };
    }),
  };
  const transaction = { withTransaction: vi.fn(async (callback) => callback()), endSession: vi.fn() };
  const client = { startSession: vi.fn(() => transaction) };
  const auditWriter = { appendInTransaction: vi.fn(async () => ({ auditEventId: "audit-1" })) };
  const kms = createKms();
  const store = createMongoAdminOidcTransactionStore(client, transactions, {
    auditWriter,
    kms,
    clientId: "odei-client",
    issuer: "https://identity.example.test/realms/odei",
    redirectUri: "https://odeiquant.example/v1/auth/oidc/callback",
    authorizationEndpoint: "https://identity.example.test/realms/odei/protocol/openid-connect/auth",
    now: () => now,
  });
  return {
    store,
    transactions,
    rows,
    transaction,
    auditWriter,
    kms,
    setNow: (value) => {
      now = value;
    },
  };
}

describe("MongoDB encrypted OIDC login transactions", () => {
  it("persists only hashed state and authenticated ciphertext", async () => {
    const { store, transactions, rows, auditWriter, kms } = setup();
    await store.ensureIndexes();
    const result = await store.beginLogin();
    expect(result.state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(result.authorizationUrl).toContain("code_challenge_method=S256");
    expect(rows).toHaveLength(1);
    expect(rows[0].stateHash).toBe(createHash("sha256").update(result.state).digest("hex"));
    expect(rows[0].encryptedPayload).toBeInstanceOf(Buffer);
    expect(rows[0]).not.toHaveProperty("state");
    expect(rows[0]).not.toHaveProperty("nonce");
    expect(rows[0]).not.toHaveProperty("codeVerifier");
    expect(transactions.createIndex).toHaveBeenCalledTimes(2);
    expect(auditWriter.appendInTransaction).toHaveBeenCalledOnce();
    expect(kms.encrypt).toHaveBeenCalledOnce();
  });

  it("encrypts an invitation token digest and consumes state exactly once", async () => {
    const { store, rows, kms, auditWriter } = setup();
    const invitationToken = Buffer.alloc(32, 3).toString("base64url");
    const result = await store.beginLogin({ invitationToken });
    const consumed = await store.consumeState({
      stateHash: createHash("sha256").update(result.state).digest("hex"),
      now: 1_798_684_800,
    });
    expect(consumed).toMatchObject({
      issuer: "https://identity.example.test/realms/odei",
      redirectUri: "https://odeiquant.example/v1/auth/oidc/callback",
      invitationTokenHash: createHash("sha256").update(invitationToken).digest("hex"),
    });
    expect(consumed.nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(consumed.codeVerifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(rows[0].consumedAt).toBeInstanceOf(Date);
    expect(auditWriter.appendInTransaction).toHaveBeenCalledTimes(2);
    expect(kms.decrypt).toHaveBeenCalledOnce();
    await expect(
      store.consumeState({
        stateHash: createHash("sha256").update(result.state).digest("hex"),
        now: 1_798_684_800,
      }),
    ).resolves.toBeNull();
  });

  it("rejects expired state and malformed invitation tokens", async () => {
    const { store, setNow } = setup();
    await expect(store.beginLogin({ invitationToken: "invalid" })).rejects.toThrow(
      /invitation token is invalid/i,
    );
    const result = await store.beginLogin();
    setNow(1_798_684_800 + 601);
    await expect(
      store.consumeState({
        stateHash: createHash("sha256").update(result.state).digest("hex"),
        now: 1_798_684_800 + 601,
      }),
    ).resolves.toBeNull();
  });
});
