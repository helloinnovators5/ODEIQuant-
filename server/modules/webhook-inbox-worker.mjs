/**
 * Dispatches durable webhook inbox records under an expiring worker lease.
 *
 * Dispatchers must use the supplied idempotencyKey for every downstream
 * side effect. The inbox lease prevents concurrent ownership; downstream
 * idempotency is still required for crash-after-effect recovery.
 */
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export function createWebhookInboxWorker({ inbox, dispatchers } = {}) {
  if (
    !inbox ||
    typeof inbox.claim !== "function" ||
    typeof inbox.acknowledge !== "function" ||
    typeof inbox.retry !== "function"
  ) {
    throw new TypeError("A durable webhook inbox is required.");
  }
  if (!dispatchers || typeof dispatchers !== "object" || Array.isArray(dispatchers)) {
    throw new TypeError("A provider dispatcher map is required.");
  }
  for (const [providerId, dispatch] of Object.entries(dispatchers)) {
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(providerId) || typeof dispatch !== "function") {
      throw new TypeError("Every provider dispatcher must have a valid provider ID and function.");
    }
  }

  return Object.freeze({
    async processOnce({ workerId, leaseId, nowMs } = {}) {
      if (typeof workerId !== "string" || !IDENTIFIER.test(workerId)) {
        throw new TypeError("A valid workerId is required.");
      }
      if (typeof leaseId !== "string" || !IDENTIFIER.test(leaseId)) {
        throw new TypeError("A valid leaseId is required.");
      }
      const claim = await inbox.claim({ workerId, leaseId, ...(nowMs === undefined ? {} : { nowMs }) });
      if (!claim) return Object.freeze({ status: "idle" });

      const identity = {
        providerId: claim.providerId,
        eventId: claim.eventId,
        workerId,
        leaseId,
        ...(nowMs === undefined ? {} : { nowMs }),
      };
      const dispatch = dispatchers[claim.providerId];
      if (!dispatch) {
        const retry = await inbox.retry({ ...identity, errorCode: "unknown_provider" });
        return Object.freeze({ status: retry.status === "dead_letter" ? "dead_letter" : "retry_scheduled" });
      }

      try {
        await dispatch(
          Object.freeze({
            providerId: claim.providerId,
            eventId: claim.eventId,
            payload: claim.payload,
            idempotencyKey: `webhook:${claim.providerId}:${claim.eventId}`,
          }),
        );
      } catch {
        const retry = await inbox.retry({ ...identity, errorCode: "dispatch_failed" });
        return Object.freeze({
          status:
            retry.status === "dead_letter"
              ? "dead_letter"
              : retry.status === "lease_lost"
                ? "lease_lost"
                : "retry_scheduled",
        });
      }

      const acknowledged = await inbox.acknowledge(identity);
      return Object.freeze({ status: acknowledged.status === "delivered" ? "delivered" : "lease_lost" });
    },
  });
}
