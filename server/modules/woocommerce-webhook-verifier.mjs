import { createHmac, timingSafeEqual } from "node:crypto";

const DELIVERY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOPIC = /^[a-z][a-z0-9_-]{0,63}\.[a-z][a-z0-9_-]{0,63}$/;
const RESOURCE = /^[a-z][a-z0-9_-]{0,63}$/;
const EVENT = /^[a-z][a-z0-9_-]{0,63}$/;
const MAX_BODY_BYTES = 256 * 1024;

function readOptionsRecord(value, label, allowedFields) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const record = Object.create(null);
  for (const field of Reflect.ownKeys(value)) {
    if (typeof field !== "string" || !allowedFields.has(field)) {
      throw new TypeError(`${label} contains an unsupported field.`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, field);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only own data properties.`);
    }
    record[field] = descriptor.value;
  }
  return record;
}

function readHeader(headers, name) {
  const matches = Object.keys(headers).filter((candidate) => candidate.toLowerCase() === name);
  if (matches.length !== 1) return null;
  const [key] = matches;
  const descriptor = Object.getOwnPropertyDescriptor(headers, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
  const value = descriptor.value;
  return typeof value === "string" && value.length <= 2_048 ? value.trim() : null;
}

function normalizeStoreUrl(value, label) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new TypeError(`${label} must be a valid HTTPS store URL.`);
  }
  const path = parsed.pathname;
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    path.includes("\\") ||
    [...path].some((character) => character.charCodeAt(0) < 0x20 || character.charCodeAt(0) === 0x7f)
  ) {
    throw new TypeError(`${label} must be a canonical HTTPS store URL.`);
  }
  let normalizedPath = path;
  while (normalizedPath.endsWith("/")) normalizedPath = normalizedPath.slice(0, -1);
  return parsed.origin + normalizedPath;
}
function freezeJsonTree(value) {
  const pending = [value];
  const visited = new WeakSet();
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current || typeof current !== "object" || visited.has(current)) continue;
    visited.add(current);
    for (const child of Object.values(current)) {
      if (child && typeof child === "object") pending.push(child);
    }
    Object.freeze(current);
  }
  return value;
}

function decodeSignature(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9+/]{43}=$/.test(value)) return null;
  const decoded = Buffer.from(value, "base64");
  if (decoded.length !== 32 || decoded.toString("base64") !== value) return null;
  return decoded;
}

/**
 * Verify WooCommerce's X-WC-Webhook-Signature against the exact raw body.
 *
 * The returned envelope is designed for the durable webhook inbox. The inbox
 * owns delivery-ID deduplication; this verifier never acknowledges or dispatches.
 */
export function createWooCommerceWebhookVerifier(options = {}) {
  const { secret, expectedSource } = readOptionsRecord(
    options,
    "WooCommerce verifier options",
    new Set(["secret", "expectedSource"]),
  );
  if (typeof secret !== "string" || secret.length < 32 || secret.length > 512) {
    throw new TypeError("A WooCommerce webhook secret between 32 and 512 characters is required.");
  }
  const sourceConstraint =
    expectedSource === undefined ? null : normalizeStoreUrl(expectedSource, "expectedSource");

  return Object.freeze({
    async verifyRequest(options = {}) {
      const { headers, rawBody } = readOptionsRecord(
        options,
        "WooCommerce webhook request options",
        new Set(["headers", "rawBody"]),
      );
      if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
        return Object.freeze({ verified: false });
      }
      if (!(typeof rawBody === "string" || rawBody instanceof Uint8Array)) {
        return Object.freeze({ verified: false });
      }
      const bytes = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody);
      if (bytes.length < 2 || bytes.length > MAX_BODY_BYTES) {
        return Object.freeze({ verified: false });
      }

      const signature = decodeSignature(readHeader(headers, "x-wc-webhook-signature"));
      if (!signature) return Object.freeze({ verified: false });
      const expected = createHmac("sha256", secret).update(bytes).digest();
      if (!timingSafeEqual(signature, expected)) {
        return Object.freeze({ verified: false });
      }

      const deliveryId = readHeader(headers, "x-wc-webhook-delivery-id");
      const topic = readHeader(headers, "x-wc-webhook-topic");
      const resource = readHeader(headers, "x-wc-webhook-resource");
      const event = readHeader(headers, "x-wc-webhook-event");
      const sourceHeader = readHeader(headers, "x-wc-webhook-source");
      if (
        !deliveryId ||
        !DELIVERY_ID.test(deliveryId) ||
        !topic ||
        !TOPIC.test(topic) ||
        !resource ||
        !RESOURCE.test(resource) ||
        !event ||
        !EVENT.test(event) ||
        !sourceHeader
      ) {
        return Object.freeze({ verified: false });
      }

      let source;
      try {
        source = normalizeStoreUrl(sourceHeader, "WooCommerce source");
      } catch {
        return Object.freeze({ verified: false });
      }
      if (sourceConstraint && source !== sourceConstraint) {
        return Object.freeze({ verified: false });
      }

      let data;
      try {
        // Reject malformed UTF-8 rather than silently replacing invalid byte
        // sequences before JSON parsing. The HMAC authenticates bytes, while
        // downstream consumers act on the decoded JSON value.
        const decodedBody = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        data = JSON.parse(decodedBody);
      } catch {
        return Object.freeze({ verified: false });
      }
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        return Object.freeze({ verified: false });
      }

      freezeJsonTree(data);
      return Object.freeze({
        verified: true,
        eventId: deliveryId.toLowerCase(),
        payload: Object.freeze({
          schemaVersion: 1,
          provider: "woocommerce",
          deliveryId: deliveryId.toLowerCase(),
          topic,
          resource,
          event,
          source,
          data,
        }),
      });
    },
  });
}
