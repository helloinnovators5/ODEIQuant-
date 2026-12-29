/**
 * Dispatches durable webhook inbox records under an expiring worker lease.
 *
 * Dispatchers must use the supplied idempotencyKey for every downstream
 * side effect. The inbox lease prevents concurrent ownership; downstream
 * idempotency is still required for crash-after-effect recovery.
 */
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const PROVIDER = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const EVENT = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      (allowedKeys && !allowedKeys.has(key)) ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function readClaimField(claim, field) {
  const descriptor = Object.getOwnPropertyDescriptor(claim, field);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) {
    throw new TypeError(`Claim ${field} must be an own data property.`);
  }
  return descriptor.value;
}

function readInboxMethod(inbox, name) {
  const descriptor = Object.getOwnPropertyDescriptor(inbox, name);
  if (!descriptor || !Object.hasOwn(descriptor, "value") || typeof descriptor.value !== "function") {
    throw new TypeError(`inbox.${name} must be an own data method.`);
  }
  return descriptor.value.bind(inbox);
}

function readWorkerResult(value, label, statuses, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must return a plain data record.`);
  }
  const record = readOwnDataRecord(value, label, allowedKeys);
  if (typeof record.status !== "string" || !statuses.has(record.status)) {
    throw new TypeError(`${label} returned an unsupported status.`);
  }
  if (
    Object.hasOwn(record, "availableAt") &&
    record.availableAt !== null &&
    !(record.availableAt instanceof Date && Number.isFinite(Date.prototype.getTime.call(record.availableAt)))
  ) {
    throw new TypeError(`${label} returned an invalid availableAt value.`);
  }
  return record;
}

export function createWebhookInboxWorker(input = {}) {
  const options = readOwnDataRecord(input, "webhook worker options", new Set(["inbox", "dispatchers"]));
  const inbox = options.inbox;
  if (
    !inbox ||
    typeof inbox !== "object" ||
    Array.isArray(inbox) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(inbox))
  ) {
    throw new TypeError("A durable webhook inbox is required.");
  }
  const claimEvent = readInboxMethod(inbox, "claim");
  const acknowledge = readInboxMethod(inbox, "acknowledge");
  const retry = readInboxMethod(inbox, "retry");
  const renewLease = readInboxMethod(inbox, "renewLease");
  const leaseMsDescriptor = Object.getOwnPropertyDescriptor(inbox, "leaseMs");
  const leaseMs = leaseMsDescriptor?.value;
  if (
    !leaseMsDescriptor ||
    !Object.hasOwn(leaseMsDescriptor, "value") ||
    !Number.isSafeInteger(leaseMs) ||
    leaseMs < 1_000 ||
    leaseMs > 900_000
  ) {
    throw new TypeError("The webhook inbox must expose a valid leaseMs value.");
  }
  const heartbeatIntervalMs = Math.max(250, Math.floor(leaseMs / 3));

  const suppliedDispatchers = options.dispatchers;
  if (
    !suppliedDispatchers ||
    typeof suppliedDispatchers !== "object" ||
    Array.isArray(suppliedDispatchers) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(suppliedDispatchers))
  ) {
    throw new TypeError("A provider dispatcher map is required.");
  }
  const dispatchers = Object.create(null);
  const dispatcherDescriptors = Object.getOwnPropertyDescriptors(suppliedDispatchers);
  for (const key of Reflect.ownKeys(dispatcherDescriptors)) {
    const descriptor = dispatcherDescriptors[key];
    if (
      typeof key !== "string" ||
      !PROVIDER.test(key) ||
      !Object.hasOwn(descriptor, "value") ||
      typeof descriptor.value !== "function"
    ) {
      throw new TypeError("Every provider dispatcher must be an own data function with a valid provider ID.");
    }
    dispatchers[key] = descriptor.value;
  }
  Object.freeze(dispatchers);

  return Object.freeze({
    async processOnce(input = {}) {
      const options = readOwnDataRecord(
        input,
        "webhook worker run options",
        new Set(["workerId", "leaseId", "nowMs"]),
      );
      const { workerId, leaseId, nowMs } = options;
      if (typeof workerId !== "string" || !IDENTIFIER.test(workerId)) {
        throw new TypeError("A valid workerId is required.");
      }
      if (typeof leaseId !== "string" || !IDENTIFIER.test(leaseId)) {
        throw new TypeError("A valid leaseId is required.");
      }
      if (nowMs !== undefined && (!Number.isSafeInteger(nowMs) || nowMs < 0)) {
        throw new RangeError("nowMs must be a non-negative safe integer.");
      }
      const claim = await claimEvent({ workerId, leaseId, ...(nowMs === undefined ? {} : { nowMs }) });
      if (!claim) return Object.freeze({ status: "idle" });
      if (
        typeof claim !== "object" ||
        Array.isArray(claim) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(claim))
      ) {
        throw new TypeError("A claimed webhook event must be a plain data record.");
      }

      const providerId = readClaimField(claim, "providerId");
      const eventId = readClaimField(claim, "eventId");
      const payload = readClaimField(claim, "payload");
      if (typeof providerId !== "string" || !PROVIDER.test(providerId)) {
        throw new TypeError("Claim providerId is invalid.");
      }
      if (typeof eventId !== "string" || !EVENT.test(eventId)) {
        throw new TypeError("Claim eventId is invalid.");
      }
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new TypeError("Claim payload must be a JSON object.");
      }

      const identity = {
        providerId,
        eventId,
        workerId,
        leaseId,
        ...(nowMs === undefined ? {} : { nowMs }),
      };
      const dispatch = Object.hasOwn(dispatchers, providerId) ? dispatchers[providerId] : null;
      if (!dispatch) {
        const result = readWorkerResult(
          await retry({ ...identity, errorCode: "unknown_provider" }),
          "inbox.retry result",
          new Set(["dead_letter", "pending", "lease_lost"]),
          new Set(["status", "availableAt"]),
        );
        return Object.freeze({
          status:
            result.status === "dead_letter"
              ? "dead_letter"
              : result.status === "lease_lost"
                ? "lease_lost"
                : "retry_scheduled",
        });
      }

      let resolveLeaseLost;
      let leaseLost = false;
      const leaseLostSignal = new Promise((resolve) => {
        resolveLeaseLost = resolve;
      });
      let heartbeatInFlight = false;
      let heartbeatPromise = null;
      const heartbeatTimer = setInterval(() => {
        if (heartbeatInFlight || leaseLost) return;
        heartbeatInFlight = true;
        heartbeatPromise = (async () => {
          try {
            const renewal = readWorkerResult(
              await renewLease({ providerId, eventId, workerId, leaseId }),
              "inbox.renewLease result",
              new Set(["renewed", "lease_lost"]),
              new Set(["status"]),
            );
            if (renewal.status === "lease_lost") {
              leaseLost = true;
              resolveLeaseLost();
            }
          } catch {
            // A failed heartbeat cannot safely extend ownership. Stop dispatch
            // acknowledgement and let downstream idempotency protect replay.
            leaseLost = true;
            resolveLeaseLost();
          } finally {
            heartbeatInFlight = false;
          }
        })();
      }, heartbeatIntervalMs);

      const dispatchPromise = Promise.resolve()
        .then(() =>
          dispatch(
            Object.freeze({
              providerId,
              eventId,
              payload,
              idempotencyKey: `webhook:${providerId}:${eventId}`,
            }),
          ),
        )
        .then(
          () => ({ status: "dispatched" }),
          () => ({ status: "dispatch_failed" }),
        );

      const dispatchOutcome = await Promise.race([
        dispatchPromise,
        leaseLostSignal.then(() => ({ status: "lease_lost" })),
      ]);
      clearInterval(heartbeatTimer);
      if (heartbeatPromise) await heartbeatPromise;
      if (leaseLost || dispatchOutcome.status === "lease_lost") {
        return Object.freeze({ status: "lease_lost" });
      }
      if (dispatchOutcome.status === "dispatch_failed") {
        const result = readWorkerResult(
          await retry({ ...identity, errorCode: "dispatch_failed" }),
          "inbox.retry result",
          new Set(["dead_letter", "pending", "lease_lost"]),
          new Set(["status", "availableAt"]),
        );
        return Object.freeze({
          status:
            result.status === "dead_letter"
              ? "dead_letter"
              : result.status === "lease_lost"
                ? "lease_lost"
                : "retry_scheduled",
        });
      }

      const result = readWorkerResult(
        await acknowledge(identity),
        "inbox.acknowledge result",
        new Set(["delivered", "lease_lost"]),
        new Set(["status"]),
      );
      return Object.freeze({ status: result.status === "delivered" ? "delivered" : "lease_lost" });
    },
  });
}
