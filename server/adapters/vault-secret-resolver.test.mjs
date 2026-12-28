import { describe, expect, it, vi } from "vitest";
import { createVaultSecretResolver } from "./vault-secret-resolver.mjs";

function response(payload, ok = true) {
  return { ok, json: vi.fn(async () => payload) };
}

describe("server-only Vault KV v2 secret resolver", () => {
  it("resolves opaque Vault and secret aliases without exposing the token", async () => {
    const fetchImpl = vi.fn(async () => response({ data: { data: { value: "private-secret" } } }));
    const resolver = createVaultSecretResolver({
      address: "https://vault.example.test",
      token: "vault-access-token",
      mount: "kv",
      fetchImpl,
    });

    await expect(resolver.resolve("vault://odei/market-data")).resolves.toBe("private-secret");
    await expect(resolver.resolve("secret://odei/public-origin")).resolves.toBe("private-secret");
    const [url, options] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe("https://vault.example.test/v1/kv/data/odei/market-data");
    expect(options.method).toBe("GET");
    expect(options.redirect).toBe("error");
    expect(options.cache).toBe("no-store");
    expect(options.headers["X-Vault-Token"]).toBe("vault-access-token");
  });

  it("rejects KMS references, path traversal and URL query injection before network access", async () => {
    const fetchImpl = vi.fn();
    const resolver = createVaultSecretResolver({
      address: "https://vault.example.test",
      token: "vault-access-token",
      fetchImpl,
    });
    for (const reference of [
      "kms://odei/key",
      "vault://odei/../admin",
      "vault://odei/secret?version=1",
      "vault://",
    ]) {
      await expect(resolver.resolve(reference)).rejects.toThrow();
    }
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("requires secure Vault endpoint configuration and valid limits", () => {
    expect(() => createVaultSecretResolver({ address: "http://vault.example.test", token: "token" })).toThrow(
      /HTTPS/,
    );
    expect(() =>
      createVaultSecretResolver({ address: "https://vault.example.test/prefix", token: "token" }),
    ).toThrow(/HTTPS/);
    expect(() =>
      createVaultSecretResolver({
        address: "https://vault.example.test",
        token: "token",
        mount: "../secret",
      }),
    ).toThrow(/mount/);
    expect(() =>
      createVaultSecretResolver({
        address: "https://vault.example.test",
        token: "token",
        timeoutMs: 0,
      }),
    ).toThrow(/timeout/);
  });

  it("sanitizes transport, HTTP and payload failures", async () => {
    const failing = createVaultSecretResolver({
      address: "https://vault.example.test",
      token: "vault-access-token",
      fetchImpl: vi.fn(async () => {
        throw new Error("upstream token leak");
      }),
    });
    await expect(failing.resolve("vault://odei/market-data")).rejects.toThrow(
      "Vault secret resolution request failed.",
    );

    const missing = createVaultSecretResolver({
      address: "https://vault.example.test",
      token: "vault-access-token",
      fetchImpl: vi.fn(async () => response({ data: { data: {} } })),
    });
    await expect(missing.resolve("vault://odei/market-data")).rejects.toThrow(/missing or invalid/);
  });
});
