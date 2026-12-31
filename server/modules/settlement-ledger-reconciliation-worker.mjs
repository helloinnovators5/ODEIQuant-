const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RESULT_KEYS = Object.freeze({
  posted: ["status", "settlementId", "entry"],
  already_posted: ["status", "settlementId", "entry"],
  not_found: ["status", "settlementId"],
  not_settled: ["status", "settlementId", "state"],
});

function ownDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain own-data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.some((key) => typeof key !== "string" || !Object.hasOwn(descriptors[key], "value")) ||
    (allowedKeys && keys.some((key) => !allowedKeys.includes(key)))
  ) {
    throw new TypeError(`${label} contains an accessor, symbol or unsupported field.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new TypeError(`${label} must be a UUID.`);
  }
  return value.toLowerCase();
}

function validatedBatch(results, limit) {
  if (
    !Array.isArray(results) ||
    Object.getPrototypeOf(results) !== Array.prototype ||
    results.length > limit
  ) {
    throw new Error("Settlement reconciliation worker returned an invalid or oversized batch.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(results);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== results.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= results.length ||
          !Object.hasOwn(descriptors[key], "value") ||
          !descriptors[key].enumerable),
    )
  ) {
    throw new TypeError("Settlement reconciliation worker batch must be dense and data-only.");
  }

  const counts = Object.create(null);
  for (let index = 0; index < results.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Settlement reconciliation worker batch cannot be sparse.");
    }
    const result = ownDataRecord(descriptor.value, "Settlement reconciliation result");
    const status = result.status;
    const expected = RESULT_KEYS[status];
    if (
      typeof status !== "string" ||
      !Object.hasOwn(RESULT_KEYS, status) ||
      !expected ||
      expected.length !== Object.keys(result).length ||
      expected.some((key) => !Object.hasOwn(result, key))
    ) {
      throw new TypeError("Settlement reconciliation worker returned an unsupported result shape.");
    }
    uuid(result.settlementId, "Reconciled settlementId");
    if (status === "not_settled" && (typeof result.state !== "string" || result.state.length > 32)) {
      throw new TypeError("Settlement reconciliation worker returned an invalid settlement state.");
    }
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return Object.freeze({
    processedCount: results.length,
    counts: Object.freeze({ ...counts }),
  });
}

/**
 * Bounded, single-process worker wrapper for the retry-safe settlement-to-ledger
 * reconciliation operation. Scheduling and tenant/workspace selection remain
 * the responsibility of the host scheduler; this worker never invents scope.
 */
export function createSettlementLedgerReconciliationWorker(reconcile, options = {}) {
  if (typeof reconcile !== "function") {
    throw new TypeError("reconcile must be a function.");
  }
  const config = ownDataRecord(options, "Settlement reconciliation worker options", [
    "resolveAccounts",
    "limit",
  ]);
  const { resolveAccounts, limit = 100 } = config;
  if (typeof resolveAccounts !== "function") {
    throw new TypeError("resolveAccounts must be a function.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
    throw new RangeError("Settlement reconciliation worker limit must be between 1 and 500.");
  }

  let active = null;
  return Object.freeze({
    async runOnce(input = {}) {
      const scope = ownDataRecord(input, "Settlement reconciliation worker scope", [
        "tenantId",
        "workspaceId",
      ]);
      if (Object.keys(scope).length !== 2) {
        throw new TypeError("Settlement reconciliation worker requires tenantId and workspaceId.");
      }
      const tenantId = uuid(scope.tenantId, "tenantId");
      const workspaceId = uuid(scope.workspaceId, "workspaceId");
      if (active) return Object.freeze({ status: "already_running", processedCount: 0 });

      const operation = Promise.resolve().then(async () => {
        const results = await reconcile({ tenantId, workspaceId, resolveAccounts, limit });
        const batch = validatedBatch(results, limit);
        return Object.freeze({ status: "completed", ...batch });
      });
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
