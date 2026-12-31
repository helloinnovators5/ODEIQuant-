import { describe, expect, it, vi } from "vitest";
import {
  postSettledSettlementToLedger,
  reconcileSettledLedgerPostings,
} from "./settlement-ledger-posting.mjs";

const scope = {
  tenantId: "00000000-0000-4000-8000-000000000201",
  workspaceId: "00000000-0000-4000-8000-000000000202",
  accountId: "00000000-0000-4000-8000-000000000203",
  settlementId: "00000000-0000-4000-8000-000000000204",
};
const request = {
  ...scope,
  accounts: { debitAccount: "ASSET.CLEARING.USD", creditAccount: "ASSET.CASH.USD" },
};
const settled = {
  ...scope,
  currency: "USD",
  state: "settled",
  requestedBy: "requesting-operator",
  approvedBy: "independent-approver",
  confirmedAmountMinor: 12500,
  providerReference: "provider-confirmation-1",
  valueTimestamp: "2026-12-20T12:00:00.000Z",
  approvalReference: "approval-1",
  reconciliationReference: "reconciliation-1",
  reconciliation: { reconciled: true, differenceMinor: 0 },
};

function stores(settlement = settled, status = "created") {
  const entry = { entryId: "e".repeat(64) };
  return {
    settlementStore: {
      get: vi.fn(async () => settlement),
      markLedgerPosted: vi.fn(async () => ({ status: "marked" })),
      listSettledUnposted: vi.fn(async () => (settlement ? [settlement] : [])),
    },
    ledgerStore: { create: vi.fn(async () => ({ status, entry })) },
  };
}

describe("OQ-20 settlement to OQ-19 ledger posting", () => {
  it("posts a balanced, currency-qualified journal only for an approved reconciled settlement", async () => {
    const dependencies = stores();
    const result = await postSettledSettlementToLedger(request, dependencies);
    expect(result.status).toBe("posted");
    expect(dependencies.settlementStore.get).toHaveBeenCalledWith(scope);
    expect(dependencies.settlementStore.markLedgerPosted).toHaveBeenCalledWith({
      ...scope,
      entryId: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(dependencies.ledgerStore.create).toHaveBeenCalledWith({
      tenantId: scope.tenantId,
      workspaceId: scope.workspaceId,
      entry: expect.objectContaining({
        entryId: expect.stringMatching(/^[a-f0-9]{64}$/),
        postedAt: settled.valueTimestamp,
        debitTotalMinor: 12500,
        creditTotalMinor: 12500,
        postings: [
          { account: "ASSET.CLEARING.USD", amountMinor: 12500 },
          { account: "ASSET.CASH.USD", amountMinor: -12500 },
        ],
      }),
    });
  });

  it("does not post unsettled or missing settlements", async () => {
    const missing = stores(null);
    expect((await postSettledSettlementToLedger(request, missing)).status).toBe("not_found");
    const pending = stores({ ...settled, state: "confirmed" });
    expect((await postSettledSettlementToLedger(request, pending)).status).toBe("not_settled");
    expect(pending.ledgerStore.create).not.toHaveBeenCalled();
  });

  it("uses an account-scoped deterministic journal identity", async () => {
    const first = stores();
    await postSettledSettlementToLedger(request, first);
    const firstId = first.ledgerStore.create.mock.calls[0][0].entry.entryId;
    const secondAccountId = "00000000-0000-4000-8000-000000000299";
    const second = stores({ ...settled, accountId: secondAccountId });
    await postSettledSettlementToLedger(
      {
        ...request,
        accountId: secondAccountId,
      },
      second,
    );
    const secondId = second.ledgerStore.create.mock.calls[0][0].entry.entryId;
    expect(firstId).toMatch(/^[a-f0-9]{64}$/);
    expect(secondId).toMatch(/^[a-f0-9]{64}$/);
    expect(secondId).not.toBe(firstId);
  });

  it("uses stable identity and recognizes idempotent ledger retries", async () => {
    const dependencies = stores(settled, "replay");
    expect((await postSettledSettlementToLedger(request, dependencies)).status).toBe("already_posted");
    expect(dependencies.ledgerStore.create).toHaveBeenCalledTimes(1);
  });

  it("fails closed on unreconciled or same-actor settlement evidence", async () => {
    for (const invalid of [
      { ...settled, reconciliation: { reconciled: false } },
      { ...settled, approvedBy: settled.requestedBy },
      { ...settled, approvalReference: "" },
    ]) {
      await expect(postSettledSettlementToLedger(request, stores(invalid))).rejects.toThrow(/evidence/);
    }
  });

  it("requires explicit currency-qualified, distinct ledger accounts", async () => {
    await expect(
      postSettledSettlementToLedger(
        {
          ...request,
          accounts: { debitAccount: "ASSET.CLEARING.EUR", creditAccount: "ASSET.CASH.USD" },
        },
        stores(),
      ),
    ).rejects.toThrow(/denominated in USD/);
    await expect(
      postSettledSettlementToLedger(
        {
          ...request,
          accounts: { debitAccount: "ASSET.CASH.USD", creditAccount: "ASSET.CASH.USD" },
        },
        stores(),
      ),
    ).rejects.toThrow(/different/);
  });

  it("rejects accessor-backed nested reconciliation evidence without executing getters", async () => {
    let getterCalled = false;
    const reconciliation = {};
    Object.defineProperty(reconciliation, "reconciled", {
      enumerable: true,
      get() {
        getterCalled = true;
        return true;
      },
    });
    const unsafeSettlement = { ...settled, reconciliation };
    await expect(postSettledSettlementToLedger(request, stores(unsafeSettlement))).rejects.toThrow(
      /accessors/,
    );
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed dependencies and reconciliation options before reading them", async () => {
    const dependencies = stores();
    let getterCalled = false;
    const unsafeDependencies = {};
    Object.defineProperty(unsafeDependencies, "settlementStore", {
      enumerable: true,
      get() {
        getterCalled = true;
        return dependencies.settlementStore;
      },
    });
    await expect(postSettledSettlementToLedger(request, unsafeDependencies)).rejects.toThrow(/accessors/);

    const unsafeOptions = { ...scope, ...dependencies, resolveAccounts: async () => request.accounts };
    Object.defineProperty(unsafeOptions, "limit", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    await expect(reconcileSettledLedgerPostings(unsafeOptions)).rejects.toThrow(/accessors/);
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed requests without executing getters", async () => {
    let called = false;
    const unsafe = { ...request };
    Object.defineProperty(unsafe, "settlementId", {
      enumerable: true,
      get() {
        called = true;
        throw new Error("getter executed");
      },
    });
    await expect(postSettledSettlementToLedger(unsafe, stores())).rejects.toThrow(/accessors/);
    expect(called).toBe(false);
  });

  it("rejects a conflicting deterministic journal identity", async () => {
    await expect(postSettledSettlementToLedger(request, stores(settled, "conflict"))).rejects.toThrow(
      /conflicts/,
    );
  });

  it("requires durable settlement reconciliation marking after ledger persistence", async () => {
    const dependencies = stores();
    dependencies.settlementStore.markLedgerPosted.mockResolvedValue({ status: "retry" });
    await expect(postSettledSettlementToLedger(request, dependencies)).rejects.toThrow(/requires retry/);
    expect(dependencies.ledgerStore.create).toHaveBeenCalledTimes(1);
  });

  it("rejects oversized, malformed and duplicate settlement reconciliation batches before resolving mappings", async () => {
    const dependencies = stores();
    const resolveAccounts = vi.fn(async () => request.accounts);
    dependencies.settlementStore.listSettledUnposted.mockResolvedValueOnce(
      Array.from({ length: 2 }, () => settled),
    );
    await expect(
      reconcileSettledLedgerPostings({
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        ...dependencies,
        resolveAccounts,
        limit: 1,
      }),
    ).rejects.toThrow(/invalid or oversized batch/);
    expect(resolveAccounts).not.toHaveBeenCalled();

    dependencies.settlementStore.listSettledUnposted.mockResolvedValueOnce([settled, settled]);
    await expect(
      reconcileSettledLedgerPostings({
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        ...dependencies,
        resolveAccounts,
      }),
    ).rejects.toThrow(/duplicate settlement identity/);
    expect(resolveAccounts).not.toHaveBeenCalled();

    const customPrototypeBatch = [settled];
    let customMapCalled = false;
    Object.setPrototypeOf(customPrototypeBatch, {
      map() {
        customMapCalled = true;
        return [];
      },
    });
    dependencies.settlementStore.listSettledUnposted.mockResolvedValueOnce(customPrototypeBatch);
    await expect(
      reconcileSettledLedgerPostings({
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        ...dependencies,
        resolveAccounts,
      }),
    ).rejects.toThrow(/invalid or oversized batch/);
    expect(customMapCalled).toBe(false);
    expect(resolveAccounts).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed or cross-scope pending settlements before invoking account mapping", async () => {
    const dependencies = stores();
    const resolveAccounts = vi.fn(async () => request.accounts);
    const unsafe = { ...settled };
    Object.defineProperty(unsafe, "accountId", {
      enumerable: true,
      get() {
        throw new Error("pending settlement getter executed");
      },
    });
    dependencies.settlementStore.listSettledUnposted.mockResolvedValueOnce([unsafe]);
    await expect(
      reconcileSettledLedgerPostings({
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        ...dependencies,
        resolveAccounts,
      }),
    ).rejects.toThrow(/accessors/);
    expect(resolveAccounts).not.toHaveBeenCalled();

    dependencies.settlementStore.listSettledUnposted.mockResolvedValueOnce([
      { ...settled, workspaceId: "00000000-0000-4000-8000-000000000299" },
    ]);
    await expect(
      reconcileSettledLedgerPostings({
        tenantId: scope.tenantId,
        workspaceId: scope.workspaceId,
        ...dependencies,
        resolveAccounts,
      }),
    ).rejects.toThrow(/scope does not match/);
    expect(resolveAccounts).not.toHaveBeenCalled();
  });

  it("recovers settled records with an idempotent ledger retry", async () => {
    const dependencies = stores(settled, "replay");
    const results = await reconcileSettledLedgerPostings({
      tenantId: scope.tenantId,
      workspaceId: scope.workspaceId,
      ...dependencies,
      resolveAccounts: async () => request.accounts,
    });
    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("already_posted");
    expect(dependencies.settlementStore.listSettledUnposted).toHaveBeenCalledWith({
      tenantId: scope.tenantId,
      workspaceId: scope.workspaceId,
      limit: 100,
    });
    expect(dependencies.settlementStore.markLedgerPosted).toHaveBeenCalledTimes(1);
  });
});
