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

  it("validates dependencies, batch bounds and clock output", async () => {
    expect(() => createAccountReservationExpiryWorker()).toThrow(/expireDue/);
    expect(() => createAccountReservationExpiryWorker({ expireDue: vi.fn(), limit: 501 })).toThrow(/limit/);
    const worker = createAccountReservationExpiryWorker({ expireDue: vi.fn(), clock: () => "not-a-date" });
    await expect(worker.runOnce()).rejects.toThrow(/valid Date/);
  });
});
