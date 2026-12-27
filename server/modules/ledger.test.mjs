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
    ).toThrow(/between 2 and 1000 postings/);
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

  it("rejects accessor-backed journal options and posting fields without invoking getters", () => {
    let getterCalled = false;
    const unsafeOptions = { ...entryInput };
    Object.defineProperty(unsafeOptions, "entryId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return entryInput.entryId;
      },
    });
    expect(() => createJournalEntry(unsafeOptions)).toThrow(/accessors/);

    const unsafePosting = { account: "assets:cash" };
    Object.defineProperty(unsafePosting, "amountMinor", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 100_000;
      },
    });
    expect(() =>
      createJournalEntry({
        ...entryInput,
        postings: [unsafePosting, { account: "liabilities:client", amountMinor: -100_000 }],
      }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects sparse or accessor-backed posting arrays and unsafe reversal records", () => {
    const sparse = [...entryInput.postings];
    delete sparse[1];
    expect(() => createJournalEntry({ ...entryInput, postings: sparse })).toThrow(/dense/);

    const original = createJournalEntry(entryInput);
    let getterCalled = false;
    const unsafeEntry = { ...original };
    Object.defineProperty(unsafeEntry, "reversal", {
      enumerable: true,
      get() {
        getterCalled = true;
        return false;
      },
    });
    expect(() =>
      reverseJournalEntry({
        entry: unsafeEntry,
        entryId: "je-2026-12-07-004",
        postedAt: "2026-12-07T12:00:00.000Z",
      }),
    ).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed journal reconciliation inputs", () => {
    const entry = createJournalEntry(entryInput);
    let getterCalled = false;
    const unsafeEntry = { ...entry };
    Object.defineProperty(unsafeEntry, "postings", {
      enumerable: true,
      get() {
        getterCalled = true;
        return entry.postings;
      },
    });
    expect(() => assertBalancedJournal({ entries: [unsafeEntry] })).toThrow(/accessors/);
    expect(() => calculateTrialBalance({ entries: [unsafeEntry] })).toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("uses exact integer aggregation and rejects unsafe debit or credit totals", () => {
    expect(() =>
      createJournalEntry({
        ...entryInput,
        postings: [
          { account: "assets:one", amountMinor: Number.MAX_SAFE_INTEGER },
          { account: "assets:two", amountMinor: 1 },
          { account: "liabilities:client", amountMinor: -Number.MAX_SAFE_INTEGER },
          { account: "liabilities:other", amountMinor: -1 },
        ],
      }),
    ).toThrow(/Debit total exceeds the safe integer range/);
  });

  it("requires canonical UTC timestamps and bounds posting count", () => {
    expect(() => createJournalEntry({ ...entryInput, postedAt: "2026-12-07T09:00:00Z" })).toThrow(
      /canonical UTC ISO-8601/,
    );
    expect(() =>
      createJournalEntry({
        ...entryInput,
        postings: Array.from({ length: 1_001 }, (_, index) => ({
          account: `account:${index}`,
          amountMinor: index % 2 === 0 ? 1 : -1,
        })),
      }),
    ).toThrow(/between 2 and 1000/);
  });
});

import { calculateTrialBalance } from "./ledger.mjs";

describe("OQ-19 ledger trial balance", () => {
  it("aggregates account balances and verifies total debits equal credits", () => {
    const first = createJournalEntry(entryInput);
    const second = createJournalEntry({
      entryId: "je-2026-12-07-003",
      postedAt: "2026-12-07T11:00:00.000Z",
      reason: "cash withdrawal",
      postings: [
        { account: "liabilities:client", amountMinor: 25_000 },
        { account: "assets:cash", amountMinor: -25_000 },
      ],
    });
    const result = calculateTrialBalance({ entries: [first, second] });
    expect(result.balanced).toBe(true);
    expect(result.debitTotalMinor).toBe(125_000);
    expect(result.creditTotalMinor).toBe(125_000);
    expect(result.accounts).toEqual([
      { account: "assets:cash", balanceMinor: 75_000 },
      { account: "liabilities:client", balanceMinor: -75_000 },
    ]);
  });

  it("fails closed on a tampered unbalanced entry or invalid posting", () => {
    expect(
      calculateTrialBalance({
        entries: [{ entryId: "tampered", postings: [{ account: "assets:cash", amountMinor: 10 }] }],
      }),
    ).toMatchObject({ balanced: false, reason: "journal_entry_unbalanced" });
    expect(() =>
      calculateTrialBalance({
        entries: [
          {
            postings: [
              { account: "bad account", amountMinor: 10 },
              { account: "liability:x", amountMinor: -10 },
            ],
          },
        ],
      }),
    ).toThrow(/valid account/);
  });
});
