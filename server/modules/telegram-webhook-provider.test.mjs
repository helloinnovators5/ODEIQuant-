import { describe, expect, it, vi } from "vitest";
import { createTelegramWebhookProvider } from "./telegram-webhook-provider.mjs";
import { createWebhookIngress } from "./webhook-ingress.mjs";
import { createWebhookInboxWorker } from "./webhook-inbox-worker.mjs";

const SECRET = "a_valid_telegram_webhook_secret_123";

describe("Telegram webhook provider composition", () => {
  it("verifies and durably enqueues Telegram updates without dispatching in the HTTP request", async () => {
    const dispatch = vi.fn(async () => {});
    const provider = createTelegramWebhookProvider({ secretToken: SECRET, dispatch });
    const enqueue = vi.fn(async () => ({ status: "queued" }));
    const ingress = createWebhookIngress({
      providerId: provider.providerId,
      verifyRequest: provider.verifyRequest,
      inbox: { enqueue },
    });
    const rawBody = JSON.stringify({ update_id: 51, message: { text: "/help" } });
    await expect(
      ingress.receive({
        headers: { "x-telegram-bot-api-secret-token": SECRET },
        rawBody,
      }),
    ).resolves.toEqual({ accepted: true, status: 202, reason: null });
    expect(enqueue).toHaveBeenCalledWith({
      providerId: "telegram",
      eventId: "update:51",
      payload: { update_id: 51, message: { text: "/help" } },
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("dispatches a claimed Telegram update with its stable idempotency identity", async () => {
    const dispatch = vi.fn(async () => {});
    const provider = createTelegramWebhookProvider({ secretToken: SECRET, dispatch });
    const inbox = {
      leaseMs: 1_200,
      renewLease: vi.fn(async () => ({ status: "renewed" })),
      claim: vi.fn(async () => ({
        providerId: "telegram",
        eventId: "update:51",
        payload: { update_id: 51 },
      })),
      acknowledge: vi.fn(async () => ({ status: "delivered" })),
      retry: vi.fn(async () => ({ status: "pending" })),
    };
    const worker = createWebhookInboxWorker({ inbox, dispatchers: { telegram: provider.dispatch } });
    await expect(worker.processOnce({ workerId: "telegram-worker", leaseId: "lease-51" })).resolves.toEqual({
      status: "delivered",
    });
    expect(dispatch).toHaveBeenCalledWith({
      eventId: "update:51",
      payload: { update_id: 51 },
      idempotencyKey: "webhook:telegram:update:51",
    });
    expect(inbox.acknowledge).toHaveBeenCalledTimes(1);
  });

  it("rejects accessor-backed provider options without invoking getters", () => {
    let getterCalled = false;
    const unsafe = { dispatch: vi.fn() };
    Object.defineProperty(unsafe, "secretToken", {
      enumerable: true,
      get() {
        getterCalled = true;
        return SECRET;
      },
    });
    expect(() => createTelegramWebhookProvider(unsafe)).toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("rejects inherited and accessor-backed dispatch options without invoking getters", async () => {
    const provider = createTelegramWebhookProvider({ secretToken: SECRET, dispatch: vi.fn() });
    let getterCalled = false;
    const inherited = Object.assign(Object.create({ providerId: "telegram" }), {
      eventId: "update:51",
      payload: {},
      idempotencyKey: "webhook:telegram:update:51",
    });
    await expect(provider.dispatch(inherited)).rejects.toThrow(/plain data record/);

    const accessor = {
      providerId: "telegram",
      payload: {},
      idempotencyKey: "webhook:telegram:update:51",
    };
    Object.defineProperty(accessor, "eventId", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "update:51";
      },
    });
    await expect(provider.dispatch(accessor)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("fails closed on invalid token, missing dispatcher or forged worker identity", async () => {
    expect(() => createTelegramWebhookProvider({ secretToken: SECRET })).toThrow(/dispatcher/);
    expect(() => createTelegramWebhookProvider({ secretToken: "invalid token", dispatch: vi.fn() })).toThrow(
      /secret token/,
    );
    const provider = createTelegramWebhookProvider({ secretToken: SECRET, dispatch: vi.fn() });
    await expect(
      provider.dispatch({
        providerId: "telegram",
        eventId: "update:51",
        payload: {},
        idempotencyKey: "wrong",
      }),
    ).rejects.toThrow(/idempotency/);
  });
});
