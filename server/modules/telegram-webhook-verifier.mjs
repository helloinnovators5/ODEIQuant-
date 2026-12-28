import { timingSafeEqual } from "node:crypto";

const SECRET_TOKEN = /^[A-Za-z0-9_-]{1,256}$/;
const MAX_WEBHOOK_BYTES = 1_048_576;
const SECRET_HEADER = "x-telegram-bot-api-secret-token";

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

function readOwnDataHeader(headers) {
  try {
    const descriptor = Object.getOwnPropertyDescriptor(headers, SECRET_HEADER);
    return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Verify Telegram's configured webhook secret token and parse one Bot API
 * Update. This adapter intentionally does not dispatch or persist updates:
 * callers must pass its result through the durable, provider-neutral webhook
 * ingress and replay guard before any side effect.
 */
export function createTelegramWebhookVerifier(options = {}) {
  const { secretToken, maximumBytes = MAX_WEBHOOK_BYTES } = readOptionsRecord(
    options,
    "Telegram verifier options",
    new Set(["secretToken", "maximumBytes"]),
  );
  if (typeof secretToken !== "string" || !SECRET_TOKEN.test(secretToken)) {
    throw new TypeError("A valid Telegram webhook secret token is required.");
  }
  if (!Number.isSafeInteger(maximumBytes) || maximumBytes < 1 || maximumBytes > MAX_WEBHOOK_BYTES) {
    throw new RangeError("maximumBytes must be between 1 and 1048576.");
  }

  const expectedToken = Buffer.from(secretToken, "utf8");

  return Object.freeze({
    async verifyRequest(options = {}) {
      const { headers, rawBody } = readOptionsRecord(
        options,
        "Telegram webhook request options",
        new Set(["headers", "rawBody"]),
      );
      if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
        return Object.freeze({ verified: false });
      }
      const suppliedToken = readOwnDataHeader(headers);
      if (typeof suppliedToken !== "string") return Object.freeze({ verified: false });
      const suppliedBytes = Buffer.from(suppliedToken, "utf8");
      if (suppliedBytes.length !== expectedToken.length || !timingSafeEqual(suppliedBytes, expectedToken)) {
        return Object.freeze({ verified: false });
      }

      if (!(typeof rawBody === "string" || rawBody instanceof Uint8Array)) {
        return Object.freeze({ verified: false });
      }
      const body = Buffer.from(rawBody);
      if (body.length === 0 || body.length > maximumBytes) {
        return Object.freeze({ verified: false });
      }

      let update;
      try {
        const source = new TextDecoder("utf-8", { fatal: true }).decode(body);
        update = JSON.parse(source);
      } catch {
        return Object.freeze({ verified: false });
      }
      if (
        !update ||
        typeof update !== "object" ||
        Array.isArray(update) ||
        Object.getPrototypeOf(update) !== Object.prototype ||
        !Number.isSafeInteger(update.update_id) ||
        update.update_id < 0
      ) {
        return Object.freeze({ verified: false });
      }

      freezeJsonTree(update);
      return Object.freeze({
        verified: true,
        eventId: `update:${update.update_id}`,
        payload: update,
      });
    },
  });
}
