import { performance } from "node:perf_hooks";

function positiveInteger(value, fallback, maximum, label) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${label} must be a positive integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new Error(`${label} must be between 1 and ${maximum}.`);
  }
  return parsed;
}

function nonNegativeInteger(value, fallback, maximum, label) {
  if (value === undefined || value === "") return fallback;
  if (!/^\d+$/.test(value)) throw new Error(`${label} must be a non-negative integer.`);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > maximum) {
    throw new Error(`${label} must be between 0 and ${maximum}.`);
  }
  return parsed;
}

function percentile(sorted, fraction) {
  if (sorted.length === 0) return null;
  return Number(sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)].toFixed(2));
}

const rawBase = process.env.API_RESPONSIVENESS_URL;
if (!rawBase) {
  throw new Error("Set API_RESPONSIVENESS_URL to an explicit local or controlled preview base URL.");
}
const base = new URL(rawBase);
if (
  !["http:", "https:"].includes(base.protocol) ||
  base.username ||
  base.password ||
  base.search ||
  base.hash
) {
  throw new Error(
    "API_RESPONSIVENESS_URL must be an HTTP(S) origin/base path without credentials, query or fragment.",
  );
}
const requestCount = positiveInteger(
  process.env.API_RESPONSIVENESS_REQUESTS,
  60,
  5_000,
  "API_RESPONSIVENESS_REQUESTS",
);
const concurrency = positiveInteger(
  process.env.API_RESPONSIVENESS_CONCURRENCY,
  10,
  100,
  "API_RESPONSIVENESS_CONCURRENCY",
);
const timeoutMs = positiveInteger(
  process.env.API_RESPONSIVENESS_TIMEOUT_MS,
  5_000,
  60_000,
  "API_RESPONSIVENESS_TIMEOUT_MS",
);
const maxP95Ms =
  process.env.API_RESPONSIVENESS_MAX_P95_MS === undefined
    ? null
    : positiveInteger(process.env.API_RESPONSIVENESS_MAX_P95_MS, 0, 60_000, "API_RESPONSIVENESS_MAX_P95_MS");
const warmupRequestCount = nonNegativeInteger(
  process.env.API_RESPONSIVENESS_WARMUP_REQUESTS,
  5,
  1_000,
  "API_RESPONSIVENESS_WARMUP_REQUESTS",
);
const requireReady = process.env.API_RESPONSIVENESS_REQUIRE_READY === "1";
const includeAllModulesValue = process.env.API_RESPONSIVENESS_INCLUDE_ALL_MODULES;
if (includeAllModulesValue !== undefined && !["0", "1"].includes(includeAllModulesValue)) {
  throw new Error("API_RESPONSIVENESS_INCLUDE_ALL_MODULES must be 0 or 1.");
}
const includeAllModules = includeAllModulesValue === "1";
const defaultRoutes = ["/v1/health", "/v1/ready", "/v1/module-reports"];
const allModuleRoutes = Array.from(
  { length: 24 },
  (_value, index) => `/v1/module-reports/OQ-${String(index + 1).padStart(2, "0")}`,
);
const allowedRoute = /^\/v1\/(?:health|ready|module-reports(?:\/OQ-(?:0[1-9]|1[0-9]|2[0-4]))?)$/;
const configuredRoutes = process.env.API_RESPONSIVENESS_ROUTES;
const additionalRoutes = configuredRoutes ? configuredRoutes.split(",").map((route) => route.trim()) : [];
if (
  additionalRoutes.some((route) => !allowedRoute.test(route)) ||
  new Set(additionalRoutes).size !== additionalRoutes.length
) {
  throw new Error(
    "API_RESPONSIVENESS_ROUTES may contain only unique, read-only /v1/health, /v1/ready, /v1/module-reports and /v1/module-reports/OQ-01..OQ-24 paths.",
  );
}
const routes = [
  ...new Set([...defaultRoutes, ...(includeAllModules ? allModuleRoutes : []), ...additionalRoutes]),
];

function validResponseContract(path, payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  if (path === "/v1/health") return payload.status === "ok";
  if (path === "/v1/ready") {
    return (
      ["ready", "not_ready"].includes(payload.status) &&
      (payload.checks === undefined ||
        (payload.checks !== null && typeof payload.checks === "object" && !Array.isArray(payload.checks)))
    );
  }
  if (path === "/v1/module-reports") {
    return (
      payload.summary !== null &&
      typeof payload.summary === "object" &&
      !Array.isArray(payload.summary) &&
      Array.isArray(payload.modules)
    );
  }
  const moduleRoute = /^\\/v1\\/module-reports\\/(OQ-(?:0[1-9]|1[0-9]|2[0-4]))$/.exec(path);
  if (moduleRoute) {
    const implementation = payload.implementation;
    const integration = payload.integration;
    const selfCheck = payload.selfCheck;
    return (
      payload.id === moduleRoute[1] &&
      typeof payload.name === "string" &&
      payload.name.trim().length > 0 &&
      implementation !== null &&
      typeof implementation === "object" &&
      !Array.isArray(implementation) &&
      ["implemented", "not-implemented"].includes(implementation.status) &&
      typeof implementation.engine === "string" &&
      implementation.engine.trim().length > 0 &&
      Array.isArray(implementation.exports) &&
      implementation.exports.every((name) => typeof name === "string" && name.length > 0) &&
      Number.isSafeInteger(implementation.exportCount) &&
      implementation.exportCount === implementation.exports.length &&
      integration !== null &&
      typeof integration === "object" &&
      !Array.isArray(integration) &&
      ["self-contained", "adapter-interface"].includes(integration.mode) &&
      Array.isArray(integration.providerSeams) &&
      integration.providerSeams.every((seam) => typeof seam === "string" && seam.length > 0) &&
      typeof integration.note === "string" &&
      integration.note.trim().length > 0 &&
      selfCheck !== null &&
      typeof selfCheck === "object" &&
      !Array.isArray(selfCheck) &&
      ["pass", "fail", "missing"].includes(selfCheck.status) &&
      selfCheck.observed !== null &&
      typeof selfCheck.observed === "object" &&
      !Array.isArray(selfCheck.observed) &&
      (selfCheck.detail === null || typeof selfCheck.detail === "string")
    );
  }
  return false;
}

async function requestOnce(path) {
  const started = performance.now();
  try {
    const response = await fetch(new URL(path, base), {
      method: "GET",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: "error",
    });
    const contentType = response.headers.get("content-type") ?? "";
    const isJson = /^application\/(?:[a-z0-9.+-]*\+)?json(?:\s*;|$)/i.test(contentType);
    let validJson = false;
    if (isJson) {
      const body = await response.text();
      if (new TextEncoder().encode(body).byteLength <= 1_048_576) {
        try {
          const parsed = JSON.parse(body);
          validJson = validResponseContract(path, parsed);
        } catch {
          validJson = false;
        }
      }
    } else {
      await response.body?.cancel();
    }
    const optionalNotReady = path === "/v1/ready" && !requireReady && response.status === 503 && validJson;
    return {
      latencyMs: performance.now() - started,
      status: response.status,
      ok: (response.ok || optionalNotReady) && validJson,
      invalidResponse: !validJson,
    };
  } catch (error) {
    return {
      error: error?.name === "TimeoutError" ? "timeout" : "network_error",
      invalidResponse: false,
    };
  }
}

async function measureRoute(path) {
  const warmupStatusCounts = {};
  let warmupFailures = 0;
  for (let index = 0; index < warmupRequestCount; index += 1) {
    const result = await requestOnce(path);
    if (result.status !== undefined) {
      warmupStatusCounts[result.status] = (warmupStatusCounts[result.status] ?? 0) + 1;
    }
    if (!result.ok) warmupFailures += 1;
  }

  const latencies = [];
  const statusCounts = {};
  let httpFailures = 0;
  let networkFailures = 0;
  let timeoutFailures = 0;
  let invalidResponseFailures = 0;
  let next = 0;
  const startedAt = performance.now();

  async function runWorker() {
    while (true) {
      const index = next++;
      if (index >= requestCount) return;
      const result = await requestOnce(path);
      if (result.status !== undefined) {
        latencies.push(result.latencyMs);
        statusCounts[result.status] = (statusCounts[result.status] ?? 0) + 1;
        if (!result.ok) httpFailures += 1;
        if (result.invalidResponse) invalidResponseFailures += 1;
      } else {
        networkFailures += 1;
        if (result.error === "timeout") timeoutFailures += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, requestCount) }, () => runWorker()));
  const elapsedMs = performance.now() - startedAt;
  const sorted = [...latencies].sort((a, b) => a - b);
  const failedRequests = httpFailures + networkFailures;
  return {
    route: path,
    warmupRequests: warmupRequestCount,
    warmupFailures,
    warmupStatusCounts,
    requests: requestCount,
    concurrency: Math.min(concurrency, requestCount),
    elapsedMs: Number(elapsedMs.toFixed(2)),
    throughputPerSecond: Number((requestCount / (elapsedMs / 1_000)).toFixed(2)),
    successfulResponses: requestCount - failedRequests,
    failedRequests,
    httpFailures,
    networkFailures,
    timeoutFailures,
    invalidResponseFailures,
    failureRatePercent: Number(((failedRequests / requestCount) * 100).toFixed(2)),
    statusCounts,
    latencyMs: {
      p50: percentile(sorted, 0.5),
      p95: percentile(sorted, 0.95),
      p99: percentile(sorted, 0.99),
      max: sorted.length ? Number(sorted.at(-1).toFixed(2)) : null,
    },
  };
}

const results = [];
for (const route of routes) results.push(await measureRoute(route));
const health = results.find((result) => result.route === "/v1/health");
const ready = results.find((result) => result.route === "/v1/ready");
const healthFailed = health.failedRequests > 0 || health.warmupFailures > 0;
const readinessFailed = requireReady && (ready.failedRequests > 0 || ready.warmupFailures > 0);
const apiRouteFailed = results.some((result) => result.route !== "/v1/ready" && result.failedRequests > 0);
const warmupFailed = results.some((result) => result.warmupFailures > 0);
const latencyFailed =
  maxP95Ms !== null &&
  results.some((result) => result.latencyMs.p95 === null || result.latencyMs.p95 > maxP95Ms);
const report = {
  schemaVersion: 1,
  baseOrigin: base.origin,
  generatedAt: new Date().toISOString(),
  readOnly: true,
  note: "This bounded read-only API smoke measures health, readiness and allowlisted module-report routes after per-route warmup; it is not a representative authenticated workload or an SLO certification.",
  configuration: {
    requestCount,
    warmupRequestCount,
    concurrency,
    timeoutMs,
    maxP95Ms,
    requireReady,
    includeAllModules,
    routes,
  },
  results,
  failures: { healthFailed, readinessFailed, apiRouteFailed, warmupFailed, latencyFailed },
  passed: !healthFailed && !readinessFailed && !apiRouteFailed && !warmupFailed && !latencyFailed,
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
