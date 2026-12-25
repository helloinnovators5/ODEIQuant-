import { describe, expect, it, vi } from "vitest";
import { createWebhookIngress } from "./webhook-ingress.mjs";

function setup(overrides = {}) {
  const verifyRequest = vi.fn(async () => ({
    verified: true,
    eventId: "evt_123",
    payload: { amount: 10 },
  }));
  const replayGuard = {
    consume: vi.fn(async () => ({ accepted: true, reason: null })),
  };
  const dispatch = vi.fn(async () => undefined);
  const ingress = createWebhookIngress({
    providerId: "provider-a",
    verifyRequest,
    replayGuard,
    dispatch,
    ...overrides,
  });
  return {
    ingress,
    verifyRequest: overrides.verifyRequest ?? verifyRequest,
    replayGuard: overrides.replayGuard ?? replayGuard,
    dispatch: overrides.dispatch ?? dispatch,
  };
}

describe("OQ-22 provider-neutral webhook ingress", () => {
  it("verifies the exact raw body, consumes durable replay identity, then dispatches", async () => {
    const { ingress, verifyRequest, replayGuard, dispatch } = setup();
    const rawBody = Buffer.from('{"amount":10}');
    await expect(ingress.receive({ headers: { "x-signature": "signed" }, rawBody })).resolves.toEqual({
      accepted: true,
      status: 202,
      reason: null,
    });
    expect(verifyRequest).toHaveBeenCalledWith({ headers: { "x-signature": "signed" }, rawBody });
    expect(replayGuard.consume).toHaveBeenCalledWith({ providerId: "provider-a", eventId: "evt_123" });
    expect(dispatch).toHaveBeenCalledWith({
      providerId: "provider-a",
      eventId: "evt_123",
      payload: { amount: 10 },
    });
    expect(replayGuard.consume.mock.invocationCallOrder[0]).toBeLessThan(
      dispatch.mock.invocationCallOrder[0],
    );
  });

  it("rejects invalid signatures and never touches replay storage or dispatch", async () => {
    const { ingress, replayGuard, dispatch } = setup({
      verifyRequest: vi.fn(async () => ({ verified: false })),
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 401,
    });
    expect(replayGuard.consume).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("fails closed when durable replay protection is unavailable", async () => {
    const { ingress, dispatch } = setup({
      replayGuard: {
        consume: vi.fn(async () => {
          throw new Error("database unavailable");
        }),
      },
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 503,
      reason: "replay_protection_unavailable",
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("does not dispatch duplicate provider events", async () => {
    const { ingress, dispatch } = setup({
      replayGuard: { consume: vi.fn(async () => ({ accepted: false, reason: "duplicate_event" })) },
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 409,
      reason: "duplicate_event",
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("does not retry downstream dispatch after a dispatch failure", async () => {
    const { ingress, replayGuard, dispatch } = setup({
      dispatch: vi.fn(async () => {
        throw new Error("downstream unavailable");
      }),
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 503,
      reason: "dispatch_failed",
    });
    expect(replayGuard.consume).toHaveBeenCalledTimes(1);
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("validates dependencies and rejects malformed event identities", async () => {
    expect(() => createWebhookIngress()).toThrow(/providerId/);
    const { ingress, replayGuard, dispatch } = setup({
      verifyRequest: vi.fn(async () => ({ verified: true, eventId: "bad event", payload: {} })),
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 401,
    });
    expect(replayGuard.consume).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("rejects malformed requests before signature verification", async () => {
    const { ingress, verifyRequest, dispatch } = setup();
    await expect(ingress.receive({ headers: {}, rawBody: "" })).resolves.toMatchObject({
      accepted: false,
      status: 400,
    });
    expect(verifyRequest).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });
  it("persists verified events to the durable inbox before acknowledging", async () => {
    const enqueue = vi.fn(async () => ({ status: "queued" }));
    const { verifyRequest, dispatch } = setup();
    const ingress = createWebhookIngress({
      providerId: "provider-a",
      verifyRequest,
      inbox: { enqueue },
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toEqual({
      accepted: true,
      status: 202,
      reason: null,
    });
    expect(enqueue).toHaveBeenCalledWith({
      providerId: "provider-a",
      eventId: "evt_123",
      payload: { amount: 10 },
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("rejects inbox duplicates and payload identity conflicts", async () => {
    const duplicateIngress = createWebhookIngress({
      providerId: "provider-a",
      verifyRequest: async () => ({ verified: true, eventId: "evt_123", payload: {} }),
      inbox: { enqueue: async () => ({ status: "replay" }) },
    });
    await expect(duplicateIngress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 409,
      reason: "duplicate_event",
    });

    const conflictIngress = createWebhookIngress({
      providerId: "provider-a",
      verifyRequest: async () => ({ verified: true, eventId: "evt_123", payload: {} }),
      inbox: { enqueue: async () => ({ status: "conflict" }) },
    });
    await expect(conflictIngress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 409,
      reason: "event_payload_conflict",
    });
  });

  it("fails closed when durable inbox persistence fails", async () => {
    const ingress = createWebhookIngress({
      providerId: "provider-a",
      verifyRequest: async () => ({ verified: true, eventId: "evt_123", payload: {} }),
      inbox: {
        enqueue: async () => {
          throw new Error("private database detail");
        },
      },
    });
    await expect(ingress.receive({ headers: {}, rawBody: "{}" })).resolves.toMatchObject({
      accepted: false,
      status: 503,
      reason: "inbox_unavailable",
    });
  });
});
