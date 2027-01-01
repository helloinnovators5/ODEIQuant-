import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

function decodeKey(value) {
  if (typeof value !== "string" || value.length > 256) {
    throw new TypeError("OIDC state encryption key is unavailable.");
  }
  let key;
  try {
    key = Buffer.from(value, "base64");
  } catch {
    throw new TypeError("OIDC state encryption key is invalid.");
  }
  if (key.byteLength !== 32 || key.toString("base64") !== value) {
    throw new TypeError("OIDC state encryption key must be canonical base64 for 32 bytes.");
  }
  return key;
}

function aad(context) {
  if (
    !context ||
    typeof context !== "object" ||
    Array.isArray(context) ||
    typeof context.purpose !== "string" ||
    typeof context.stateHash !== "string" ||
    !/^[0-9a-f]{64}$/.test(context.stateHash) ||
    typeof context.issuer !== "string" ||
    typeof context.redirectUri !== "string"
  ) {
    throw new TypeError("OIDC encryption context is invalid.");
  }
  return Buffer.from(JSON.stringify(context), "utf8");
}

/** AES-256-GCM KMS adapter backed by a Vercel server-only environment secret. */
export function createEnvironmentAesGcmKms({ keyBase64, keyReference } = {}) {
  const key = decodeKey(keyBase64);
  if (
    typeof keyReference !== "string" ||
    keyReference.length < 1 ||
    keyReference.length > 128 ||
    /[\u0000-\u001f\u007f]/.test(keyReference)
  ) {
    throw new TypeError("OIDC state encryption key reference is invalid.");
  }

  return Object.freeze({
    async encrypt({ plaintext, context } = {}) {
      const bytes =
        Buffer.isBuffer(plaintext) || plaintext instanceof Uint8Array ? Buffer.from(plaintext) : null;
      if (!bytes || bytes.byteLength < 1 || bytes.byteLength > 4_096) {
        throw new TypeError("OIDC state plaintext is invalid.");
      }
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      cipher.setAAD(aad(context));
      const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
      return Object.freeze({
        ciphertext: Buffer.concat([iv, cipher.getAuthTag(), encrypted]),
        keyReference,
      });
    },

    async decrypt({ ciphertext, keyReference: suppliedReference, context } = {}) {
      if (suppliedReference !== keyReference)
        throw new Error("OIDC state encryption key reference mismatch.");
      const bytes =
        Buffer.isBuffer(ciphertext) || ciphertext instanceof Uint8Array ? Buffer.from(ciphertext) : null;
      if (!bytes || bytes.byteLength < 28 || bytes.byteLength > 4_124) {
        throw new TypeError("OIDC state ciphertext is invalid.");
      }
      const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
      decipher.setAAD(aad(context));
      decipher.setAuthTag(bytes.subarray(12, 28));
      return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    },
  });
}

export function createEnvironmentOidcClientSecretProvider(env = process.env) {
  return Object.freeze({
    async getSecret() {
      const secret = env.OIDC_CLIENT_SECRET;
      if (
        typeof secret !== "string" ||
        secret.length < 1 ||
        secret.length > 8_192 ||
        /[\u0000-\u001f\u007f]/.test(secret)
      ) {
        throw new Error("OIDC client secret is unavailable.");
      }
      return secret;
    },
  });
}
