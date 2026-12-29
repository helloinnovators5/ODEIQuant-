import { Buffer } from "node:buffer";
import { describe, expect, it, vi } from "vitest";
import { createWooCommerceRestClient, WooCommerceApiError } from "./woocommerce-rest-client.mjs";

const storeId = "00000000-0000-4000-8000-000000000074";
const store = {
  id: storeId,
  tenantId: "tenant-a",
  workspaceId: "workspace-a",
  storeUrl: "https://shop.example.com/wp",
  consumerKeyReference: "vault://odei/shop/consumer-key",
  consumerSecretReference: "vault://odei/shop/consumer-secret",
  status: "active",
};
const scope = { storeId, tenantId: "tenant-a", workspaceId: "workspace-a" };

function setup({ storeValue = store, response, fetchImpl } = {}) {
  const getById = vi.fn(async () => storeValue);
  const resolve = vi.fn(async (reference) =>
    reference.endsWith("consumer-key") ? "ck_test_key_123456" : "cs_test_secret_123456",
  );
  const fetcher =
    fetchImpl ??
    vi.fn(
      async () =>
        new Response(response ?? '[{"id":42,"name":"Example"}]', {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
    );
  const client = createWooCommerceRestClient({
    storeRegistry: { getById },
    secretResolver: { resolve },
    fetchImpl: fetcher,
    allowedHosts: ["shop.example.com"],
  });
  return { client, getById, resolve, fetcher };
}

describe("read-only WooCommerce REST client", () => {
  it("uses tenant-scoped store lookup, opaque server-side credentials and bounded product pagination", async () => {
    const { client, getById, resolve, fetcher } = setup();
    await expect(client.listProducts({ ...scope, page: 2, perPage: 25, status: "publish" })).resolves.toEqual(
      [{ id: 42, name: "Example" }],
    );
    expect(getById).toHaveBeenCalledWith(scope);
    expect(resolve).toHaveBeenCalledTimes(2);
    const [url, options] = fetcher.mock.calls[0];
    expect(url.toString()).toBe(
      "https://shop.example.com/wp/wp-json/wc/v3/products?page=2&per_page=25&status=publish",
    );
    expect(options.method).toBe("GET");
    expect(options.redirect).toBe("error");
    expect(options.headers.authorization).toBe(
      `Basic ${Buffer.from("ck_test_key_123456:cs_test_secret_123456").toString("base64")}`,
    );
  });

  it("validates active-store read credentials with a bounded read-only request", async () => {
    const { client, fetcher, resolve } = setup({ response: "[]" });
    await expect(client.validateReadAccess(scope)).resolves.toEqual({
      valid: true,
      permission: "read",
      checkedResource: "products",
    });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, options] = fetcher.mock.calls[0];
    expect(url.toString()).toBe("https://shop.example.com/wp/wp-json/wc/v3/products?page=1&per_page=1");
    expect(options.method).toBe("GET");
    expect(resolve).toHaveBeenCalledTimes(2);
  });

  it("reports invalid credentials without exposing upstream details", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"message":"private store detail"}', { status: 401 }));
    const { client, fetcher } = setup({ fetchImpl });
    await expect(client.validateReadAccess(scope)).rejects.toMatchObject({
      name: "WooCommerceApiError",
      code: "AUTHORIZATION_FAILED",
      status: 401,
    });
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it("reads individual products and orders by validated positive IDs", async () => {
    const { client, fetcher } = setup({ response: '{"id":42,"status":"processing"}' });
    await expect(client.getOrder({ ...scope, orderId: 42 })).resolves.toMatchObject({ id: 42 });
    expect(fetcher.mock.calls[0][0].pathname).toBe("/wp/wp-json/wc/v3/orders/42");
    await client.getProduct({ ...scope, productId: 84 });
    expect(fetcher.mock.calls[1][0].pathname).toBe("/wp/wp-json/wc/v3/products/84");
    await expect(client.getOrder({ ...scope, orderId: 0 })).rejects.toThrow(/positive safe integer/);
  });

  it("fails closed for missing, suspended, cross-scope and non-allowlisted stores", async () => {
    const inactive = setup({ storeValue: { ...store, status: "suspended" } });
    await expect(inactive.client.listOrders(scope)).rejects.toMatchObject({ code: "STORE_NOT_ACTIVE" });
    expect(inactive.fetcher).not.toHaveBeenCalled();

    const crossScope = setup({ storeValue: { ...store, workspaceId: "workspace-other" } });
    await expect(crossScope.client.listOrders(scope)).rejects.toMatchObject({ code: "STORE_NOT_ACTIVE" });
    expect(crossScope.fetcher).not.toHaveBeenCalled();

    const wrongHost = setup({ storeValue: { ...store, storeUrl: "https://attacker.example/wp" } });
    await expect(wrongHost.client.listProducts(scope)).rejects.toThrow(/not allowed/);
    expect(wrongHost.fetcher).not.toHaveBeenCalled();
  });

  it("rejects unsafe pagination, unsupported statuses and hostile option accessors", async () => {
    const { client, fetcher } = setup();
    await expect(client.listProducts({ ...scope, perPage: 101 })).rejects.toThrow(/perPage/);
    await expect(client.listOrders({ ...scope, status: "any;delete" })).rejects.toThrow(/status/);
    const hostile = { ...scope };
    Object.defineProperty(hostile, "orderId", { enumerable: true, get: () => 1 });
    await expect(client.getOrder(hostile)).rejects.toThrow(/own data properties/);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("does not expose secret bytes or upstream response details in errors", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"message":"private store detail"}', { status: 403 }));
    const { client } = setup({ fetchImpl });
    let failure;
    try {
      await client.listOrders(scope);
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(WooCommerceApiError);
    expect(failure.code).toBe("AUTHORIZATION_FAILED");
    expect(failure.message).not.toContain("private store detail");
    expect(failure.message).not.toContain("cs_test_secret");
  });

  it("rejects redirects, malformed responses, oversized responses and invalid status values", async () => {
    const redirect = setup({
      fetchImpl: vi.fn(async () => {
        throw new Error("redirect blocked");
      }),
    });
    await expect(redirect.client.listProducts(scope)).rejects.toMatchObject({ code: "NETWORK_OR_TIMEOUT" });

    const malformed = setup({ response: "not-json" });
    await expect(malformed.client.listProducts(scope)).rejects.toMatchObject({
      code: "INVALID_JSON_RESPONSE",
    });

    const oversized = setup({
      fetchImpl: vi.fn(async () => new Response("x".repeat(2 * 1024 * 1024 + 1), { status: 200 })),
    });
    await expect(oversized.client.listProducts(scope)).rejects.toMatchObject({
      code: "RESPONSE_TOO_LARGE",
    });
  });

  it("rejects non-streaming response bodies before buffering unbounded text", async () => {
    const text = vi.fn(async () => "[]");
    const { client } = setup({
      fetchImpl: vi.fn(async () => ({
        status: 200,
        ok: true,
        headers: new Headers(),
        body: null,
        text,
      })),
    });
    await expect(client.listProducts(scope)).rejects.toMatchObject({
      code: "RESPONSE_STREAM_REQUIRED",
    });
    expect(text).not.toHaveBeenCalled();
  });

  it("rejects incomplete dependencies and invalid allowlists", () => {
    expect(() => createWooCommerceRestClient()).toThrow(/store registry/);
    expect(() =>
      createWooCommerceRestClient({
        storeRegistry: { getById: vi.fn() },
        secretResolver: { resolve: vi.fn() },
        allowedHosts: [],
      }),
    ).toThrow(/allowlist/);
  });
});
