import { describe, expect, it } from "vitest";
import {
  authorizeApiKey,
  createWebhookReplayGuard,
  checkApiVersion,
  describeDeveloperContract,
  signWebhook,
  verifyWebhook,
  webhookRetryDelays,
} from "./developer-platform.mjs";

const SECRET = "odei-webhook-secret-2026";

describe("OQ-22 developer platform", () => {
  it("authorizes scoped keys and denies revoked or unscoped keys", () => {
    const key = {
      id: "key-1",
      environment: "sandbox",
      scopes: ["orders:read", "orders:write"],
      revoked: false,
    };
    expect(authorizeApiKey({ key, requiredScope: "orders:read" }).allowed).toBe(true);
    expect(authorizeApiKey({ key, requiredScope: "billing:write" }).reasons).toEqual(["scope_missing"]);
    expect(authorizeApiKey({ key: { ...key, revoked: true }, requiredScope: "orders:read" }).reasons).toEqual(
      ["key_revoked"],
    );
    expect(() =>
      authorizeApiKey({ key: { ...key, environment: "local" }, requiredScope: "orders:read" }),
    ).toThrow(/environment/);
  });

  it("rejects accessor-backed API-key records and scopes without invoking getters", () => {
    let getterCalls = 0;
    const accessorKey = {
      get environment() {
        getterCalls += 1;
        return "sandbox";
      },
      scopes: ["orders:read"],
    };
    expect(() => authorizeApiKey({ key: accessorKey, requiredScope: "orders:read" })).toThrow(
      /data properties/,
    );
    const accessorScopes = [];
    Object.defineProperty(accessorScopes, "0", {
      configurable: true,
      enumerable: true,
      get() {
        getterCalls += 1;
        return "orders:read";
      },
    });
    accessorScopes.length = 1;
    expect(() =>
      authorizeApiKey({
        key: { environment: "sandbox", scopes: accessorScopes },
        requiredScope: "orders:read",
      }),
    ).toThrow(/data properties/);
    expect(getterCalls).toBe(0);
  });

  it("enforces key expiry and tenant binding at authorization time", () => {
    const key = {
      id: "key-expiring",
      environment: "production",
      scopes: ["orders:read"],
      revoked: false,
      tenantId: "tenant-a",
      expiresAtMs: 2_000,
    };
    expect(
      authorizeApiKey({ key, requiredScope: "orders:read", requiredTenantId: "tenant-a", nowMs: 1_999 })
        .allowed,
    ).toBe(true);
    expect(
      authorizeApiKey({ key, requiredScope: "orders:read", requiredTenantId: "tenant-a", nowMs: 2_000 })
        .reasons,
    ).toEqual(["key_expired"]);
    expect(
      authorizeApiKey({ key, requiredScope: "orders:read", requiredTenantId: "tenant-b", nowMs: 1_999 })
        .reasons,
    ).toEqual(["tenant_mismatch"]);
    expect(
      authorizeApiKey({
        key: { ...key, tenantId: undefined },
        requiredScope: "orders:read",
        requiredTenantId: "tenant-a",
        nowMs: 1_999,
      }).reasons,
    ).toEqual(["tenant_mismatch"]);
    expect(() => authorizeApiKey({ key, requiredScope: "orders:read", nowMs: -1 })).toThrow(/nowMs/);
    expect(() =>
      authorizeApiKey({ key: { ...key, expiresAtMs: Number.NaN }, requiredScope: "orders:read", nowMs: 1 }),
    ).toThrow(/expiresAtMs/);
  });

  it("round-trips a webhook signature and rejects tampering and replay", () => {
    const timestampMs = 1_000_000;
    const body = JSON.stringify({ event: "order.filled", id: "ord-1" });
    const { header } = signWebhook({ body, secret: SECRET, timestampMs });

    expect(verifyWebhook({ body, secret: SECRET, header, nowMs: timestampMs + 1_000 })).toEqual({
      valid: true,
      reason: null,
    });
    expect(verifyWebhook({ body: `${body} `, secret: SECRET, header, nowMs: timestampMs + 1_000 })).toEqual({
      valid: false,
      reason: "signature_mismatch",
    });
    expect(verifyWebhook({ body, secret: SECRET, header, nowMs: timestampMs + 600_000 })).toEqual({
      valid: false,
      reason: "timestamp_outside_tolerance",
    });
    expect(verifyWebhook({ body, secret: SECRET, header: "v1=abc", nowMs: timestampMs })).toEqual({
      valid: false,
      reason: "malformed_header",
    });
    expect(
      verifyWebhook({
        body,
        secret: SECRET,
        header: `t=${timestampMs},t=${timestampMs},v1=${header.split("v1=")[1]}`,
        nowMs: timestampMs,
      }),
    ).toEqual({ valid: false, reason: "malformed_header" });
    expect(
      verifyWebhook({
        body,
        secret: SECRET,
        header: `${header},v1=${header.split("v1=")[1]}`,
        nowMs: timestampMs,
      }),
    ).toEqual({ valid: false, reason: "malformed_header" });
    expect(
      verifyWebhook({
        body,
        secret: SECRET,
        header: `t=${timestampMs},v1=${header.split("v1=")[1]},x=ignored`,
        nowMs: timestampMs,
      }),
    ).toEqual({ valid: false, reason: "malformed_header" });
    expect(() =>
      verifyWebhook({ body: "x".repeat(1_000_001), secret: SECRET, header, nowMs: timestampMs }),
    ).toThrow(/1 MB/);
  });

  it("negotiates API versions and publishes the retry ladder", () => {
    expect(checkApiVersion({ requested: "2026-01-01" }).supported).toBe(true);
    expect(checkApiVersion({ requested: "2025-01-01" }).supported).toBe(false);
    expect(checkApiVersion().requested).toBe("2026-07-01");
    expect(webhookRetryDelays({ attempts: 3 })).toEqual([1_000, 5_000, 25_000]);
    expect(() => webhookRetryDelays({ attempts: 0 })).toThrow(/attempts/);
  });

  it("requires an adequately long secret and a bounded body", () => {
    expect(() => signWebhook({ body: "{}", secret: "short", timestampMs: 1 })).toThrow(/secret/);
    expect(() => signWebhook({ body: "", secret: SECRET, timestampMs: 1 })).toThrow(/body/);
    const contract = describeDeveloperContract();
    expect(contract.signatureAlgorithm).toBe("HMAC-SHA256");
    expect(contract.versions).toHaveLength(2);
  });
});

describe("OQ-22 webhook replay guard", () => {
  it("accepts an event once and rejects duplicate delivery inside the retention window", () => {
    const guard = createWebhookReplayGuard({ maxEntries: 2, ttlMs: 10_000 });
    expect(guard.consume({ eventId: "evt-1", nowMs: 1_000 })).toEqual({ accepted: true, reason: null });
    expect(guard.consume({ eventId: "evt-1", nowMs: 2_000 })).toEqual({
      accepted: false,
      reason: "duplicate_event",
    });
    expect(guard.size).toBe(1);
  });

  it("expires old event identities and fails closed when capacity is exhausted", () => {
    const guard = createWebhookReplayGuard({ maxEntries: 1, ttlMs: 1_000 });
    expect(guard.consume({ eventId: "evt-1", nowMs: 1_000 }).accepted).toBe(true);
    expect(guard.consume({ eventId: "evt-2", nowMs: 1_500 })).toEqual({
      accepted: false,
      reason: "replay_store_capacity",
    });
    expect(guard.consume({ eventId: "evt-2", nowMs: 2_001 }).accepted).toBe(true);
  });

  it("validates replay guard bounds and event identity", () => {
    expect(() => createWebhookReplayGuard({ maxEntries: 0 })).toThrow(/maxEntries/);
    const guard = createWebhookReplayGuard();
    expect(() => guard.consume({ eventId: "bad id", nowMs: 1 })).toThrow(/eventId/);
  });
});
