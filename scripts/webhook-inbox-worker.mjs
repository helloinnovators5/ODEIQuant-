import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { MongoClient } from "mongodb";
import { createServerRuntime } from "../server/runtime.mjs";
import { parseWebhookWorkerConfig } from "../server/modules/webhook-worker-config.mjs";

const config = parseWebhookWorkerConfig();
const providerModuleUrl = pathToFileURL(resolve(process.cwd(), config.providerModule)).href;
const loaded = await import(providerModuleUrl);
const webhookProviders = loaded.webhookProviders ?? loaded.default;
if (!Array.isArray(webhookProviders) || webhookProviders.length === 0) {
  throw new TypeError(
    "The configured webhook provider module must export a non-empty webhookProviders array.",
  );
}

const runtime = createServerRuntime({ MongoClientClass: MongoClient, webhookProviders });
if (typeof runtime.processWebhookInboxOnce !== "function") {
  await runtime.close();
  throw new Error("Durable webhook processing requires MONGODB_URI and MONGODB_DATABASE.");
}

let stopping = false;
let active = false;
let shutdownPromise;
let wakePoll;

function waitForNextPoll() {
  return new Promise((resolveWait) => {
    const timer = setTimeout(() => {
      wakePoll = undefined;
      resolveWait();
    }, config.intervalMs);
    wakePoll = () => {
      clearTimeout(timer);
      wakePoll = undefined;
      resolveWait();
    };
  });
}

function stop(signal) {
  if (stopping) return shutdownPromise;
  stopping = true;
  wakePoll?.();
  process.stdout.write(`Durable webhook worker received ${signal}; stopping after the active delivery.\n`);
  shutdownPromise = (async () => {
    while (active) await new Promise((resolveWait) => setTimeout(resolveWait, 50));
    await runtime.close();
  })();
  return shutdownPromise;
}

process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));

try {
  while (!stopping) {
    active = true;
    let result;
    try {
      result = await runtime.processWebhookInboxOnce({
        workerId: config.workerId,
        leaseId: randomUUID(),
      });
      if (result.status === "delivered" || result.status === "dead_letter") {
        process.stdout.write(`Durable webhook worker outcome: ${result.status}.\n`);
      }
    } catch {
      process.stderr.write(
        "Durable webhook processing failed; the event remains subject to inbox retry and lease rules.\n",
      );
    } finally {
      active = false;
    }
    if (!stopping && (!result || result.status !== "delivered")) await waitForNextPoll();
  }
} finally {
  if (!shutdownPromise) shutdownPromise = runtime.close();
  await shutdownPromise;
}
