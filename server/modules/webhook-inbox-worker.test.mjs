import { describe, expect, it, vi } from "vitest";
import { createWebhookInboxWorker } from "./webhook-inbox-worker.mjs";

function setup() {
  const inbox = {
    leaseMs: 1_200,
    renewLease: vi.fn(async () => ({ status: "renewed" })),
    claim: vi.fn(async () => ({
      providerId: "provider-a",
      eventId: "evt-123",
      payload: { value: 7 },
    })),
    acknowledge: vi.fn(async () => ({ status: "delivered" })),
    retry: vi.fn(async () => ({ status: "pending" })),
  };
  const dispatch = vi.fn(async () => undefined);
  const worker = createWebhookInboxWorker({
    inbox,
    dispatchers: { "provider-a": dispatch },
  });
  return { inbox, dispatch, worker };
}

describe("OQ-22 durable webhook inbox worker", () => {
  it("dispatches a claimed event with a stable downstream idempotency key", async () => {
    const { inbox, dispatch, worker } = setup();
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).resolves.toEqual({
      status: "delivered",
    });
    expect(inbox.claim).toHaveBeenCalledWith({ workerId: "worker-a", leaseId: "lease-a" });
    expect(dispatch).toHaveBeenCalledWith({
      providerId: "provider-a",
      eventId: "evt-123",
      payload: { value: 7 },
      idempotencyKey: "webhook:provider-a:evt-123",
    });
    expect(inbox.acknowledge).toHaveBeenCalledWith({
      providerId: "provider-a",
      eventId: "evt-123",
      workerId: "worker-a",
      leaseId: "lease-a",
    });
  });

  it("renews the lease while a downstream dispatch remains in flight", async () => {
    vi.useFakeTimers();
    try {
      let finishDispatch;
      const { inbox } = setup();
      const dispatch = vi.fn(
        () =>
          new Promise((resolve) => {
            finishDispatch = resolve;
          }),
      );
      const worker = createWebhookInboxWorker({ inbox, dispatchers: { "provider-a": dispatch } });
      const processing = worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" });
      await vi.advanceTimersByTimeAsync(1_200);
      expect(inbox.renewLease).toHaveBeenCalledTimes(3);
      finishDispatch();
      await expect(processing).resolves.toEqual({ status: "delivered" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("uses a live clock for heartbeat renewals when claim time is injected", async () => {
    vi.useFakeTimers();
    try {
      let finishDispatch;
      const { inbox } = setup();
      const dispatch = vi.fn(
        () =>
          new Promise((resolve) => {
            finishDispatch = resolve;
          }),
      );
      const worker = createWebhookInboxWorker({ inbox, dispatchers: { "provider-a": dispatch } });
      const processing = worker.processOnce({ workerId: "worker-a", leaseId: "lease-a", nowMs: 1_000 });
      await vi.advanceTimersByTimeAsync(400);
      expect(inbox.claim).toHaveBeenCalledWith({ workerId: "worker-a", leaseId: "lease-a", nowMs: 1_000 });
      expect(inbox.renewLease).toHaveBeenCalledWith({
        providerId: "provider-a",
        eventId: "evt-123",
        workerId: "worker-a",
        leaseId: "lease-a",
      });
      finishDispatch();
      await expect(processing).resolves.toEqual({ status: "delivered" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops acknowledging when a heartbeat reports that the lease was lost", async () => {
    vi.useFakeTimers();
    try {
      let finishDispatch;
      const { inbox } = setup();
      inbox.renewLease.mockResolvedValue({ status: "lease_lost" });
      const dispatch = vi.fn(
        () =>
          new Promise((resolve) => {
            finishDispatch = resolve;
          }),
      );
      const worker = createWebhookInboxWorker({ inbox, dispatchers: { "provider-a": dispatch } });
      const processing = worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" });
      await vi.advanceTimersByTimeAsync(400);
      await expect(processing).resolves.toEqual({ status: "lease_lost" });
      expect(inbox.acknowledge).not.toHaveBeenCalled();
      finishDispatch();
    } finally {
      vi.useRealTimers();
    }
  });

  it("schedules a retry when downstream dispatch fails", async () => {
    const { inbox, worker } = setup();
    const dispatchers = {
      "provider-a": vi.fn(async () => {
        throw new Error("provider secret must not leak");
      }),
    };
    const failingWorker = createWebhookInboxWorker({ inbox, dispatchers });
    await expect(failingWorker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).resolves.toEqual({
      status: "retry_scheduled",
    });
    expect(inbox.retry).toHaveBeenCalledWith({
      providerId: "provider-a",
      eventId: "evt-123",
      workerId: "worker-a",
      leaseId: "lease-a",
      errorCode: "dispatch_failed",
    });
    expect(inbox.acknowledge).not.toHaveBeenCalled();
    expect(worker).toBeDefined();
  });

  it("dead-letters events for unconfigured providers", async () => {
    const { inbox } = setup();
    inbox.retry.mockResolvedValue({ status: "dead_letter" });
    const worker = createWebhookInboxWorker({ inbox, dispatchers: {} });
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).resolves.toEqual({
      status: "dead_letter",
    });
    expect(inbox.retry).toHaveBeenCalledWith({
      providerId: "provider-a",
      eventId: "evt-123",
      workerId: "worker-a",
      leaseId: "lease-a",
      errorCode: "unknown_provider",
    });
  });

  it("returns idle when no inbox event is claimable", async () => {
    const { inbox } = setup();
    inbox.claim.mockResolvedValue(null);
    const worker = createWebhookInboxWorker({ inbox, dispatchers: {} });
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).resolves.toEqual({
      status: "idle",
    });
    expect(inbox.acknowledge).not.toHaveBeenCalled();
  });

  it("does not report success if the lease is lost before acknowledgement", async () => {
    const { inbox, worker } = setup();
    inbox.acknowledge.mockResolvedValue({ status: "lease_lost" });
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).resolves.toEqual({
      status: "lease_lost",
    });
  });

  it("rejects accessor-backed dispatcher maps and worker options without invoking getters", () => {
    const { inbox } = setup();
    let getterCalled = false;
    const unsafeDispatchers = {};
    Object.defineProperty(unsafeDispatchers, "provider-a", {
      enumerable: true,
      get() {
        getterCalled = true;
        return vi.fn();
      },
    });
    expect(() => createWebhookInboxWorker({ inbox, dispatchers: unsafeDispatchers })).toThrow(
      /own data function/,
    );

    const unsafeOptions = {};
    Object.defineProperty(unsafeOptions, "inbox", {
      enumerable: true,
      get() {
        getterCalled = true;
        return inbox;
      },
    });
    expect(() => createWebhookInboxWorker(unsafeOptions)).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects nested accessor-backed payloads without invoking getters or dispatching", async () => {
    const { inbox, dispatch, worker } = setup();
    let getterCalled = false;
    const nested = {};
    Object.defineProperty(nested, "secret", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "must-not-run";
      },
    });
    inbox.claim.mockResolvedValue({
      providerId: "provider-a",
      eventId: "evt-123",
      payload: { nested },
    });
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /own data properties/,
    );
    expect(getterCalled).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
    expect(inbox.acknowledge).not.toHaveBeenCalled();
  });

  it("dispatches a bounded immutable JSON snapshot instead of the mutable claimed object", async () => {
    const { inbox, dispatch, worker } = setup();
    const claimedPayload = { nested: { value: 7 }, values: [1, 2] };
    inbox.claim.mockResolvedValue({
      providerId: "provider-a",
      eventId: "evt-123",
      payload: claimedPayload,
    });
    await worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" });
    const dispatched = dispatch.mock.calls[0][0].payload;
    expect(dispatched).toEqual({ nested: { value: 7 }, values: [1, 2] });
    expect(Object.isFrozen(dispatched)).toBe(true);
    expect(Object.isFrozen(dispatched.nested)).toBe(true);
    expect(Object.isFrozen(dispatched.values)).toBe(true);
    expect(dispatched).not.toBe(claimedPayload);
    expect(() => {
      dispatched.nested.value = 99;
    }).toThrow();
    expect(claimedPayload.nested.value).toBe(7);
  });

  it("rejects sparse, custom-prototype, circular and oversized claimed payloads", async () => {
    const { inbox, dispatch, worker } = setup();
    const sparse = [];
    sparse.length = 1;
    const invalidPayloads = [
      { values: sparse },
      Object.assign(Object.create({ inherited: true }), { value: 1 }),
      (() => {
        const circular = {};
        circular.self = circular;
        return circular;
      })(),
      { value: "x".repeat(256 * 1024) },
    ];
    for (const payload of invalidPayloads) {
      inbox.claim.mockResolvedValue({ providerId: "provider-a", eventId: "evt-123", payload });
      await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow();
    }
    expect(dispatch).not.toHaveBeenCalled();
    expect(inbox.acknowledge).not.toHaveBeenCalled();
  });

  it("rejects accessor-backed claim identity without invoking getters or dispatching", async () => {
    const { inbox, dispatch, worker } = setup();
    let getterCalled = false;
    const claim = { eventId: "evt-123", payload: { value: 7 } };
    Object.defineProperty(claim, "providerId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "provider-a";
      },
    });
    inbox.claim.mockResolvedValue(claim);
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /own data property/,
    );
    expect(getterCalled).toBe(false);
    expect(dispatch).not.toHaveBeenCalled();
    expect(inbox.acknowledge).not.toHaveBeenCalled();
  });

  it("fails closed on malformed durable acknowledgement and retry results", async () => {
    const { inbox, worker } = setup();
    let getterCalled = false;
    const unsafeAck = {};
    Object.defineProperty(unsafeAck, "status", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "delivered";
      },
    });
    inbox.acknowledge.mockResolvedValue(unsafeAck);
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /own data properties/,
    );
    expect(getterCalled).toBe(false);

    inbox.acknowledge.mockResolvedValue({ status: "accepted" });
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /unsupported status/,
    );

    inbox.acknowledge.mockResolvedValue({ status: "delivered", extra: true });
    await expect(worker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /own data properties/,
    );

    const failingDispatchers = {
      "provider-a": vi.fn(async () => {
        throw new Error("temporary downstream failure");
      }),
    };
    const failingWorker = createWebhookInboxWorker({ inbox, dispatchers: failingDispatchers });
    inbox.retry.mockResolvedValue({ status: "retrying" });
    await expect(failingWorker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /unsupported status/,
    );
    inbox.retry.mockResolvedValue({ status: "pending", availableAt: "tomorrow" });
    await expect(failingWorker.processOnce({ workerId: "worker-a", leaseId: "lease-a" })).rejects.toThrow(
      /invalid availableAt/,
    );
  });

  it("rejects inherited dispatcher maps and invalid run timestamps", async () => {
    const { inbox } = setup();
    const inherited = Object.create({ "provider-a": vi.fn() });
    expect(() => createWebhookInboxWorker({ inbox, dispatchers: inherited })).toThrow(/dispatcher map/);
    const { worker } = setup();
    await expect(
      worker.processOnce({ workerId: "worker-a", leaseId: "lease-a", nowMs: Number.NaN }),
    ).rejects.toThrow(/nowMs/);
  });

  it("validates worker identity and dispatcher dependencies", async () => {
    const { inbox, worker } = setup();
    await expect(worker.processOnce({ workerId: "bad worker", leaseId: "lease-a" })).rejects.toThrow(
      /workerId/,
    );
    expect(() => createWebhookInboxWorker({ inbox, dispatchers: { "Bad Provider": vi.fn() } })).toThrow(
      /provider dispatcher/,
    );
  });
});
