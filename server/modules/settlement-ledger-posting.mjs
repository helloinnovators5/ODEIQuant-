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
export async function postSettledSettlementToLedger(input, { settlementStore, ledgerStore } = {}) {
  plainDataObject(input, "Settlement posting request");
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
  if (!settlementStore || typeof settlementStore.get !== "function") {
    throw new TypeError("A durable settlement store is required.");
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
  if (
    typeof settlement.currency !== "string" ||
    !CURRENCY.test(settlement.currency) ||
    !Number.isSafeInteger(settlement.confirmedAmountMinor) ||
    settlement.confirmedAmountMinor <= 0 ||
    settlement.reconciliation?.reconciled !== true ||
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
  if (result?.status === "created") {
    return Object.freeze({ status: "posted", settlementId, entry });
  }
  if (result?.status === "replay") {
    return Object.freeze({ status: "already_posted", settlementId, entry: result.entry });
  }
  if (result?.status === "conflict") {
    throw new Error("Settlement ledger identity conflicts with an existing journal entry.");
  }
  throw new Error("Settlement ledger store returned an unsupported posting result.");
}
