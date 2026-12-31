import { createHash } from "node:crypto";

const MAX_DAILY_LOSS = 0.03;
const MAX_DRAWDOWN = 0.15;
const MAX_OPEN_POSITIONS = 3;

function requiredString(value, label, maxLength = 128) {
  if (typeof value !== "string" || value.length < 1 || value.length > maxLength || value.trim() !== value) {
    throw new TypeError(`${label} must be a non-empty bounded string.`);
  }
  return value;
}

function positiveMinor(value, label) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new RangeError(`${label} must be a positive safe integer in minor currency units.`);
  }
  return value;
}

function nonNegativeMinor(value, label) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer in minor currency units.`);
  }
  return value;
}

function validDate(value, label) {
  if (!(value instanceof Date) && typeof value !== "string" && typeof value !== "number") {
    throw new TypeError(`${label} must be a Date, string or numeric timestamp.`);
  }
  const date = value instanceof Date ? new Date(Date.prototype.getTime.call(value)) : new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${label} must be a valid date.`);
  return date;
}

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
      !allowedKeys.has(key) ||
      !descriptor.enumerable ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError(
        `${label} must contain only supported own data properties; accessor-backed properties are forbidden; accessors are forbidden.`,
      );
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function validateReservationRecord(value, scope, { requiredStatus } = {}) {
  const reservation = readOwnDataRecord(
    value,
    "Stored account reservation",
    new Set([
      "_id",
      "tenantId",
      "workspaceId",
      "accountId",
      "reservationId",
      "idempotencyKey",
      "intentHash",
      "side",
      "instrument",
      "quantity",
      "cashMinor",
      "exposureMinor",
      "opensPosition",
      "status",
      "accountVersion",
      "expiresAt",
      "createdAt",
      "updatedAt",
      "completedAt",
      "schemaVersion",
    ]),
  );
  delete reservation._id;
  for (const field of ["tenantId", "workspaceId", "accountId", "reservationId"]) {
    requiredString(reservation[field], `reservation ${field}`, 128);
  }
  if (
    reservation.tenantId !== scope.tenantId ||
    reservation.workspaceId !== scope.workspaceId ||
    reservation.accountId !== scope.accountId ||
    typeof reservation.idempotencyKey !== "string" ||
    reservation.idempotencyKey.length < 1 ||
    reservation.idempotencyKey.length > 200 ||
    reservation.idempotencyKey.trim() !== reservation.idempotencyKey ||
    typeof reservation.intentHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(reservation.intentHash) ||
    reservation.side !== "buy" ||
    typeof reservation.instrument !== "string" ||
    reservation.instrument.length < 1 ||
    reservation.instrument.length > 64 ||
    reservation.instrument.trim() !== reservation.instrument ||
    !Number.isSafeInteger(reservation.quantity) ||
    reservation.quantity <= 0 ||
    !Number.isSafeInteger(reservation.cashMinor) ||
    reservation.cashMinor <= 0 ||
    !Number.isSafeInteger(reservation.exposureMinor) ||
    reservation.exposureMinor <= 0 ||
    reservation.cashMinor < reservation.exposureMinor ||
    typeof reservation.opensPosition !== "boolean" ||
    !["reserved", "committed", "released", "expired"].includes(reservation.status) ||
    (requiredStatus !== undefined && reservation.status !== requiredStatus) ||
    !Number.isSafeInteger(reservation.accountVersion) ||
    reservation.accountVersion < 1 ||
    reservation.schemaVersion !== 1
  ) {
    throw new Error("Stored account reservation scope or lifecycle fields are invalid.");
  }
  const expiresAt = validDate(reservation.expiresAt, "stored reservation expiresAt");
  const createdAt = validDate(reservation.createdAt, "stored reservation createdAt");
  const updatedAt = validDate(reservation.updatedAt, "stored reservation updatedAt");
  let completedAt;
  if (reservation.completedAt !== undefined) {
    completedAt = validDate(reservation.completedAt, "stored reservation completedAt");
  }
  if (
    (reservation.status === "reserved" && completedAt !== undefined) ||
    (reservation.status !== "reserved" && completedAt === undefined)
  ) {
    throw new Error("Stored account reservation completion timestamp is inconsistent with its status.");
  }
  return Object.freeze({
    ...reservation,
    expiresAt,
    createdAt,
    updatedAt,
    ...(completedAt ? { completedAt } : {}),
  });
}

function validateDueReservationBatch(due, { asOf, limit }) {
  if (!Array.isArray(due) || due.length > limit) {
    throw new Error("Reservation expiry query returned an invalid result set.");
  }
  if (Object.getPrototypeOf(due) !== Array.prototype) {
    throw new Error("Reservation expiry query returned a non-standard array result set.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(due);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== due.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= due.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new Error("Reservation expiry query returned a sparse or accessor-backed result set.");
  }
  const seen = new Set();
  const normalized = [];
  for (let index = 0; index < due.length; index += 1) {
    const record = descriptors[String(index)].value;
    const raw = readOwnDataRecord(
      record,
      "Reservation expiry record",
      new Set([
        "_id",
        "tenantId",
        "workspaceId",
        "accountId",
        "reservationId",
        "idempotencyKey",
        "intentHash",
        "side",
        "instrument",
        "quantity",
        "cashMinor",
        "exposureMinor",
        "opensPosition",
        "status",
        "accountVersion",
        "expiresAt",
        "createdAt",
        "updatedAt",
        "completedAt",
        "schemaVersion",
      ]),
    );
    const scope = {
      tenantId: requiredString(raw.tenantId, "reservation tenantId", 128),
      workspaceId: requiredString(raw.workspaceId, "reservation workspaceId", 128),
      accountId: requiredString(raw.accountId, "reservation accountId", 128),
    };
    const validated = validateReservationRecord(raw, scope, { requiredStatus: "reserved" });
    if (validated.expiresAt > asOf) {
      throw new Error("Reservation expiry query returned a reservation that is not yet due.");
    }
    const identity = JSON.stringify([
      validated.tenantId,
      validated.workspaceId,
      validated.accountId,
      validated.reservationId,
    ]);
    if (seen.has(identity)) {
      throw new Error("Reservation expiry query returned duplicate reservation identities.");
    }
    seen.add(identity);
    normalized.push(validated);
  }
  return normalized;
}

function digestIntent({ side, instrument, quantity, notionalMinor, feeMinor, opensPosition }) {
  return createHash("sha256")
    .update(JSON.stringify({ side, instrument, quantity, notionalMinor, feeMinor, opensPosition }))
    .digest("hex");
}

function validateAccount(account, { requireRiskClear = true, requireActive = true } = {}) {
  if (
    !account ||
    typeof account !== "object" ||
    Array.isArray(account) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(account))
  ) {
    throw new Error("Authoritative account state must be a plain own-data record; execution is blocked.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(account);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !Object.hasOwn(descriptor, "value")) {
      throw new Error(
        "Authoritative account state cannot contain symbols or accessors; execution is blocked.",
      );
    }
  }
  account = Object.fromEntries(
    Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]),
  );
  if (requireActive && account.status !== "active") {
    throw new Error("Authoritative account state is missing or inactive; execution is blocked.");
  }
  for (const key of [
    "version",
    "availableCashMinor",
    "reservedCashMinor",
    "exposureMinor",
    "reservedExposureMinor",
    "openPositions",
    "reservedOpenPositions",
    "maxExposureMinor",
    "maxOpenPositions",
  ]) {
    if (!Number.isSafeInteger(account[key]) || account[key] < 0) {
      throw new Error(`Authoritative account state has an invalid ${key}; execution is blocked.`);
    }
  }
  if (
    typeof account.emergencyStopLatched !== "boolean" ||
    typeof account.dailyLossFraction !== "number" ||
    !Number.isFinite(account.dailyLossFraction) ||
    typeof account.drawdown !== "number" ||
    !Number.isFinite(account.drawdown)
  ) {
    throw new Error("Authoritative account risk state is incomplete; execution is blocked.");
  }
  if (
    requireRiskClear &&
    (account.maxOpenPositions < 1 ||
      account.maxOpenPositions > MAX_OPEN_POSITIONS ||
      account.emergencyStopLatched ||
      account.dailyLossFraction < 0 ||
      account.dailyLossFraction >= MAX_DAILY_LOSS ||
      account.drawdown < 0 ||
      account.drawdown >= MAX_DRAWDOWN)
  ) {
    throw new Error("Authoritative account risk limits block new entry reservations.");
  }
  return account;
}

/**
 * Transaction-backed OQ-15/OQ-18 entry reservations.
 *
 * The account snapshot must be maintained by a trusted reconciliation workflow,
 * not populated from an order request. A MongoDB replica set or sharded cluster
 * is required because account capacity and the reservation record are changed in
 * one multi-document transaction. This adapter is simulation/control-plane
 * infrastructure; it does not submit broker orders or settle fills.
 */
export function createMongoAccountReservationStore({
  client,
  accountsCollection,
  reservationsCollection,
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !accountsCollection ||
    typeof accountsCollection.createIndex !== "function" ||
    typeof accountsCollection.findOne !== "function" ||
    typeof accountsCollection.updateOne !== "function" ||
    !reservationsCollection ||
    typeof reservationsCollection.createIndex !== "function" ||
    typeof reservationsCollection.findOne !== "function" ||
    typeof reservationsCollection.insertOne !== "function" ||
    typeof reservationsCollection.updateOne !== "function" ||
    typeof reservationsCollection.find !== "function"
  ) {
    throw new TypeError(
      "MongoDB client and account/reservation collections with transaction support are required.",
    );
  }

  const scopeOf = ({ tenantId, workspaceId, accountId } = {}) => ({
    tenantId: requiredString(tenantId, "tenantId", 64),
    workspaceId: requiredString(workspaceId, "workspaceId", 64),
    accountId: requiredString(accountId, "accountId", 64),
  });

  async function transact(work) {
    const session = client.startSession();
    try {
      let result;
      await session.withTransaction(
        async () => {
          result = await work(session);
        },
        { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" }, readPreference: "primary" },
      );
      return result;
    } finally {
      await session.endSession();
    }
  }

  async function ensureIndexes() {
    return Promise.all([
      accountsCollection.createIndex(
        { tenantId: 1, workspaceId: 1, accountId: 1 },
        { unique: true, name: "uq_execution_account_state_scope" },
      ),
      reservationsCollection.createIndex(
        { tenantId: 1, workspaceId: 1, accountId: 1, idempotencyKey: 1 },
        { unique: true, name: "uq_account_reservation_idempotency" },
      ),
      reservationsCollection.createIndex(
        { tenantId: 1, workspaceId: 1, accountId: 1, reservationId: 1 },
        { unique: true, name: "uq_account_reservation_id" },
      ),
      reservationsCollection.createIndex(
        { status: 1, expiresAt: 1 },
        { name: "ix_account_reservation_expiry" },
      ),
    ]);
  }

  async function getAccount(input = {}) {
    const options = readOwnDataRecord(
      input,
      "Account lookup options",
      new Set(["tenantId", "workspaceId", "accountId"]),
    );
    const scope = scopeOf(options);
    const account = await accountsCollection.findOne(scope);
    if (!account) return null;
    // Validate the complete trusted snapshot without requiring the account to be
    // active or risk-clear; callers need to inspect disabled/stopped accounts too.
    const snapshot = validateAccount(account, { requireRiskClear: false, requireActive: false });
    return Object.freeze({ ...snapshot });
  }

  async function reserveEntry(input = {}) {
    input = readOwnDataRecord(
      input,
      "Entry reservation options",
      new Set([
        "tenantId",
        "workspaceId",
        "accountId",
        "reservationId",
        "idempotencyKey",
        "instrument",
        "side",
        "quantity",
        "notionalMinor",
        "feeMinor",
        "opensPosition",
        "expectedAccountVersion",
        "now",
        "expiresAt",
      ]),
    );
    const scope = scopeOf(input);
    const reservationId = requiredString(input.reservationId, "reservationId", 128);
    const idempotencyKey = requiredString(input.idempotencyKey, "idempotencyKey", 200);
    const instrument = requiredString(input.instrument, "instrument", 64);
    const side = input.side ?? "buy";
    if (side !== "buy") throw new TypeError("Entry reservations currently support buy-side exposure only.");
    const quantity = positiveMinor(input.quantity, "quantity");
    const notionalMinor = positiveMinor(input.notionalMinor, "notionalMinor");
    const feeMinor = nonNegativeMinor(input.feeMinor ?? 0, "feeMinor");
    if (!Number.isSafeInteger(notionalMinor + feeMinor)) {
      throw new RangeError("Reserved cash exceeds the safe integer range.");
    }
    // Instrument-level broker inventory is not yet authoritative in this adapter.
    // Until it is, every new entry must reserve a fresh position slot; callers may
    // not self-classify an add-to-position to bypass the account-wide position cap.
    if (input.opensPosition === false) {
      throw new Error("Existing-position adds require authoritative instrument inventory; entry is blocked.");
    }
    const opensPosition = true;
    const expectedAccountVersion = input.expectedAccountVersion;
    if (!Number.isSafeInteger(expectedAccountVersion) || expectedAccountVersion < 0) {
      throw new TypeError("A current expectedAccountVersion is required.");
    }
    const now = validDate(input.now ?? new Date(), "now");
    const expiresAt = validDate(input.expiresAt, "expiresAt");
    if (expiresAt <= now) throw new RangeError("Reservation expiry must be in the future.");
    const cashMinor = notionalMinor + feeMinor;
    const intentHash = digestIntent({ side, instrument, quantity, notionalMinor, feeMinor, opensPosition });

    try {
      return await transact(async (session) => {
        const reservationScope = { ...scope, idempotencyKey };
        const existing = await reservationsCollection.findOne(reservationScope, { session });
        if (existing) {
          const stored = validateReservationRecord(existing, scope);
          return Object.freeze({
            status: stored.intentHash === intentHash ? "replay" : "conflict",
            reservation: stored,
          });
        }

        const account = validateAccount(await accountsCollection.findOne(scope, { session }));
        if (account.version !== expectedAccountVersion) {
          return Object.freeze({ status: "account_version_conflict", accountVersion: account.version });
        }
        const remainingCash = account.availableCashMinor - account.reservedCashMinor;
        const remainingExposure =
          account.maxExposureMinor - account.exposureMinor - account.reservedExposureMinor;
        const remainingPositions =
          account.maxOpenPositions - account.openPositions - account.reservedOpenPositions;
        if (remainingCash < cashMinor) return Object.freeze({ status: "insufficient_cash" });
        if (remainingExposure < notionalMinor) return Object.freeze({ status: "exposure_limit" });
        if (opensPosition && remainingPositions < 1) return Object.freeze({ status: "open_position_limit" });

        const accountUpdate = await accountsCollection.updateOne(
          { ...scope, version: expectedAccountVersion, status: "active", emergencyStopLatched: false },
          {
            $inc: {
              reservedCashMinor: cashMinor,
              reservedExposureMinor: notionalMinor,
              reservedOpenPositions: opensPosition ? 1 : 0,
              version: 1,
            },
            $set: { updatedAt: now },
          },
          { session },
        );
        if (accountUpdate?.matchedCount !== 1) {
          return Object.freeze({ status: "account_version_conflict" });
        }

        const reservation = {
          ...scope,
          reservationId,
          idempotencyKey,
          intentHash,
          side,
          instrument,
          quantity,
          cashMinor,
          exposureMinor: notionalMinor,
          opensPosition,
          status: "reserved",
          accountVersion: expectedAccountVersion + 1,
          expiresAt,
          createdAt: now,
          updatedAt: now,
          schemaVersion: 1,
        };
        await reservationsCollection.insertOne(reservation, { session });
        return Object.freeze({ status: "created", reservation: Object.freeze(reservation) });
      });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const winner = await reservationsCollection.findOne({ ...scope, idempotencyKey });
      if (winner) {
        const stored = validateReservationRecord(winner, scope);
        return Object.freeze({
          status: stored.intentHash === intentHash ? "replay" : "conflict",
          reservation: stored,
        });
      }
      return Object.freeze({ status: "conflict" });
    }
  }

  async function transitionReservation(input, nextStatus) {
    input = readOwnDataRecord(
      input,
      "Reservation transition options",
      new Set(["tenantId", "workspaceId", "accountId", "reservationId", "expectedAccountVersion", "now"]),
    );
    const scope = scopeOf(input);
    const reservationId = requiredString(input.reservationId, "reservationId", 128);
    const expectedAccountVersion = input.expectedAccountVersion;
    if (!Number.isSafeInteger(expectedAccountVersion) || expectedAccountVersion < 0) {
      throw new TypeError("A current expectedAccountVersion is required.");
    }
    const now = validDate(input.now ?? new Date(), "now");

    return transact(async (session) => {
      const storedReservation = await reservationsCollection.findOne(
        { ...scope, reservationId },
        { session },
      );
      if (!storedReservation) return Object.freeze({ status: "not_found" });
      const reservation = validateReservationRecord(storedReservation, scope);
      if (reservation.status === nextStatus) {
        return Object.freeze({ status: "replay", reservation: Object.freeze(reservation) });
      }
      if (reservation.status !== "reserved") {
        return Object.freeze({ status: "state_conflict", reservation: Object.freeze(reservation) });
      }
      // Legacy reservations may have been caller-classified as adds before
      // authoritative instrument inventory existed. They can be released or
      // expired to free their cash/exposure reservation, but must never commit
      // into a position without consuming a reserved position slot.
      if (nextStatus === "committed" && !reservation.opensPosition) {
        return Object.freeze({
          status: "position_inventory_required",
          reservation: Object.freeze(reservation),
        });
      }
      // The expiry sweep is only a candidate selector. Re-check the current
      // transactional record so a stale sweep result cannot release capacity
      // before the reservation's actual deadline.
      if (nextStatus === "expired" && reservation.expiresAt > now) {
        return Object.freeze({ status: "not_due", reservation: Object.freeze(reservation) });
      }
      const account = await accountsCollection.findOne(scope, { session });
      const expiredTransition =
        nextStatus === "expired" || (nextStatus === "committed" && reservation.expiresAt <= now);
      const validatedAccount = validateAccount(account, {
        requireRiskClear: nextStatus === "committed" && !expiredTransition,
        requireActive: nextStatus === "committed" && !expiredTransition,
      });
      if (validatedAccount.version !== expectedAccountVersion) {
        return Object.freeze({
          status: "account_version_conflict",
          accountVersion: validatedAccount.version,
        });
      }
      if (
        validatedAccount.reservedCashMinor < reservation.cashMinor ||
        validatedAccount.reservedExposureMinor < reservation.exposureMinor ||
        (reservation.opensPosition && validatedAccount.reservedOpenPositions < 1)
      ) {
        throw new Error("Account reservation totals are inconsistent; lifecycle transition is blocked.");
      }
      if (expiredTransition) {
        const accountUpdate = await accountsCollection.updateOne(
          { ...scope, version: expectedAccountVersion },
          {
            $inc: {
              reservedCashMinor: -reservation.cashMinor,
              reservedExposureMinor: -reservation.exposureMinor,
              reservedOpenPositions: reservation.opensPosition ? -1 : 0,
              version: 1,
            },
            $set: { updatedAt: now },
          },
          { session },
        );
        if (accountUpdate?.matchedCount !== 1) {
          return Object.freeze({ status: "account_version_conflict" });
        }
        const reservationUpdate = await reservationsCollection.updateOne(
          { ...scope, reservationId, status: "reserved", expiresAt: { $lte: now } },
          {
            $set: {
              status: "expired",
              updatedAt: now,
              completedAt: now,
              accountVersion: expectedAccountVersion + 1,
            },
          },
          { session },
        );
        if (reservationUpdate?.matchedCount !== 1) {
          throw new Error("Expired reservation changed during account transaction; transaction must abort.");
        }
        return Object.freeze({
          status: "expired",
          reservation: Object.freeze({ ...reservation, status: "expired", updatedAt: now }),
          accountVersion: expectedAccountVersion + 1,
        });
      }
      if (nextStatus === "committed") {
        if (validatedAccount.availableCashMinor < reservation.cashMinor) {
          return Object.freeze({ status: "insufficient_cash_at_commit" });
        }
        if (
          validatedAccount.exposureMinor + validatedAccount.reservedExposureMinor >
          validatedAccount.maxExposureMinor
        ) {
          return Object.freeze({ status: "exposure_limit_at_commit" });
        }
        if (
          reservation.opensPosition &&
          validatedAccount.openPositions + validatedAccount.reservedOpenPositions >
            validatedAccount.maxOpenPositions
        ) {
          return Object.freeze({ status: "open_position_limit_at_commit" });
        }
      }
      const accountChanges =
        nextStatus === "committed"
          ? {
              $inc: {
                reservedCashMinor: -reservation.cashMinor,
                availableCashMinor: -reservation.cashMinor,
                reservedExposureMinor: -reservation.exposureMinor,
                exposureMinor: reservation.exposureMinor,
                reservedOpenPositions: reservation.opensPosition ? -1 : 0,
                openPositions: reservation.opensPosition ? 1 : 0,
                version: 1,
              },
              $set: { updatedAt: now },
            }
          : {
              $inc: {
                reservedCashMinor: -reservation.cashMinor,
                reservedExposureMinor: -reservation.exposureMinor,
                reservedOpenPositions: reservation.opensPosition ? -1 : 0,
                version: 1,
              },
              $set: { updatedAt: now },
            };
      const accountUpdate = await accountsCollection.updateOne(
        { ...scope, version: expectedAccountVersion },
        accountChanges,
        { session },
      );
      if (accountUpdate?.matchedCount !== 1) {
        return Object.freeze({ status: "account_version_conflict" });
      }
      const reservationUpdate = await reservationsCollection.updateOne(
        { ...scope, reservationId, status: "reserved" },
        {
          $set: {
            status: nextStatus,
            updatedAt: now,
            completedAt: now,
            accountVersion: expectedAccountVersion + 1,
          },
        },
        { session },
      );
      if (reservationUpdate?.matchedCount !== 1) {
        throw new Error("Reservation lifecycle changed during account transaction; transaction must abort.");
      }
      return Object.freeze({
        status: nextStatus,
        reservation: Object.freeze({ ...reservation, status: nextStatus, updatedAt: now }),
        accountVersion: expectedAccountVersion + 1,
      });
    });
  }

  async function commitEntry(input = {}) {
    return transitionReservation(input, "committed");
  }

  async function release(input = {}) {
    return transitionReservation(input, "released");
  }

  async function expireDue(options = {}) {
    const { now = new Date(), limit = 100 } = readOwnDataRecord(
      options,
      "Reservation expiry options",
      new Set(["now", "limit"]),
    );
    const asOf = validDate(now, "now");
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new RangeError("Expiry batch limit must be between 1 and 500.");
    }
    const due = await reservationsCollection
      .find({ status: "reserved", expiresAt: { $lte: asOf } })
      .sort({ expiresAt: 1 })
      .limit(limit)
      .toArray();
    const validatedDue = validateDueReservationBatch(due, { asOf, limit });
    const results = [];
    for (const reservation of validatedDue) {
      const account = await accountsCollection.findOne({
        tenantId: reservation.tenantId,
        workspaceId: reservation.workspaceId,
        accountId: reservation.accountId,
      });
      if (!account) {
        results.push(
          Object.freeze({ status: "recovery_required", reservationId: reservation.reservationId }),
        );
        continue;
      }
      const accountSnapshot = validateAccount(account, { requireRiskClear: false, requireActive: false });
      results.push(
        await transitionReservation(
          {
            tenantId: reservation.tenantId,
            workspaceId: reservation.workspaceId,
            accountId: reservation.accountId,
            reservationId: reservation.reservationId,
            expectedAccountVersion: accountSnapshot.version,
            now: asOf,
          },
          "expired",
        ),
      );
    }
    return Object.freeze(results);
  }

  return Object.freeze({ ensureIndexes, getAccount, reserveEntry, commitEntry, release, expireDue });
}
