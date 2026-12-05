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
const ADMIN_USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CONFIGURATION_PATH = "/v1/admin/configuration/variables";
const DEMO_DATA_PATH = "/v1/admin/demo-data";
const CHANGE_REQUESTS_PATH = "/v1/admin/change-requests";
const CHANGE_REQUEST_MUTATION_PATH = /^\/v1\/admin\/change-requests(?:\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:decision|cancel))?$/i;
const ADMIN_PATHS = new Set(["/v1/admin/dashboard", "/v1/admin/modules", CONFIGURATION_PATH, DEMO_DATA_PATH, CHANGE_REQUESTS_PATH]);
const CONFIG_CLASSIFICATIONS = new Set(["public", "internal", "confidential", "secret"]);
const ENVIRONMENTS = new Set(["development", "preview", "production"]);
const SYNC_STATES = new Set(["not-synced", "queued", "synced", "drifted", "failed"]);
const DEMO_DATA_STATES = new Set(["ready", "hidden", "disabled", "seeding", "resetting", "removing", "failed"]);
const ENABLED_DEMO_STATES = new Set(["ready", "hidden", "seeding", "resetting", "removing"]);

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

function auditUnavailable(response, requestId, headers) {
  sendJson(response, 503, {
    error: {
      code: "AUDIT_UNAVAILABLE",
      message: "Administrative audit recording is unavailable.",
    },
  }, requestId, headers);
}

async function recordAdminAttempt(auditWriter, principal, pathname, requestId, action, outcome, metadata = {}) {
  if (typeof auditWriter?.write !== "function") return false;
  const actorId = typeof principal?.adminUserId === "string" && ADMIN_USER_ID.test(principal.adminUserId)
    ? principal.adminUserId
    : null;
  try {
    await auditWriter.write({
      actorId,
      action,
      targetReference: pathname,
      outcome,
      requestId,
      metadata,
    });
    return true;
  } catch {
    return false;
  }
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
    || typeof module.id !== "string"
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

function projectEnvironmentVariable(item) {
  if (!item || typeof item !== "object"
    || typeof item.name !== "string" || !/^[A-Z][A-Z0-9_]{1,127}$/.test(item.name)
    || !CONFIG_CLASSIFICATIONS.has(item.classification)
    || typeof item.scope !== "string" || item.scope.length < 1 || item.scope.length > 200
    || !ENVIRONMENTS.has(item.environment)
    || typeof item.secretReference !== "string"
    || !/^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/.test(item.secretReference)
    || !Array.isArray(item.targets) || item.targets.length > 25
    || item.targets.some((target) => typeof target !== "string" || target.length < 1 || target.length > 200)
    || !SYNC_STATES.has(item.syncState)
    || (item.lastSyncedAt !== undefined
      && (typeof item.lastSyncedAt !== "string" || Number.isNaN(Date.parse(item.lastSyncedAt))))) {
    throw new Error("Invalid environment metadata record");
  }

  return {
    name: item.name,
    classification: item.classification,
    scope: item.scope,
    environment: item.environment,
    secretReference: item.secretReference,
    targets: item.targets,
    syncState: item.syncState,
    ...(item.lastSyncedAt ? { lastSyncedAt: item.lastSyncedAt } : {}),
  };
}

function projectDemoDataSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== "object"
    || typeof snapshot.enabled !== "boolean"
    || typeof snapshot.visible !== "boolean"
    || !Array.isArray(snapshot.datasets) || snapshot.datasets.length > 1_000) {
    throw new Error("Invalid demo-data snapshot");
  }

  const datasets = snapshot.datasets.map((dataset) => {
    if (!dataset || typeof dataset !== "object"
      || typeof dataset.id !== "string" || !ADMIN_USER_ID.test(dataset.id)
      || typeof dataset.scopeId !== "string" || dataset.scopeId.length < 1 || dataset.scopeId.length > 200
      || dataset.synthetic !== true
      || !DEMO_DATA_STATES.has(dataset.state)
      || (dataset.createdAt !== undefined
        && (typeof dataset.createdAt !== "string" || Number.isNaN(Date.parse(dataset.createdAt))))) {
      throw new Error("Invalid synthetic demo dataset");
    }
    return {
      id: dataset.id,
      scopeId: dataset.scopeId,
      synthetic: true,
      state: dataset.state,
      ...(dataset.createdAt ? { createdAt: dataset.createdAt } : {}),
    };
  });

  const enabled = datasets.some((dataset) => ENABLED_DEMO_STATES.has(dataset.state));
  const visible = datasets.some((dataset) => dataset.state === "ready");
  if (snapshot.enabled !== enabled || snapshot.visible !== visible) {
    throw new Error("Demo-data summary does not match its dataset records");
  }
  return { enabled, visible, datasets };
}

function projectChangeRequestSummary(item) {
  const states = new Set(["awaiting-approval", "approved", "rejected", "cancelled", "completed", "failed"]);
  if (!item || typeof item !== "object"
    || typeof item.id !== "string" || !ADMIN_USER_ID.test(item.id)
    || typeof item.requesterId !== "string" || !ADMIN_USER_ID.test(item.requesterId)
    || typeof item.operation !== "string" || !/^[a-z][a-z0-9._:-]{1,127}$/.test(item.operation)
    || typeof item.targetReference !== "string" || item.targetReference.length < 1 || item.targetReference.length > 500
    || typeof item.requestFingerprint !== "string" || !/^[a-f0-9]{64}$/.test(item.requestFingerprint)
    || typeof item.changeReason !== "string" || item.changeReason.length < 3 || item.changeReason.length > 500
    || !states.has(item.state)
    || typeof item.createdAt !== "string" || Number.isNaN(Date.parse(item.createdAt))
    || typeof item.updatedAt !== "string" || Number.isNaN(Date.parse(item.updatedAt))
    || !Number.isInteger(item.approvalCount) || item.approvalCount < 0 || item.approvalCount > 10_000
    || (item.latestDecision !== undefined && !["approved", "rejected"].includes(item.latestDecision))) {
    throw new Error("Invalid change-request summary");
  }

  return {
    id: item.id,
    requesterId: item.requesterId,
    operation: item.operation,
    targetReference: item.targetReference,
    requestFingerprint: item.requestFingerprint,
    changeReason: item.changeReason,
    state: item.state,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    approvalCount: item.approvalCount,
    ...(item.latestDecision ? { latestDecision: item.latestDecision } : {}),
  };
}

function validRegistry(records) {
  if (!Array.isArray(records) || records.length !== 24) return false;
  const ids = new Set(records.map((record) => record?.id));
  return ids.size === 24 && records.every((record) => typeof record?.id === "string" && MODULE_ID.test(record.id));
}

export function createAdminServer({
  authenticate,
  authorize,
  registry,
  configurationRegistry,
  demoDataRegistry,
  changeRequestService,
  auditWriter,
  readiness,
  allowedOrigins = [],
} = {}) {
  const origins = new Set(allowedOrigins);

  return createServer(async (request, response) => {
    const requestId = randomUUID();
    const origin = request.headers.origin;
    const corsHeaders = {};

    let pathname;
    let searchParams;
    try {
      const parsed = new URL(request.url ?? "/", "http://odei.internal");
      pathname = parsed.pathname;
      searchParams = parsed.searchParams;
    } catch {
      sendJson(response, 400, { error: { code: "BAD_REQUEST", message: "Request URL is invalid." } }, requestId);
      return;
    }

    if (origin) {
      if (!origins.has(origin)) {
        if (ADMIN_PATHS.has(pathname) || CHANGE_REQUEST_MUTATION_PATH.test(pathname)) {
          const recorded = await recordAdminAttempt(
            auditWriter, null, pathname, requestId,
            "admin.origin.denied", "denied", { reason: "origin_not_allowlisted" },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
        }
        sendJson(response, 403, { error: { code: "ORIGIN_NOT_ALLOWED", message: "Request origin is not allowed." } }, requestId);
        return;
      }
      corsHeaders["Access-Control-Allow-Origin"] = origin;
      corsHeaders["Access-Control-Allow-Credentials"] = "true";
      corsHeaders.Vary = "Origin";
    }

    if (request.method === "OPTIONS") {
      const requestedMethod = request.headers["access-control-request-method"];
      const requestedHeadersValue = request.headers["access-control-request-headers"];
      const requestedHeaders = typeof requestedHeadersValue === "string"
        ? requestedHeadersValue.split(",").map((header) => header.trim().toLowerCase()).filter(Boolean)
        : [];
      const allowedPreflightPaths = new Set(["/v1/health", "/v1/ready", ...ADMIN_PATHS]);

      if (!allowedPreflightPaths.has(pathname)) {
        sendJson(response, 404, { error: { code: "NOT_FOUND", message: "Resource not found." } }, requestId, corsHeaders);
        return;
      }
      if (requestedMethod !== "GET") {
        sendJson(response, 405, { error: { code: "CORS_METHOD_NOT_ALLOWED", message: "Only GET requests are allowed by this API." } }, requestId, corsHeaders);
        return;
      }
      if (requestedHeaders.some((header) => !["authorization", "accept"].includes(header))) {
        sendJson(response, 400, { error: { code: "CORS_HEADER_NOT_ALLOWED", message: "A requested browser header is not allowed." } }, requestId, corsHeaders);
        return;
      }

      response.writeHead(204, {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Request-Id": requestId,
        "Access-Control-Allow-Methods": "GET, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Accept",
        "Access-Control-Max-Age": "600",
        ...corsHeaders,
        Vary: "Origin, Access-Control-Request-Method, Access-Control-Request-Headers",
      });
      response.end();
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
          && typeof auditWriter?.write === "function"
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

    if (request.method === "POST" && CHANGE_REQUEST_MUTATION_PATH.test(pathname)) {
      if (typeof auditWriter?.write !== "function") {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      if (typeof authenticate !== "function" || typeof authorize !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter, null, pathname, requestId,
          "admin.authentication.unavailable", "failure", { reason: "adapter_not_configured" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "AUTHENTICATION_UNAVAILABLE", message: "Administrative authentication is not configured." } }, requestId, corsHeaders);
        return;
      }

      let principal;
      try {
        principal = await authenticate(request);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter, null, pathname, requestId,
          "admin.authentication.failed", "failure", { reason: "authentication_adapter_failed" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "AUTHENTICATION_UNAVAILABLE", message: "Administrative authentication is unavailable." } }, requestId, corsHeaders);
        return;
      }
      if (!principal) {
        const recorded = await recordAdminAttempt(
          auditWriter, null, pathname, requestId,
          "admin.change_request.mutation.denied", "denied", { reason: "unauthenticated" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 401, { error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, requestId, corsHeaders);
        return;
      }

      const requiredPermission = pathname === CHANGE_REQUESTS_PATH
        ? "admin:change_request:create"
        : pathname.endsWith("/decision")
          ? "admin:change_request:decide"
          : "admin:change_request:cancel";
      let permitted = false;
      try {
        permitted = await authorize(principal, requiredPermission);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.authorization.failed", "failure", { permission: requiredPermission },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "AUTHORIZATION_UNAVAILABLE", message: "Administrative authorization is unavailable." } }, requestId, corsHeaders);
        return;
      }
      if (permitted !== true) {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.change_request.mutation.denied", "denied", { permission: requiredPermission },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 403, { error: { code: "FORBIDDEN", message: "The required change-request permission is not granted." } }, requestId, corsHeaders);
        return;
      }

      const recorded = await recordAdminAttempt(
        auditWriter, principal, pathname, requestId,
        "admin.change_request.mutation.disabled", "failure",
        { permission: requiredPermission, reason: "session_bound_csrf_verifier_not_configured" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 503, {
        error: {
          code: "MUTATION_SECURITY_NOT_CONFIGURED",
          message: "Change-request mutations are disabled until session-bound CSRF verification is configured.",
        },
      }, requestId, corsHeaders);
      return;
    }

    if (request.method !== "GET" || !ADMIN_PATHS.has(pathname)) {
      sendJson(response, 404, { error: { code: "NOT_FOUND", message: "Resource not found." } }, requestId, corsHeaders);
      return;
    }

    if (typeof auditWriter?.write !== "function") {
      auditUnavailable(response, requestId, corsHeaders);
      return;
    }

    if (typeof authenticate !== "function" || typeof authorize !== "function") {
      const recorded = await recordAdminAttempt(
        auditWriter, null, pathname, requestId,
        "admin.authentication.unavailable", "failure", { reason: "adapter_not_configured" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 503, { error: { code: "AUTHENTICATION_UNAVAILABLE", message: "Administrative authentication is not configured." } }, requestId, corsHeaders);
      return;
    }

    let principal;
    try {
      principal = await authenticate(request);
    } catch {
      const recorded = await recordAdminAttempt(
        auditWriter, null, pathname, requestId,
        "admin.authentication.failed", "failure", { reason: "authentication_adapter_failed" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 503, { error: { code: "AUTHENTICATION_UNAVAILABLE", message: "Administrative authentication is unavailable." } }, requestId, corsHeaders);
      return;
    }
    if (!principal) {
      const recorded = await recordAdminAttempt(
        auditWriter, null, pathname, requestId,
        "admin.read.denied", "denied", { reason: "unauthenticated" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 401, { error: { code: "UNAUTHORIZED", message: "Authentication is required." } }, requestId, corsHeaders);
      return;
    }

    const requiredPermission = pathname === CONFIGURATION_PATH
      ? "admin:configuration:read"
      : pathname === DEMO_DATA_PATH ? "admin:demo-data:read"
        : pathname === CHANGE_REQUESTS_PATH ? "admin:change_request:read" : "admin:read";
    let permitted = false;
    try {
      permitted = await authorize(principal, requiredPermission);
    } catch {
      const recorded = await recordAdminAttempt(
        auditWriter, principal, pathname, requestId,
        "admin.authorization.failed", "failure", { permission: requiredPermission },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 503, { error: { code: "AUTHORIZATION_UNAVAILABLE", message: "Administrative authorization is unavailable." } }, requestId, corsHeaders);
      return;
    }
    if (permitted !== true) {
      const recorded = await recordAdminAttempt(
        auditWriter, principal, pathname, requestId,
        "admin.read.denied", "denied", { permission: requiredPermission },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 403, { error: { code: "FORBIDDEN", message: "Administrative read permission is required." } }, requestId, corsHeaders);
      return;
    }

    if (pathname === CONFIGURATION_PATH) {
      if (typeof configurationRegistry?.getVariables !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.configuration.unavailable", "failure", {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "CONFIGURATION_UNAVAILABLE", message: "Environment metadata is unavailable." } }, requestId, corsHeaders);
        return;
      }

      try {
        const variables = await configurationRegistry.getVariables();
        if (!Array.isArray(variables) || variables.length > 10_000) throw new Error("Invalid environment metadata collection");
        const items = variables.map(projectEnvironmentVariable);
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.configuration.read.succeeded", "success", { returnedCount: items.length },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, { items }, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.configuration.read.failed", "failure", {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "CONFIGURATION_UNAVAILABLE", message: "Environment metadata is unavailable." } }, requestId, corsHeaders);
      }
      return;
    }

    if (pathname === DEMO_DATA_PATH) {
      if (typeof demoDataRegistry?.getSnapshot !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.demo_data.unavailable", "failure", {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Synthetic demo-data metadata is unavailable." } }, requestId, corsHeaders);
        return;
      }

      try {
        const snapshot = projectDemoDataSnapshot(await demoDataRegistry.getSnapshot());
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.demo_data.read.succeeded", "success", { returnedCount: snapshot.datasets.length },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, snapshot, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.demo_data.read.failed", "failure", {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "DEMO_DATA_UNAVAILABLE", message: "Synthetic demo-data metadata is unavailable." } }, requestId, corsHeaders);
      }
      return;
    }

    if (pathname === CHANGE_REQUESTS_PATH) {
      if (typeof changeRequestService?.listRequests !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.change_request.list.unavailable", "failure", {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "CHANGE_REQUESTS_UNAVAILABLE", message: "Change-request queue is unavailable." } }, requestId, corsHeaders);
        return;
      }

      try {
        const state = searchParams.get("state") || undefined;
        const records = await changeRequestService.listRequests({ state, limit: 100 });
        if (!Array.isArray(records) || records.length > 100) throw new Error("Invalid change-request queue");
        const items = records.map(projectChangeRequestSummary);
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.change_request.list.succeeded", "success", { returnedCount: items.length },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, { items }, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.change_request.list.failed", "failure", {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 503, { error: { code: "CHANGE_REQUESTS_UNAVAILABLE", message: "Change-request queue is unavailable." } }, requestId, corsHeaders);
      }
      return;
    }

    if (!registry || typeof registry.getModules !== "function") {
      const recorded = await recordAdminAttempt(
        auditWriter, principal, pathname, requestId,
        "admin.registry.unavailable", "failure", {},
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 503, { error: { code: "REGISTRY_UNAVAILABLE", message: "Authoritative module registry is not configured." } }, requestId, corsHeaders);
      return;
    }

    try {
      const records = await registry.getModules();
      if (!validRegistry(records)) throw new Error("Invalid authoritative module registry");
      const modules = records.map(projectModule);

      if (pathname === "/v1/admin/dashboard") {
        const verifiedBuilt = modules.filter((module) => module.status === "Verified built").length;
        const snapshot = {
          totalModules: 24,
          verifiedBuilt,
          remaining: 24 - verifiedBuilt,
          completionPercent: Math.round((verifiedBuilt / 24) * 100),
          generatedAt: new Date().toISOString(),
          source: "authoritative-registry",
        };
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.read.succeeded", "success", { verifiedBuilt, totalModules: 24 },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, snapshot, requestId, corsHeaders);
        return;
      }

      const status = searchParams.get("status");
      const query = searchParams.get("q") ?? "";
      if ((status && !MODULE_STATUSES.has(status)) || query.length > 120) {
        const recorded = await recordAdminAttempt(
          auditWriter, principal, pathname, requestId,
          "admin.read.invalid_filter", "denied", { filterType: status ? "status" : "query" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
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
      const recorded = await recordAdminAttempt(
        auditWriter, principal, pathname, requestId,
        "admin.read.succeeded", "success", { returnedCount: items.length },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 200, { items, total: items.length }, requestId, corsHeaders);
    } catch {
      const recorded = await recordAdminAttempt(
        auditWriter, principal, pathname, requestId,
        "admin.registry.failed", "failure", {},
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 503, { error: { code: "REGISTRY_UNAVAILABLE", message: "Authoritative module data is unavailable." } }, requestId, corsHeaders);
    }
  });
}
