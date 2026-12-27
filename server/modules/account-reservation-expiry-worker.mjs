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
        if (!(now instanceof Date) || !Number.isFinite(now.getTime())) {
          throw new TypeError("Expiry worker clock must return a valid Date.");
        }
        const results = await expireDue({ now, limit });
        if (!Array.isArray(results) || results.length > limit) {
          throw new Error("Reservation expiry returned an invalid batch.");
        }
        const batchDescriptors = Object.getOwnPropertyDescriptors(results);
        for (const key of Reflect.ownKeys(batchDescriptors)) {
          if (key === "length") continue;
          if (typeof key !== "string" || !/^(0|[1-9]\\d*)$/.test(key) || Number(key) >= results.length) {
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
          const result = itemDescriptor.value;
          if (
            !result ||
            typeof result !== "object" ||
            (Object.getPrototypeOf(result) !== Object.prototype && Object.getPrototypeOf(result) !== null)
          ) {
            throw new Error("Reservation expiry returned an invalid result.");
          }
          const statusDescriptor = Object.getOwnPropertyDescriptor(result, "status");
          if (
            !statusDescriptor ||
            !Object.hasOwn(statusDescriptor, "value") ||
            typeof statusDescriptor.value !== "string" ||
            statusDescriptor.value.length < 1 ||
            statusDescriptor.value.length > 64
          ) {
            throw new Error("Reservation expiry returned an invalid result status.");
          }
          counts[statusDescriptor.value] = (counts[statusDescriptor.value] ?? 0) + 1;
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
