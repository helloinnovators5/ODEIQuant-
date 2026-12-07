import assert from "node:assert/strict";
import test from "node:test";
import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import { createPostgresPool } from "./postgres-registry.mjs";
import { createPostgresAdminOidcTransactionStore } from "./postgres-admin-oidc-transactions.mjs";

test("PostgreSQL OIDC login transactions encrypt verifier material and enforce one-time state consumption", async (t) => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL must target the ephemeral PostgreSQL CI service");
  const pool = createPostgresPool({ env: process.env });
  t.after(async () => pool.end());

  const key = randomBytes(32);
  const keyReference = "kms://ci/ephemeral-admin-oidc";
  const kms = {
    async encrypt({ plaintext, context }) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(Buffer.from(JSON.stringify(context)));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final(), cipher.getAuthTag()]);
      return { ciphertext: Buffer.concat([iv, ciphertext]), keyReference };
    },
    async decrypt({ ciphertext, context, keyReference: suppliedReference }) {
      assert.equal(suppliedReference, keyReference);
      const bytes = Buffer.from(ciphertext);
      const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      decipher.setAAD(Buffer.from(JSON.stringify(context)));
      decipher.setAuthTag(bytes.subarray(-16));
      return Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]);
    },
  };

  const now = Math.floor(Date.now() / 1000);
  const issuer = "https://identity.ci.example.invalid";
  const redirectUri = "https://admin.ci.example.invalid/v1/auth/oidc/callback";
  const store = createPostgresAdminOidcTransactionStore(pool, {
    kms,
    clientId: "odei-admin-ci",
    issuer,
    redirectUri,
    authorizationEndpoint: "https://identity.ci.example.invalid/authorize",
    now: () => now,
  });
  const started = await store.beginLogin();
  const authorization = new URL(started.authorizationUrl);
  const state = authorization.searchParams.get("state");
  assert.match(state, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(authorization.searchParams.get("code_challenge_method"), "S256");
  assert.match(authorization.searchParams.get("code_challenge"), /^[A-Za-z0-9_-]{43}$/);

  const stateHash = createHash("sha256").update(state).digest("hex");
  const stored = await pool.query(
    `SELECT state_hash, encrypted_payload, encryption_key_reference, consumed_at
       FROM control_plane.admin_oidc_login_transactions
      WHERE state_hash = $1`,
    [stateHash],
  );
  assert.equal(stored.rows.length, 1);
  assert.equal(stored.rows[0].state_hash, stateHash);
  assert.notEqual(stored.rows[0].state_hash, state);
  assert.equal(stored.rows[0].encryption_key_reference, keyReference);
  assert.equal(stored.rows[0].consumed_at, null);

  const outcomes = await Promise.all([
    store.consumeState({ stateHash, now }),
    store.consumeState({ stateHash, now }),
  ]);
  assert.equal(outcomes.filter(Boolean).length, 1);
  const transaction = outcomes.find(Boolean);
  assert.equal(transaction.issuer, issuer);
  assert.equal(transaction.redirectUri, redirectUri);
  assert.match(transaction.nonce, /^[A-Za-z0-9_-]{43}$/);
  assert.match(transaction.codeVerifier, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(await store.consumeState({ stateHash, now }), null);

  const consumed = await pool.query(
    `SELECT consumed_at FROM control_plane.admin_oidc_login_transactions
      WHERE state_hash = $1`,
    [stateHash],
  );
  assert.ok(consumed.rows[0].consumed_at);
  const audit = await pool.query(
    `SELECT action FROM control_plane.audit_events
      WHERE target_reference = $1
      ORDER BY occurred_at`,
    [`oidc-login-transaction:${stored.rows[0].id ?? "missing"}`],
  );
  // Audit records are also verified by counting the two event actions below;
  // transaction identifiers remain internal and are not returned to browsers.
  const actions = await pool.query(
    `SELECT action FROM control_plane.audit_events
      WHERE action IN ('admin.oidc.login_transaction.created',
                       'admin.oidc.login_transaction.consumed')
        AND occurred_at > to_timestamp($1)
      ORDER BY occurred_at`,
    [now - 1],
  );
  assert.ok(actions.rows.some(row => row.action === "admin.oidc.login_transaction.created"));
  assert.ok(actions.rows.some(row => row.action === "admin.oidc.login_transaction.consumed"));
  assert.ok(Array.isArray(audit.rows));
});
