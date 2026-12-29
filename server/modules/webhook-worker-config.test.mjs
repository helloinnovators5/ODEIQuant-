import { describe, expect, it } from "vitest";
import { parseWebhookWorkerConfig } from "./webhook-worker-config.mjs";

describe("durable webhook worker configuration", () => {
  it("requires an explicit provider module and applies safe defaults", () => {
    expect(() => parseWebhookWorkerConfig({})).toThrow(/ODEI_WEBHOOK_PROVIDER_MODULE/);
    expect(
      parseWebhookWorkerConfig({ ODEI_WEBHOOK_PROVIDER_MODULE: "./providers/webhooks.mjs" }),
    ).toEqual({
      workerId: "odei-webhook-worker",
      providerModule: "./providers/webhooks.mjs",
      intervalMs: 1_000,
    });
  });

  it("bounds worker identity and polling interval", () => {
    expect(() =>
      parseWebhookWorkerConfig({
        ODEI_WEBHOOK_PROVIDER_MODULE: "./providers/webhooks.mjs",
        WEBHOOK_WORKER_ID: "bad worker id",
      }),
    ).toThrow(/WEBHOOK_WORKER_ID/);
    expect(() =>
      parseWebhookWorkerConfig({
        ODEI_WEBHOOK_PROVIDER_MODULE: "./providers/webhooks.mjs",
        WEBHOOK_WORKER_INTERVAL_MS: "99",
      }),
    ).toThrow(/between 100 and 60000/);
    expect(() =>
      parseWebhookWorkerConfig({
        ODEI_WEBHOOK_PROVIDER_MODULE: "./providers/webhooks.mjs",
        WEBHOOK_WORKER_INTERVAL_MS: "1.5",
      }),
    ).toThrow(/integer/);
  });
});
