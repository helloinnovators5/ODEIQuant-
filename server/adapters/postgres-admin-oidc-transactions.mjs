import { createHash, randomBytes, randomUUID } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const HEX_SHA256 = /^[0-9a-f]{64}$/;
const OPAQUE = /^[A-Za-z0-9_-]{43}$/;
const DEFAULT_TTL_SECONDS = 300;
const MAX_TTL_SECONDS = 600;

function sha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function canonicalToken(value) {
  if (typeof value !== "string" || !OPAQUE.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === 32 && decoded.toString("base64url") === value;
}

function trustedHttpsUrl(value, label, { allowQuery = false } = {}) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid HTTPS URL.`);
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.hash ||
    (!allowQuery && parsed.search)
  ) {
    throw new Error(`${label} must be a trusted HTTPS URL.`);
  }
  return parsed;
}

function validateCiphertext(value) {
  if (
    !(Buffer.isBuffer(value) || value instanceof Uint8Array) ||
    value.byteLength < 1 ||
    value.byteLength > 16_384
  ) {
    throw new Error("KMS returned invalid encrypted transaction material.");
  }
  return Buffer.from(value);
}

function validateKeyReference(value) {
  if (
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > 500 ||
    /[\u0000-\u0020\u007f]/.test(value)
  ) {
    throw new Error("KMS returned an invalid encryption key reference.");
  }
  return value;
}

/**
 * PostgreSQL-backed OIDC login transactions.
 *
 * KMS must provide authenticated encryption and bind the supplied context as
 * AEAD additional authenticated data. The database stores only ciphertext,
 * its non-secret key reference, and a SHA-256 hash of state. Raw state,
 * nonce, and PKCE verifier are never persisted or audited.
 */
export function createPostgresAdminOidcTransactionStore(
  pool,
  {
    kms,
    clientId,
    issuer,
    redirectUri,
    authorizationEndpoint,
    scope = "openid",
    ttlSeconds = DEFAULT_TTL_SECONDS,
    maxAuthenticationAgeSeconds = 300,
    now = () => Math.floor(Date.now() / 1000),
  } = {},
) {
  if (
    !pool ||
    typeof pool.connect !== "function" ||
    typeof kms?.encrypt !== "function" ||
    typeof kms?.decrypt !== "function"
  ) {
    throw new Error("PostgreSQL and authenticated-encryption KMS adapters are required.");
  }
  if (
    typeof clientId !== "string" ||
    clientId.length < 1 ||
    clientId.length > 500 ||
    /[\u0000-\u0020\u007f]/.test(clientId)
  ) {
    throw new Error("OIDC client ID is invalid.");
  }
  trustedHttpsUrl(issuer, "OIDC issuer");
  trustedHttpsUrl(redirectUri, "OIDC redirect URI");
  trustedHttpsUrl(authorizationEndpoint, "OIDC authorization endpoint", { allowQuery: true });
  if (
    !Number.isInteger(ttlSeconds) ||
    ttlSeconds < 60 ||
    ttlSeconds > MAX_TTL_SECONDS ||
    !Number.isInteger(maxAuthenticationAgeSeconds) ||
    maxAuthenticationAgeSeconds < 60 ||
    maxAuthenticationAgeSeconds > 900 ||
    typeof now !== "function" ||
    typeof scope !== "string" ||
    !scope.split(" ").includes("openid") ||
    /[\u0000-\u001f\u007f]/.test(scope)
  ) {
    throw new Error("OIDC login transaction policy is invalid.");
  }

  const configuredIssuer = issuer;
  const configuredRedirectUri = redirectUri;
  const authorizationUrl = new URL(authorizationEndpoint);

  return Object.freeze({
    async beginLogin() {
      const currentTime = now();
      if (!Number.isSafeInteger(currentTime) || currentTime < 1) {
        throw new Error("OIDC login transaction clock is invalid.");
      }
      const state = randomBytes(32).toString("base64url");
      const nonce = randomBytes(32).toString("base64url");
      const codeVerifier = randomBytes(32).toString("base64url");
      const stateHash = sha256(state);
      const context = Object.freeze({
        purpose: "odei-admin-oidc-login",
        stateHash,
        issuer: configuredIssuer,
        redirectUri: configuredRedirectUri,
      });
      let encrypted;
      try {
        encrypted = await kms.encrypt({
          plaintext: Buffer.from(JSON.stringify({ nonce, codeVerifier }), "utf8"),
          context,
        });
      } catch {
        throw new Error("OIDC login transaction encryption is unavailable.");
      }
      const ciphertext = validateCiphertext(encrypted?.ciphertext);
      const keyReference = validateKeyReference(encrypted?.keyReference);
      const id = randomUUID();
      let client;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        await client.query(
          `INSERT INTO control_plane.admin_oidc_login_transactions
             (id, state_hash, issuer, redirect_uri, encrypted_payload,
              encryption_key_reference, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, to_timestamp($7))`,
          [
            id,
            stateHash,
            configuredIssuer,
            configuredRedirectUri,
            ciphertext,
            keyReference,
            currentTime + ttlSeconds,
          ],
        );
        await insertPostgresAuditEvent(client, {
          actorId: null,
          action: "admin.oidc.login_transaction.created",
          targetReference: `oidc-login-transaction:${id}`,
          outcome: "success",
          metadata: { issuer: configuredIssuer, expiresAt: currentTime + ttlSeconds },
        });
        await client.query("COMMIT");
      } catch {
        try {
          await client?.query("ROLLBACK");
        } catch {
          /* sanitized failure */
        }
        throw new Error("OIDC login transaction persistence failed.");
      } finally {
        client?.release();
      }

      const challenge = createHash("sha256").update(codeVerifier, "ascii").digest("base64url");
      const url = new URL(authorizationUrl);
      url.searchParams.set("response_type", "code");
      url.searchParams.set("client_id", clientId);
      url.searchParams.set("redirect_uri", configuredRedirectUri);
      url.searchParams.set("scope", scope);
      url.searchParams.set("max_age", String(maxAuthenticationAgeSeconds));
      url.searchParams.set("state", state);
      url.searchParams.set("nonce", nonce);
      url.searchParams.set("code_challenge", challenge);
      url.searchParams.set("code_challenge_method", "S256");
      return Object.freeze({
        state,
        authorizationUrl: url.toString(),
        expiresAt: new Date((currentTime + ttlSeconds) * 1000).toISOString(),
      });
    },

    async consumeState({ stateHash, now: suppliedNow } = {}) {
      if (
        typeof stateHash !== "string" ||
        !HEX_SHA256.test(stateHash) ||
        !Number.isSafeInteger(suppliedNow) ||
        suppliedNow < 1
      ) {
        throw new Error("OIDC login state lookup input is invalid.");
      }

      let row;
      let client;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        const selected = await client.query(
          `SELECT id, state_hash, issuer, redirect_uri, encrypted_payload,
                  encryption_key_reference, expires_at, consumed_at
             FROM control_plane.admin_oidc_login_transactions
            WHERE state_hash = $1
            FOR UPDATE`,
          [stateHash],
        );
        row = selected.rows[0];
        if (!row || row.consumed_at || new Date(row.expires_at).getTime() <= suppliedNow * 1000) {
          await client.query("COMMIT");
          return null;
        }
        const consumed = await client.query(
          `UPDATE control_plane.admin_oidc_login_transactions
              SET consumed_at = GREATEST(to_timestamp($2), created_at)
            WHERE id = $1 AND consumed_at IS NULL
              AND expires_at > to_timestamp($2)
            RETURNING id`,
          [row.id, suppliedNow],
        );
        if (!consumed.rows[0]) {
          await client.query("COMMIT");
          return null;
        }
        await insertPostgresAuditEvent(client, {
          actorId: null,
          action: "admin.oidc.login_transaction.consumed",
          targetReference: `oidc-login-transaction:${row.id}`,
          outcome: "success",
          metadata: { issuer: row.issuer },
        });
        await client.query("COMMIT");
      } catch {
        try {
          await client?.query("ROLLBACK");
        } catch {
          /* sanitized failure */
        }
        throw new Error("OIDC login transaction consumption failed.");
      } finally {
        client?.release();
      }

      const context = Object.freeze({
        purpose: "odei-admin-oidc-login",
        stateHash: row.state_hash,
        issuer: row.issuer,
        redirectUri: row.redirect_uri,
      });
      let plaintext;
      try {
        plaintext = await kms.decrypt({
          ciphertext: Buffer.from(row.encrypted_payload),
          keyReference: row.encryption_key_reference,
          context,
        });
      } catch {
        throw new Error("Consumed OIDC login transaction could not be decrypted.");
      }
      let payload;
      try {
        const bytes =
          Buffer.isBuffer(plaintext) || plaintext instanceof Uint8Array ? Buffer.from(plaintext) : null;
        if (!bytes || bytes.byteLength < 1 || bytes.byteLength > 4_096) throw new Error();
        payload = JSON.parse(bytes.toString("utf8"));
      } catch {
        throw new Error("Consumed OIDC login transaction payload is invalid.");
      }
      if (!canonicalToken(payload?.nonce) || !canonicalToken(payload?.codeVerifier)) {
        throw new Error("Consumed OIDC login transaction payload is invalid.");
      }
      return Object.freeze({
        issuer: row.issuer,
        redirectUri: row.redirect_uri,
        nonce: payload.nonce,
        codeVerifier: payload.codeVerifier,
        expiresAt: Math.floor(new Date(row.expires_at).getTime() / 1000),
      });
    },
  });
}
