/**
 * OQ-19 Quant Ledger: append-only, double-entry postings. Amounts are signed
 * integer minor units (debits positive, credits negative). BigInt aggregation
 * prevents unsafe intermediate sums from wrapping back into an apparently
 * balanced journal.
 */

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      (allowedKeys && !allowedKeys.has(key)) ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError(`${label} cannot contain unsupported fields, symbols or accessors.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function readDenseArray(value, label, minimum, maximum) {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    throw new TypeError(
      `${label} must contain between ${minimum} and ${maximum} ${label === "Journal postings" ? "postings" : "items"} and be a dense array.`,
    );
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) ||
            Number(key) >= value.length ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError(`${label} must contain only dense indexed data properties.`);
  }
  const result = [];
  for (let index = 0; index < value.length; index += 1) {
    result.push(Object.getOwnPropertyDescriptor(value, String(index)).value);
  }
  return result;
}

function requirePosting(posting, index) {
  const record = readOwnDataRecord(posting, `Posting ${index}`, new Set(["account", "amountMinor"]));
  if (typeof record.account !== "string" || !/^[A-Za-z0-9][A-Za-z0-9.:-]{1,63}$/.test(record.account)) {
    throw new TypeError(`Posting ${index} requires a bounded account code.`);
  }
  if (!Number.isSafeInteger(record.amountMinor)) {
    throw new RangeError(`Posting ${index} amountMinor must be an integer in minor units.`);
  }
  if (record.amountMinor === 0) throw new RangeError(`Posting ${index} may not be zero.`);
  return Object.freeze({ account: record.account, amountMinor: record.amountMinor });
}

function safeMinorTotal(value, label) {
  const minimum = BigInt(Number.MIN_SAFE_INTEGER);
  const maximum = BigInt(Number.MAX_SAFE_INTEGER);
  if (value < minimum || value > maximum) {
    throw new RangeError(`${label} exceeds the safe integer range.`);
  }
  return Number(value);
}

function canonicalTimestamp(value, label = "postedAt") {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) {
    throw new TypeError(`${label} must be an ISO-8601 timestamp.`);
  }
  const date = new Date(value);
  if (date.toISOString() !== value) {
    throw new TypeError(`${label} must use canonical UTC ISO-8601 format.`);
  }
  return value;
}

/** Build a balanced journal entry; callers cannot create a one-sided entry. */
export function createJournalEntry(input = {}) {
  const options = readOwnDataRecord(
    input,
    "Journal entry options",
    new Set(["entryId", "postedAt", "reason", "postings"]),
  );
  const { entryId, postedAt, reason, postings } = options;
  if (typeof entryId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$/.test(entryId)) {
    throw new TypeError("A bounded entryId is required.");
  }
  canonicalTimestamp(postedAt);
  if (typeof reason !== "string" || reason.length === 0 || reason.length > 200) {
    throw new TypeError("A reason of 1 to 200 characters is required.");
  }
  const normalizedPostings = readDenseArray(postings, "Journal postings", 2, 1_000).map(requirePosting);
  const accounts = new Set();
  let totalMinor = 0n;
  let debitTotalMinor = 0n;
  let creditTotalMinor = 0n;
  for (const posting of normalizedPostings) {
    if (accounts.has(posting.account)) throw new RangeError(`Duplicate posting account ${posting.account}.`);
    accounts.add(posting.account);
    const amount = BigInt(posting.amountMinor);
    totalMinor += amount;
    if (amount > 0n) debitTotalMinor += amount;
    else creditTotalMinor -= amount;
  }
  if (totalMinor !== 0n) {
    const net = safeMinorTotal(totalMinor, "Journal net");
    throw new RangeError(`Journal entry does not balance: net ${net} minor units.`);
  }
  return Object.freeze({
    entryId,
    postedAt,
    reason,
    postings: Object.freeze(normalizedPostings),
    debitTotalMinor: safeMinorTotal(debitTotalMinor, "Debit total"),
    creditTotalMinor: safeMinorTotal(creditTotalMinor, "Credit total"),
    reversal: false,
  });
}

/** Reverse an entry by negating every posting; the original is never edited. */
export function reverseJournalEntry(input = {}) {
  const options = readOwnDataRecord(
    input,
    "Journal reversal options",
    new Set(["entry", "entryId", "postedAt", "reason"]),
  );
  const entry = readOwnDataRecord(options.entry, "Journal entry to reverse");
  if (entry.reversal === true) throw new RangeError("A reversal entry cannot itself be reversed.");
  const postings = readDenseArray(entry.postings, "Original journal postings", 2, 1_000).map(requirePosting);
  const reversed = postings.map((posting) => ({
    account: posting.account,
    amountMinor: -posting.amountMinor,
  }));
  return Object.freeze({
    ...createJournalEntry({
      entryId: options.entryId,
      postedAt: options.postedAt,
      reason: `reversal: ${options.reason ?? entry.entryId}`,
      postings: reversed,
    }),
    reversal: true,
    reversesEntryId: entry.entryId,
  });
}

function normalizedJournalEntries(entries) {
  return readDenseArray(entries, "Journal entries", 0, 100_000).map((value, index) => {
    const entry = readOwnDataRecord(value, `Journal entry ${index}`);
    const postings = readDenseArray(entry.postings, `Journal entry ${index} postings`, 1, 1_000).map(
      (posting, postingIndex) => readOwnDataRecord(posting, `Journal entry ${index} posting ${postingIndex}`),
    );
    return { ...entry, postings };
  });
}

/** Whole-journal invariant used by reconciliation and the module self-check. */
export function assertBalancedJournal(input = {}) {
  const options = readOwnDataRecord(input, "Journal balance options", new Set(["entries"]));
  const entries = normalizedJournalEntries(options.entries);
  let totalMinor = 0n;
  for (const entry of entries) {
    const entryTotal = entry.postings.reduce((sum, posting) => {
      if (!Number.isSafeInteger(posting.amountMinor)) {
        throw new RangeError("Every journal amount must be a safe integer.");
      }
      return sum + BigInt(posting.amountMinor);
    }, 0n);
    if (entryTotal !== 0n) {
      return Object.freeze({
        balanced: false,
        entryId: entry.entryId ?? null,
        entryTotalMinor: safeMinorTotal(entryTotal, "Journal entry net"),
      });
    }
    totalMinor += entryTotal;
  }
  return Object.freeze({
    balanced: true,
    entryId: null,
    entryTotalMinor: safeMinorTotal(totalMinor, "Journal total"),
    entryCount: entries.length,
  });
}

/**
 * Build a trial balance from append-only journal entries. BigInt is used for
 * aggregation and every account total is checked before returning minor units.
 */
export function calculateTrialBalance(input = {}) {
  const options = readOwnDataRecord(input, "Trial-balance options", new Set(["entries"]));
  const entries = normalizedJournalEntries(options.entries);
  const accounts = new Map();
  let debitTotal = 0n;
  let creditTotal = 0n;
  for (const entry of entries) {
    if (entry.postings.length === 0) {
      throw new TypeError("Every journal entry must contain postings.");
    }
    let entryNet = 0n;
    for (const posting of entry.postings) {
      if (
        typeof posting.account !== "string" ||
        !/^[A-Za-z0-9][A-Za-z0-9.:-]{1,63}$/.test(posting.account) ||
        !Number.isSafeInteger(posting.amountMinor) ||
        posting.amountMinor === 0
      ) {
        throw new TypeError(
          "Every trial-balance posting must have a valid account and non-zero safe amount.",
        );
      }
      const amount = BigInt(posting.amountMinor);
      entryNet += amount;
      if (amount > 0n) debitTotal += amount;
      else creditTotal -= amount;
      accounts.set(posting.account, (accounts.get(posting.account) ?? 0n) + amount);
    }
    if (entryNet !== 0n) {
      return Object.freeze({
        balanced: false,
        reason: "journal_entry_unbalanced",
        entryId: entry.entryId ?? null,
        accounts: Object.freeze([]),
        debitTotalMinor: safeMinorTotal(debitTotal, "Trial balance debit total"),
        creditTotalMinor: safeMinorTotal(creditTotal, "Trial balance credit total"),
      });
    }
  }
  const accountBalances = [...accounts.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([account, balance]) =>
      Object.freeze({
        account,
        balanceMinor: safeMinorTotal(balance, `Account ${account} balance`),
      }),
    );
  const debitMinor = safeMinorTotal(debitTotal, "Trial balance debit total");
  const creditMinor = safeMinorTotal(creditTotal, "Trial balance credit total");
  return Object.freeze({
    balanced: debitMinor === creditMinor,
    reason: debitMinor === creditMinor ? null : "trial_balance_unbalanced",
    entryId: null,
    debitTotalMinor: debitMinor,
    creditTotalMinor: creditMinor,
    accounts: Object.freeze(accountBalances),
    entryCount: entries.length,
  });
}
