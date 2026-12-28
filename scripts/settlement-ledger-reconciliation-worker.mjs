import { randomUUID } from "node:crypto";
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
const mongo = await runtime.mongoRuntime;
if (!mongo?.workerLeases) {
  await runtime.close();
  throw new Error("Settlement ledger reconciliation requires the MongoDB distributed worker-lease store.");
}

const worker = runtime.createSettlementLedgerReconciliationWorker({
  resolveAccounts: config.resolveAccounts,
  limit: config.batchSize,
});
const leaseStore = mongo.workerLeases;
const leaseOwnerId = randomUUID();
const leaseKey = `settlement-ledger:${config.tenantId}:${config.workspaceId}`;
const leaseMs = 120_000;
let activeLease;
let leaseTimer;
let renewalInFlight = Promise.resolve();
let stopping = false;
let active = false;
let shutdownPromise;
let wakePoll;

function scheduleLeaseRenewal() {
  clearTimeout(leaseTimer);
  if (!activeLease) return;
  leaseTimer = setTimeout(
    () => {
      renewalInFlight = (async () => {
        if (!activeLease) return;
        try {
          const result = await leaseStore.renew({ lease: activeLease, leaseMs });
          if (result.status !== "renewed") {
            process.stderr.write("Settlement ledger worker lease was lost; stopping this worker instance.\\n");
            void stop("LEASE_LOST");
            return;
          }
          activeLease = result.lease;
          scheduleLeaseRenewal();
        } catch {
          process.stderr.write(
            "Settlement ledger worker lease renewal failed; stopping this worker instance.\\n",
          );
          void stop("LEASE_RENEWAL_FAILED");
        }
      })();
    },
    Math.floor(leaseMs / 3),
  );
}

async function runWithDistributedLease() {
  const acquired = await leaseStore.acquire({
    leaseKey,
    ownerId: leaseOwnerId,
    leaseMs,
  });
  if (acquired.status !== "acquired") return null;
  activeLease = acquired.lease;
  if (stopping) {
    await leaseStore.release({ lease: activeLease }).catch(() => undefined);
    activeLease = undefined;
    return null;
  }
  scheduleLeaseRenewal();
  try {
    return await worker.runOnce({
      tenantId: config.tenantId,
      workspaceId: config.workspaceId,
    });
  } finally {
    clearTimeout(leaseTimer);
    await renewalInFlight;
    clearTimeout(leaseTimer);
    leaseTimer = undefined;
    const lease = activeLease;
    activeLease = undefined;
    if (lease) {
      const released = await leaseStore.release({ lease }).catch(() => ({ status: "lease_lost" }));
      if (released.status !== "released") {
        process.stderr.write("Settlement ledger worker lease could not be released by its current owner.\n");
      }
    }
  }
}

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
    const result = await runWithDistributedLease();
    if (result?.processedCount > 0) {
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
