import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createWooCommerceWebhookProvider } from "./woocommerce-webhook-provider.mjs";

const secret = "odei-woocommerce-provider-test-secret-long-enough";
const store = Object.freeze({
  id: "00000000-0000-4000-8000-000000000074",
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  storeUrl: "https://shop.example.com/wp",
  webhookSecretReference: "vault://odei/shop/webhook-secret",
  status: "active",
});

function signedRequest(overrides = {}) {
  const rawBody = Buffer.from('{"id":42,"status":"processing"}');
  const signature = createHmac("sha256", secret).update(rawBody).digest("base64");
  return {
    rawBody,
    headers: {
      "x-wc-webhook-signature": signature,
      "x-wc-webhook-delivery-id": "f6a5c4d3-1234-4abc-8def-1234567890ab",
      "x-wc-webhook-topic": "order.updated",
      "x-wc-webhook-resource": "order",
      "x-wc-webhook-event": "updated",
      "x-wc-webhook-source": store.storeUrl,
      ...overrides,
    },
  };
}

describe("WooCommerce durable webhook provider", () => {
  it("resolves only the active store, verifies raw bytes and binds tenant/workspace identity", async () => {
    const resolveActiveStoreForWebhook = vi.fn(async () => store);
    const resolve = vi.fn(async () => secret);
    const dispatch = vi.fn(async () => undefined);
    const provider = createWooCommerceWebhookProvider({
      storeRegistry: { resolveActiveStoreForWebhook },
      secretResolver: { resolve },
      dispatch,
    });
    const result = await provider.verifyRequest(signedRequest());
    expect(result).toMatchObject({
      verified: true,
      eventId: "f6a5c4d3-1234-4abc-8def-1234567890ab",
      payload: {
        provider: "woocommerce",
        topic: "order.updated",
        store: { id: store.id, tenantId: store.tenantId, workspaceId: store.workspaceId },
      },
    });
    expect(resolveActiveStoreForWebhook).toHaveBeenCalledWith({ storeUrl: store.storeUrl });
    expect(resolve).toHaveBeenCalledWith(store.webhookSecretReference);
    expect(JSON.stringify(result)).not.toContain(secret);
  });

  it("fails closed for missing, ambiguous, suspended or unresolved stores", async () => {
    const secretResolver = { resolve: vi.fn(async () => secret) };
    const dispatch = vi.fn();
    const registry = { resolveActiveStoreForWebhook: vi.fn(async () => null) };
    const provider = createWooCommerceWebhookProvider({ storeRegistry: registry, secretResolver, dispatch });
    expect(await provider.verifyRequest(signedRequest())).toEqual({ verified: false });
    expect(secretResolver.resolve).not.toHaveBeenCalled();

    registry.resolveActiveStoreForWebhook.mockResolvedValue({ ...store, status: "suspended" });
    expect(await provider.verifyRequest(signedRequest())).toEqual({ verified: false });
    expect(secretResolver.resolve).not.toHaveBeenCalled();

    registry.resolveActiveStoreForWebhook.mockRejectedValue(new Error("database detail"));
    expect(await provider.verifyRequest(signedRequest())).toEqual({ verified: false });
  });

  it("rejects duplicate source headers before resolving store credentials", async () => {
    const resolveActiveStoreForWebhook = vi.fn(async () => store);
    const resolve = vi.fn(async () => secret);
    const provider = createWooCommerceWebhookProvider({
      storeRegistry: { resolveActiveStoreForWebhook },
      secretResolver: { resolve },
      dispatch: vi.fn(),
    });
    const valid = signedRequest();
    const ambiguous = {
      ...valid,
      headers: {
        ...valid.headers,
        "X-WC-Webhook-Source": store.storeUrl,
      },
    };
    expect(await provider.verifyRequest(ambiguous)).toEqual({ verified: false });
    expect(resolveActiveStoreForWebhook).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
  });

  it("rejects a signature that does not match the resolved store secret", async () => {
    const provider = createWooCommerceWebhookProvider({
      storeRegistry: { resolveActiveStoreForWebhook: async () => store },
      secretResolver: { resolve: async () => secret },
      dispatch: vi.fn(),
    });
    expect(await provider.verifyRequest(signedRequest({ "x-wc-webhook-signature": "A".repeat(44) }))).toEqual(
      { verified: false },
    );
  });

  it("delegates dispatch with the durable worker's stable idempotency envelope", async () => {
    const dispatch = vi.fn(async () => undefined);
    const provider = createWooCommerceWebhookProvider({
      storeRegistry: { resolveActiveStoreForWebhook: async () => store },
      secretResolver: { resolve: async () => secret },
      dispatch,
    });
    const input = {
      providerId: "woocommerce",
      eventId: "f6a5c4d3-1234-4abc-8def-1234567890ab",
      payload: { topic: "order.updated", store: { id: store.id } },
      idempotencyKey: "webhook:woocommerce:f6a5c4d3-1234-4abc-8def-1234567890ab",
    };
    await provider.dispatch(input);
    expect(dispatch).toHaveBeenCalledWith(input);
  });

  it("rejects accessor-backed provider options and requests without invoking getters", async () => {
    let getterCalled = false;
    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "storeRegistry", {
      enumerable: true,
      get() {
        getterCalled = true;
        return { resolveActiveStoreForWebhook: vi.fn() };
      },
    });
    expect(() => createWooCommerceWebhookProvider(unsafeOptions)).toThrow(/own data properties/);

    const provider = createWooCommerceWebhookProvider({
      storeRegistry: { resolveActiveStoreForWebhook: vi.fn() },
      secretResolver: { resolve: vi.fn() },
      dispatch: vi.fn(),
    });
    const unsafeRequest = {};
    Object.defineProperty(unsafeRequest, "headers", {
      enumerable: true,
      get() {
        getterCalled = true;
        return signedRequest().headers;
      },
    });
    await expect(provider.verifyRequest(unsafeRequest)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects incomplete provider dependencies", () => {
    expect(() => createWooCommerceWebhookProvider({})).toThrow(/store registry/);
    expect(() =>
      createWooCommerceWebhookProvider({
        storeRegistry: { resolveActiveStoreForWebhook: vi.fn() },
      }),
    ).toThrow(/secret resolver/);
  });
});
