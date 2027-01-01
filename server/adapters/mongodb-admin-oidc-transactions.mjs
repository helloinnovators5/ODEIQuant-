import { createHash, randomBytes, randomUUID } from "node:crypto";

const DEFAULT_TTL_SECONDS = 300;
const MAX_TTL_SECONDS = 600;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const HEX_SHA256 = /^[0-9a-f]{64}$/i;

function sha256(value) {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

function canonicalToken(value) {
  if (typeof value !== "string" || !TOKEN.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === 32 && decoded.toString("base64url") === value;
}

function trustedHttpsUrl(value, label, { allowQuery = false } = {}) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new TypeError(`${label} must be a valid HTTPS URL.`);
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    (!allowQuery && parsed.search) ||
    parsed.hash ||
    parsed.href.replace(/\/$/, "") !== value.replace(/\/$/, "")
  ) {
    throw new TypeError(`${label} must be an exact trusted HTTPS URL.`);
  }
  return parsed;
}

function binaryBuffer(value) {
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value);
  // BSON deserializes generic binary values as Binary instances rather than Buffers.
  if (typeof value?.value === "function") {
    const bytes = value.value(true);
    if (Buffer.isBuffer(bytes) || bytes instanceof Uint8Array) return Buffer.from(bytes);
  }
  throw new TypeError("OIDC transaction ciphertext is invalid.");
}

function validateCiphertext(value) {
  const bytes = Buffer.isBuffer(value) || value instanceof Uint8Array ? Buffer.from(value) : null;
  if (!bytes || bytes.byteLength < 28 || bytes.byteLength > 4_096) {
    throw new TypeError("OIDC transaction ciphertext is invalid.");
  }
  return bytes;
}

function validateKeyReference(value) {
  if (
    typeof value !== "string" ||
    value.length < 1 ||
    value.length > 256 ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new TypeError("OIDC transaction key reference is invalid.");
  }
  return value;
}

/**
 * MongoDB-backed, encrypted, one-time OIDC authorization-code transactions.
 * State is stored only as a digest; nonce, PKCE verifier and optional invitation
 * token digest are authenticated-encrypted with transaction-bound AAD.
 */
export function createMongoAdminOidcTransactionStore(
  client,
  transactions,
  {
    auditWriter,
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
    !client ||
    typeof client.startSession !== "function" ||
    !transactions ||
    typeof transactions.createIndex !== "function" ||
    typeof transactions.findOne !== "function" ||
    typeof transactions.insertOne !== "function" ||
    typeof transactions.updateOne !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function" ||
    typeof kms?.encrypt !== "function" ||
    typeof kms?.decrypt !== "function"
  ) {
    throw new TypeError(
      "MongoDB, transactional audit and authenticated-encryption KMS adapters are required.",
    );
  }
  if (
    typeof clientId !== "string" ||
    clientId.length < 1 ||
    clientId.length > 500 ||
    /[\u0000-\u0020\u007f]/.test(clientId)
  ) {
    throw new TypeError("OIDC client ID is invalid.");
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
    throw new TypeError("OIDC login transaction policy is invalid.");
  }

  const configuredIssuer = issuer;
  const configuredRedirectUri = redirectUri;
  const authorizationUrl = new URL(authorizationEndpoint);

  async function ensureIndexes() {
    await Promise.all([
      transactions.createIndex({ stateHash: 1 }, { unique: true, name: "uq_admin_oidc_state_hash" }),
      transactions.createIndex({ expiresAt: 1, consumedAt: 1 }, { name: "ix_admin_oidc_state_expiry" }),
    ]);
  }

  return Object.freeze({
    ensureIndexes,

    async beginLogin({ invitationToken } = {}) {
      if (invitationToken !== undefined && !canonicalToken(invitationToken)) {
        throw new TypeError("Workspace invitation token is invalid.");
      }
      const currentTime = now();
      if (!Number.isSafeInteger(currentTime) || currentTime < 1) {
        throw new Error("OIDC login transaction clock is invalid.");
      }
      const state = randomBytes(32).toString("base64url");
      const nonce = randomBytes(32).toString("base64url");
      const codeVerifier = randomBytes(32).toString("base64url");
      const stateHash = sha256(state);
      const invitationTokenHash = invitationToken ? sha256(invitationToken) : null;
      const context = Object.freeze({
        purpose: "odei-admin-oidc-login",
        stateHash,
        issuer: configuredIssuer,
        redirectUri: configuredRedirectUri,
      });
      let encrypted;
      try {
        encrypted = await kms.encrypt({
          plaintext: Buffer.from(JSON.stringify({ nonce, codeVerifier, invitationTokenHash }), "utf8"),
          context,
        });
      } catch {
        throw new Error("OIDC login transaction encryption is unavailable.");
      }
      const ciphertext = validateCiphertext(encrypted?.ciphertext);
      const keyReference = validateKeyReference(encrypted?.keyReference);
      const id = randomUUID();
      const createdAt = new Date(currentTime * 1000);
      const expiresAt = new Date((currentTime + ttlSeconds) * 1000);
      const transaction = client.startSession();
      try {
        await transaction.withTransaction(async () => {
          const inserted = await transactions.insertOne(
            {
              id,
              stateHash,
              issuer: configuredIssuer,
              redirectUri: configuredRedirectUri,
              encryptedPayload: ciphertext,
              encryptionKeyReference: keyReference,
              createdAt,
              expiresAt,
              consumedAt: null,
            },
            { session: transaction },
          );
          if (inserted?.acknowledged !== true) throw new Error("OIDC_TRANSACTION_INSERT_NOT_ACKNOWLEDGED");
          await auditWriter.appendInTransaction({
            session: transaction,
            event: {
              actorId: null,
              action: "admin.oidc.login_transaction.created",
              targetReference: `oidc-login-transaction:${id}`,
              outcome: "success",
              metadata: { issuer: configuredIssuer, expiresAt: Math.floor(expiresAt.getTime() / 1000) },
            },
          });
        });
      } catch {
        throw new Error("OIDC login transaction persistence failed.");
      } finally {
        await transaction.endSession();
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
        expiresAt: expiresAt.toISOString(),
      });
    },

    async consumeState({ stateHash, now: suppliedNow } = {}) {
      if (
        typeof stateHash !== "string" ||
        !HEX_SHA256.test(stateHash) ||
        !Number.isSafeInteger(suppliedNow) ||
        suppliedNow < 1
      ) {
        throw new TypeError("OIDC login state lookup input is invalid.");
      }
      const transaction = client.startSession();
      let row;
      try {
        await transaction.withTransaction(async () => {
          row = await transactions.findOne(
            { stateHash, consumedAt: null, expiresAt: { $gt: new Date(suppliedNow * 1000) } },
            { session: transaction },
          );
          if (!row) return;
          const consumedAt = new Date(suppliedNow * 1000);
          const updated = await transactions.updateOne(
            { id: row.id, stateHash, consumedAt: null, expiresAt: { $gt: consumedAt } },
            { $set: { consumedAt } },
            { session: transaction },
          );
          if (updated?.modifiedCount !== 1) {
            row = null;
            return;
          }
          await auditWriter.appendInTransaction({
            session: transaction,
            event: {
              actorId: null,
              action: "admin.oidc.login_transaction.consumed",
              targetReference: `oidc-login-transaction:${row.id}`,
              outcome: "success",
              metadata: { issuer: row.issuer },
            },
          });
        });
      } catch {
        throw new Error("OIDC login transaction consumption failed.");
      } finally {
        await transaction.endSession();
      }
      if (!row) return null;

      const context = Object.freeze({
        purpose: "odei-admin-oidc-login",
        stateHash: row.stateHash,
        issuer: row.issuer,
        redirectUri: row.redirectUri,
      });
      let plaintext;
      try {
        plaintext = await kms.decrypt({
          ciphertext: binaryBuffer(row.encryptedPayload),
          keyReference: validateKeyReference(row.encryptionKeyReference),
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
      if (
        !canonicalToken(payload?.nonce) ||
        !canonicalToken(payload?.codeVerifier) ||
        (payload.invitationTokenHash !== null && !HEX_SHA256.test(payload.invitationTokenHash))
      ) {
        throw new Error("Consumed OIDC login transaction payload is invalid.");
      }
      return Object.freeze({
        issuer: row.issuer,
        redirectUri: row.redirectUri,
        nonce: payload.nonce,
        codeVerifier: payload.codeVerifier,
        invitationTokenHash: payload.invitationTokenHash,
        expiresAt: Math.floor(row.expiresAt.getTime() / 1000),
      });
    },
  });
}
