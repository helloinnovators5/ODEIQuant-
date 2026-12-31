import { describe, expect, it, vi } from "vitest";
import { createSettlementLedgerReconciliationWorker } from "./settlement-ledger-reconciliation-worker.mjs";

const scope = {
  tenantId: "00000000-0000-4000-8000-000000000201",
  workspaceId: "00000000-0000-4000-8000-000000000202",
};
const settlementId = "00000000-0000-4000-8000-000000000204";
const resolveAccounts = vi.fn(async () => ({
  debitAccount: "ASSET.CLEARING.USD",
  creditAccount: "ASSET.CASH.USD",
}));

describe("settlement ledger reconciliation worker", () => {
  it("runs a bounded scoped reconciliation and reports only aggregate counts", async () => {
    const reconcile = vi.fn(async () => [
      { status: "posted", settlementId, entry: { privateLedgerDetails: true } },
      { status: "already_posted", settlementId, entry: { privateLedgerDetails: true } },
      { status: "not_found", settlementId },
      { status: "not_settled", settlementId, state: "confirmed" },
    ]);
    const worker = createSettlementLedgerReconciliationWorker(reconcile, {
      resolveAccounts,
      limit: 25,
    });
    await expect(worker.runOnce(scope)).resolves.toEqual({
      status: "completed",
      processedCount: 4,
      counts: { posted: 1, already_posted: 1, not_found: 1, not_settled: 1 },
    });
    expect(reconcile).toHaveBeenCalledWith({
      ...scope,
      resolveAccounts,
      limit: 25,
    });
  });

  it("prevents overlapping reconciliation batches in one process", async () => {
    let finish;
    const reconcile = vi.fn().mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve([{ status: "posted", settlementId, entry: {} }]);
        }),
    );
    const worker = createSettlementLedgerReconciliationWorker(reconcile, { resolveAccounts });
    const first = worker.runOnce(scope);
    await Promise.resolve();
    await expect(worker.runOnce(scope)).resolves.toEqual({
      status: "already_running",
      processedCount: 0,
    });
    expect(reconcile).toHaveBeenCalledTimes(1);
    finish();
    await expect(first).resolves.toMatchObject({ status: "completed", processedCount: 1 });
  });

  it("establishes the active guard before invoking a reentrant reconciliation callback", async () => {
    let worker;
    let nestedResult;
    const reconcile = vi.fn(async () => {
      nestedResult = await worker.runOnce(scope);
      return [{ status: "posted", settlementId, entry: {} }];
    });
    worker = createSettlementLedgerReconciliationWorker(reconcile, { resolveAccounts });

    await expect(worker.runOnce(scope)).resolves.toMatchObject({
      status: "completed",
      processedCount: 1,
    });
    expect(nestedResult).toEqual({ status: "already_running", processedCount: 0 });
    expect(reconcile).toHaveBeenCalledTimes(1);
  });

  it("clears the active guard after failure so a later poll can retry", async () => {
    const reconcile = vi.fn().mockRejectedValueOnce(new Error("ledger unavailable")).mockResolvedValue([]);
    const worker = createSettlementLedgerReconciliationWorker(reconcile, { resolveAccounts });
    await expect(worker.runOnce(scope)).rejects.toThrow("ledger unavailable");
    await expect(worker.runOnce(scope)).resolves.toEqual({
      status: "completed",
      processedCount: 0,
      counts: {},
    });
  });

  it("rejects malformed or unsafe scopes and options without invoking getters", async () => {
    let getterCalled = false;
    const unsafeScope = {};
    Object.defineProperty(unsafeScope, "tenantId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return scope.tenantId;
      },
    });
    const worker = createSettlementLedgerReconciliationWorker(vi.fn(), { resolveAccounts });
    await expect(worker.runOnce(unsafeScope)).rejects.toThrow(/accessor/);
    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "limit", {
      enumerable: true,
      get() {
        getterCalled = true;
        return 10;
      },
    });
    expect(() => createSettlementLedgerReconciliationWorker(vi.fn(), unsafeOptions)).toThrow(/accessor/);
    expect(getterCalled).toBe(false);
  });

  it("rejects unsupported, sparse, accessor-backed and oversized result batches", async () => {
    const malformed = [
      [{ status: "unknown", settlementId }],
      [{ status: "posted", settlementId }],
      [{ status: "not_found", settlementId, extra: true }],
      [{ status: "not_settled", settlementId, state: 42 }],
    ];
    for (const results of malformed) {
      const worker = createSettlementLedgerReconciliationWorker(vi.fn().mockResolvedValue(results), {
        resolveAccounts,
      });
      await expect(worker.runOnce(scope)).rejects.toThrow();
    }

    const sparse = [];
    sparse.length = 1;
    const sparseWorker = createSettlementLedgerReconciliationWorker(vi.fn().mockResolvedValue(sparse), {
      resolveAccounts,
    });
    await expect(sparseWorker.runOnce(scope)).rejects.toThrow(/dense|sparse/);

    const customPrototype = [{ status: "not_found", settlementId }];
    Object.setPrototypeOf(customPrototype, { marker: true });
    const customPrototypeWorker = createSettlementLedgerReconciliationWorker(
      vi.fn().mockResolvedValue(customPrototype),
      { resolveAccounts },
    );
    await expect(customPrototypeWorker.runOnce(scope)).rejects.toThrow(/invalid or oversized/);

    const extraProperty = [{ status: "not_found", settlementId }];
    extraProperty.extra = true;
    const extraPropertyWorker = createSettlementLedgerReconciliationWorker(
      vi.fn().mockResolvedValue(extraProperty),
      { resolveAccounts },
    );
    await expect(extraPropertyWorker.runOnce(scope)).rejects.toThrow(/dense and data-only/);

    const accessorResult = {};
    Object.defineProperty(accessorResult, "status", {
      enumerable: true,
      get() {
        throw new Error("must not execute");
      },
    });
    const accessorWorker = createSettlementLedgerReconciliationWorker(
      vi.fn().mockResolvedValue([accessorResult]),
      { resolveAccounts },
    );
    await expect(accessorWorker.runOnce(scope)).rejects.toThrow(/accessor/);

    const oversizedWorker = createSettlementLedgerReconciliationWorker(
      vi.fn().mockResolvedValue([
        { status: "not_found", settlementId },
        { status: "not_found", settlementId },
      ]),
      { resolveAccounts, limit: 1 },
    );
    await expect(oversizedWorker.runOnce(scope)).rejects.toThrow(/oversized batch/);
  });

  it("validates dependencies, limits and result identity", async () => {
    expect(() => createSettlementLedgerReconciliationWorker()).toThrow(/reconcile/);
    expect(() => createSettlementLedgerReconciliationWorker(vi.fn())).toThrow(/resolveAccounts/);
    expect(() =>
      createSettlementLedgerReconciliationWorker(vi.fn(), { resolveAccounts, limit: 501 }),
    ).toThrow(/limit/);
    const invalidIdentity = createSettlementLedgerReconciliationWorker(
      vi.fn().mockResolvedValue([{ status: "not_found", settlementId: "bad" }]),
      { resolveAccounts },
    );
    await expect(invalidIdentity.runOnce(scope)).rejects.toThrow(/UUID/);
  });
});
