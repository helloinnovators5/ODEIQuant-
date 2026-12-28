import { createServerRuntime } from "../server/runtime.mjs";
import { createVercelEnvironmentVariableClient } from "../server/adapters/vercel-environment-client.mjs";
import { createVaultSecretResolver } from "../server/adapters/vault-secret-resolver.mjs";

function positiveInteger(value, fallback, maximum, label) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${label} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(`${label} must be between 1 and ${maximum}.`);
  }
  return parsed;
}

const env = process.env;
const intervalMs = positiveInteger(
  env.VERCEL_SYNC_WORKER_INTERVAL_MS,
  15_000,
  300_000,
  "VERCEL_SYNC_WORKER_INTERVAL_MS",
);
const batchSize = positiveInteger(
  env.VERCEL_SYNC_WORKER_BATCH_SIZE,
  10,
  100,
  "VERCEL_SYNC_WORKER_BATCH_SIZE",
);
const workerId = env.VERCEL_SYNC_WORKER_ID || "odei-vercel-sync-worker";
if (!env.VERCEL_ALLOWED_PROJECT_IDS?.trim()) {
  throw new Error("MAC Vercel sync worker requires VERCEL_ALLOWED_PROJECT_IDS.");
}
if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/.test(workerId)) {
  throw new Error("VERCEL_SYNC_WORKER_ID is invalid.");
}
const secretResolver = createVaultSecretResolver({
  address: env.VAULT_ADDR,
  token: env.VAULT_TOKEN,
  mount: env.VAULT_KV_MOUNT || "secret",
  field: env.VAULT_KV_FIELD || "value",
});
const vercelClient = createVercelEnvironmentVariableClient({
  token: env.VERCEL_ACCESS_TOKEN,
  teamId: env.VERCEL_TEAM_ID || undefined,
  slug: env.VERCEL_TEAM_SLUG || undefined,
});

let runtime;
const vercelSyncAudit = async (event) => {
  if (!runtime?.auditWriter) throw new Error("Vercel sync audit writer is unavailable.");
  return runtime.auditWriter.write(event);
};
runtime = createServerRuntime({
  vercelSecretResolver: secretResolver,
  vercelClient,
  vercelSyncAudit,
});

if (
  typeof runtime.processVercelEnvironmentSyncRequest !== "function" ||
  typeof runtime.listApprovedVercelEnvironmentSyncRequestIds !== "function"
) {
  await runtime.close();
  throw new Error("MAC Vercel sync worker requires PostgreSQL and an approved project allowlist.");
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
  process.stdout.write(`MAC Vercel sync worker received ${signal}; draining and shutting down.\n`);
  shutdownPromise = (async () => {
    await batchPromise;
    await runtime.close();
  })();
  return shutdownPromise;
}

process.once("SIGTERM", () => void stop("SIGTERM"));
process.once("SIGINT", () => void stop("SIGINT"));

async function processBatch() {
  const requestIds = await runtime.listApprovedVercelEnvironmentSyncRequestIds({ limit: batchSize });
  let completed = 0;
  let partial = 0;
  let failed = 0;
  let notClaimed = 0;
  for (const requestId of requestIds) {
    if (stopping) break;
    try {
      const result = await runtime.processVercelEnvironmentSyncRequest({ requestId, workerId });
      if (result.status === "completed") completed += 1;
      else if (result.status === "partial") partial += 1;
      else if (result.status === "failed") failed += 1;
      else notClaimed += 1;
    } catch {
      failed += 1;
      process.stderr.write(
        "MAC Vercel sync request failed safely; it will be reconsidered on a later poll.\n",
      );
    }
  }
  if (requestIds.length > 0) {
    process.stdout.write(
      `MAC Vercel sync batch: ${completed} completed, ${partial} partial, ${failed} failed, ${notClaimed} not claimed.\n`,
    );
  }
}

while (!stopping) {
  batchPromise = processBatch().catch(() => {
    process.stderr.write("MAC Vercel sync polling failed; retrying on the next interval.\n");
  });
  await batchPromise;
  if (!stopping) await waitForNextPoll();
}

await shutdownPromise;
