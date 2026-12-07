import { describe, expect, it } from "vitest";
import { assertBalancedJournal, createJournalEntry, reverseJournalEntry } from "./ledger.mjs";

const entryInput = {
  entryId: "je-2026-12-07-001",
  postedAt: "2026-12-07T09:00:00.000Z",
  reason: "client cash deposit",
  postings: [
    { account: "assets:cash", amountMinor: 100_000 },
    { account: "liabilities:client", amountMinor: -100_000 },
  ],
};

describe("OQ-19 quant ledger", () => {
  it("builds a balanced double-entry journal with debit and credit totals", () => {
    const entry = createJournalEntry(entryInput);
    expect(entry.debitTotalMinor).toBe(100_000);
    expect(entry.creditTotalMinor).toBe(100_000);
    expect(entry.reversal).toBe(false);
    expect(Object.isFrozen(entry.postings)).toBe(true);
  });

  it("refuses unbalanced, one-sided, zero, duplicate and malformed entries", () => {
    expect(() =>
      createJournalEntry({
        ...entryInput,
        postings: [
          { account: "assets:cash", amountMinor: 100_000 },
          { account: "liabilities:client", amountMinor: -99_999 },
        ],
      }),
    ).toThrow(/does not balance/);
    expect(() =>
      createJournalEntry({ ...entryInput, postings: [{ account: "assets:cash", amountMinor: 0 }] }),
    ).toThrow(/at least two postings/);
    expect(() =>
      createJournalEntry({
        ...entryInput,
        postings: [
          { account: "assets:cash", amountMinor: 0 },
          { account: "liabilities:client", amountMinor: 0 },
        ],
      }),
    ).toThrow(/may not be zero/);
    expect(() =>
      createJournalEntry({
        ...entryInput,
        postings: [
          { account: "assets:cash", amountMinor: 5 },
          { account: "assets:cash", amountMinor: -5 },
        ],
      }),
    ).toThrow(/Duplicate posting account/);
    expect(() => createJournalEntry({ ...entryInput, postedAt: "not-a-date" })).toThrow(/ISO-8601/);
  });

  it("corrects by reversal instead of editing, and the journal stays balanced", () => {
    const original = createJournalEntry(entryInput);
    const reversal = reverseJournalEntry({
      entry: original,
      entryId: "je-2026-12-07-002",
      postedAt: "2026-12-07T10:00:00.000Z",
      reason: "deposit returned",
    });
    expect(reversal.reversal).toBe(true);
    expect(reversal.reversesEntryId).toBe("je-2026-12-07-001");
    expect(reversal.postings.map((posting) => posting.amountMinor)).toEqual([-100_000, 100_000]);
    expect(original.postings[0].amountMinor).toBe(100_000);

    expect(assertBalancedJournal({ entries: [original, reversal] })).toEqual({
      balanced: true,
      entryId: null,
      entryTotalMinor: 0,
      entryCount: 2,
    });
    expect(() =>
      reverseJournalEntry({ entry: reversal, entryId: "je-3", postedAt: entryInput.postedAt }),
    ).toThrow(/cannot itself be reversed/);
  });

  it("detects a tampered journal entry", () => {
    const entry = createJournalEntry(entryInput);
    const tampered = { ...entry, postings: [{ account: "assets:cash", amountMinor: 100_000 }] };
    expect(assertBalancedJournal({ entries: [tampered] })).toEqual({
      balanced: false,
      entryId: "je-2026-12-07-001",
      entryTotalMinor: 100_000,
    });
  });
});
