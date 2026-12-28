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
    keys.some(
      (key) =>
        typeof key !== "string" ||
        !Object.hasOwn(descriptors[key], "value") ||
        (allowedKeys && !allowedKeys.includes(key)),
    )
  ) {
    throw new TypeError(`${label} contains an accessor, symbol or unsupported field.`);
  }
  return Object.fromEntries(keys.map((key) => [key, descriptors[key].value]));
}

const SCOPE_FIELDS = ["tenantId", "workspaceId", "accountId"];
const STORED_FIELDS = [
  ...SCOPE_FIELDS,
  "latched",
  "reason",
  "revision",
  "createdAt",
  "updatedAt",
  "schemaVersion",
  "_id",
];

function requiredScope(value, label, maxLength = 64) {
  if (typeof value !== "string" || value.length < 1 || value.length > maxLength || value.trim() !== value) {
    throw new TypeError(`${label} must be a non-empty bounded string.`);
  }
  return value;
}

function fraction(value, label) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${label} must be a finite fraction between zero and one.`);
  }
  return value;
}

/**
 * Durable, tenant/workspace/account-scoped OQ-18 emergency-stop latch.
 * Breaches are monotonic until an explicitly confirmed compare-and-set restart.
 * Callers must obtain a fresh status revision before requesting a restart.
 */
export function createMongoEmergencyStopStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.updateOne !== "function" ||
    typeof collection.findOne !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection implementing createIndex(), updateOne() and findOne() is required.",
    );
  }

  async function ensureIndexes() {
    return collection.createIndex(
      { tenantId: 1, workspaceId: 1, accountId: 1 },
      { unique: true, name: "uq_emergency_stop_account_scope" },
    );
  }

  function normalizeScope(input) {
    return {
      tenantId: requiredScope(input.tenantId, "tenantId"),
      workspaceId: requiredScope(input.workspaceId, "workspaceId"),
      accountId: requiredScope(input.accountId, "accountId"),
    };
  }

  async function read(scope) {
    const stored = await collection.findOne(scope);
    if (!stored) throw new Error("Emergency-stop state could not be read after initialization.");
    const record = ownDataRecord(stored, "Persisted emergency-stop state", STORED_FIELDS);
    if (
      record.tenantId !== scope.tenantId ||
      record.workspaceId !== scope.workspaceId ||
      record.accountId !== scope.accountId ||
      typeof record.latched !== "boolean" ||
      !Number.isSafeInteger(record.revision) ||
      record.revision < 0 ||
      (record.latched && !["drawdown_limit", "daily_loss_limit"].includes(record.reason)) ||
      (!record.latched && record.reason !== null)
    ) {
      throw new Error("Persisted emergency-stop state is malformed; execution must remain blocked.");
    }
    return Object.freeze({
      latched: record.latched,
      reason: record.latched ? record.reason : null,
      revision: record.revision,
    });
  }

  async function status(input = {}) {
    const options = ownDataRecord(input, "Emergency-stop status options", SCOPE_FIELDS);
    if (Reflect.ownKeys(options).length !== SCOPE_FIELDS.length) {
      throw new TypeError("Emergency-stop status requires tenantId, workspaceId and accountId.");
    }
    const scope = normalizeScope(options);
    await collection.updateOne(
      scope,
      {
        $setOnInsert: {
          ...scope,
          latched: false,
          reason: null,
          revision: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          schemaVersion: 1,
        },
      },
      { upsert: true },
    );
    return read(scope);
  }

  async function observe(input = {}) {
    const options = ownDataRecord(input, "Emergency-stop observation options", [
      ...SCOPE_FIELDS,
      "drawdown",
      "dailyLossFraction",
      "maxDrawdown",
      "maxDailyLossFraction",
    ]);
    const scope = normalizeScope(options);
    const drawdown = fraction(options.drawdown, "drawdown");
    const dailyLossFraction = fraction(options.dailyLossFraction, "dailyLossFraction");
    const maxDrawdown = options.maxDrawdown ?? 0.15;
    const maxDailyLossFraction = options.maxDailyLossFraction ?? 0.03;
    if (
      typeof maxDrawdown !== "number" ||
      !Number.isFinite(maxDrawdown) ||
      maxDrawdown <= 0 ||
      maxDrawdown > 0.15 ||
      typeof maxDailyLossFraction !== "number" ||
      !Number.isFinite(maxDailyLossFraction) ||
      maxDailyLossFraction <= 0 ||
      maxDailyLossFraction > 0.03
    ) {
      throw new RangeError("Emergency-stop limits may not exceed 15% drawdown or 3% daily loss.");
    }
    const reason =
      dailyLossFraction >= maxDailyLossFraction
        ? "daily_loss_limit"
        : drawdown >= maxDrawdown
          ? "drawdown_limit"
          : null;

    if (reason) {
      const update = {
        $set: { latched: true, reason, updatedAt: new Date() },
        $setOnInsert: {
          ...scope,
          createdAt: new Date(),
          schemaVersion: 1,
        },
        $inc: { revision: 1 },
      };
      try {
        await collection.updateOne(scope, update, { upsert: true });
      } catch (error) {
        // Concurrent first-writer upserts can race on the unique account scope.
        if (error?.code !== 11000) throw error;
        await collection.updateOne(scope, update, { upsert: false });
      }
    } else {
      await collection.updateOne(
        scope,
        {
          $setOnInsert: {
            ...scope,
            latched: false,
            reason: null,
            revision: 0,
            createdAt: new Date(),
            updatedAt: new Date(),
            schemaVersion: 1,
          },
        },
        { upsert: true },
      );
    }
    return read(scope);
  }

  async function restart(input = {}) {
    const options = ownDataRecord(input, "Emergency-stop restart options", [
      ...SCOPE_FIELDS,
      "manualConfirmation",
      "drawdown",
      "dailyLossFraction",
      "maxDrawdown",
      "maxDailyLossFraction",
      "expectedRevision",
    ]);
    const scope = normalizeScope(options);
    if (options.manualConfirmation !== true) {
      return Object.freeze({ restarted: false, reason: "manual_confirmation_required" });
    }
    const drawdown = fraction(options.drawdown, "drawdown");
    const dailyLossFraction = fraction(options.dailyLossFraction, "dailyLossFraction");
    const maxDrawdown = options.maxDrawdown ?? 0.15;
    const maxDailyLossFraction = options.maxDailyLossFraction ?? 0.03;
    const expectedRevision = options.expectedRevision;
    if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
      throw new TypeError("A current non-negative expectedRevision is required for emergency-stop restart.");
    }
    if (
      typeof maxDrawdown !== "number" ||
      !Number.isFinite(maxDrawdown) ||
      maxDrawdown <= 0 ||
      maxDrawdown > 0.15 ||
      typeof maxDailyLossFraction !== "number" ||
      !Number.isFinite(maxDailyLossFraction) ||
      maxDailyLossFraction <= 0 ||
      maxDailyLossFraction > 0.03
    ) {
      throw new RangeError("Emergency-stop limits may not exceed 15% drawdown or 3% daily loss.");
    }
    if (drawdown >= maxDrawdown || dailyLossFraction >= maxDailyLossFraction) {
      return Object.freeze({ restarted: false, reason: "risk_limits_still_breached" });
    }
    const result = await collection.updateOne(
      { ...scope, latched: true, revision: expectedRevision },
      {
        $set: { latched: false, reason: null, updatedAt: new Date() },
        $inc: { revision: 1 },
      },
      { upsert: false },
    );
    if (result?.modifiedCount === 1) {
      return Object.freeze({ restarted: true, reason: null, revision: expectedRevision + 1 });
    }
    return Object.freeze({ restarted: false, reason: "emergency_stop_state_changed" });
  }

  return Object.freeze({ ensureIndexes, status, observe, restart });
}
