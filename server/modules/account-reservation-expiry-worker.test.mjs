import { describe, expect, it, vi } from "vitest";
import { createAccountReservationExpiryWorker } from "./account-reservation-expiry-worker.mjs";

describe("paper account reservation expiry worker", () => {
  it("runs one bounded expiry batch and reports status counts without reservation data", async () => {
    const now = new Date("2026-12-27T12:00:00.000Z");
    const expireDue = vi.fn(async () => [
      { status: "expired", reservation: { reservationId: "secret-id" } },
      { status: "expired", reservation: { reservationId: "another-id" } },
      { status: "recovery_required", reservationId: "private-id" },
    ]);
    const worker = createAccountReservationExpiryWorker({ expireDue, limit: 25, clock: () => now });
    await expect(worker.runOnce()).resolves.toEqual({
      status: "completed",
      processedCount: 3,
      counts: { expired: 2, recovery_required: 1 },
    });
    expect(expireDue).toHaveBeenCalledWith({ now, limit: 25 });
  });

  it("prevents overlapping expiry batches in one process", async () => {
    let finish;
    const expireDue = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = () => resolve([{ status: "expired" }]);
          }),
      )
      .mockResolvedValue([{ status: "expired" }]);
    const worker = createAccountReservationExpiryWorker({ expireDue });
    const first = worker.runOnce();
    await Promise.resolve();
    await expect(worker.runOnce()).resolves.toEqual({ status: "already_running", processedCount: 0 });
    expect(expireDue).toHaveBeenCalledTimes(1);
    finish();
    await expect(first).resolves.toMatchObject({ status: "completed", processedCount: 1 });
    await expect(worker.runOnce()).resolves.toMatchObject({ status: "completed" });
    expect(expireDue).toHaveBeenCalledTimes(2);
  });

  it("clears its active guard after a failed batch so the next poll can retry", async () => {
    const expireDue = vi.fn().mockRejectedValueOnce(new Error("database unavailable")).mockResolvedValue([]);
    const worker = createAccountReservationExpiryWorker({ expireDue });
    await expect(worker.runOnce()).rejects.toThrow("database unavailable");
    await expect(worker.runOnce()).resolves.toEqual({ status: "completed", processedCount: 0, counts: {} });
  });

  it("counts a reservation that became not-due after the worker selected its expiry candidate", async () => {
    const worker = createAccountReservationExpiryWorker({
      expireDue: vi
        .fn()
        .mockResolvedValue([{ status: "not_due", reservation: { reservationId: "private" } }]),
    });
    await expect(worker.runOnce()).resolves.toEqual({
      status: "completed",
      processedCount: 1,
      counts: { not_due: 1 },
    });
  });

  it("rejects unknown expiry statuses and unsupported persisted result fields", async () => {
    const unknownWorker = createAccountReservationExpiryWorker({
      expireDue: vi.fn().mockResolvedValue([{ status: "completed" }]),
    });
    await expect(unknownWorker.runOnce()).rejects.toThrow(/unsupported result status/);

    const extendedWorker = createAccountReservationExpiryWorker({
      expireDue: vi.fn().mockResolvedValue([{ status: "expired", internalState: "unexpected" }]),
    });
    await expect(extendedWorker.runOnce()).rejects.toThrow(/unsupported or accessor-backed result/);
  });

  it("rejects sparse batches without silently undercounting results", async () => {
    const sparse = [];
    sparse.length = 1;
    const worker = createAccountReservationExpiryWorker({ expireDue: vi.fn().mockResolvedValue(sparse) });
    await expect(worker.runOnce()).rejects.toThrow(/sparse|accessor-backed/);
  });

  it("rejects accessor-backed batch entries without invoking getters", async () => {
    let invoked = false;
    const item = {};
    Object.defineProperty(item, "status", {
      enumerable: true,
      get() {
        invoked = true;
        return "expired";
      },
    });
    const worker = createAccountReservationExpiryWorker({
      expireDue: vi.fn().mockResolvedValue([item]),
    });
    await expect(worker.runOnce()).rejects.toThrow(/unsupported or accessor-backed result/);
    expect(invoked).toBe(false);
  });

  it("rejects custom properties and accessor-backed array indices", async () => {
    const custom = [{ status: "expired" }];
    custom.extra = "unexpected";
    const customWorker = createAccountReservationExpiryWorker({
      expireDue: vi.fn().mockResolvedValue(custom),
    });
    await expect(customWorker.runOnce()).rejects.toThrow(/batch shape/);

    const accessor = [];
    Object.defineProperty(accessor, "0", {
      enumerable: true,
      get() {
        throw new Error("must not execute");
      },
    });
    accessor.length = 1;
    const accessorWorker = createAccountReservationExpiryWorker({
      expireDue: vi.fn().mockResolvedValue(accessor),
    });
    await expect(accessorWorker.runOnce()).rejects.toThrow(/accessor-backed/);
  });

  it("validates clock Dates without invoking overridden instance getTime properties", async () => {
    let getterCalled = false;
    const now = new Date("2026-12-29T12:00:00.000Z");
    Object.defineProperty(now, "getTime", {
      configurable: true,
      get() {
        getterCalled = true;
        throw new Error("overridden Date getTime getter executed");
      },
    });
    const expireDue = vi.fn().mockResolvedValue([]);
    const worker = createAccountReservationExpiryWorker({ expireDue, clock: () => now });
    await expect(worker.runOnce()).resolves.toMatchObject({ status: "completed", processedCount: 0 });
    expect(expireDue).toHaveBeenCalledWith({ now, limit: 100 });
    expect(getterCalled).toBe(false);
  });

  it("validates dependencies, batch bounds and clock output", async () => {
    expect(() => createAccountReservationExpiryWorker()).toThrow(/expireDue/);
    expect(() => createAccountReservationExpiryWorker({ expireDue: vi.fn(), limit: 501 })).toThrow(/limit/);
    const worker = createAccountReservationExpiryWorker({ expireDue: vi.fn(), clock: () => "not-a-date" });
    await expect(worker.runOnce()).rejects.toThrow(/valid Date/);
  });
});
