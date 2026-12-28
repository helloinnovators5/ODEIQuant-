import { createServerRuntime } from "../server/runtime.mjs";

function positiveInteger(value, fallback, maximum, label) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${label} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(`${label} must be between 1 and ${maximum}.`);
  }
  return parsed;
}

const intervalMs = positiveInteger(
  process.env.NOTICE_BOARD_WORKER_INTERVAL_MS,
  30_000,
  300_000,
  "NOTICE_BOARD_WORKER_INTERVAL_MS",
);
const batchSize = positiveInteger(
  process.env.NOTICE_BOARD_WORKER_BATCH_SIZE,
  100,
  500,
  "NOTICE_BOARD_WORKER_BATCH_SIZE",
);
const runtime = createServerRuntime();

if (typeof runtime.processNoticeBoardLifecycleOnce !== "function") {
  await runtime.close();
  throw new Error("Notice Board lifecycle worker requires a configured PostgreSQL runtime.");
}

let stopping = false;
let batchPromise = Promise.resolve();
let shutdownPromise;
let wakePoll;

function waitForNextPoll() {
  return new Promise((resolve) => {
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

function stop(signal) {
  if (stopping) return shutdownPromise;
  stopping = true;
  wakePoll?.();
  process.stdout.write(`Notice Board lifecycle worker received ${signal}; draining and shutting down.\n`);
  shutdownPromise = (async () => {
    await batchPromise;
    await runtime.close();
  })();
  return shutdownPromise;
}

process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));

async function processBatch() {
  const result = await runtime.processNoticeBoardLifecycleOnce({
    now: new Date(),
    limit: batchSize,
  });
  if (result.processedCount > 0) {
    process.stdout.write(
      `Notice Board lifecycle batch: ${result.processedCount} processed, ${result.publishedCount} published, ${result.expiredCount} expired.\n`,
    );
  }
}

while (!stopping) {
  batchPromise = processBatch().catch(() => {
    process.stderr.write("Notice Board lifecycle batch failed; retrying on the next interval.\n");
  });
  await batchPromise;
  if (!stopping) await waitForNextPoll();
}

await shutdownPromise;
