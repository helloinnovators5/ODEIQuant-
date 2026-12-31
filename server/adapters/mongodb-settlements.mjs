import {
  advanceSettlement,
  listSettlementStates,
  reconcileSettlement,
  validateSettlementEvidence,
} from "../modules/treasury.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SETTLEMENT_TRANSITIONS = Object.freeze({
  instructed: new Set(["confirmed", "failed", "cancelled"]),
  confirmed: new Set(["settled", "failed"]),
  settled: new Set(),
  failed: new Set(["cancelled"]),
  cancelled: new Set(),
});
const CURRENCY = /^[A-Z]{3,8}$/;
const PROVIDER = /^[a-z0-9][a-z0-9._-]{0,63}$/;

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function plainDataObject(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain symbols or accessors.`);
    }
  }
  return value;
}

function plainDenseArray(value, label, limit = 1_000) {
  if (
    !Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Array.prototype ||
    value.length > limit
  ) {
    throw new TypeError(`${label} must be a bounded array with the standard Array prototype.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(
      `${label} must be dense and contain only own data entries; accessor-backed entries are forbidden.`,
    );
  }
  const items = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain sparse or accessor-backed entries.`);
    }
    items.push(descriptor.value);
  }
  return items;
}

function canonicalTimestamp(value, label) {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) {
    throw new TypeError(`${label} must be a canonical UTC timestamp.`);
  }
  if (new Date(value).toISOString() !== value) {
    throw new TypeError(`${label} must use canonical UTC ISO-8601 format.`);
  }
  return value;
}

function normalizeSettlement(input) {
  plainDataObject(input, "Settlement");
  const settlement = {
    settlementId: uuid(input.settlementId, "settlementId"),
    tenantId: uuid(input.tenantId, "tenantId"),
    workspaceId: uuid(input.workspaceId, "workspaceId"),
    accountId: uuid(input.accountId, "accountId"),
    providerId: input.providerId,
    requestedBy: input.requestedBy,
    currency: input.currency,
    expectedMinor: input.expectedMinor,
    state: input.state,
    version: input.version,
  };
  if (typeof settlement.providerId !== "string" || !PROVIDER.test(settlement.providerId)) {
    throw new TypeError("A normalized settlement providerId is required.");
  }
  if (
    typeof settlement.requestedBy !== "string" ||
    settlement.requestedBy.trim().length === 0 ||
    settlement.requestedBy.length > 128 ||
    [...settlement.requestedBy].some(
      (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  ) {
    throw new TypeError("A bounded settlement requester identity is required.");
  }
  if (typeof settlement.currency !== "string" || !CURRENCY.test(settlement.currency)) {
    throw new TypeError("Settlement currency must be an uppercase currency code.");
  }
  if (!Number.isSafeInteger(settlement.expectedMinor) || settlement.expectedMinor <= 0) {
    throw new RangeError("Settlement expectedMinor must be a positive safe integer.");
  }
  if (settlement.state !== "instructed" || settlement.version !== 1) {
    throw new TypeError("New settlements must start in instructed state at version 1.");
  }
  return Object.freeze(settlement);
}

function validateStoredSettlement(record, scope) {
  plainDataObject(record, "Stored settlement document");
  const settlement = plainDataObject(record.settlement, "Stored settlement aggregate");
  const transitionEventIds = plainDenseArray(
    record.transitionEventIds,
    "Stored settlement transition event IDs",
  );
  let reconciliation;
  if (settlement.reconciliation !== undefined) {
    reconciliation = plainDataObject(settlement.reconciliation, "Stored settlement reconciliation");
    if (
      Reflect.ownKeys(reconciliation).length !== 4 ||
      !Object.hasOwn(reconciliation, "reconciled") ||
      !Object.hasOwn(reconciliation, "differenceMinor") ||
      !Object.hasOwn(reconciliation, "withinTolerance") ||
      !Object.hasOwn(reconciliation, "toleranceMinor") ||
      typeof reconciliation.reconciled !== "boolean" ||
      typeof reconciliation.withinTolerance !== "boolean" ||
      !Number.isSafeInteger(reconciliation.differenceMinor) ||
      !Number.isSafeInteger(reconciliation.toleranceMinor) ||
      reconciliation.toleranceMinor < 0 ||
      reconciliation.reconciled !== reconciliation.withinTolerance ||
      reconciliation.reconciled !== Math.abs(reconciliation.differenceMinor) <= reconciliation.toleranceMinor
    ) {
      throw new Error("Stored settlement reconciliation evidence is invalid.");
    }
  }
  let ledgerPosting;
  if (record.ledgerPosting !== undefined) {
    ledgerPosting = plainDataObject(record.ledgerPosting, "Stored settlement ledger posting");
    if (
      Reflect.ownKeys(ledgerPosting).length !== 3 ||
      ledgerPosting.status !== "posted" ||
      typeof ledgerPosting.entryId !== "string" ||
      !/^[a-f0-9]{64}$/.test(ledgerPosting.entryId) ||
      !(ledgerPosting.postedAt instanceof Date) ||
      !Number.isFinite(Date.prototype.getTime.call(ledgerPosting.postedAt))
    ) {
      throw new Error("Stored settlement ledger posting marker is invalid.");
    }
  }
  const transitionEvents = plainDenseArray(
    record.transitionEvents ?? [],
    "Stored settlement transition events",
    200,
  );
  let previousTransitionState;
  for (const [index, event] of transitionEvents.entries()) {
    const value = plainDataObject(event, `Stored settlement transition event ${index}`);
    if (
      Reflect.ownKeys(value).length !== 4 ||
      !Object.hasOwn(value, "eventId") ||
      !Object.hasOwn(value, "from") ||
      !Object.hasOwn(value, "to") ||
      !Object.hasOwn(value, "occurredAt") ||
      typeof value.eventId !== "string" ||
      !UUID.test(value.eventId) ||
      !listSettlementStates().includes(value.from) ||
      !listSettlementStates().includes(value.to) ||
      !SETTLEMENT_TRANSITIONS[value.from]?.has(value.to) ||
      (index > 0 && value.from !== previousTransitionState) ||
      value.from === value.to ||
      typeof value.occurredAt !== "string" ||
      !Number.isFinite(Date.parse(value.occurredAt)) ||
      new Date(value.occurredAt).toISOString() !== value.occurredAt ||
      !transitionEventIds.includes(value.eventId)
    ) {
      throw new Error("Stored settlement transition event history is invalid.");
    }
    previousTransitionState = value.to;
  }
  const actions = plainDenseArray(
    record.transitionEventActions ?? [],
    "Stored settlement transition actions",
  );
  const normalizedActions = actions.map((action, index) => {
    const value = plainDataObject(action, `Stored settlement transition action ${index}`);
    if (
      Reflect.ownKeys(value).length !== 2 ||
      !Object.hasOwn(value, "eventId") ||
      !Object.hasOwn(value, "nextState")
    ) {
      throw new Error("Stored settlement transition action shape is invalid.");
    }
    return value;
  });
  if (
    record.tenantId !== scope.tenantId ||
    record.workspaceId !== scope.workspaceId ||
    record.accountId !== scope.accountId ||
    record.settlementId !== scope.settlementId ||
    settlement.tenantId !== scope.tenantId ||
    settlement.workspaceId !== scope.workspaceId ||
    settlement.accountId !== scope.accountId ||
    settlement.settlementId !== scope.settlementId ||
    typeof settlement.requestedBy !== "string" ||
    settlement.requestedBy.trim().length === 0 ||
    record.version !== settlement.version ||
    record.state !== settlement.state ||
    (transitionEvents.length > 0 && transitionEvents.at(-1).to !== settlement.state) ||
    !Number.isSafeInteger(settlement.version) ||
    settlement.version < 1 ||
    !listSettlementStates().includes(settlement.state) ||
    !Number.isSafeInteger(settlement.expectedMinor) ||
    settlement.expectedMinor <= 0 ||
    (reconciliation !== undefined &&
      (settlement.confirmedAmountMinor === undefined ||
        !Number.isSafeInteger(settlement.confirmedAmountMinor) ||
        reconciliation.differenceMinor !== settlement.confirmedAmountMinor - settlement.expectedMinor)) ||
    (settlement.state === "instructed" &&
      (settlement.confirmedAmountMinor !== undefined || reconciliation !== undefined)) ||
    (["confirmed", "settled"].includes(settlement.state) &&
      (settlement.confirmedAmountMinor === undefined || reconciliation === undefined)) ||
    (ledgerPosting !== undefined && settlement.state !== "settled")
  ) {
    throw new Error("Stored settlement scope or lifecycle invariants are invalid.");
  }
  if (
    transitionEventIds.length > 1_000 ||
    new Set(transitionEventIds).size !== transitionEventIds.length ||
    transitionEventIds.some((id) => typeof id !== "string" || !UUID.test(id))
  ) {
    throw new Error("Stored settlement transition history is invalid.");
  }
  if (
    normalizedActions.length > 1_000 ||
    new Set(normalizedActions.map((action) => action.eventId)).size !== normalizedActions.length ||
    normalizedActions.some(
      (action) =>
        !UUID.test(action.eventId ?? "") ||
        !listSettlementStates().includes(action.nextState) ||
        !transitionEventIds.includes(action.eventId),
    )
  ) {
    throw new Error("Stored settlement transition action history is invalid.");
  }
  if (
    normalizedActions.length !== transitionEventIds.length ||
    transitionEvents.some(
      (event) => normalizedActions.find((action) => action.eventId === event.eventId)?.nextState !== event.to,
    )
  ) {
    throw new Error("Stored settlement transition event/action history is inconsistent.");
  }
  return Object.freeze(settlement);
}

function validateConfirmationEvidence(evidence, settlement) {
  plainDataObject(evidence, "Provider confirmation evidence");
  if (
    typeof evidence.providerReference !== "string" ||
    evidence.providerReference.trim().length === 0 ||
    evidence.providerReference.length > 256 ||
    [...evidence.providerReference].some(
      (character) => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127,
    )
  ) {
    throw new TypeError("A bounded providerReference is required.");
  }
  if (!Number.isSafeInteger(evidence.confirmedAmountMinor) || evidence.confirmedAmountMinor <= 0) {
    throw new RangeError("confirmedAmountMinor must be a positive safe integer.");
  }
  const valueTimestamp = canonicalTimestamp(evidence.valueTimestamp, "valueTimestamp");
  if (typeof evidence.providerId !== "string" || evidence.providerId !== settlement.providerId) {
    throw new TypeError("Provider confirmation must match the instructed settlement provider.");
  }
  return Object.freeze({
    providerReference: evidence.providerReference,
    confirmedAmountMinor: evidence.confirmedAmountMinor,
    valueTimestamp,
    providerId: evidence.providerId,
  });
}

/**
 * Durable OQ-20 settlement lifecycle. State transitions are single-document,
 * optimistic-versioned updates. Provider confirmation and final settlement
 * approval are separate gates; only reconciled confirmed settlements can close.
 */
export function createMongoSettlementStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.updateOne !== "function"
  ) {
    throw new TypeError(
      "A MongoDB collection implementing createIndex, insertOne, findOne and updateOne is required.",
    );
  }

  async function ensureIndexes() {
    return Promise.all([
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, accountId: 1, settlementId: 1 },
        { unique: true, name: "uq_settlement_scope_id" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, accountId: 1, state: 1, updatedAt: -1 },
        { name: "ix_settlement_scope_state_time" },
      ),
    ]);
  }

  async function create(input) {
    const settlement = normalizeSettlement(input);
    const document = {
      tenantId: settlement.tenantId,
      workspaceId: settlement.workspaceId,
      accountId: settlement.accountId,
      settlementId: settlement.settlementId,
      state: settlement.state,
      version: settlement.version,
      settlement,
      transitionEventIds: [],
      transitionEventActions: [],
      transitionEvents: [],
      schemaVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "created", settlement });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Settlement persistence failed.");
      const existing = await collection.findOne({
        tenantId: settlement.tenantId,
        workspaceId: settlement.workspaceId,
        accountId: settlement.accountId,
        settlementId: settlement.settlementId,
      });
      if (!existing) throw new Error("Duplicate settlement winner could not be read.");
      const stored = validateStoredSettlement(existing, {
        tenantId: settlement.tenantId,
        workspaceId: settlement.workspaceId,
        accountId: settlement.accountId,
        settlementId: settlement.settlementId,
      });
      const same = JSON.stringify(stored) === JSON.stringify(settlement);
      return Object.freeze({ status: same ? "replay" : "conflict", settlement: stored });
    }
  }

  async function get({ tenantId, workspaceId, accountId, settlementId } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      accountId: uuid(accountId, "accountId"),
      settlementId: uuid(settlementId, "settlementId"),
    };
    const record = await collection.findOne(scope);
    return record ? validateStoredSettlement(record, scope) : null;
  }

  async function transition({
    tenantId,
    workspaceId,
    accountId,
    settlementId,
    expectedVersion,
    eventId,
    nextState,
    approval,
    evidence,
    toleranceMinor = 0,
    nowMs = Date.now(),
  } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      accountId: uuid(accountId, "accountId"),
      settlementId: uuid(settlementId, "settlementId"),
    };
    if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
      throw new RangeError("expectedVersion must be a positive safe integer.");
    }
    const transitionEventId = uuid(eventId, "eventId");
    const current = await collection.findOne(scope);
    if (!current) return Object.freeze({ status: "not_found" });
    const storedSettlement = validateStoredSettlement(current, scope);
    if ((current.transitionEventIds ?? []).includes(transitionEventId)) {
      const priorAction = (current.transitionEventActions ?? []).find(
        (action) => action.eventId === transitionEventId,
      );
      if (priorAction && priorAction.nextState !== nextState) {
        return Object.freeze({
          status: "event_conflict",
          settlement: storedSettlement,
        });
      }
      return Object.freeze({ status: "replay", settlement: storedSettlement });
    }
    if (current.version !== expectedVersion) {
      return Object.freeze({
        status: "version_conflict",
        settlement: storedSettlement,
      });
    }
    if ((current.transitionEventIds ?? []).length >= 1_000) {
      throw new RangeError("Settlement transition history reached its safety limit.");
    }

    if (evidence !== undefined) plainDataObject(evidence, "Settlement evidence");
    if (approval !== undefined) plainDataObject(approval, "Settlement approval");
    const decision = advanceSettlement({
      settlement: storedSettlement,
      event: nextState,
      approval,
      evidence,
      nowMs,
    });
    if (!decision.allowed) {
      return Object.freeze({
        status: "rejected",
        reasons: decision.reasons,
        settlement: Object.freeze(current.settlement),
      });
    }

    if (nextState === "settled" && approval?.approvedBy === storedSettlement.requestedBy) {
      return Object.freeze({
        status: "rejected",
        reasons: Object.freeze(["independent_settlement_approver_required"]),
        settlement: storedSettlement,
      });
    }

    let confirmation;
    let reconciliation;
    if (nextState === "confirmed") {
      confirmation = validateConfirmationEvidence(evidence, current.settlement);
      reconciliation = reconcileSettlement({
        expectedMinor: storedSettlement.expectedMinor,
        confirmedMinor: confirmation.confirmedAmountMinor,
        toleranceMinor,
      });
    }
    if (nextState === "settled") {
      const validated = validateSettlementEvidence(evidence);
      if (!validated.valid) {
        return Object.freeze({
          status: "rejected",
          reasons: validated.reasons,
          settlement: Object.freeze(current.settlement),
        });
      }
      if (
        evidence.confirmedAmountMinor !== storedSettlement.confirmedAmountMinor ||
        evidence.providerReference !== storedSettlement.providerReference ||
        evidence.valueTimestamp !== storedSettlement.valueTimestamp ||
        storedSettlement.reconciliation?.reconciled !== true
      ) {
        return Object.freeze({
          status: "rejected",
          reasons: Object.freeze(["settlement_confirmation_or_reconciliation_mismatch"]),
          settlement: Object.freeze(current.settlement),
        });
      }
    }

    const next = Object.freeze({
      ...storedSettlement,
      ...(confirmation ?? {}),
      ...(reconciliation ? { reconciliation } : {}),
      state: nextState,
      version: expectedVersion + 1,
      ...(nextState === "settled"
        ? {
            approvalReference: evidence.approvalReference,
            reconciliationReference: evidence.reconciliationReference,
            approvedBy: approval.approvedBy,
          }
        : {}),
    });
    const event = Object.freeze({
      eventId: transitionEventId,
      from: current.settlement.state,
      to: nextState,
      occurredAt: new Date(nowMs).toISOString(),
    });
    const result = await collection.updateOne(
      { ...scope, version: expectedVersion, transitionEventIds: { $ne: transitionEventId } },
      {
        $set: { settlement: next, state: nextState, version: next.version, updatedAt: new Date(nowMs) },
        $addToSet: { transitionEventIds: transitionEventId },
        $push: {
          transitionEventActions: { $each: [{ eventId: transitionEventId, nextState }] },
          transitionEvents: { $each: [event], $slice: -200 },
        },
      },
    );
    if (result?.matchedCount === 1) {
      return Object.freeze({ status: "updated", settlement: next });
    }
    const winner = await collection.findOne(scope);
    if (!winner) return Object.freeze({ status: "not_found" });
    const replayed = (winner.transitionEventIds ?? []).includes(transitionEventId);
    return Object.freeze({
      status: replayed ? "replay" : "version_conflict",
      settlement: validateStoredSettlement(winner, scope),
    });
  }

  async function listSettledUnposted({ tenantId, workspaceId, limit = 100 } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
    };
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new RangeError("Settlement reconciliation limit must be between 1 and 500.");
    }
    if (typeof collection.find !== "function") {
      throw new TypeError("Settlement collection must support find for reconciliation.");
    }
    const records = await collection
      .find({
        ...scope,
        state: "settled",
        "ledgerPosting.status": { $ne: "posted" },
      })
      .sort({ updatedAt: 1, settlementId: 1 })
      .limit(limit)
      .toArray();
    return Object.freeze(
      records.map((record) =>
        validateStoredSettlement(record, {
          ...scope,
          accountId: uuid(record.accountId, "stored accountId"),
          settlementId: uuid(record.settlementId, "stored settlementId"),
        }),
      ),
    );
  }

  async function markLedgerPosted({ tenantId, workspaceId, accountId, settlementId, entryId } = {}) {
    const scope = {
      tenantId: uuid(tenantId, "tenantId"),
      workspaceId: uuid(workspaceId, "workspaceId"),
      accountId: uuid(accountId, "accountId"),
      settlementId: uuid(settlementId, "settlementId"),
    };
    if (typeof entryId !== "string" || !/^[a-f0-9]{64}$/.test(entryId)) {
      throw new TypeError("A deterministic SHA-256 ledger entryId is required.");
    }
    const current = await collection.findOne(scope);
    if (!current) return Object.freeze({ status: "not_found" });
    validateStoredSettlement(current, scope);
    if (current.state !== "settled") return Object.freeze({ status: "not_settled" });
    if (current.ledgerPosting?.status === "posted") {
      return Object.freeze({
        status: current.ledgerPosting.entryId === entryId ? "already_marked" : "conflict",
      });
    }
    const now = new Date();
    const result = await collection.updateOne(
      { ...scope, state: "settled", version: current.version, "ledgerPosting.status": { $ne: "posted" } },
      {
        $set: {
          ledgerPosting: {
            status: "posted",
            entryId,
            postedAt: now,
          },
          updatedAt: now,
        },
      },
    );
    if (result?.matchedCount === 1) return Object.freeze({ status: "marked" });
    const winner = await collection.findOne(scope);
    if (!winner) return Object.freeze({ status: "not_found" });
    validateStoredSettlement(winner, scope);
    if (winner.ledgerPosting?.status === "posted") {
      return Object.freeze({
        status: winner.ledgerPosting.entryId === entryId ? "already_marked" : "conflict",
      });
    }
    return Object.freeze({ status: "retry" });
  }

  return Object.freeze({ ensureIndexes, create, get, transition, listSettledUnposted, markLedgerPosted });
}
