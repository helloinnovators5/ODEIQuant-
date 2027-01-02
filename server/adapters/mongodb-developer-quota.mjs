import { evaluateApiQuota } from "../modules/developer-platform.mjs";

const MAX_LIMIT = 10_000_000;
const MAX_WINDOW_MS = 86_400_000;

function readRecord(value, label, allowedFields) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const result = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== "string" || !allowedFields.has(key)) {
      throw new TypeError(`${label} contains an unsupported field.`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only own data properties.`);
    }
    result[key] = descriptor.value;
  }
  return result;
}

function boundedIdentifier(value, label) {
  if (typeof value !== "string" || value.length < 1 || value.length > 128 || value.trim() !== value) {
    throw new TypeError(`${label} must be a bounded identifier.`);
  }
  return value;
}

function duplicateKey(error) {
  const descriptor =
    error && typeof error === "object" ? Object.getOwnPropertyDescriptor(error, "code") : undefined;
  return Boolean(descriptor && Object.hasOwn(descriptor, "value") && descriptor.value === 11000);
}

/** Shared, atomic tenant/API-key quota accounting for multiple application instances. */
export function createMongoDeveloperQuotaStore({ collection } = {}) {
  if (!collection || typeof collection.findOneAndUpdate !== "function") {
    throw new TypeError("A MongoDB quota collection is required.");
  }

  return Object.freeze({
    async consume(options = {}) {
      const {
        tenantId,
        keyId,
        limit,
        windowDurationMs,
        nowMs = Date.now(),
      } = readRecord(
        options,
        "Developer quota options",
        new Set(["tenantId", "keyId", "limit", "windowDurationMs", "nowMs"]),
      );
      const tenant = boundedIdentifier(tenantId, "tenantId");
      const key = boundedIdentifier(keyId, "keyId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
        throw new RangeError("limit must be a positive bounded integer.");
      }
      if (
        !Number.isSafeInteger(windowDurationMs) ||
        windowDurationMs < 1_000 ||
        windowDurationMs > MAX_WINDOW_MS
      ) {
        throw new RangeError("windowDurationMs must be between 1000 and 86400000.");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
        throw new RangeError("nowMs must be a non-negative safe integer timestamp.");
      }
      if (nowMs + windowDurationMs > Number.MAX_SAFE_INTEGER) {
        throw new RangeError("Quota reset would exceed the safe timestamp range.");
      }

      const id = JSON.stringify([tenant, key, windowDurationMs]);
      const filter = { _id: id };
      const pipeline = [
        {
          $set: {
            tenantId: tenant,
            keyId: key,
            limit,
            windowDurationMs,
            windowStartMs: {
              $cond: [
                {
                  $or: [
                    { $eq: [{ $type: "$windowStartMs" }, "missing"] },
                    {
                      $lte: [{ $add: ["$windowStartMs", windowDurationMs] }, nowMs],
                    },
                  ],
                },
                nowMs,
                "$windowStartMs",
              ],
            },
            used: {
              $cond: [
                {
                  $or: [
                    { $eq: [{ $type: "$windowStartMs" }, "missing"] },
                    {
                      $lte: [{ $add: ["$windowStartMs", windowDurationMs] }, nowMs],
                    },
                  ],
                },
                1,
                {
                  $cond: [{ $lt: ["$used", limit] }, { $add: ["$used", 1] }, "$used"],
                },
              ],
            },
            lastRequestAllowed: {
              $cond: [
                {
                  $or: [
                    { $eq: [{ $type: "$windowStartMs" }, "missing"] },
                    {
                      $lte: [{ $add: ["$windowStartMs", windowDurationMs] }, nowMs],
                    },
                  ],
                },
                true,
                { $lt: ["$used", limit] },
              ],
            },
            updatedAtMs: nowMs,
          },
        },
      ];
      let updated;
      try {
        updated = await collection.findOneAndUpdate(filter, pipeline, {
          upsert: true,
          returnDocument: "after",
        });
      } catch (error) {
        if (!duplicateKey(error)) throw error;
        updated = await collection.findOneAndUpdate(filter, pipeline, {
          upsert: false,
          returnDocument: "after",
        });
      }

      const document =
        updated && typeof updated === "object" && Object.hasOwn(updated, "value") ? updated.value : updated;
      if (
        !document ||
        typeof document !== "object" ||
        Array.isArray(document) ||
        Object.getPrototypeOf(document) !== Object.prototype
      ) {
        throw new Error("MongoDB did not return the updated quota counter.");
      }
      const descriptors = Object.getOwnPropertyDescriptors(document);
      const usedDescriptor = descriptors.used;
      const windowDescriptor = descriptors.windowStartMs;
      const allowedDescriptor = descriptors.lastRequestAllowed;
      const used = usedDescriptor?.value;
      const windowStartMs = windowDescriptor?.value;
      const allowed = allowedDescriptor?.value;
      if (
        !usedDescriptor ||
        !Object.hasOwn(usedDescriptor, "value") ||
        !Number.isSafeInteger(used) ||
        used < 0 ||
        !windowDescriptor ||
        !Object.hasOwn(windowDescriptor, "value") ||
        !Number.isSafeInteger(windowStartMs) ||
        windowStartMs < 0 ||
        !allowedDescriptor ||
        !Object.hasOwn(allowedDescriptor, "value") ||
        typeof allowed !== "boolean"
      ) {
        throw new Error("MongoDB returned an invalid quota counter.");
      }
      const decision = evaluateApiQuota({
        used: allowed ? Math.max(0, used - 1) : used,
        limit,
        windowStartMs,
        windowDurationMs,
        nowMs,
      });
      return Object.freeze({
        ...decision,
        allowed,
        used,
        remaining: Math.max(0, limit - used),
      });
    },
  });
}
