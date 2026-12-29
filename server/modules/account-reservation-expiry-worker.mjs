const EXPIRY_RESULT_STATUSES = new Set([
  "expired",
  "not_due",
  "recovery_required",
  "not_found",
  "replay",
  "state_conflict",
  "account_version_conflict",
]);

function readExpiryResult(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError("Reservation expiry returned an invalid result.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  const allowed = new Set(["status", "reservationId", "reservation", "accountVersion"]);
  if (
    keys.some(
      (key) => typeof key !== "string" || !allowed.has(key) || !Object.hasOwn(descriptors[key], "value"),
    )
  ) {
    throw new TypeError("Reservation expiry returned an unsupported or accessor-backed result.");
  }
  const status = descriptors.status?.value;
  if (typeof status !== "string" || !EXPIRY_RESULT_STATUSES.has(status)) {
    throw new TypeError("Reservation expiry returned an unsupported result status.");
  }
  return status;
}

export function createAccountReservationExpiryWorker({
  expireDue,
  limit = 100,
  clock = () => new Date(),
} = {}) {
  if (typeof expireDue !== "function") throw new TypeError("expireDue must be a function.");
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
    throw new RangeError("Expiry worker limit must be between 1 and 500.");
  }
  if (typeof clock !== "function") throw new TypeError("clock must be a function.");

  let active = null;
  return Object.freeze({
    async runOnce() {
      if (active) return Object.freeze({ status: "already_running", processedCount: 0 });
      const operation = (async () => {
        const now = clock();
        if (!(now instanceof Date) || !Number.isFinite(Date.prototype.getTime.call(now))) {
          throw new TypeError("Expiry worker clock must return a valid Date.");
        }
        const results = await expireDue({ now, limit });
        if (!Array.isArray(results) || results.length > limit) {
          throw new Error("Reservation expiry returned an invalid batch.");
        }
        const batchDescriptors = Object.getOwnPropertyDescriptors(results);
        for (const key of Reflect.ownKeys(batchDescriptors)) {
          if (key === "length") continue;
          if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= results.length) {
            throw new Error("Reservation expiry returned an invalid batch shape.");
          }
          if (!Object.hasOwn(batchDescriptors[key], "value")) {
            throw new Error("Reservation expiry returned an accessor-backed batch.");
          }
        }
        const counts = Object.create(null);
        for (let index = 0; index < results.length; index += 1) {
          const itemDescriptor = batchDescriptors[String(index)];
          if (!itemDescriptor || !Object.hasOwn(itemDescriptor, "value")) {
            throw new Error("Reservation expiry returned a sparse or accessor-backed batch.");
          }
          const status = readExpiryResult(itemDescriptor.value);
          counts[status] = (counts[status] ?? 0) + 1;
        }
        return Object.freeze({
          status: "completed",
          processedCount: results.length,
          counts: Object.freeze({ ...counts }),
        });
      })();
      active = operation;
      try {
        return await operation;
      } finally {
        if (active === operation) active = null;
      }
    },
    async drain() {
      if (active) await active;
    },
  });
}
