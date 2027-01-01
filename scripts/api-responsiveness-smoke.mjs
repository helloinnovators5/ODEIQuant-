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
const requireReady = process.env.API_RESPONSIVENESS_REQUIRE_READY === "1";
const defaultRoutes = ["/v1/health", "/v1/ready", "/v1/module-reports"];
const allowedRoute = /^\\/v1\\/(?:health|ready|module-reports(?:\\/OQ-(?:0[1-9]|1[0-9]|2[0-4]))?)$/;
const configuredRoutes = process.env.API_RESPONSIVENESS_ROUTES;
const additionalRoutes = configuredRoutes
  ? configuredRoutes.split(",").map((route) => route.trim())
  : [];
if (
  additionalRoutes.some((route) => !allowedRoute.test(route)) ||
  new Set(additionalRoutes).size !== additionalRoutes.length
) {
  throw new Error(
    "API_RESPONSIVENESS_ROUTES may contain only unique, read-only /v1/health, /v1/ready, /v1/module-reports and /v1/module-reports/OQ-01..OQ-24 paths.",
  );
}
const routes = [...new Set([...defaultRoutes, ...additionalRoutes])];

async function measureRoute(path) {
  const latencies = [];
  const statusCounts = {};
  const errors = [];
  let next = 0;
  const startedAt = performance.now();

  async function runWorker() {
    while (true) {
      const index = next++;
      if (index >= requestCount) return;
      const started = performance.now();
      try {
        const response = await fetch(new URL(path, base), {
          method: "GET",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
          redirect: "error",
        });
        await response.body?.cancel();
        latencies.push(performance.now() - started);
        statusCounts[response.status] = (statusCounts[response.status] ?? 0) + 1;
        if (!response.ok) errors.push({ status: response.status });
      } catch (error) {
        errors.push({ error: error?.name === "TimeoutError" ? "timeout" : "network_error" });
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, requestCount) }, () => runWorker()));
  const elapsedMs = performance.now() - startedAt;
  const sorted = [...latencies].sort((a, b) => a - b);
  const successful = latencies.length - errors.filter((item) => item.status !== undefined).length;
  return {
    route: path,
    requests: requestCount,
    concurrency: Math.min(concurrency, requestCount),
    elapsedMs: Number(elapsedMs.toFixed(2)),
    throughputPerSecond: Number((requestCount / (elapsedMs / 1_000)).toFixed(2)),
    successfulResponses: successful,
    failedRequests: errors.length,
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
const healthFailed = health.failedRequests > 0;
const readinessFailed = requireReady && ready.failedRequests > 0;
const latencyFailed =
  maxP95Ms !== null &&
  results.some((result) => result.latencyMs.p95 === null || result.latencyMs.p95 > maxP95Ms);
const report = {
  schemaVersion: 1,
  baseOrigin: base.origin,
  generatedAt: new Date().toISOString(),
  readOnly: true,
  note: "This bounded read-only API smoke measures health, readiness and allowlisted module-report routes; it is not a representative authenticated workload or an SLO certification.",
  configuration: { requestCount, concurrency, timeoutMs, maxP95Ms, requireReady, routes },
  results,
  passed: !healthFailed && !readinessFailed && !latencyFailed,
};
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (!report.passed) process.exitCode = 1;
