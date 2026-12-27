import { MongoClient } from "mongodb";
import { createServerRuntime } from "../server/runtime.mjs";
import { createAccountReservationExpiryWorker } from "../server/modules/account-reservation-expiry-worker.mjs";

function readPositiveInteger(value, fallback, maximum, label) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${label} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(`${label} must be between 1 and ${maximum}.`);
  }
  return parsed;
}

const intervalMs = readPositiveInteger(
  process.env.ACCOUNT_RESERVATION_EXPIRY_INTERVAL_MS,
  15_000,
  300_000,
  "ACCOUNT_RESERVATION_EXPIRY_INTERVAL_MS",
);
const batchSize = readPositiveInteger(
  process.env.ACCOUNT_RESERVATION_EXPIRY_BATCH_SIZE,
  100,
  500,
  "ACCOUNT_RESERVATION_EXPIRY_BATCH_SIZE",
);
const runtime = createServerRuntime({ MongoClientClass: MongoClient });
if (typeof runtime.expireDueAccountReservations !== "function") {
  await runtime.close();
  throw new Error(
    "Account reservation expiry worker requires MONGODB_URI, MONGODB_DATABASE and replica-set transaction support.",
  );
}

const worker = createAccountReservationExpiryWorker({
  expireDue: runtime.expireDueAccountReservations,
  limit: batchSize,
});
let stopping = false;
let active = false;
let shutdownPromise;
let wakePoll;

function stop(signal) {
  if (stopping) return shutdownPromise;
  stopping = true;
  wakePoll?.();
  process.stdout.write(`Account reservation expiry worker received ${signal}; shutting down.\n`);
  shutdownPromise = (async () => {
    while (active) await new Promise((resolve) => setTimeout(resolve, 50));
    await runtime.close();
  })();
  return shutdownPromise;
}

process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));

while (!stopping) {
  active = true;
  try {
    const result = await worker.runOnce();
    if (result.processedCount > 0) {
      process.stdout.write(
        "Account reservation expiry batch: " +
          result.processedCount +
          " processed; " +
          (result.counts.expired ?? 0) +
          " expired; " +
          (result.counts.recovery_required ?? 0) +
          " require recovery.\n",
      );
    }
  } catch {
    process.stderr.write("Account reservation expiry batch failed; it will retry on the next poll.\n");
  } finally {
    active = false;
  }
  if (!stopping) {
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        wakePoll = undefined;
        resolve();
      }, intervalMs);
      wakePoll = () => {
        clearTimeout(timer);
        wakePoll = undefined;
        resolve();
      };
    });
  }
}

await shutdownPromise;
