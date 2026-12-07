/**
 * OQ-19 Quant Ledger: append-only, double-entry postings. An entry that does not
 * sum to zero cannot be constructed, and corrections are reversals rather than
 * edits, so the journal stays auditable.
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

/**
 * Build a balanced journal entry. Amounts are signed: debits positive, credits
 * negative. Callers cannot create a one-sided entry.
 */
export function createJournalEntry({ entryId, postedAt, reason, postings } = {}) {
  if (typeof entryId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:-]{2,63}$/.test(entryId)) {
    throw new TypeError("A bounded entryId is required.");
  }
  if (typeof postedAt !== "string" || Number.isNaN(Date.parse(postedAt))) {
    throw new TypeError("postedAt must be an ISO-8601 timestamp.");
  }
  if (typeof reason !== "string" || reason.length === 0 || reason.length > 200) {
    throw new TypeError("A reason of 1 to 200 characters is required.");
  }
  if (!Array.isArray(postings) || postings.length < 2) {
    throw new TypeError("A journal entry needs at least two postings.");
  }
  const accounts = new Set();
  let totalMinor = 0;
  let debitTotalMinor = 0;
  let creditTotalMinor = 0;
  const normalized = postings.map((posting, index) => {
    requirePosting(posting, index);
    if (accounts.has(posting.account)) throw new RangeError(`Duplicate posting account ${posting.account}.`);
    accounts.add(posting.account);
    totalMinor += posting.amountMinor;
    if (posting.amountMinor > 0) debitTotalMinor += posting.amountMinor;
    else creditTotalMinor -= posting.amountMinor;
    return Object.freeze({ account: posting.account, amountMinor: posting.amountMinor });
  });
  if (totalMinor !== 0) {
    throw new RangeError(`Journal entry does not balance: net ${totalMinor} minor units.`);
  }
  return Object.freeze({
    entryId,
    postedAt,
    reason,
    postings: Object.freeze(normalized),
    debitTotalMinor,
    creditTotalMinor,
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
  let totalMinor = 0;
  for (const entry of entries) {
    if (!entry || !Array.isArray(entry.postings)) throw new TypeError("Every entry needs postings.");
    const entryTotal = entry.postings.reduce((sum, posting) => sum + posting.amountMinor, 0);
    if (entryTotal !== 0) {
      return Object.freeze({ balanced: false, entryId: entry.entryId ?? null, entryTotalMinor: entryTotal });
    }
    totalMinor += entryTotal;
  }
  return Object.freeze({
    balanced: true,
    entryId: null,
    entryTotalMinor: totalMinor,
    entryCount: entries.length,
  });
}
