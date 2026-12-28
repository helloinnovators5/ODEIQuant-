const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CURRENCY = /^[A-Z]{3,8}$/;
const ACCOUNT = /^[A-Za-z0-9][A-Za-z0-9.:-]{1,63}$/;

function positiveInteger(value, fallback, maximum, label, minimum = 1) {
  if (value === undefined || value === "") return fallback;
  if (typeof value !== "string" || !/^\d+$/.test(value)) {
    throw new TypeError(`${label} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new RangeError(`${label} must be between ${minimum} and ${maximum}.`);
  }
  return parsed;
}

function readUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new TypeError(`${label} must be a UUID.`);
  }
  return value.toLowerCase();
}

function ownDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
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

function parseAccountMappings(value) {
  if (typeof value !== "string" || value.length === 0 || value.length > 16_384) {
    throw new TypeError("SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON must contain a bounded JSON account map.");
  }
  let parsed;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new TypeError("SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON must be valid JSON.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    Object.getPrototypeOf(parsed) !== Object.prototype
  ) {
    throw new TypeError("Settlement ledger account map must be a JSON object keyed by currency.");
  }
  const currencies = Object.keys(parsed);
  if (currencies.length < 1 || currencies.length > 50) {
    throw new RangeError("Settlement ledger account map must contain between 1 and 50 currencies.");
  }
  const mappings = Object.create(null);
  for (const currency of currencies) {
    if (!CURRENCY.test(currency))
      throw new TypeError("Settlement ledger account map contains an invalid currency.");
    const entry = ownDataRecord(parsed[currency], `Settlement ledger mapping for ${currency}`, [
      "debitAccount",
      "creditAccount",
    ]);
    if (
      Object.keys(entry).length !== 2 ||
      typeof entry.debitAccount !== "string" ||
      !ACCOUNT.test(entry.debitAccount) ||
      typeof entry.creditAccount !== "string" ||
      !ACCOUNT.test(entry.creditAccount) ||
      !(entry.debitAccount.endsWith(`.${currency}`) || entry.debitAccount.endsWith(`:${currency}`)) ||
      !(entry.creditAccount.endsWith(`.${currency}`) || entry.creditAccount.endsWith(`:${currency}`)) ||
      entry.debitAccount === entry.creditAccount
    ) {
      throw new TypeError(
        `Settlement ledger mapping for ${currency} must contain distinct, currency-qualified debit and credit accounts.`,
      );
    }
    mappings[currency] = Object.freeze({
      debitAccount: entry.debitAccount,
      creditAccount: entry.creditAccount,
    });
  }
  return Object.freeze(mappings);
}

/**
 * Parse an explicitly scoped, supervised settlement-to-ledger worker configuration.
 * The account map is deliberately operator-supplied; no debit/credit direction
 * or ledger account is inferred from settlement data.
 */
export function parseSettlementLedgerWorkerConfig(env = process.env) {
  const tenantId = readUuid(env.SETTLEMENT_LEDGER_TENANT_ID, "SETTLEMENT_LEDGER_TENANT_ID");
  const workspaceId = readUuid(env.SETTLEMENT_LEDGER_WORKSPACE_ID, "SETTLEMENT_LEDGER_WORKSPACE_ID");
  const accountMappings = parseAccountMappings(env.SETTLEMENT_LEDGER_ACCOUNT_MAP_JSON);
  const intervalMs = positiveInteger(
    env.SETTLEMENT_LEDGER_WORKER_INTERVAL_MS,
    15_000,
    300_000,
    "SETTLEMENT_LEDGER_WORKER_INTERVAL_MS",
    1_000,
  );
  const batchSize = positiveInteger(
    env.SETTLEMENT_LEDGER_WORKER_BATCH_SIZE,
    100,
    500,
    "SETTLEMENT_LEDGER_WORKER_BATCH_SIZE",
  );
  return Object.freeze({
    tenantId,
    workspaceId,
    intervalMs,
    batchSize,
    resolveAccounts(settlement) {
      const record = ownDataRecord(settlement, "Pending settlement", [
        "settlementId",
        "tenantId",
        "workspaceId",
        "accountId",
        "providerId",
        "requestedBy",
        "currency",
        "expectedMinor",
        "state",
        "version",
        "confirmedAmountMinor",
        "providerReference",
        "approvalReference",
        "reconciliationReference",
        "approvedBy",
        "valueTimestamp",
        "reconciliation",
        "ledgerPosted",
      ]);
      if (record.tenantId !== tenantId || record.workspaceId !== workspaceId) {
        throw new Error("Pending settlement is outside the configured tenant/workspace scope.");
      }
      if (typeof record.currency !== "string" || !Object.hasOwn(accountMappings, record.currency)) {
        throw new Error("No explicit ledger account mapping exists for the pending settlement currency.");
      }
      return accountMappings[record.currency];
    },
  });
}
