import { describe, expect, it } from "vitest";
import {
  authorizeApiKey,
  createWebhookReplayGuard,
  checkApiVersion,
  describeDeveloperContract,
  evaluateApiQuota,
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

  it("rejects custom-prototype and extra-property API-key scope arrays", () => {
    const customPrototypeScopes = Object.setPrototypeOf(["orders:read"], { injected: true });
    expect(() =>
      authorizeApiKey({
        key: { environment: "sandbox", scopes: customPrototypeScopes },
        requiredScope: "orders:read",
      }),
    ).toThrow(/standard Array prototype/);

    const extraPropertyScopes = ["orders:read"];
    Object.defineProperty(extraPropertyScopes, "unexpected", { value: true, enumerable: true });
    expect(() =>
      authorizeApiKey({
        key: { environment: "sandbox", scopes: extraPropertyScopes },
        requiredScope: "orders:read",
      }),
    ).toThrow(/dense and contain only data properties/);

    const nonEnumerableScope = [];
    Object.defineProperty(nonEnumerableScope, "0", {
      value: "orders:read",
      enumerable: false,
    });
    nonEnumerableScope.length = 1;
    expect(() =>
      authorizeApiKey({
        key: { environment: "sandbox", scopes: nonEnumerableScope },
        requiredScope: "orders:read",
      }),
    ).toThrow(/dense and contain only data properties/);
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

  it("rejects accessor-backed and inherited authorization options without invoking getters", () => {
    let getterCalls = 0;
    const accessorOptions = {
      key: { environment: "sandbox", scopes: ["orders:read"] },
      requiredScope: "orders:read",
    };
    Object.defineProperty(accessorOptions, "nowMs", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return 1_000;
      },
    });
    expect(() => authorizeApiKey(accessorOptions)).toThrow(/own data properties/);
    const inheritedOptions = Object.assign(Object.create({ requiredScope: "orders:read" }), {
      key: { environment: "sandbox", scopes: ["orders:read"] },
    });
    expect(() => authorizeApiKey(inheritedOptions)).toThrow(/plain data record/);
    expect(getterCalls).toBe(0);
  });

  it("rejects accessor-backed signing and replay options before reading them", () => {
    let getterCalls = 0;
    const signingOptions = { secret: SECRET, timestampMs: 1_000 };
    Object.defineProperty(signingOptions, "body", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return "{}";
      },
    });
    expect(() => signWebhook(signingOptions)).toThrow(/own data properties/);

    const replayOptions = {};
    Object.defineProperty(replayOptions, "maxEntries", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return 10;
      },
    });
    expect(() => createWebhookReplayGuard(replayOptions)).toThrow(/own data properties/);
    expect(getterCalls).toBe(0);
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
    expect(() => verifyWebhook({ body, secret: SECRET, header, nowMs: -1 })).toThrow(/non-negative/);
    expect(
      verifyWebhook({
        body,
        secret: SECRET,
        header: `t=0,v1=${header.split("v1=")[1]}`,
        nowMs: timestampMs,
      }),
    ).toEqual({ valid: false, reason: "malformed_header" });
    expect(
      verifyWebhook({
        body,
        secret: SECRET,
        header: `t=1e6,v1=${header.split("v1=")[1]}`,
        nowMs: timestampMs,
      }),
    ).toEqual({ valid: false, reason: "malformed_header" });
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

describe("OQ-22 API quota window evaluation", () => {
  it("allows requests within the active window and reports remaining capacity", () => {
    expect(
      evaluateApiQuota({
        used: 4,
        limit: 10,
        windowStartMs: 1_000,
        windowDurationMs: 60_000,
        nowMs: 30_000,
      }),
    ).toEqual({
      allowed: true,
      used: 4,
      limit: 10,
      remaining: 6,
      windowStartMs: 1_000,
      resetAtMs: 61_000,
      retryAfterMs: 0,
    });
  });

  it("denies at the limit and resets exactly at the next window boundary", () => {
    expect(
      evaluateApiQuota({
        used: 5,
        limit: 5,
        windowStartMs: 1_000,
        windowDurationMs: 10_000,
        nowMs: 10_999,
      }),
    ).toMatchObject({ allowed: false, remaining: 0, resetAtMs: 11_000, retryAfterMs: 1 });
    expect(
      evaluateApiQuota({
        used: 5,
        limit: 5,
        windowStartMs: 1_000,
        windowDurationMs: 10_000,
        nowMs: 11_000,
      }),
    ).toMatchObject({
      allowed: true,
      used: 0,
      remaining: 5,
      windowStartMs: 11_000,
      resetAtMs: 21_000,
    });
  });

  it("rejects accessor-backed and inherited quota options without invoking getters", () => {
    let getterCalled = false;
    const accessorOptions = {
      limit: 10,
      windowStartMs: 1_000,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    };
    Object.defineProperty(accessorOptions, "used", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 0;
      },
    });
    expect(() => evaluateApiQuota(accessorOptions)).toThrow(/data properties/);
    expect(getterCalled).toBe(false);

    const inheritedOptions = Object.assign(Object.create({ used: 0 }), {
      limit: 10,
      windowStartMs: 1_000,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    });
    expect(() => evaluateApiQuota(inheritedOptions)).toThrow(/plain data record/);
  });

  it("rejects unsupported quota option properties", () => {
    expect(() =>
      evaluateApiQuota({
        used: 0,
        limit: 10,
        windowStartMs: 1_000,
        windowDurationMs: 10_000,
        unexpected: true,
      }),
    ).toThrow(/supported own data properties/);
  });

  it("rejects unsafe inputs and timestamp overflow", () => {
    const base = {
      used: 0,
      limit: 10,
      windowStartMs: 1_000,
      windowDurationMs: 10_000,
      nowMs: 1_000,
    };
    expect(() => evaluateApiQuota({ ...base, used: -1 })).toThrow(/used/);
    expect(() => evaluateApiQuota({ ...base, limit: 0 })).toThrow(/limit/);
    expect(() => evaluateApiQuota({ ...base, nowMs: 999 })).toThrow(/nowMs/);
    expect(() => evaluateApiQuota({ ...base, windowDurationMs: 999 })).toThrow(/1000 and 86400000/);
    expect(() => evaluateApiQuota({ ...base, windowDurationMs: 86_400_001 })).toThrow(/1000 and 86400000/);
    expect(() =>
      evaluateApiQuota({
        ...base,
        windowStartMs: Number.MAX_SAFE_INTEGER,
        windowDurationMs: 1_000,
        nowMs: Number.MAX_SAFE_INTEGER,
      }),
    ).toThrow(/safe timestamp/);
  });
});
