/**
 * OQ-19 Quant Ledger: append-only, double-entry postings. Amounts are signed
 * integer minor units (debits positive, credits negative). BigInt aggregation
 * prevents unsafe intermediate sums from wrapping back into an apparently
 * balanced journal.
 */
function requirePosting(posting, index) {
  if (!posting || typeof posting !== "object" || Array.isArray(posting)) {
    throw new TypeError(`Posting ${index} must be an object.`);
  }
  if (typeof posting.account !== "string" || !/^[A-Za-z0-9][A-Za-z0-9.:-]{1,63}$/.test(posting.account)) {
    throw new TypeError(`Posting ${index} requires a bounded account code.`);
  }
  if (!Number.isSafeInteger(posting.amountMinor)) {
    throw new RangeError(`Posting ${index} amountMinor must be an integer in minor units.`);
  }
  if (posting.amountMinor === 0) throw new RangeError(`Posting ${index} may not be zero.`);
  return posting;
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
export function createJournalEntry({ entryId, postedAt, reason, postings } = {}) {
  if (typeof entryId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$/.test(entryId)) {
    throw new TypeError("A bounded entryId is required.");
  }
  canonicalTimestamp(postedAt);
  if (typeof reason !== "string" || reason.length === 0 || reason.length > 200) {
    throw new TypeError("A reason of 1 to 200 characters is required.");
  }
  if (!Array.isArray(postings) || postings.length < 2 || postings.length > 1_000) {
    throw new TypeError("A journal entry needs between 2 and 1000 postings.");
  }
  const accounts = new Set();
  let totalMinor = 0n;
  let debitTotalMinor = 0n;
  let creditTotalMinor = 0n;
  const normalized = postings.map((posting, index) => {
    requirePosting(posting, index);
    if (accounts.has(posting.account)) throw new RangeError(`Duplicate posting account ${posting.account}.`);
    accounts.add(posting.account);
    const amount = BigInt(posting.amountMinor);
    totalMinor += amount;
    if (amount > 0n) debitTotalMinor += amount;
    else creditTotalMinor -= amount;
    return Object.freeze({ account: posting.account, amountMinor: posting.amountMinor });
  });
  if (totalMinor !== 0n) {
    const net = safeMinorTotal(totalMinor, "Journal net");
    throw new RangeError(`Journal entry does not balance: net ${net} minor units.`);
  }
  return Object.freeze({
    entryId,
    postedAt,
    reason,
    postings: Object.freeze(normalized),
    debitTotalMinor: safeMinorTotal(debitTotalMinor, "Debit total"),
    creditTotalMinor: safeMinorTotal(creditTotalMinor, "Credit total"),
    reversal: false,
  });
}

/** Reverse an entry by negating every posting; the original is never edited. */
export function reverseJournalEntry({ entry, entryId, postedAt, reason } = {}) {
  if (!entry || typeof entry !== "object" || !Array.isArray(entry.postings)) {
    throw new TypeError("A journal entry is required.");
  }
  if (entry.reversal === true) throw new RangeError("A reversal entry cannot itself be reversed.");
  return Object.freeze({
    ...createJournalEntry({
      entryId,
      postedAt,
      reason: `reversal: ${reason ?? entry.entryId}`,
      postings: entry.postings.map((posting) => ({
        account: posting.account,
        amountMinor: -posting.amountMinor,
      })),
    }),
    reversal: true,
    reversesEntryId: entry.entryId,
  });
}

/** Whole-journal invariant used by reconciliation and the module self-check. */
export function assertBalancedJournal({ entries } = {}) {
  if (!Array.isArray(entries)) throw new TypeError("entries must be an array.");
  let totalMinor = 0n;
  for (const entry of entries) {
    if (!entry || !Array.isArray(entry.postings)) throw new TypeError("Every entry needs postings.");
    const entryTotal = entry.postings.reduce((sum, posting) => {
      if (!Number.isSafeInteger(posting?.amountMinor)) {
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
export function calculateTrialBalance({ entries } = {}) {
  if (!Array.isArray(entries)) throw new TypeError("entries must be an array.");
  const accounts = new Map();
  let debitTotal = 0n;
  let creditTotal = 0n;
  for (const entry of entries) {
    if (!entry || !Array.isArray(entry.postings) || entry.postings.length < 2) {
      throw new TypeError("Every journal entry must contain at least two postings.");
    }
    let entryNet = 0n;
    for (const posting of entry.postings) {
      if (
        typeof posting?.account !== "string" ||
        !/^[A-Za-z0-9][A-Za-z0-9.:-]{1,63}$/.test(posting.account) ||
        !Number.isSafeInteger(posting.amountMinor) ||
        posting.amountMinor === 0
      )
        throw new TypeError(
          "Every trial-balance posting must have a valid account and non-zero safe amount.",
        );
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
