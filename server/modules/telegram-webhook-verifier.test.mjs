import { describe, expect, it } from "vitest";
import { createTelegramWebhookVerifier } from "./telegram-webhook-verifier.mjs";

const SECRET = "a_valid_telegram_webhook_secret_123";

function request(update = { update_id: 42, message: { text: "/start" } }, token = SECRET) {
  return {
    headers: { "x-telegram-bot-api-secret-token": token },
    rawBody: Buffer.from(JSON.stringify(update)),
  };
}

describe("Telegram Bot API webhook verifier", () => {
  it("validates the secret header and derives a stable update identity", async () => {
    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET });
    await expect(verifier.verifyRequest(request())).resolves.toEqual({
      verified: true,
      eventId: "update:42",
      payload: { update_id: 42, message: { text: "/start" } },
    });
  });

  it("deep-freezes verified Telegram updates before exposing them to the inbox", async () => {
    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET });
    const result = await verifier.verifyRequest(
      request({ update_id: 43, message: { entities: [{ type: "bot_command" }], text: "/start" } }),
    );
    expect(result.verified).toBe(true);
    expect(Object.isFrozen(result.payload)).toBe(true);
    expect(Object.isFrozen(result.payload.message)).toBe(true);
    expect(Object.isFrozen(result.payload.message.entities)).toBe(true);
    expect(Object.isFrozen(result.payload.message.entities[0])).toBe(true);
    expect(() => {
      result.payload.message.entities[0].type = "tampered";
    }).toThrow(TypeError);
  });

  it("rejects missing, malformed and incorrect secret headers", async () => {
    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET });
    await expect(verifier.verifyRequest({ headers: {}, rawBody: "{}" })).resolves.toEqual({
      verified: false,
    });
    await expect(verifier.verifyRequest(request(undefined, "wrong_secret"))).resolves.toEqual({
      verified: false,
    });
    await expect(
      verifier.verifyRequest({
        headers: { "x-telegram-bot-api-secret-token": ["not-a-token"] },
        rawBody: "{}",
      }),
    ).resolves.toEqual({ verified: false });
  });

  it("rejects accessor-backed and inherited secret headers without invoking getters", async () => {
    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET });
    let getterCalls = 0;
    const accessorHeaders = {};
    Object.defineProperty(accessorHeaders, "x-telegram-bot-api-secret-token", {
      configurable: true,
      get() {
        getterCalls += 1;
        return SECRET;
      },
    });
    await expect(verifier.verifyRequest({ headers: accessorHeaders, rawBody: "{}" })).resolves.toEqual({
      verified: false,
    });
    expect(getterCalls).toBe(0);

    const inheritedHeaders = Object.create({
      "x-telegram-bot-api-secret-token": SECRET,
    });
    await expect(verifier.verifyRequest({ headers: inheritedHeaders, rawBody: "{}" })).resolves.toEqual({
      verified: false,
    });
  });

  it("rejects accessor-backed verifier and request options without invoking getters", async () => {
    let getterCalls = 0;
    const verifierOptions = {};
    Object.defineProperty(verifierOptions, "secretToken", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return SECRET;
      },
    });
    expect(() => createTelegramWebhookVerifier(verifierOptions)).toThrow(/own data properties/);

    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET });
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

  it("rejects invalid UTF-8, invalid JSON and updates without a safe update_id", async () => {
    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET });
    const headers = { "x-telegram-bot-api-secret-token": SECRET };
    await expect(verifier.verifyRequest({ headers, rawBody: Buffer.from([0xff]) })).resolves.toEqual({
      verified: false,
    });
    await expect(verifier.verifyRequest({ headers, rawBody: "not-json" })).resolves.toEqual({
      verified: false,
    });
    await expect(
      verifier.verifyRequest({ headers, rawBody: JSON.stringify({ message: {} }) }),
    ).resolves.toEqual({
      verified: false,
    });
    await expect(
      verifier.verifyRequest({
        headers,
        rawBody: JSON.stringify({ update_id: Number.MAX_SAFE_INTEGER + 1 }),
      }),
    ).resolves.toEqual({ verified: false });
  });

  it("rejects empty and oversized bodies before parsing", async () => {
    const verifier = createTelegramWebhookVerifier({ secretToken: SECRET, maximumBytes: 16 });
    const headers = { "x-telegram-bot-api-secret-token": SECRET };
    await expect(verifier.verifyRequest({ headers, rawBody: "" })).resolves.toEqual({ verified: false });
    await expect(verifier.verifyRequest({ headers, rawBody: "x".repeat(17) })).resolves.toEqual({
      verified: false,
    });
  });

  it("validates configuration and caps body size", () => {
    expect(() => createTelegramWebhookVerifier()).toThrow(/secret token/);
    expect(() => createTelegramWebhookVerifier({ secretToken: "bad token" })).toThrow(/secret token/);
    expect(() => createTelegramWebhookVerifier({ secretToken: SECRET, maximumBytes: 1_048_577 })).toThrow(
      /maximumBytes/,
    );
  });
});
