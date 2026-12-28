import { createServerRuntime } from "../server/runtime.mjs";
import { validateNoticeLifecycleBatchResult } from "../server/modules/notice-board.mjs";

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
  process.env.NOTICE_BOARD_WORKER_INTERVAL_MS,
  15_000,
  300_000,
  "NOTICE_BOARD_WORKER_INTERVAL_MS",
);
const batchSize = readPositiveInteger(
  process.env.NOTICE_BOARD_WORKER_BATCH_SIZE,
  100,
  500,
  "NOTICE_BOARD_WORKER_BATCH_SIZE",
);
const runtime = createServerRuntime();
if (typeof runtime.processNoticeBoardLifecycleOnce !== "function") {
  await runtime.close();
  throw new Error("Notice Board lifecycle worker requires DATABASE_URL and PostgreSQL.");
}

let stopping = false;
let active = false;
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
  process.stdout.write(`Notice Board worker received ${signal}; shutting down.\n`);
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
    const rawResult = await runtime.processNoticeBoardLifecycleOnce({ limit: batchSize });
    const result = validateNoticeLifecycleBatchResult(rawResult, { limit: batchSize });
    if (result.processedCount > 0) {
      process.stdout.write(
        `Notice Board lifecycle batch: ${result.publishedCount} published, ${result.expiredCount} expired.\n`,
      );
    }
  } catch {
    process.stderr.write("Notice Board lifecycle batch failed; will retry on the next poll.\n");
    // A transient database failure is retried on the next polling interval.
  } finally {
    active = false;
  }
  if (!stopping) await waitForNextPoll();
}

await shutdownPromise;
