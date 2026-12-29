const WORKER_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/;

function readEnvString(env, key, fallback) {
  const value = env[key] ?? fallback;
  if (typeof value !== "string" || value.trim() === "" || value.length > 2_048 || value.includes("\0")) {
    throw new TypeError(`${key} is invalid.`);
  }
  return value.trim();
}

function readBoundedInteger(env, key, fallback, minimum, maximum) {
  const raw = env[key];
  if (raw === undefined || raw === "") return fallback;
  if (typeof raw !== "string" || !/^\d{1,8}$/.test(raw)) {
    throw new TypeError(`${key} must be an integer.`);
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new RangeError(`${key} must be between ${minimum} and ${maximum}.`);
  }
  return value;
}

/** Parse only non-secret worker identity, provider-module path and polling configuration. */
export function parseWebhookWorkerConfig(env = process.env) {
  if (!env || typeof env !== "object" || Array.isArray(env)) {
    throw new TypeError("Webhook worker environment must be an object.");
  }
  const workerId = readEnvString(env, "WEBHOOK_WORKER_ID", "odei-webhook-worker");
  if (!WORKER_ID.test(workerId)) throw new TypeError("WEBHOOK_WORKER_ID is invalid.");
  return Object.freeze({
    workerId,
    providerModule: readEnvString(env, "ODEI_WEBHOOK_PROVIDER_MODULE", ""),
    intervalMs: readBoundedInteger(env, "WEBHOOK_WORKER_INTERVAL_MS", 1_000, 100, 60_000),
  });
}
