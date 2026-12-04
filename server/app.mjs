import { createServer } from "node:http";
import { randomUUID } from "node:crypto";

const MODULE_STATUSES = new Set([
  "Not started",
  "In progress",
  "Blocked",
  "In review",
  "Verified built",
]);
const SERVICE_HEALTH = new Set(["unknown", "healthy", "degraded", "unhealthy"]);
const REQUIRED_EVIDENCE = new Set([
  "implementation_deployed",
  "unit_tests",
  "integration_tests",
  "security_review",
  "acceptance_signoff",
  "runtime_health",
]);
const VALID_EVIDENCE_OUTCOMES = new Set(["pass", "approved", "healthy"]);
const MODULE_ID = /^OQ-(0[1-9]|1[0-9]|2[0-4])$/;

function sendJson(response, status, body, requestId, extraHeaders = {}) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Request-Id": requestId,
    ...extraHeaders,
  });
  response.end(JSON.stringify(body));
}

function projectEvidence(evidence) {
  if (!Array.isArray(evidence)) return [];
  return evidence.map((item) => {
    if (!item || typeof item !== "object"
      || !REQUIRED_EVIDENCE.has(item.kind)
      || !VALID_EVIDENCE_OUTCOMES.has(item.outcome)
      || typeof item.reference !== "string"
      || item.reference.length < 1 || item.reference.length > 500
      || typeof item.recordedAt !== "string"
      || Number.isNaN(Date.parse(item.recordedAt))) {
      throw new Error("Invalid module evidence record");
    }
    return {
      kind: item.kind,
      reference: item.reference,
      recordedAt: item.recordedAt,
    };
  }).slice(0, 100);
}

function projectModule(module) {
  if (!module || typeof module !== "object"
    || !MODULE_ID.test(module.id)
    || typeof module.name !== "string"
    || !MODULE_STATUSES.has(module.status)) {
    throw new Error("Invalid authoritative module record");
  }

  const evidence = projectEvidence(module.evidence ?? []);
  if (module.status === "Verified built") {
    const evidencedKinds = new Set(evidence.map((item) => item.kind));
    if (REQUIRED_EVIDENCE.size !== evidencedKinds.size
      || [...REQUIRED_EVIDENCE].some((kind) => !evidencedKinds.has(kind))) {
      throw new Error("Verified module is missing required acceptance evidence");
    }
  }

  const result = {
    id: module.id,
    name: module.name.slice(0, 160),
    status: module.status,
  };
  if (typeof module.owner === "string") result.owner = module.owner.slice(0, 160);
  if (SERVICE_HEALTH.has(module.health)) result.health = module.health;
  if (evidence.length > 0) result.evidence = evidence;
  return result;
}

function validRegistry(records) {
  if (!Array.isArray(records) || records.length !== 24) return false;
  const ids = new Set(records.map((record) => record?.id));
  return ids.size === 24 && records.every((record) => MODULE_ID.test(record?.id ?? ""));
}

export function createAdminServer({
  authenticate,
  authorize,
  registry,
  readiness,
  allowedOrigins = [],
} = {}) {
  const origins = new Set(allowedOrigins);

  return createServer(async (request, response) => {
    const requestId = randomUUID();
    const origin = request.headers.origin;
    const corsHeaders = {};

    if (origin) {
      if (!origins.has(origin)) {
        sendJson(response, 403, { error: { code: "ORIGIN_NOT_ALLOWED", message: "Request origin is not allowed." } }, requestId);
        return;
      }
      corsHeaders["Access-Control-Allow-Origin"] = origin;
      corsHeaders["Access-Control-Allow-Credentials"] = "true";
      corsHeaders.Vary = "Origin";
    }

    let pathname;
    let searchParams;
    try {
      const parsed = new URL(request.url ?? "/", "http://odei.internal");
      pathname = parsed.pathname;
      searchParams = parsed.searchParams;
    } catch {
      sendJson(response, 400, { error: { code: "BAD_REQUEST", message: "Request URL is invalid." } }, requestId, corsHeaders);
      return;
    }

    if (request.method === "GET" && pathname === "/v1/health") {
      sendJson(response, 200, { status: "ok" }, requestId, corsHeaders);
      return;
    }

    if (request.method === "GET" && pathname === "/v1/ready") {
      let ready = false;
      try {
        ready = typeof authenticate === "function"
          && typeof authorize === "function"
          && typeof registry?.getModules === "function"
          && typeof readiness === "function"
          && await readiness() === true;
      } catch {
        ready = false;
      }
      sendJson(
        response,
        ready ? 200 : 503,
        { status: ready ? "ready" : "not_ready" },
        requestId,
        corsHeaders,
      );
      return;
    }

    if (request.method !== "GET"
      || !["/v1/admin/dashboard", "/v1/admin/modules"].includes(pathname)) {
      sendJson(response, 404, { error: { code: "NOT_FOUND", message: "Resource not found." } }, requestId, corsHeaders);
      return;
    }

    if (typeof authenticate !== "function" || typeof authorize !== "function") {
      sendJson(response, 503, { error: { code: "AUTHENTICATION_UNAVAILABLE", message: "Administrative authentication is not configured." } }, requestId, corsHeaders);
      return;
    }

    let principal;
    try {
      principal = await authenticate(request);
    } catch {
      sendJson(response, 503, { error: { code: "AUTHENTICATION_UNAVAILABLE", message: "Administrative authentication is unavailable." } }, requestId, corsHeaders);
      return;
    }
    if (!principal) {
      sendJson(response, 401, { error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, requestId, corsHeaders);
      return;
    }

    let permitted = false;
    try {
      permitted = await authorize(principal, "admin:read");
    } catch {
      sendJson(response, 503, { error: { code: "AUTHORIZATION_UNAVAILABLE", message: "Administrative authorization is unavailable." } }, requestId, corsHeaders);
      return;
    }
    if (permitted !== true) {
      sendJson(response, 403, { error: { code: "FORBIDDEN", message: "Administrative read permission is required." } }, requestId, corsHeaders);
      return;
    }

    if (!registry || typeof registry.getModules !== "function") {
      sendJson(response, 503, { error: { code: "REGISTRY_UNAVAILABLE", message: "Authoritative module registry is not configured." } }, requestId, corsHeaders);
      return;
    }

    try {
      const records = await registry.getModules();
      if (!validRegistry(records)) throw new Error("Invalid authoritative module registry");
      const modules = records.map(projectModule);

      if (pathname === "/v1/admin/dashboard") {
        const verifiedBuilt = modules.filter((module) => module.status === "Verified built").length;
        sendJson(response, 200, {
          totalModules: 24,
          verifiedBuilt,
          remaining: 24 - verifiedBuilt,
          completionPercent: Math.round((verifiedBuilt / 24) * 100),
          generatedAt: new Date().toISOString(),
          source: "authoritative-registry",
        }, requestId, corsHeaders);
        return;
      }

      const status = searchParams.get("status");
      const query = searchParams.get("q") ?? "";
      if ((status && !MODULE_STATUSES.has(status)) || query.length > 120) {
        sendJson(response, 400, { error: { code: "INVALID_FILTER", message: "Module filters are invalid." } }, requestId, corsHeaders);
        return;
      }
      const normalizedQuery = query.trim().toLocaleLowerCase();
      const items = modules.filter((module) => {
        const statusMatches = !status || module.status === status;
        const queryMatches = !normalizedQuery
          || `${module.id} ${module.name} ${module.owner ?? ""}`.toLocaleLowerCase().includes(normalizedQuery);
        return statusMatches && queryMatches;
      });
      sendJson(response, 200, { items, total: items.length }, requestId, corsHeaders);
    } catch {
      sendJson(response, 503, { error: { code: "REGISTRY_UNAVAILABLE", message: "Authoritative module data is unavailable." } }, requestId, corsHeaders);
    }
  });
}
