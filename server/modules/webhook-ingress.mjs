const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const EVENT_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;

/**
 * Build a provider-neutral webhook ingress boundary.
 *
 * Provider-specific verification must validate the exact raw request bytes.
 * Durable inbox mode acknowledges only after the verified event is persisted;
 * workers dispatch it later with a stable downstream idempotency key.
 */
export function createWebhookIngress({ providerId, verifyRequest, replayGuard, inbox, dispatch } = {}) {
  if (typeof providerId !== "string" || !PROVIDER_ID.test(providerId)) {
    throw new TypeError("A valid normalized providerId is required.");
  }
  if (typeof verifyRequest !== "function") {
    throw new TypeError("A provider-specific signature verifier is required.");
  }
  const inboxMode = inbox !== undefined;
  if (inboxMode && (!inbox || typeof inbox.enqueue !== "function")) {
    throw new TypeError("A durable webhook inbox is required.");
  }
  if (!inboxMode && (!replayGuard || typeof replayGuard.consume !== "function")) {
    throw new TypeError("A durable webhook replay guard is required.");
  }
  if (!inboxMode && typeof dispatch !== "function") {
    throw new TypeError("A trusted webhook dispatcher is required.");
  }

  return Object.freeze({
    async receive({ headers, rawBody } = {}) {
      if (!headers || typeof headers !== "object" || Array.isArray(headers)) {
        return Object.freeze({ accepted: false, status: 400, reason: "invalid_headers" });
      }
      if (!(typeof rawBody === "string" || rawBody instanceof Uint8Array) || rawBody.length === 0) {
        return Object.freeze({ accepted: false, status: 400, reason: "invalid_raw_body" });
      }

      let verification;
      try {
        verification = await verifyRequest(Object.freeze({ headers, rawBody }));
      } catch {
        return Object.freeze({ accepted: false, status: 401, reason: "signature_verification_failed" });
      }
      if (
        verification?.verified !== true ||
        typeof verification.eventId !== "string" ||
        !EVENT_ID.test(verification.eventId)
      ) {
        return Object.freeze({ accepted: false, status: 401, reason: "signature_verification_failed" });
      }

      if (inboxMode) {
        try {
          const result = await inbox.enqueue({
            providerId,
            eventId: verification.eventId,
            payload: verification.payload,
          });
          if (result?.status === "queued") {
            return Object.freeze({ accepted: true, status: 202, reason: null });
          }
          if (result?.status === "replay") {
            return Object.freeze({ accepted: false, status: 409, reason: "duplicate_event" });
          }
          if (result?.status === "conflict") {
            return Object.freeze({ accepted: false, status: 409, reason: "event_payload_conflict" });
          }
          return Object.freeze({ accepted: false, status: 503, reason: "inbox_unavailable" });
        } catch {
          return Object.freeze({ accepted: false, status: 503, reason: "inbox_unavailable" });
        }
      }

      let replay;
      try {
        replay = await replayGuard.consume({ providerId, eventId: verification.eventId });
      } catch {
        return Object.freeze({ accepted: false, status: 503, reason: "replay_protection_unavailable" });
      }
      if (replay?.accepted !== true) {
        return Object.freeze({ accepted: false, status: 409, reason: "duplicate_event" });
      }

      try {
        await dispatch(
          Object.freeze({
            providerId,
            eventId: verification.eventId,
            payload: verification.payload,
          }),
        );
      } catch {
        // Legacy mode remains fail-closed; durable inbox mode is preferred.
        return Object.freeze({ accepted: false, status: 503, reason: "dispatch_failed" });
      }
      return Object.freeze({ accepted: true, status: 202, reason: null });
    },
  });
}
