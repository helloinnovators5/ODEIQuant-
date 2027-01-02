import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

const scriptPath = fileURLToPath(new URL("./api-responsiveness-smoke.mjs", import.meta.url));
const servers = new Set();

async function withServer(handler, run) {
  const server = createServer(handler);
  servers.add(server);
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  try {
    return await run(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    servers.delete(server);
  }
}

function moduleReportFor(path) {
  const id = path.split("/").at(-1);
  return {
    id,
    name: `Test ${id}`,
    implementation: {
      status: "implemented",
      engine: "server/modules/test.mjs",
      exports: ["run"],
      exportCount: 1,
    },
    integration: {
      mode: "self-contained",
      providerSeams: [],
      note: "Deterministic test contract.",
    },
    selfCheck: { status: "pass", observed: { ok: true }, detail: null },
  };
}

function responseFor(path) {
  if (path === "/v1/health") return { status: "ok" };
  if (path === "/v1/ready") return { status: "not_ready" };
  if (path === "/v1/module-reports") return { summary: {}, modules: [] };
  if (/^\/v1\/module-reports\/OQ-(?:0[1-9]|1[0-9]|2[0-4])$/.test(path)) {
    return moduleReportFor(path);
  }
  return { route: path };
}

function executeSmoke(url, overrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath], {
      env: {
        ...process.env,
        API_RESPONSIVENESS_URL: url,
        API_RESPONSIVENESS_REQUESTS: "3",
        API_RESPONSIVENESS_CONCURRENCY: "2",
        API_RESPONSIVENESS_TIMEOUT_MS: "1000",
        API_RESPONSIVENESS_WARMUP_REQUESTS: "0",
        ...overrides,
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.setEncoding("utf8").on("data", (chunk) => {
      stderr += chunk;
    });
    child.once("error", reject);
    child.once("close", (code) => resolve({ code, stdout, stderr }));
  });
}

afterEach(async () => {
  await Promise.all([...servers].map((server) => new Promise((resolve) => server.close(resolve))));
  servers.clear();
});

describe("API responsiveness smoke harness", () => {
  it("accepts integer settings and emits parseable JSON metrics with a newline", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify(responseFor(request.url)));
      },
      async (url) => {
        const result = await executeSmoke(url);
        expect(result.code).toBe(0);
        expect(result.stdout.endsWith("\n")).toBe(true);
        const report = JSON.parse(result.stdout);
        expect(report.passed).toBe(true);
        expect(report.readOnly).toBe(true);
        expect(report.results).toHaveLength(3);
        expect(report.results.map((entry) => entry.route)).toEqual([
          "/v1/health",
          "/v1/ready",
          "/v1/module-reports",
        ]);
        for (const entry of report.results) {
          expect(entry.requests).toBe(3);
          expect(entry.successfulResponses).toBe(3);
          expect(entry.failedRequests).toBe(0);
          expect(entry.latencyMs.p50).toBeTypeOf("number");
          expect(entry.latencyMs.p95).toBeTypeOf("number");
          expect(entry.latencyMs.p99).toBeTypeOf("number");
        }
      },
    );
  });

  it("measures an explicitly selected OQ module report route", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(200, {
          "content-type": "application/json",
        });
        response.end(JSON.stringify(responseFor(request.url)));
      },
      async (url) => {
        const result = await executeSmoke(url, {
          API_RESPONSIVENESS_ROUTES: "/v1/module-reports/OQ-24",
        });
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(report.configuration.routes).toContain("/v1/module-reports/OQ-24");
        expect(report.results.at(-1).route).toBe("/v1/module-reports/OQ-24");
        expect(report.results.at(-1).successfulResponses).toBe(3);
      },
    );
  });

  it("can exercise all 24 module-report routes with bounded warmup and failure metrics", async () => {
    const seen = new Set();
    await withServer(
      (request, response) => {
        seen.add(request.url);
        response.writeHead(200, { "content-type": "application/json" });
        response.end(JSON.stringify(responseFor(request.url)));
      },
      async (url) => {
        const result = await executeSmoke(url, {
          API_RESPONSIVENESS_INCLUDE_ALL_MODULES: "1",
          API_RESPONSIVENESS_WARMUP_REQUESTS: "2",
        });
        expect(result.code).toBe(0);
        const report = JSON.parse(result.stdout);
        expect(report.configuration.includeAllModules).toBe(true);
        expect(report.configuration.routes).toHaveLength(27);
        expect(report.configuration.routes).toContain("/v1/module-reports/OQ-01");
        expect(report.configuration.routes).toContain("/v1/module-reports/OQ-24");
        expect(seen.has("/v1/module-reports/OQ-01")).toBe(true);
        expect(seen.has("/v1/module-reports/OQ-24")).toBe(true);
        expect(report.results.every((entry) => entry.warmupRequests === 2)).toBe(true);
        expect(report.results.every((entry) => entry.warmupFailures === 0)).toBe(true);
        expect(report.results.every((entry) => entry.warmupStatusCounts[200] === 2)).toBe(true);
        expect(report.results.every((entry) => entry.failureRatePercent === 0)).toBe(true);
      },
    );
  });

  it("rejects invalid all-module and warmup settings before sending requests", async () => {
    await withServer(
      (_request, response) => response.end("unexpected"),
      async (url) => {
        const invalidFlag = await executeSmoke(url, {
          API_RESPONSIVENESS_INCLUDE_ALL_MODULES: "yes",
        });
        expect(invalidFlag.code).toBe(1);
        expect(invalidFlag.stderr).toContain("must be 0 or 1");
        const invalidWarmup = await executeSmoke(url, {
          API_RESPONSIVENESS_WARMUP_REQUESTS: "-1",
        });
        expect(invalidWarmup.code).toBe(1);
        expect(invalidWarmup.stderr).toContain("must be a non-negative integer");
      },
    );
  });

  it("rejects non-allowlisted routes before sending requests", async () => {
    await withServer(
      (_request, response) => response.end("unexpected"),
      async (url) => {
        const result = await executeSmoke(url, {
          API_RESPONSIVENESS_ROUTES: "https://example.com/",
        });
        expect(result.code).toBe(1);
        expect(result.stderr).toContain("API_RESPONSIVENESS_ROUTES may contain only unique");
      },
    );
  });

  it("rejects malformed integer settings before sending requests", async () => {
    await withServer(
      (_request, response) => response.end("unexpected"),
      async (url) => {
        const result = await executeSmoke(url, { API_RESPONSIVENESS_REQUESTS: "3x" });
        expect(result.code).toBe(1);
        expect(result.stderr).toContain("API_RESPONSIVENESS_REQUESTS must be a positive integer");
      },
    );
  });

  it("fails when the health endpoint returns a non-success status", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(request.url === "/v1/health" ? 503 : 200);
        response.end();
      },
      async (url) => {
        const result = await executeSmoke(url);
        expect(result.code).toBe(1);
        expect(JSON.parse(result.stdout).passed).toBe(false);
        expect(JSON.parse(result.stdout).results[0].failedRequests).toBe(3);
      },
    );
  });

  it("fails when an allowlisted module-report route fails even if health is healthy", async () => {
    await withServer(
      (request, response) => {
        const failed = request.url === "/v1/module-reports";
        response.writeHead(failed ? 503 : 200, { "content-type": "application/json" });
        response.end(JSON.stringify({ status: failed ? "unavailable" : "ok" }));
      },
      async (url) => {
        const result = await executeSmoke(url);
        expect(result.code).toBe(1);
        const report = JSON.parse(result.stdout);
        expect(report.failures.apiRouteFailed).toBe(true);
        expect(report.results.find((entry) => entry.route === "/v1/health").failedRequests).toBe(0);
        expect(report.results.find((entry) => entry.route === "/v1/module-reports").failedRequests).toBe(3);
      },
    );
  });

  it("keeps JSON readiness 503 optional, including during per-route warmup", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(request.url === "/v1/ready" ? 503 : 200, {
          "content-type": "application/json",
        });
        response.end(JSON.stringify(responseFor(request.url)));
      },
      async (url) => {
        const permissive = await executeSmoke(url, { API_RESPONSIVENESS_WARMUP_REQUESTS: "2" });
        expect(permissive.code).toBe(0);
        const permissiveReport = JSON.parse(permissive.stdout);
        const readiness = permissiveReport.results.find((entry) => entry.route === "/v1/ready");
        expect(readiness.warmupFailures).toBe(0);
        expect(readiness.warmupStatusCounts[503]).toBe(2);
        expect(readiness.failedRequests).toBe(0);
        const strict = await executeSmoke(url, {
          API_RESPONSIVENESS_REQUIRE_READY: "1",
          API_RESPONSIVENESS_WARMUP_REQUESTS: "2",
        });
        expect(strict.code).toBe(1);
        expect(JSON.parse(strict.stdout).passed).toBe(false);
      },
    );
  });

  it("rejects a successful HTML fallback instead of treating it as a healthy JSON API", async () => {
    await withServer(
      (_request, response) => {
        response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        response.end("<!doctype html><html><body>SPA fallback</body></html>");
      },
      async (url) => {
        const result = await executeSmoke(url);
        expect(result.code).toBe(1);
        const report = JSON.parse(result.stdout);
        expect(report.passed).toBe(false);
        expect(report.results[0].invalidResponseFailures).toBe(3);
        expect(report.results[0].failedRequests).toBe(3);
      },
    );
  });

  it("rejects successful JSON with an invalid health response contract", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(200, { "content-type": "application/json" });
        const body = request.url === "/v1/health" ? { status: "healthy" } : responseFor(request.url);
        response.end(JSON.stringify(body));
      },
      async (url) => {
        const result = await executeSmoke(url);
        expect(result.code).toBe(1);
        const report = JSON.parse(result.stdout);
        const health = report.results.find((entry) => entry.route === "/v1/health");
        expect(health.invalidResponseFailures).toBe(3);
        expect(report.failures.healthFailed).toBe(true);
      },
    );
  });

  it("rejects a module detail whose report identity does not match its route", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(200, { "content-type": "application/json" });
        const body =
          request.url === "/v1/module-reports/OQ-24"
            ? { ...moduleReportFor(request.url), id: "OQ-23" }
            : responseFor(request.url);
        response.end(JSON.stringify(body));
      },
      async (url) => {
        const result = await executeSmoke(url, {
          API_RESPONSIVENESS_ROUTES: "/v1/module-reports/OQ-24",
        });
        expect(result.code).toBe(1);
        const report = JSON.parse(result.stdout);
        const detail = report.results.find((entry) => entry.route === "/v1/module-reports/OQ-24");
        expect(detail.invalidResponseFailures).toBe(3);
        expect(report.failures.apiRouteFailed).toBe(true);
      },
    );
  });

  it("rejects a module detail with malformed self-check metadata", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(200, { "content-type": "application/json" });
        const body =
          request.url === "/v1/module-reports/OQ-24"
            ? { ...moduleReportFor(request.url), selfCheck: { status: "pass", observed: [], detail: null } }
            : responseFor(request.url);
        response.end(JSON.stringify(body));
      },
      async (url) => {
        const result = await executeSmoke(url, {
          API_RESPONSIVENESS_ROUTES: "/v1/module-reports/OQ-24",
        });
        expect(result.code).toBe(1);
        const report = JSON.parse(result.stdout);
        const detail = report.results.find((entry) => entry.route === "/v1/module-reports/OQ-24");
        expect(detail.invalidResponseFailures).toBe(3);
        expect(report.failures.apiRouteFailed).toBe(true);
      },
    );
  });

  it("rejects a module catalogue that omits its summary or module collection", async () => {
    await withServer(
      (request, response) => {
        response.writeHead(200, { "content-type": "application/json" });
        const body =
          request.url === "/v1/module-reports" ? { summary: {}, items: [] } : responseFor(request.url);
        response.end(JSON.stringify(body));
      },
      async (url) => {
        const result = await executeSmoke(url);
        expect(result.code).toBe(1);
        const report = JSON.parse(result.stdout);
        const catalogue = report.results.find((entry) => entry.route === "/v1/module-reports");
        expect(catalogue.invalidResponseFailures).toBe(3);
        expect(report.failures.apiRouteFailed).toBe(true);
      },
    );
  });
});
