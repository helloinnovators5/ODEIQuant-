import { createHmac, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createWooCommerceWebhookVerifier } from "./woocommerce-webhook-verifier.mjs";

const secret = "odei-woocommerce-webhook-test-secret-which-is-long-enough";
const source = "https://shop.example.com";
const deliveryId = "f6a5c4d3-1234-4abc-8def-1234567890ab";

function request(body = Buffer.from('{"id":42,"status":"processing"}'), overrides = {}) {
  const signature = createHmac("sha256", secret).update(body).digest("base64");
  return {
    headers: {
      "X-WC-Webhook-Signature": signature,
      "X-WC-Webhook-Delivery-ID": deliveryId,
      "X-WC-Webhook-Topic": "order.updated",
      "X-WC-Webhook-Resource": "order",
      "X-WC-Webhook-Event": "updated",
      "X-WC-Webhook-Source": source,
      ...overrides,
    },
    rawBody: body,
  };
}

describe("WooCommerce webhook verifier", () => {
  it("verifies the exact raw bytes and returns a durable-inbox envelope", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret, expectedSource: source });
    const input = request();
    await expect(verifier.verifyRequest(input)).resolves.toEqual({
      verified: true,
      eventId: deliveryId,
      payload: {
        schemaVersion: 1,
        provider: "woocommerce",
        deliveryId,
        topic: "order.updated",
        resource: "order",
        event: "updated",
        source,
        data: { id: 42, status: "processing" },
      },
    });
  });

  it("deep-freezes verified payload data before exposing the trusted envelope", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    const body = Buffer.from('{"id":42,"nested":{"items":[{"status":"paid"}]}}');
    const result = await verifier.verifyRequest(request(body));
    expect(result.verified).toBe(true);
    expect(Object.isFrozen(result.payload)).toBe(true);
    expect(Object.isFrozen(result.payload.data)).toBe(true);
    expect(Object.isFrozen(result.payload.data.nested)).toBe(true);
    expect(Object.isFrozen(result.payload.data.nested.items)).toBe(true);
    expect(Object.isFrozen(result.payload.data.nested.items[0])).toBe(true);
    expect(() => {
      result.payload.data.nested.items[0].status = "tampered";
    }).toThrow(TypeError);
  });

  it("rejects modified bodies and malformed signatures", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    const valid = request();
    await expect(
      verifier.verifyRequest({ ...valid, rawBody: Buffer.from('{"id":43,"status":"processing"}') }),
    ).resolves.toEqual({ verified: false });
    await expect(
      verifier.verifyRequest({
        ...valid,
        headers: { ...valid.headers, "X-WC-Webhook-Signature": "not-base64" },
      }),
    ).resolves.toEqual({ verified: false });
  });

  it("binds the signed delivery to the configured store source, including subdirectory installs", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret, expectedSource: source });
    await expect(
      verifier.verifyRequest(request(undefined, { "X-WC-Webhook-Source": "https://attacker.example" })),
    ).resolves.toEqual({ verified: false });
    await expect(
      verifier.verifyRequest(request(undefined, { "X-WC-Webhook-Source": "http://shop.example.com" })),
    ).resolves.toEqual({ verified: false });
    const subdirectoryVerifier = createWooCommerceWebhookVerifier({
      secret,
      expectedSource: "https://shop.example.com/wordpress/",
    });
    await expect(
      subdirectoryVerifier.verifyRequest(
        request(undefined, { "X-WC-Webhook-Source": "https://shop.example.com/wordpress" }),
      ),
    ).resolves.toMatchObject({ verified: true });
  });

  it("rejects malformed metadata, non-object JSON and oversized payloads", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    const malformed = request(undefined, { "X-WC-Webhook-Delivery-ID": "not-a-uuid" });
    await expect(verifier.verifyRequest(malformed)).resolves.toEqual({ verified: false });

    const arrayBody = Buffer.from("[]");
    await expect(verifier.verifyRequest(request(arrayBody))).resolves.toEqual({ verified: false });

    const oversized = Buffer.alloc(256 * 1024 + 1, 0x20);
    await expect(verifier.verifyRequest(request(oversized))).resolves.toEqual({ verified: false });
  });

  it("rejects HMAC-valid bodies containing malformed UTF-8 instead of replacement-decoding them", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    // This is syntactically valid JSON only after Buffer's permissive UTF-8
    // replacement decoding changes the invalid byte to U+FFFD.
    const malformedUtf8 = Buffer.from([
      0x7b, 0x22, 0x69, 0x64, 0x22, 0x3a, 0x31, 0x2c,
      0x22, 0x6e, 0x61, 0x6d, 0x65, 0x22, 0x3a, 0x22,
      0xff, 0x22, 0x7d,
    ]);
    await expect(verifier.verifyRequest(request(malformedUtf8))).resolves.toEqual({ verified: false });
  });

  it("normalizes delivery identity and supports Node's lowercase header names", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    const body = Buffer.from('{"id":7}');
    const input = request(body, {
      "X-WC-Webhook-Delivery-ID": randomUUID().toUpperCase(),
    });
    const headers = Object.fromEntries(
      Object.entries(input.headers).map(([key, value]) => [key.toLowerCase(), value]),
    );
    const result = await verifier.verifyRequest({ headers, rawBody: body });
    expect(result.verified).toBe(true);
    expect(result.eventId).toBe(input.headers["X-WC-Webhook-Delivery-ID"].toLowerCase());
  });

  it("rejects ambiguous duplicate case-insensitive security headers", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    const valid = request();
    await expect(
      verifier.verifyRequest({
        ...valid,
        headers: {
          ...valid.headers,
          "x-wc-webhook-signature": valid.headers["X-WC-Webhook-Signature"],
        },
      }),
    ).resolves.toEqual({ verified: false });
    await expect(
      verifier.verifyRequest({
        ...valid,
        headers: {
          ...valid.headers,
          "x-wc-webhook-source": "https://attacker.example",
        },
      }),
    ).resolves.toEqual({ verified: false });
  });

  it("rejects accessor-backed webhook headers without invoking getters", async () => {
    const verifier = createWooCommerceWebhookVerifier({ secret });
    const input = request();
    let invoked = false;
    Object.defineProperty(input.headers, "X-WC-Webhook-Delivery-ID", {
      enumerable: true,
      configurable: true,
      get() {
        invoked = true;
        return deliveryId;
      },
    });
    await expect(verifier.verifyRequest(input)).resolves.toEqual({ verified: false });
    expect(invoked).toBe(false);
  });

  it("rejects accessor-backed verifier and request options without invoking getters", async () => {
    let getterCalls = 0;
    const verifierOptions = { secret };
    Object.defineProperty(verifierOptions, "expectedSource", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return source;
      },
    });
    expect(() => createWooCommerceWebhookVerifier(verifierOptions)).toThrow(/own data properties/);

    const verifier = createWooCommerceWebhookVerifier({ secret });
    const input = request();
    const requestOptions = { headers: input.headers };
    Object.defineProperty(requestOptions, "rawBody", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return input.rawBody;
      },
    });
    await expect(verifier.verifyRequest(requestOptions)).rejects.toThrow(/own data properties/);
    expect(getterCalls).toBe(0);
  });

  it("requires a strong secret and canonical HTTPS source configuration", () => {
    expect(() => createWooCommerceWebhookVerifier({ secret: "short" })).toThrow(/secret/);
    expect(() =>
      createWooCommerceWebhookVerifier({ secret, expectedSource: "http://shop.example.com" }),
    ).toThrow(/HTTPS/);
    expect(() =>
      createWooCommerceWebhookVerifier({ secret, expectedSource: "https://user:pass@shop.example.com" }),
    ).toThrow(/HTTPS/);
  });
});
