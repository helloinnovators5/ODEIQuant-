import { describe, expect, it } from "vitest";
import {
  createEnvironmentAesGcmKms,
  createEnvironmentOidcClientSecretProvider,
} from "./environment-oidc-secrets.mjs";

const context = {
  purpose: "odei-admin-oidc-login",
  stateHash: "a".repeat(64),
  issuer: "https://identity.example.test",
  redirectUri: "https://odeiquant.example/v1/auth/oidc/callback",
};

describe("environment-backed OIDC cryptographic providers", () => {
  it("encrypts and decrypts transaction state with context-bound AES-256-GCM", async () => {
    const kms = createEnvironmentAesGcmKms({
      keyBase64: Buffer.alloc(32, 7).toString("base64"),
      keyReference: "test-key-v1",
    });
    const plaintext = Buffer.from(JSON.stringify({ nonce: "secret-nonce" }));
    const encrypted = await kms.encrypt({ plaintext, context });
    expect(encrypted.keyReference).toBe("test-key-v1");
    expect(encrypted.ciphertext.includes(plaintext)).toBe(false);
    await expect(kms.decrypt({ ...encrypted, context })).resolves.toEqual(plaintext);
    await expect(
      kms.decrypt({
        ...encrypted,
        context: { ...context, issuer: "https://attacker.example.test" },
      }),
    ).rejects.toThrow();
  });

  it("rejects malformed keys, key references and ciphertext tampering", async () => {
    expect(() => createEnvironmentAesGcmKms({ keyBase64: "bad", keyReference: "k1" })).toThrow();
    const kms = createEnvironmentAesGcmKms({
      keyBase64: Buffer.alloc(32, 8).toString("base64"),
      keyReference: "key-v1",
    });
    const encrypted = await kms.encrypt({ plaintext: Buffer.from("state"), context });
    const tampered = Buffer.from(encrypted.ciphertext);
    tampered[tampered.length - 1] ^= 1;
    await expect(kms.decrypt({ ciphertext: tampered, keyReference: "key-v1", context })).rejects.toThrow();
    await expect(kms.decrypt({ ...encrypted, keyReference: "wrong-key", context })).rejects.toThrow();
  });

  it("reads client secrets only from server environment", async () => {
    const provider = createEnvironmentOidcClientSecretProvider({ OIDC_CLIENT_SECRET: "server-only-secret" });
    await expect(provider.getSecret()).resolves.toBe("server-only-secret");
    await expect(createEnvironmentOidcClientSecretProvider({}).getSecret()).rejects.toThrow();
  });
});
