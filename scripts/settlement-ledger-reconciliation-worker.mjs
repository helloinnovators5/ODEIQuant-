import { MongoClient } from "mongodb";
import { createServerRuntime } from "../server/runtime.mjs";
import { parseSettlementLedgerWorkerConfig } from "../server/modules/settlement-ledger-worker-config.mjs";

const config = parseSettlementLedgerWorkerConfig();
const runtime = createServerRuntime({ MongoClientClass: MongoClient });
if (typeof runtime.createSettlementLedgerReconciliationWorker !== "function") {
  await runtime.close();
  throw new Error(
    "Settlement ledger reconciliation requires MONGODB_URI, MONGODB_DATABASE and replica-set transaction support.",
  );
}

const worker = runtime.createSettlementLedgerReconciliationWorker({
  resolveAccounts: config.resolveAccounts,
  limit: config.batchSize,
});
let stopping = false;
let active = false;
let shutdownPromise;
let wakePoll;

function waitForNextPoll() {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      wakePoll = undefined;
      resolve();
    }, config.intervalMs);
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
  process.stdout.write(`Settlement ledger reconciliation worker received ${signal}; shutting down.\n`);
  shutdownPromise = (async () => {
    while (active) await new Promise((resolve) => setTimeout(resolve, 50));
    await worker.drain();
    await runtime.close();
  })();
  return shutdownPromise;
}

process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));

while (!stopping) {
  active = true;
  try {
    const result = await worker.runOnce({
      tenantId: config.tenantId,
      workspaceId: config.workspaceId,
    });
    if (result.processedCount > 0) {
      process.stdout.write(
        `Settlement ledger reconciliation batch: ${result.processedCount} processed; ${result.counts.posted ?? 0} posted; ${result.counts.already_posted ?? 0} already posted.\n`,
      );
    }
  } catch {
    process.stderr.write("Settlement ledger reconciliation batch failed; it will retry on the next poll.\n");
  } finally {
    active = false;
  }
  if (!stopping) await waitForNextPoll();
}

await shutdownPromise;
