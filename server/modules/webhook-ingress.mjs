const PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const EVENT_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;

/**
 * Build a provider-neutral webhook ingress boundary.
 *
 * Provider-specific cryptographic signature verification is deliberately
 * injected: providers use different signing schemes and canonicalization
 * rules. The verifier must validate the exact raw request bytes and return
 * { verified: true, eventId, payload }. The durable replay guard is consumed
 * before dispatch, so duplicate deliveries never repeat side effects.
 */
export function createWebhookIngress({ providerId, verifyRequest, replayGuard, dispatch } = {}) {
  if (typeof providerId !== "string" || !PROVIDER_ID.test(providerId)) {
    throw new TypeError("A valid normalized providerId is required.");
  }
  if (typeof verifyRequest !== "function") {
    throw new TypeError("A provider-specific signature verifier is required.");
  }
  if (!replayGuard || typeof replayGuard.consume !== "function") {
    throw new TypeError("A durable webhook replay guard is required.");
  }
  if (typeof dispatch !== "function") {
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

      let replay;
      try {
        replay = await replayGuard.consume({
          providerId,
          eventId: verification.eventId,
        });
      } catch {
        // Never dispatch when durable replay protection is unavailable.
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
        // The replay identity remains consumed. Recovery must use a durable
        // inbox/outbox or provider reconciliation; blindly replaying can
        // duplicate partially completed downstream side effects.
        return Object.freeze({ accepted: false, status: 503, reason: "dispatch_failed" });
      }
      return Object.freeze({ accepted: true, status: 202, reason: null });
    },
  });
}
