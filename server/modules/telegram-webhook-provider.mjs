import { createTelegramWebhookVerifier } from "./telegram-webhook-verifier.mjs";

/**
 * Compose Telegram's Bot API verifier with the durable generic webhook ingress.
 * The supplied dispatcher is called only by the leased inbox worker, never by
 * the HTTP request. It must be idempotent for the supplied event identity.
 */
export function createTelegramWebhookProvider(options = {}) {
  const { secretToken, dispatch } = readOwnDataRecord(
    options,
    "Telegram provider options",
    new Set(["secretToken", "dispatch"]),
  );
  if (typeof dispatch !== "function") {
    throw new TypeError("An idempotent Telegram update dispatcher is required.");
  }
  const verifier = createTelegramWebhookVerifier({ secretToken });
  return Object.freeze({
    providerId: "telegram",
    verifyRequest: (request) => verifier.verifyRequest(request),
    dispatch: async (input = {}) => {
      const { providerId, eventId, payload, idempotencyKey } = readOwnDataRecord(
        input,
        "Telegram dispatch options",
        new Set(["providerId", "eventId", "payload", "idempotencyKey"]),
      );
      if (providerId !== "telegram" || typeof eventId !== "string" || !eventId.startsWith("update:")) {
        throw new TypeError("A verified Telegram update identity is required.");
      }
      if (idempotencyKey !== `webhook:telegram:${eventId}`) {
        throw new TypeError("A stable Telegram webhook idempotency key is required.");
      }
      return dispatch(Object.freeze({ eventId, payload, idempotencyKey }));
    },
  });
}
