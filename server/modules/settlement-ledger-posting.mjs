import { createHash } from "node:crypto";
import { createJournalEntry } from "./ledger.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CURRENCY = /^[A-Z]{3,8}$/;
const ACCOUNT = /^[A-Za-z0-9][A-Za-z0-9.:-]{1,63}$/;

function plainDataObject(value, label) {
  try {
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
  } catch (error) {
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message)) {
      throw error;
    }
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
  return value;
}

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function currencyAccount(value, currency, label) {
  if (
    typeof value !== "string" ||
    !ACCOUNT.test(value) ||
    !(value.endsWith(`.${currency}`) || value.endsWith(`:${currency}`))
  ) {
    throw new TypeError(`${label} must be a valid ledger account explicitly denominated in ${currency}.`);
  }
  return value;
}

/**
 * Retry-safe OQ-20 -> OQ-19 posting boundary.
 *
 * A settlement is posted only after the durable settlement aggregate is in
 * "settled" state with provider confirmation, independent approval and a
 * successful reconciliation. The deterministic entry ID makes retries
 * idempotent in the append-only ledger. Account mapping is explicit and
 * currency-qualified; this function never guesses debit/credit direction.
 *
 * This is a retryable cross-store handoff, not a MongoDB multi-document
 * transaction or a complete transactional outbox. Operators/workers must
 * retry unposted settled records and reconcile settlement IDs to ledger IDs.
 */
export async function postSettledSettlementToLedger(input, dependencies = {}) {
  plainDataObject(input, "Settlement posting request");
  plainDataObject(dependencies, "Settlement posting dependencies");
  const { settlementStore, ledgerStore } = dependencies;
  const tenantId = uuid(input.tenantId, "tenantId");
  const workspaceId = uuid(input.workspaceId, "workspaceId");
  const accountId = uuid(input.accountId, "accountId");
  const settlementId = uuid(input.settlementId, "settlementId");
  const accounts = plainDataObject(input.accounts, "Settlement ledger account mapping");
  if (
    Reflect.ownKeys(accounts).length !== 2 ||
    !Object.hasOwn(accounts, "debitAccount") ||
    !Object.hasOwn(accounts, "creditAccount")
  ) {
    throw new TypeError("Settlement ledger mapping must contain exactly debitAccount and creditAccount.");
  }
  if (
    !settlementStore ||
    typeof settlementStore.get !== "function" ||
    typeof settlementStore.markLedgerPosted !== "function"
  ) {
    throw new TypeError("A durable settlement store with ledger reconciliation support is required.");
  }
  if (!ledgerStore || typeof ledgerStore.create !== "function") {
    throw new TypeError("An append-only ledger store is required.");
  }

  const settlement = await settlementStore.get({ tenantId, workspaceId, accountId, settlementId });
  if (!settlement) return Object.freeze({ status: "not_found", settlementId });
  plainDataObject(settlement, "Stored settlement");
  if (
    settlement.tenantId !== tenantId ||
    settlement.workspaceId !== workspaceId ||
    settlement.accountId !== accountId ||
    settlement.settlementId !== settlementId
  ) {
    throw new Error("Settlement scope does not match the requested ledger posting scope.");
  }
  if (settlement.state !== "settled") {
    return Object.freeze({ status: "not_settled", settlementId, state: settlement.state });
  }
  const reconciliation = plainDataObject(
    settlement.reconciliation,
    "Stored settlement reconciliation evidence",
  );
  if (
    typeof settlement.currency !== "string" ||
    !CURRENCY.test(settlement.currency) ||
    !Number.isSafeInteger(settlement.confirmedAmountMinor) ||
    settlement.confirmedAmountMinor <= 0 ||
    reconciliation.reconciled !== true ||
    typeof settlement.providerReference !== "string" ||
    settlement.providerReference.trim().length === 0 ||
    typeof settlement.approvalReference !== "string" ||
    settlement.approvalReference.trim().length === 0 ||
    typeof settlement.reconciliationReference !== "string" ||
    settlement.reconciliationReference.trim().length === 0 ||
    typeof settlement.approvedBy !== "string" ||
    settlement.approvedBy.trim().length === 0 ||
    settlement.approvedBy === settlement.requestedBy ||
    typeof settlement.valueTimestamp !== "string" ||
    !Number.isFinite(Date.parse(settlement.valueTimestamp)) ||
    new Date(settlement.valueTimestamp).toISOString() !== settlement.valueTimestamp
  ) {
    throw new Error("Settled record is missing independently approved, reconciled provider evidence.");
  }

  const debitAccount = currencyAccount(accounts.debitAccount, settlement.currency, "debitAccount");
  const creditAccount = currencyAccount(accounts.creditAccount, settlement.currency, "creditAccount");
  if (debitAccount === creditAccount) {
    throw new TypeError("Debit and credit settlement accounts must be different.");
  }

  const entry = createJournalEntry({
    entryId: createHash("sha256").update(`${accountId}:${settlementId}`).digest("hex"),
    postedAt: settlement.valueTimestamp,
    reason: `settlement:${settlementId}`,
    postings: [
      { account: debitAccount, amountMinor: settlement.confirmedAmountMinor },
      { account: creditAccount, amountMinor: -settlement.confirmedAmountMinor },
    ],
  });
  const result = await ledgerStore.create({ tenantId, workspaceId, entry });
  if (result?.status === "created" || result?.status === "replay") {
    const marker = await settlementStore.markLedgerPosted({
      tenantId,
      workspaceId,
      accountId,
      settlementId,
      entryId: entry.entryId,
    });
    if (marker?.status === "conflict") {
      throw new Error("Settlement ledger reconciliation conflicts with a different journal entry.");
    }
    if (marker?.status !== "marked" && marker?.status !== "already_marked") {
      throw new Error(
        "Settlement ledger posting succeeded but durable reconciliation marking requires retry.",
      );
    }
    return Object.freeze({
      status: result.status === "created" ? "posted" : "already_posted",
      settlementId,
      entry: result.status === "created" ? entry : result.entry,
    });
  }
  if (result?.status === "conflict") {
    throw new Error("Settlement ledger identity conflicts with an existing journal entry.");
  }
  throw new Error("Settlement ledger store returned an unsupported posting result.");
}

/**
 * Recover settled records whose ledger write succeeded but whose durable
 * settlement marker was not recorded, or whose first posting never ran.
 * The ledger's deterministic entry ID makes a retry safe after a crash.
 */
export async function reconcileSettledLedgerPostings(input = {}) {
  plainDataObject(input, "Settlement reconciliation options");
  const allowedOptions = new Set([
    "tenantId",
    "workspaceId",
    "settlementStore",
    "ledgerStore",
    "resolveAccounts",
    "limit",
  ]);
  if (Reflect.ownKeys(input).some((key) => typeof key !== "string" || !allowedOptions.has(key))) {
    throw new TypeError("Settlement reconciliation options contain unsupported fields.");
  }
  const { tenantId, workspaceId, settlementStore, ledgerStore, resolveAccounts, limit = 100 } = input;
  const scope = {
    tenantId: uuid(tenantId, "tenantId"),
    workspaceId: uuid(workspaceId, "workspaceId"),
  };
  if (
    !settlementStore ||
    typeof settlementStore.listSettledUnposted !== "function" ||
    typeof settlementStore.markLedgerPosted !== "function" ||
    !ledgerStore ||
    typeof ledgerStore.create !== "function" ||
    typeof resolveAccounts !== "function"
  ) {
    throw new TypeError("Durable settlement, ledger and account-mapping dependencies are required.");
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
    throw new RangeError("Settlement reconciliation limit must be between 1 and 500.");
  }
  const pending = await settlementStore.listSettledUnposted({ ...scope, limit });
  if (
    !Array.isArray(pending) ||
    Object.getPrototypeOf(pending) !== Array.prototype ||
    pending.length > limit
  ) {
    throw new Error("Settlement reconciliation query returned an invalid or oversized batch.");
  }
  const pendingDescriptors = Object.getOwnPropertyDescriptors(pending);
  const pendingKeys = Reflect.ownKeys(pendingDescriptors);
  if (
    pendingKeys.length !== pending.length + 1 ||
    pendingKeys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= pending.length ||
          !Object.hasOwn(pendingDescriptors[key], "value") ||
          !pendingDescriptors[key].enumerable),
    )
  ) {
    throw new TypeError(
      "Settlement reconciliation batch must be a standard, dense array of own data entries.",
    );
  }
  const seenSettlements = new Set();
  const normalizedPending = [];
  for (let index = 0; index < pending.length; index += 1) {
    const descriptor = pendingDescriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError("Settlement reconciliation batch cannot contain accessors or sparse entries.");
    }
    const settlement = plainDataObject(descriptor.value, `Pending settlement ${index}`);
    const accountId = uuid(settlement.accountId, "pending accountId");
    const settlementId = uuid(settlement.settlementId, "pending settlementId");
    if (settlement.tenantId !== scope.tenantId || settlement.workspaceId !== scope.workspaceId) {
      throw new Error("Pending settlement scope does not match the reconciliation request.");
    }
    const identity = `${accountId}:${settlementId}`;
    if (seenSettlements.has(identity)) {
      throw new Error("Settlement reconciliation batch contains a duplicate settlement identity.");
    }
    seenSettlements.add(identity);
    normalizedPending.push(Object.freeze({ accountId, settlementId, source: settlement }));
  }
  const results = [];
  for (const item of normalizedPending) {
    const accounts = await resolveAccounts(item.source);
    results.push(
      await postSettledSettlementToLedger(
        {
          ...scope,
          accountId: item.accountId,
          settlementId: item.settlementId,
          accounts,
        },
        { settlementStore, ledgerStore },
      ),
    );
  }
  return Object.freeze(results);
}
