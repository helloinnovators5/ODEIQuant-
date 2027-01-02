import { createServer } from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { getModuleReport, listModuleReports, summarizeModuleReports } from "./modules/reports.mjs";
import { runWorkbench } from "./workbench.mjs";
import { requireCoreRequestContext } from "./modules/core-context.mjs";
import { checkApiVersion } from "./modules/developer-platform.mjs";

const MODULE_STATUSES = new Set(["Not started", "In progress", "Blocked", "In review", "Verified built"]);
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
/** Read-only, unauthenticated capability catalogue: catalog metadata plus a deterministic engine self-check. */
const JOINED_MODULES_PATH = "/v1/module-reports";
/**
 * Stateless calculation surface for the modules that need no provider. It is a
 * read: nothing is persisted and the result is a pure function of the query.
 */
const WORKBENCH_PATH = "/v1/workbench";
const DEVELOPER_WORKBENCH_PATH = "/v1/developer/workbench";
const ADMIN_USER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PERMISSIONS_PATH = "/v1/admin/permissions";
const CONFIGURATION_PATH = "/v1/admin/configuration/variables";
const CONFIGURATION_SYNC_PATH = "/v1/admin/configuration/sync-requests";
const CONFIGURATION_VARIABLE_REQUESTS_PATH = "/v1/admin/configuration/variable-requests";
const DEMO_DATA_PATH = "/v1/admin/demo-data";
const DEMO_DATA_OPERATIONS_PATH = "/v1/admin/demo-data/operations";
const CHANGE_REQUESTS_PATH = "/v1/admin/change-requests";
const NOTICE_BOARD_PATH = "/v1/admin/notices";
const NOTICE_BOARD_DRAFTS_PATH = "/v1/admin/notices/drafts";
const NOTICE_NOTIFICATIONS_PATH = "/v1/admin/notice-notifications";
const NOTICE_NOTIFICATION_MUTATION_PATH =
  /^\/v1\/admin\/notice-notifications\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/read$/i;
const NOTICE_BOARD_MUTATION_PATH =
  /^\/v1\/admin\/notices(?:\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(publish|archive|acknowledgement))?$/i;
const NOTICE_BOARD_ACK_SUMMARY_PATH =
  /^\/v1\/admin\/notices\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/acknowledgements$/i;
const DEVELOPER_API_KEYS_PATH = "/v1/admin/developer-api-keys";
const WOOCOMMERCE_STORES_PATH = "/v1/admin/woocommerce/stores";
const WOOCOMMERCE_STORE_MUTATION_PATH =
  /^\/v1\/admin\/woocommerce\/stores\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/status$/i;
const DEVELOPER_API_KEYS_MUTATION_PATH =
  /^\/v1\/admin\/developer-api-keys\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/(rotate|revoke)$/i;
const CHANGE_REQUEST_MUTATION_PATH =
  /^\/v1\/admin\/change-requests(?:\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/(?:decision|cancel))?$/i;
const OIDC_START_PATH = "/v1/auth/oidc/start";
const OIDC_CALLBACK_PATH = "/v1/auth/oidc/callback";
const LOGOUT_PATH = "/v1/auth/logout";
const WORKSPACE_SELECTION_PATH = "/v1/auth/workspace-selection";
const WORKSPACES_PATH = "/v1/auth/workspaces";
const WORKSPACE_INVITATIONS_PATH = "/v1/auth/workspace-invitations";
const WORKSPACE_INVITATION_MUTATION_PATH =
  /^\/v1\/auth\/workspace-invitations\/([0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
const SESSION_PATH = "/v1/auth/session";
const POST_AUTH_PATHS = new Set([LOGOUT_PATH, WORKSPACE_SELECTION_PATH]);
const POST_ADMIN_PATHS = new Set([
  DEMO_DATA_OPERATIONS_PATH,
  CONFIGURATION_SYNC_PATH,
  CONFIGURATION_VARIABLE_REQUESTS_PATH,
]);
const AUTH_PATHS = new Set([
  OIDC_START_PATH,
  OIDC_CALLBACK_PATH,
  WORKSPACES_PATH,
  WORKSPACE_INVITATIONS_PATH,
  SESSION_PATH,
  ...POST_AUTH_PATHS,
]);
const OIDC_STATE_COOKIE = "__Host-odei_oidc_state";
const ADMIN_CSRF_COOKIE = "__Host-odei_admin_csrf";
const ADMIN_SESSION_COOKIE = "__Host-odei_admin_session";
const ADMIN_PATHS = new Set([
  "/v1/admin/dashboard",
  "/v1/admin/modules",
  PERMISSIONS_PATH,
  CONFIGURATION_PATH,
  CONFIGURATION_SYNC_PATH,
  CONFIGURATION_VARIABLE_REQUESTS_PATH,
  DEMO_DATA_PATH,
  DEMO_DATA_OPERATIONS_PATH,
  CHANGE_REQUESTS_PATH,
  NOTICE_NOTIFICATIONS_PATH,
  NOTICE_BOARD_DRAFTS_PATH,
  DEVELOPER_API_KEYS_PATH,
  WOOCOMMERCE_STORES_PATH,
]);
const CONFIG_CLASSIFICATIONS = new Set(["public", "internal", "confidential", "secret"]);
const ENVIRONMENTS = new Set(["development", "preview", "production"]);
const SYNC_STATES = new Set(["not-synced", "queued", "synced", "drifted", "failed"]);
const DEMO_DATA_STATES = new Set([
  "ready",
  "hidden",
  "disabled",
  "seeding",
  "resetting",
  "removing",
  "failed",
]);
const ENABLED_DEMO_STATES = new Set(["ready", "hidden", "seeding", "resetting", "removing"]);
/** Mirrors the `state` enum published for GET /v1/admin/change-requests. */
const CHANGE_REQUEST_STATES = new Set([
  "awaiting-approval",
  "approved",
  "rejected",
  "cancelled",
  "completed",
  "failed",
]);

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

function isCanonicalOpaqueToken(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === 32 && decoded.toString("base64url") === value;
}

function readNamedCookie(cookieHeader, name) {
  if (
    typeof cookieHeader !== "string" ||
    cookieHeader.length > 8_192 ||
    cookieHeader.split("").some((character) => {
      const code = character.charCodeAt(0);
      return code <= 0x1f || code === 0x7f;
    })
  )
    return null;
  let found = false;
  let value = null;
  for (const segment of cookieHeader.split(";")) {
    const part = segment.trim();
    const separator = part.indexOf("=");
    const key = separator < 0 ? part : part.slice(0, separator).trim();
    if (key !== name) continue;
    if (found || separator < 0) return null;
    found = true;
    value = part.slice(separator + 1).trim();
  }
  return value;
}

function clearOidcStateCookie() {
  return `${OIDC_STATE_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

function clearAdminCsrfCookie() {
  return `${ADMIN_CSRF_COOKIE}=; Path=/; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

function clearAdminSessionCookie() {
  return `${ADMIN_SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

function localRedirectPath(value) {
  return (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("?") &&
    !value.includes("#") &&
    !value.split("").some((character) => {
      const code = character.charCodeAt(0);
      return code === 0x5c || code <= 0x1f || code === 0x7f;
    })
  );
}

async function readCanonicalJsonObject(request, maximumBytes = 4_096) {
  const contentType = request.headers?.["content-type"];
  const mediaType = typeof contentType === "string" ? contentType.split(";")[0].trim().toLowerCase() : "";
  if (mediaType !== "application/json") throw new TypeError("A JSON request body is required.");
  const lengthHeader = request.headers?.["content-length"];
  if (lengthHeader !== undefined) {
    const declaredLength = Number(lengthHeader);
    if (
      !Number.isSafeInteger(declaredLength) ||
      declaredLength < 0 ||
      String(declaredLength) !== lengthHeader ||
      declaredLength > maximumBytes
    ) {
      throw new RangeError("Request body exceeds the permitted size.");
    }
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += bytes.byteLength;
    if (total > maximumBytes) throw new RangeError("Request body exceeds the permitted size.");
    chunks.push(bytes);
  }
  const source = Buffer.concat(chunks, total).toString("utf8");
  if (!source || source.length === 0) throw new TypeError("A JSON request body is required.");
  let value;
  try {
    value = JSON.parse(source);
  } catch {
    throw new TypeError("Request body is not valid JSON.");
  }
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.getPrototypeOf(value) !== Object.prototype ||
    JSON.stringify(value) !== source.trim()
  ) {
    throw new TypeError("Request body must be a canonical JSON object.");
  }
  return value;
}

async function readRawWebhookBody(request, maximumBytes = 1_048_576) {
  const lengthHeader = request.headers?.["content-length"];
  if (lengthHeader !== undefined) {
    const declaredLength = Number(lengthHeader);
    if (
      !Number.isSafeInteger(declaredLength) ||
      declaredLength < 0 ||
      String(declaredLength) !== lengthHeader ||
      declaredLength > maximumBytes
    ) {
      throw new RangeError("Webhook body exceeds the permitted size.");
    }
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += bytes.byteLength;
    if (total > maximumBytes) throw new RangeError("Webhook body exceeds the permitted size.");
    chunks.push(bytes);
  }
  if (total === 0) throw new TypeError("Webhook body is empty.");
  return Buffer.concat(chunks, total);
}

function cookieAge(expiresAt, maximum = 43_200) {
  const expiry = typeof expiresAt === "string" ? Date.parse(expiresAt) : NaN;
  if (!Number.isFinite(expiry)) return 0;
  const remaining = Math.floor((expiry - Date.now()) / 1000);
  return Math.min(maximum, remaining);
}

function auditUnavailable(response, requestId, headers) {
  sendJson(
    response,
    503,
    {
      error: {
        code: "AUDIT_UNAVAILABLE",
        message: "Administrative audit recording is unavailable.",
      },
    },
    requestId,
    headers,
  );
}

async function recordAdminAttempt(
  auditWriter,
  principal,
  pathname,
  requestId,
  action,
  outcome,
  metadata = {},
) {
  if (typeof auditWriter?.write !== "function") return false;
  const actorId =
    typeof principal?.adminUserId === "string" && ADMIN_USER_ID.test(principal.adminUserId)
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
  return evidence
    .map((item) => {
      if (
        !item ||
        typeof item !== "object" ||
        !REQUIRED_EVIDENCE.has(item.kind) ||
        !VALID_EVIDENCE_OUTCOMES.has(item.outcome) ||
        typeof item.reference !== "string" ||
        item.reference.length < 1 ||
        item.reference.length > 500 ||
        typeof item.recordedAt !== "string" ||
        Number.isNaN(Date.parse(item.recordedAt))
      ) {
        throw new Error("Invalid module evidence record");
      }
      return {
        kind: item.kind,
        reference: item.reference,
        recordedAt: item.recordedAt,
      };
    })
    .slice(0, 100);
}

function projectModule(module) {
  if (
    !module ||
    typeof module !== "object" ||
    typeof module.id !== "string" ||
    !MODULE_ID.test(module.id) ||
    typeof module.name !== "string" ||
    !MODULE_STATUSES.has(module.status)
  ) {
    throw new Error("Invalid authoritative module record");
  }

  const evidence = projectEvidence(module.evidence ?? []);
  if (module.status === "Verified built") {
    const evidencedKinds = new Set(evidence.map((item) => item.kind));
    if (
      REQUIRED_EVIDENCE.size !== evidencedKinds.size ||
      [...REQUIRED_EVIDENCE].some((kind) => !evidencedKinds.has(kind))
    ) {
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
  if (
    !item ||
    typeof item !== "object" ||
    typeof item.name !== "string" ||
    !/^[A-Z][A-Z0-9_]{1,127}$/.test(item.name) ||
    !CONFIG_CLASSIFICATIONS.has(item.classification) ||
    typeof item.scope !== "string" ||
    item.scope.length < 1 ||
    item.scope.length > 200 ||
    !ENVIRONMENTS.has(item.environment) ||
    typeof item.secretReference !== "string" ||
    !/^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/.test(item.secretReference) ||
    !Array.isArray(item.targets) ||
    item.targets.length > 25 ||
    item.targets.some((target) => typeof target !== "string" || target.length < 1 || target.length > 200) ||
    !SYNC_STATES.has(item.syncState) ||
    (item.lastSyncedAt !== undefined &&
      (typeof item.lastSyncedAt !== "string" || Number.isNaN(Date.parse(item.lastSyncedAt))))
  ) {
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
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    typeof snapshot.enabled !== "boolean" ||
    typeof snapshot.visible !== "boolean" ||
    !Array.isArray(snapshot.datasets) ||
    snapshot.datasets.length > 1_000
  ) {
    throw new Error("Invalid demo-data snapshot");
  }

  const datasets = snapshot.datasets.map((dataset) => {
    if (
      !dataset ||
      typeof dataset !== "object" ||
      typeof dataset.id !== "string" ||
      !ADMIN_USER_ID.test(dataset.id) ||
      typeof dataset.scopeId !== "string" ||
      dataset.scopeId.length < 1 ||
      dataset.scopeId.length > 200 ||
      dataset.synthetic !== true ||
      !DEMO_DATA_STATES.has(dataset.state) ||
      (dataset.createdAt !== undefined &&
        (typeof dataset.createdAt !== "string" || Number.isNaN(Date.parse(dataset.createdAt))))
    ) {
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
  if (
    !item ||
    typeof item !== "object" ||
    typeof item.id !== "string" ||
    !ADMIN_USER_ID.test(item.id) ||
    typeof item.requesterId !== "string" ||
    !ADMIN_USER_ID.test(item.requesterId) ||
    typeof item.operation !== "string" ||
    !/^[a-z][a-z0-9._:-]{1,127}$/.test(item.operation) ||
    typeof item.targetReference !== "string" ||
    item.targetReference.length < 1 ||
    item.targetReference.length > 500 ||
    typeof item.requestFingerprint !== "string" ||
    !/^[a-f0-9]{64}$/.test(item.requestFingerprint) ||
    typeof item.changeReason !== "string" ||
    item.changeReason.length < 3 ||
    item.changeReason.length > 500 ||
    !states.has(item.state) ||
    typeof item.createdAt !== "string" ||
    Number.isNaN(Date.parse(item.createdAt)) ||
    typeof item.updatedAt !== "string" ||
    Number.isNaN(Date.parse(item.updatedAt)) ||
    !Number.isInteger(item.approvalCount) ||
    item.approvalCount < 0 ||
    item.approvalCount > 10_000 ||
    (item.latestDecision !== undefined && !["approved", "rejected"].includes(item.latestDecision))
  ) {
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
  return (
    ids.size === 24 && records.every((record) => typeof record?.id === "string" && MODULE_ID.test(record.id))
  );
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
  readinessReport,
  allowedOrigins = [],
  allowedVercelTargets = [],
  oidcLogin,
  sessionSecurity,
  workspaceInvitations,
  webhookHandlers = {},
  developerApiKeyService,
  noticeBoardStore,
  woocommerceStoreRegistry,
} = {}) {
  if (!webhookHandlers || typeof webhookHandlers !== "object" || Array.isArray(webhookHandlers)) {
    throw new TypeError("Webhook handlers must be a provider-keyed object.");
  }
  const webhooks = new Map();
  for (const [providerId, handler] of Object.entries(webhookHandlers)) {
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(providerId) || typeof handler?.receive !== "function") {
      throw new TypeError("Each webhook provider must have a valid ID and receive() handler.");
    }
    webhooks.set(providerId, handler);
  }
  const origins = new Set(allowedOrigins);
  const vercelTargets = new Set(allowedVercelTargets);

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
      sendJson(
        response,
        400,
        { error: { code: "BAD_REQUEST", message: "Request URL is invalid." } },
        requestId,
      );
      return;
    }

    const webhookMatch = /^\/v1\/webhooks\/([a-z0-9][a-z0-9._-]{0,63})$/.exec(pathname);
    if (webhookMatch) {
      if (request.method !== "POST") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "Webhook endpoints accept POST only." } },
          requestId,
          { Allow: "POST" },
        );
        return;
      }
      const handler = webhooks.get(webhookMatch[1]);
      if (!handler) {
        sendJson(
          response,
          404,
          { error: { code: "NOT_FOUND", message: "Webhook provider is not configured." } },
          requestId,
        );
        return;
      }
      let rawBody;
      try {
        rawBody = await readRawWebhookBody(request);
      } catch (error) {
        const tooLarge = error instanceof RangeError;
        sendJson(
          response,
          tooLarge ? 413 : 400,
          {
            error: {
              code: tooLarge ? "PAYLOAD_TOO_LARGE" : "INVALID_WEBHOOK_BODY",
              message: tooLarge ? "Webhook body exceeds the permitted size." : "Webhook body is invalid.",
            },
          },
          requestId,
        );
        return;
      }
      let result;
      try {
        result = await handler.receive({ headers: request.headers, rawBody });
      } catch {
        result = { accepted: false, status: 503, reason: "webhook_handler_unavailable" };
      }
      const status =
        Number.isInteger(result?.status) && result.status >= 400 && result.status <= 599
          ? result.status
          : result?.accepted === true && result.status === 202
            ? 202
            : 503;
      sendJson(
        response,
        status,
        {
          accepted: result?.accepted === true,
          ...(result?.reason ? { reason: result.reason } : {}),
        },
        requestId,
      );
      return;
    }

    if (origin && pathname !== OIDC_CALLBACK_PATH) {
      if (!origins.has(origin)) {
        if (
          ADMIN_PATHS.has(pathname) ||
          AUTH_PATHS.has(pathname) ||
          WORKSPACE_INVITATION_MUTATION_PATH.test(pathname) ||
          CHANGE_REQUEST_MUTATION_PATH.test(pathname) ||
          WOOCOMMERCE_STORE_MUTATION_PATH.test(pathname)
        ) {
          const recorded = await recordAdminAttempt(
            auditWriter,
            null,
            pathname,
            requestId,
            "admin.origin.denied",
            "denied",
            { reason: "origin_not_allowlisted" },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
        }
        sendJson(
          response,
          403,
          { error: { code: "ORIGIN_NOT_ALLOWED", message: "Request origin is not allowed." } },
          requestId,
        );
        return;
      }
      corsHeaders["Access-Control-Allow-Origin"] = origin;
      corsHeaders["Access-Control-Allow-Credentials"] = "true";
      corsHeaders.Vary = "Origin";
    }

    if (request.method === "OPTIONS") {
      const requestedMethod = request.headers["access-control-request-method"];
      const requestedHeadersValue = request.headers["access-control-request-headers"];
      const requestedHeaders =
        typeof requestedHeadersValue === "string"
          ? requestedHeadersValue
              .split(",")
              .map((header) => header.trim().toLowerCase())
              .filter(Boolean)
          : [];
      const allowedPreflightPaths = new Set([
        "/v1/health",
        "/v1/ready",
        JOINED_MODULES_PATH,
        WORKBENCH_PATH,
        ...ADMIN_PATHS,
        ...AUTH_PATHS,
      ]);

      if (
        !allowedPreflightPaths.has(pathname) &&
        !WORKSPACE_INVITATION_MUTATION_PATH.test(pathname) &&
        !pathname.startsWith(`${JOINED_MODULES_PATH}/`) &&
        !pathname.startsWith(`${WORKBENCH_PATH}/`) &&
        !pathname.startsWith(`${WOOCOMMERCE_STORES_PATH}/`)
      ) {
        sendJson(
          response,
          404,
          { error: { code: "NOT_FOUND", message: "Resource not found." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const allowedMethods =
        pathname === WOOCOMMERCE_STORES_PATH ||
        pathname === OIDC_START_PATH ||
        pathname === WORKSPACE_INVITATIONS_PATH
          ? ["GET", "POST"]
          : WORKSPACE_INVITATION_MUTATION_PATH.test(pathname)
            ? ["DELETE"]
            : WOOCOMMERCE_STORE_MUTATION_PATH.test(pathname) ||
                POST_AUTH_PATHS.has(pathname) ||
                POST_ADMIN_PATHS.has(pathname)
              ? ["POST"]
              : ["GET"];
      if (!allowedMethods.includes(requestedMethod)) {
        sendJson(
          response,
          405,
          {
            error: {
              code: "CORS_METHOD_NOT_ALLOWED",
              message: "The requested method is not allowed for this path.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (
        requestedHeaders.some(
          (header) =>
            ![
              "authorization",
              "x-odei-api-version",
              "accept",
              "content-type",
              "x-odei-csrf-token",
              "x-csrf-token",
              "idempotency-key",
            ].includes(header),
        )
      ) {
        sendJson(
          response,
          400,
          {
            error: { code: "CORS_HEADER_NOT_ALLOWED", message: "A requested browser header is not allowed." },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      response.writeHead(204, {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Request-Id": requestId,
        "Access-Control-Allow-Methods": `${allowedMethods.join(", ")}, OPTIONS`,
        "Access-Control-Allow-Headers":
          "Authorization, X-ODEI-API-Version, Accept, Content-Type, X-ODEI-CSRF-Token, X-CSRF-Token, Idempotency-Key",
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
      let report = null;
      let dependencyReady = false;
      try {
        report = typeof readinessReport === "function" ? await readinessReport() : null;
        dependencyReady =
          report && typeof report === "object"
            ? report.ready === true
            : typeof readiness === "function" && (await readiness()) === true;
      } catch {
        dependencyReady = false;
      }
      const applicationReady =
        typeof authenticate === "function" &&
        typeof authorize === "function" &&
        typeof registry?.getModules === "function" &&
        typeof auditWriter?.write === "function";
      const ready = dependencyReady && applicationReady;
      const checks =
        report?.checks && typeof report.checks === "object"
          ? { ...report.checks, application: applicationReady }
          : undefined;
      sendJson(
        response,
        ready ? 200 : 503,
        {
          status: ready ? "ready" : "not_ready",
          ...(checks ? { checks } : {}),
        },
        requestId,
        corsHeaders,
      );
      return;
    }

    if (request.method === "GET" && pathname === JOINED_MODULES_PATH) {
      sendJson(
        response,
        200,
        { summary: summarizeModuleReports(), modules: listModuleReports() },
        requestId,
        corsHeaders,
      );
      return;
    }

    if (pathname === JOINED_MODULES_PATH || pathname.startsWith(`${JOINED_MODULES_PATH}/`)) {
      if (request.method !== "GET") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "Module reports are read-only." } },
          requestId,
          { ...corsHeaders, Allow: "GET" },
        );
        return;
      }
      const moduleId = pathname.slice(JOINED_MODULES_PATH.length + 1);
      const report = MODULE_ID.test(moduleId) ? getModuleReport(moduleId) : null;
      if (!report) {
        sendJson(
          response,
          404,
          { error: { code: "NOT_FOUND", message: "Resource not found." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      sendJson(response, 200, report, requestId, corsHeaders);
      return;
    }

    if (pathname === DEVELOPER_WORKBENCH_PATH || pathname.startsWith(`${DEVELOPER_WORKBENCH_PATH}/`)) {
      if (request.method !== "GET") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "Developer workbench is read-only." } },
          requestId,
          { ...corsHeaders, Allow: "GET" },
        );
        return;
      }
      if (typeof developerApiKeyService?.authorizeAndConsume !== "function") {
        sendJson(
          response,
          503,
          { error: { code: "API_UNAVAILABLE", message: "Developer API authorization is unavailable." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const requestedApiVersion = request.headers["x-odei-api-version"];
      const apiVersion = checkApiVersion({
        ...(typeof requestedApiVersion === "string" ? { requested: requestedApiVersion } : {}),
      });
      if (!apiVersion.supported) {
        sendJson(
          response,
          400,
          {
            error: {
              code: "UNSUPPORTED_API_VERSION",
              message: "The requested Developer API version is not supported.",
              supportedVersions: apiVersion.supportedVersions,
            },
          },
          requestId,
          {
            ...corsHeaders,
            "X-ODEI-Supported-API-Versions": apiVersion.supportedVersions.join(", "),
          },
        );
        return;
      }
      const apiVersionHeaders = {
        "X-ODEI-API-Version": apiVersion.requested,
      };
      const authorizationHeader = request.headers.authorization;
      const bearer =
        typeof authorizationHeader === "string" ? /^Bearer ([^\s]+)$/i.exec(authorizationHeader) : null;
      if (!bearer) {
        sendJson(
          response,
          401,
          { error: { code: "API_KEY_REQUIRED", message: "A valid Developer API bearer key is required." } },
          requestId,
          { ...corsHeaders, ...apiVersionHeaders },
        );
        return;
      }
      let authorization;
      try {
        authorization = await developerApiKeyService.authorizeAndConsume({
          token: bearer[1],
          requiredScope: "workbench:read",
        });
      } catch {
        sendJson(
          response,
          503,
          {
            error: { code: "API_AUTHORIZATION_UNAVAILABLE", message: "Developer API authorization failed." },
          },
          requestId,
          { ...corsHeaders, ...apiVersionHeaders },
        );
        return;
      }
      const quotaHeaders = authorization?.quota
        ? {
            "X-RateLimit-Limit": String(authorization.quota.limit),
            "X-RateLimit-Remaining": String(authorization.quota.remaining),
            "X-RateLimit-Reset": String(Math.ceil(authorization.quota.resetAtMs / 1000)),
          }
        : {};
      if (!authorization?.allowed || !authorization.quota) {
        const reason = authorization?.reason;
        const status =
          reason === "invalid_credential" || reason === "credential_expired"
            ? 401
            : reason === "quota_exceeded"
              ? 429
              : reason === "quota_policy_unavailable"
                ? 503
                : 403;
        const headers = {
          ...corsHeaders,
          ...quotaHeaders,
          ...apiVersionHeaders,
          ...(status === 429 && authorization?.quota?.retryAfterMs > 0
            ? { "Retry-After": String(Math.ceil(authorization.quota.retryAfterMs / 1000)) }
            : {}),
        };
        sendJson(
          response,
          status,
          {
            error: {
              code:
                status === 401
                  ? "API_KEY_UNAUTHORIZED"
                  : status === 429
                    ? "API_QUOTA_EXCEEDED"
                    : status === 503
                      ? "API_QUOTA_UNAVAILABLE"
                      : "API_SCOPE_FORBIDDEN",
              message:
                status === 429
                  ? "The Developer API quota has been exceeded."
                  : status === 503
                    ? "Developer API quota policy is unavailable."
                    : status === 401
                      ? "The Developer API credential is invalid or expired."
                      : "The Developer API key does not permit this operation.",
            },
          },
          requestId,
          headers,
        );
        return;
      }
      const moduleId = pathname.startsWith(`${DEVELOPER_WORKBENCH_PATH}/`)
        ? pathname.slice(DEVELOPER_WORKBENCH_PATH.length + 1)
        : "";
      let payload;
      try {
        payload = await runWorkbench(moduleId, searchParams);
      } catch (error) {
        const known = error instanceof TypeError || error instanceof RangeError;
        sendJson(
          response,
          known ? 400 : 500,
          {
            error: {
              code: known ? "INVALID_INPUT" : "CALCULATION_FAILED",
              message: known ? error.message : "The workbench calculation could not be completed.",
            },
          },
          requestId,
          { ...corsHeaders, ...quotaHeaders, ...apiVersionHeaders },
        );
        return;
      }
      if (!payload) {
        sendJson(response, 404, { error: { code: "NOT_FOUND", message: "Resource not found." } }, requestId, {
          ...corsHeaders,
          ...quotaHeaders,
          ...apiVersionHeaders,
        });
        return;
      }
      sendJson(response, 200, payload, requestId, {
        ...corsHeaders,
        ...quotaHeaders,
        ...apiVersionHeaders,
      });
      return;
    }

    if (pathname === WORKBENCH_PATH || pathname.startsWith(`${WORKBENCH_PATH}/`)) {
      if (request.method !== "GET") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "Workbench calculations are read-only." } },
          requestId,
          { ...corsHeaders, Allow: "GET" },
        );
        return;
      }
      const moduleId = pathname.startsWith(`${WORKBENCH_PATH}/`)
        ? pathname.slice(WORKBENCH_PATH.length + 1)
        : "";
      let payload;
      try {
        payload = await runWorkbench(moduleId, searchParams);
      } catch (error) {
        const known = error instanceof TypeError || error instanceof RangeError;
        sendJson(
          response,
          known ? 400 : 500,
          {
            error: {
              code: known ? "INVALID_INPUT" : "CALCULATION_FAILED",
              message: known ? error.message : "The workbench calculation could not be completed.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!payload) {
        sendJson(
          response,
          404,
          { error: { code: "NOT_FOUND", message: "Resource not found." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      sendJson(response, 200, payload, requestId, corsHeaders);
      return;
    }

    if (AUTH_PATHS.has(pathname) || WORKSPACE_INVITATION_MUTATION_PATH.test(pathname)) {
      if (pathname === SESSION_PATH) {
        if (request.method !== "GET") {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Only GET is allowed." } },
            requestId,
            { ...corsHeaders, Allow: "GET" },
          );
          return;
        }
        const loginAvailable =
          typeof sessionSecurity?.authenticate === "function" &&
          typeof oidcLogin?.beginLogin === "function" &&
          typeof oidcLogin?.callback?.handle === "function" &&
          Array.isArray(oidcLogin.authorizationOrigins) &&
          oidcLogin.authorizationOrigins.length > 0;
        if (typeof sessionSecurity?.authenticate !== "function") {
          sendJson(
            response,
            200,
            { authenticated: false, loginAvailable: false, selectedWorkspaceId: null },
            requestId,
            corsHeaders,
          );
          return;
        }
        let principal;
        try {
          principal = await sessionSecurity.authenticate(request);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "ADMIN_SESSION_UNAVAILABLE",
                message: "Administrative session status is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        sendJson(
          response,
          200,
          {
            authenticated: Boolean(principal),
            loginAvailable,
            selectedWorkspaceId: principal?.selectedWorkspaceId ?? null,
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (pathname === WORKSPACES_PATH) {
        if (request.method !== "GET") {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Only GET is allowed." } },
            requestId,
            { ...corsHeaders, Allow: "GET" },
          );
          return;
        }
        if (
          typeof sessionSecurity?.authenticate !== "function" ||
          typeof sessionSecurity?.listWorkspaces !== "function"
        ) {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative workspace discovery is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        const cursorValues = searchParams.getAll("cursor");
        if (cursorValues.length > 1 || (cursorValues.length === 1 && !ADMIN_USER_ID.test(cursorValues[0]))) {
          sendJson(
            response,
            400,
            { error: { code: "INVALID_CURSOR", message: "Workspace pagination cursor is invalid." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const cursor = cursorValues[0] ?? null;
        let principal;
        try {
          principal = await sessionSecurity.authenticate(request);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!principal) {
          sendJson(
            response,
            401,
            { error: { code: "UNAUTHORIZED", message: "An active administrative session is required." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let result;
        try {
          result = await sessionSecurity.listWorkspaces(principal, cursor);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "WORKSPACE_DISCOVERY_UNAVAILABLE",
                message: "Administrative workspace discovery is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!result) {
          sendJson(
            response,
            503,
            {
              error: {
                code: "WORKSPACE_DISCOVERY_UNAVAILABLE",
                message: "Administrative workspace discovery is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        sendJson(
          response,
          200,
          {
            items: result.items,
            selectedWorkspaceId: result.selectedWorkspaceId,
            selectedWorkspaceRole: result.selectedWorkspaceRole ?? null,
            hasMore: result.hasMore,
            nextCursor: result.nextCursor,
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (pathname === WORKSPACE_INVITATIONS_PATH || WORKSPACE_INVITATION_MUTATION_PATH.test(pathname)) {
        const mutationMatch = WORKSPACE_INVITATION_MUTATION_PATH.exec(pathname);
        const allowed = mutationMatch ? ["DELETE"] : ["GET", "POST"];
        if (!allowed.includes(request.method)) {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Workspace invitation method is not allowed." } },
            requestId,
            { ...corsHeaders, Allow: allowed.join(", ") },
          );
          return;
        }
        if (
          typeof workspaceInvitations?.list !== "function" ||
          typeof workspaceInvitations?.create !== "function" ||
          typeof workspaceInvitations?.revoke !== "function" ||
          typeof sessionSecurity?.authenticate !== "function" ||
          typeof sessionSecurity?.listWorkspaces !== "function"
        ) {
          sendJson(
            response,
            503,
            {
              error: {
                code: "WORKSPACE_INVITATIONS_UNAVAILABLE",
                message: "Workspace invitations are unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        let principal;
        try {
          principal = await sessionSecurity.authenticate(request);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!principal) {
          sendJson(
            response,
            401,
            { error: { code: "UNAUTHORIZED", message: "An active administrative session is required." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let workspaceResult;
        try {
          workspaceResult = await sessionSecurity.listWorkspaces(principal);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "WORKSPACE_DISCOVERY_UNAVAILABLE",
                message: "Workspace discovery is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        const selectedWorkspaceId = principal.selectedWorkspaceId ?? workspaceResult?.selectedWorkspaceId;
        const selectedWorkspace = Array.isArray(workspaceResult?.items)
          ? workspaceResult.items.find((item) => item?.workspaceId === selectedWorkspaceId)
          : null;
        const selectedRole =
          selectedWorkspace?.role ?? selectedWorkspace?.roleKey ?? workspaceResult?.selectedWorkspaceRole;
        if (!selectedWorkspaceId || !selectedWorkspace || !selectedWorkspace.tenantId) {
          sendJson(
            response,
            409,
            {
              error: {
                code: "WORKSPACE_SELECTION_REQUIRED",
                message: "Select an authorized workspace first.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (selectedRole !== "workspace_admin") {
          sendJson(
            response,
            403,
            {
              error: {
                code: "WORKSPACE_ADMIN_REQUIRED",
                message: "Workspace administrator permission is required.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        const invitationScope = {
          tenantId: selectedWorkspace.tenantId,
          workspaceId: selectedWorkspace.workspaceId,
          actorId: principal.adminUserId,
          issuer: principal.issuer,
        };
        if (request.method !== "GET") {
          if (typeof sessionSecurity.verifyMutationCsrf !== "function") {
            sendJson(
              response,
              503,
              {
                error: {
                  code: "CSRF_SECURITY_UNAVAILABLE",
                  message: "Request integrity checks are unavailable.",
                },
              },
              requestId,
              corsHeaders,
            );
            return;
          }
          let csrfValid = false;
          try {
            csrfValid = await sessionSecurity.verifyMutationCsrf(request, principal);
          } catch {
            csrfValid = false;
          }
          if (!csrfValid) {
            sendJson(
              response,
              403,
              { error: { code: "CSRF_VALIDATION_FAILED", message: "Request integrity validation failed." } },
              requestId,
              corsHeaders,
            );
            return;
          }
        }
        if (request.method === "GET") {
          try {
            const items = await workspaceInvitations.list({ ...invitationScope, limit: 100 });
            sendJson(response, 200, { items }, requestId, corsHeaders);
          } catch {
            sendJson(
              response,
              503,
              {
                error: {
                  code: "WORKSPACE_INVITATIONS_UNAVAILABLE",
                  message: "Workspace invitations could not be loaded.",
                },
              },
              requestId,
              corsHeaders,
            );
          }
          return;
        }
        if (request.method === "POST") {
          let body;
          try {
            body = await readCanonicalJsonObject(request);
          } catch {
            sendJson(
              response,
              400,
              {
                error: {
                  code: "INVALID_INVITATION_REQUEST",
                  message: "Workspace invitation request is invalid.",
                },
              },
              requestId,
              corsHeaders,
            );
            return;
          }
          const keys = body && Object.keys(body);
          if (
            !body ||
            !Array.isArray(keys) ||
            keys.some((key) => !["email", "role", "expiresInSeconds"].includes(key)) ||
            typeof body.email !== "string" ||
            !["workspace_admin", "workspace_member", "workspace_viewer"].includes(body.role)
          ) {
            sendJson(
              response,
              400,
              {
                error: {
                  code: "INVALID_INVITATION_REQUEST",
                  message: "Workspace invitation request is invalid.",
                },
              },
              requestId,
              corsHeaders,
            );
            return;
          }
          try {
            const created = await workspaceInvitations.create({ ...invitationScope, ...body });
            sendJson(
              response,
              201,
              {
                invitationId: created.invitationId,
                email: created.email,
                role: created.role,
                expiresAt: created.expiresAt,
                deliveryState: created.deliveryState,
                invitationToken: created.token,
              },
              requestId,
              { ...corsHeaders, "Cache-Control": "no-store" },
            );
          } catch {
            sendJson(
              response,
              503,
              {
                error: {
                  code: "WORKSPACE_INVITATION_CREATE_FAILED",
                  message: "Workspace invitation could not be created.",
                },
              },
              requestId,
              corsHeaders,
            );
          }
          return;
        }
        if (mutationMatch) {
          try {
            const revoked = await workspaceInvitations.revoke({
              ...invitationScope,
              invitationId: mutationMatch[1],
            });
            if (!revoked) {
              sendJson(
                response,
                404,
                { error: { code: "INVITATION_NOT_FOUND", message: "Workspace invitation was not found." } },
                requestId,
                corsHeaders,
              );
              return;
            }
            sendJson(response, 200, { revoked: true }, requestId, corsHeaders);
          } catch {
            sendJson(
              response,
              503,
              {
                error: {
                  code: "WORKSPACE_INVITATION_REVOKE_FAILED",
                  message: "Workspace invitation could not be revoked.",
                },
              },
              requestId,
              corsHeaders,
            );
          }
          return;
        }
      }
      if (pathname === OIDC_START_PATH) {
        if (request.method !== "GET" && request.method !== "POST") {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Only GET is allowed." } },
            requestId,
            {
              ...corsHeaders,
              Allow: "GET, POST",
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        if (
          typeof oidcLogin?.beginLogin !== "function" ||
          !Array.isArray(oidcLogin.authorizationOrigins) ||
          oidcLogin.authorizationOrigins.length < 1
        ) {
          sendJson(
            response,
            503,
            {
              error: { code: "OIDC_LOGIN_UNAVAILABLE", message: "Administrative sign-in is not configured." },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        let invitationToken;
        if (request.method === "POST") {
          if (
            typeof request.headers.origin !== "string" ||
            !allowedOrigins.includes(request.headers.origin)
          ) {
            sendJson(
              response,
              403,
              {
                error: {
                  code: "INVITATION_ORIGIN_FORBIDDEN",
                  message: "Invitation sign-in origin is not allowed.",
                },
              },
              requestId,
              corsHeaders,
            );
            return;
          }
          let body;
          try {
            body = await readCanonicalJsonObject(request);
          } catch {
            sendJson(
              response,
              400,
              {
                error: {
                  code: "INVALID_INVITATION_REQUEST",
                  message: "Invitation sign-in request is invalid.",
                },
              },
              requestId,
              corsHeaders,
            );
            return;
          }
          if (
            !body ||
            Object.keys(body).length !== 1 ||
            !Object.hasOwn(body, "invitationToken") ||
            !isCanonicalOpaqueToken(body.invitationToken)
          ) {
            sendJson(
              response,
              400,
              { error: { code: "INVALID_INVITATION_REQUEST", message: "Invitation token is invalid." } },
              requestId,
              corsHeaders,
            );
            return;
          }
          invitationToken = body.invitationToken;
        }
        let started;
        try {
          started = invitationToken
            ? await oidcLogin.beginLogin({ invitationToken })
            : await oidcLogin.beginLogin();
        } catch {
          sendJson(
            response,
            503,
            { error: { code: "OIDC_LOGIN_UNAVAILABLE", message: "Administrative sign-in is unavailable." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let authorizationUrl;
        try {
          authorizationUrl = new URL(started?.authorizationUrl);
        } catch {
          authorizationUrl = null;
        }
        const state = started?.state;
        const singleParameter = (name) => authorizationUrl?.searchParams.getAll(name) ?? [];
        const stateParams = singleParameter("state");
        const responseTypes = singleParameter("response_type");
        const clientIds = singleParameter("client_id");
        const redirectUris = singleParameter("redirect_uri");
        const scopes = singleParameter("scope");
        const challengeMethods = singleParameter("code_challenge_method");
        const nonces = singleParameter("nonce");
        const challenges = singleParameter("code_challenge");
        if (
          !isCanonicalOpaqueToken(state) ||
          !authorizationUrl ||
          authorizationUrl.protocol !== "https:" ||
          authorizationUrl.username ||
          authorizationUrl.password ||
          authorizationUrl.hash ||
          !oidcLogin.authorizationOrigins.includes(authorizationUrl.origin) ||
          stateParams.length !== 1 ||
          stateParams[0] !== state ||
          responseTypes.length !== 1 ||
          responseTypes[0] !== "code" ||
          clientIds.length !== 1 ||
          !clientIds[0] ||
          redirectUris.length !== 1 ||
          redirectUris[0] !== oidcLogin.redirectUri ||
          scopes.length !== 1 ||
          !scopes[0].split(" ").includes("openid") ||
          challengeMethods.length !== 1 ||
          challengeMethods[0] !== "S256" ||
          nonces.length !== 1 ||
          !isCanonicalOpaqueToken(nonces[0]) ||
          challenges.length !== 1 ||
          !/^[A-Za-z0-9_-]{43}$/.test(challenges[0])
        ) {
          const recorded = await recordAdminAttempt(
            auditWriter,
            null,
            pathname,
            requestId,
            "admin.oidc.login.start_failed",
            "failure",
            { reason: "invalid_authorization_request" },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(
            response,
            503,
            { error: { code: "OIDC_LOGIN_UNAVAILABLE", message: "Administrative sign-in is unavailable." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const maxAge = cookieAge(started.expiresAt, 600);
        if (maxAge < 1) {
          sendJson(
            response,
            503,
            { error: { code: "OIDC_LOGIN_UNAVAILABLE", message: "Administrative sign-in is unavailable." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          null,
          pathname,
          requestId,
          "admin.oidc.login.started",
          "accepted",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        const stateCookie = `${OIDC_STATE_COOKIE}=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
        if (request.method === "POST") {
          sendJson(response, 200, { authorizationUrl: authorizationUrl.toString() }, requestId, {
            ...corsHeaders,
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "Set-Cookie": stateCookie,
            "X-Frame-Options": "DENY",
            "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
          });
          return;
        }
        response.writeHead(302, {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
          "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
          "X-Request-Id": requestId,
          Location: authorizationUrl.toString(),
          "Set-Cookie": stateCookie,
          ...corsHeaders,
        });
        response.end();
        return;
      }

      if (pathname === OIDC_CALLBACK_PATH) {
        if (request.method !== "GET") {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Only GET is allowed." } },
            requestId,
            {
              Allow: "GET",
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        if (typeof oidcLogin?.callback?.handle !== "function") {
          sendJson(
            response,
            503,
            {
              error: { code: "OIDC_LOGIN_UNAVAILABLE", message: "Administrative sign-in is not configured." },
            },
            requestId,
            {
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        const stateValues = searchParams.getAll("state");
        const cookieState = readNamedCookie(request.headers.cookie, OIDC_STATE_COOKIE);
        if (
          stateValues.length !== 1 ||
          !isCanonicalOpaqueToken(stateValues[0]) ||
          !isCanonicalOpaqueToken(cookieState)
        ) {
          const recorded = await recordAdminAttempt(
            auditWriter,
            null,
            pathname,
            requestId,
            "admin.oidc.callback.denied",
            "denied",
            { reason: "browser_state_binding_missing" },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, { "Set-Cookie": clearOidcStateCookie() });
            return;
          }
          sendJson(
            response,
            401,
            { error: { code: "OIDC_STATE_INVALID", message: "Sign-in could not be verified. Start again." } },
            requestId,
            {
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        const expectedState = Buffer.from(cookieState, "base64url");
        const suppliedState = Buffer.from(stateValues[0], "base64url");
        if (expectedState.length !== suppliedState.length || !timingSafeEqual(expectedState, suppliedState)) {
          const recorded = await recordAdminAttempt(
            auditWriter,
            null,
            pathname,
            requestId,
            "admin.oidc.callback.denied",
            "denied",
            { reason: "browser_state_binding_mismatch" },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, { "Set-Cookie": clearOidcStateCookie() });
            return;
          }
          sendJson(
            response,
            401,
            { error: { code: "OIDC_STATE_INVALID", message: "Sign-in could not be verified. Start again." } },
            requestId,
            {
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        let callbackResult;
        try {
          callbackResult = await oidcLogin.callback.handle({
            method: request.method,
            url: request.url,
            headers: { ...request.headers, origin: undefined },
          });
        } catch {
          callbackResult = null;
        }
        const sessionCookie = callbackResult?.headers?.["set-cookie"];
        const csrfToken = callbackResult?.body?.csrfToken;
        const redirectTo = callbackResult?.body?.redirectTo;
        const maxAge = cookieAge(callbackResult?.body?.expiresAt);
        if (
          callbackResult?.status !== 200 ||
          typeof sessionCookie !== "string" ||
          !sessionCookie.startsWith("__Host-odei_admin_session=") ||
          !sessionCookie.includes("; HttpOnly") ||
          !sessionCookie.includes("; Secure") ||
          !sessionCookie.includes("; SameSite=Lax") ||
          !isCanonicalOpaqueToken(csrfToken) ||
          !localRedirectPath(redirectTo) ||
          maxAge < 1
        ) {
          const status = [400, 401, 403].includes(callbackResult?.status) ? callbackResult.status : 503;
          const recorded = await recordAdminAttempt(
            auditWriter,
            null,
            pathname,
            requestId,
            "admin.oidc.callback.failed",
            status === 401 || status === 403 ? "denied" : "failure",
            {},
          );
          if (!recorded) {
            auditUnavailable(response, requestId, { "Set-Cookie": clearOidcStateCookie() });
            return;
          }
          sendJson(
            response,
            status,
            {
              error: {
                code: "OIDC_CALLBACK_FAILED",
                message: "Administrative sign-in could not be completed.",
              },
            },
            requestId,
            {
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          null,
          pathname,
          requestId,
          "admin.oidc.callback.succeeded",
          "success",
          {},
        );
        if (!recorded) {
          sendJson(
            response,
            503,
            {
              error: { code: "AUDIT_UNAVAILABLE", message: "Administrative audit recording is unavailable." },
            },
            requestId,
            {
              "Set-Cookie": clearOidcStateCookie(),
            },
          );
          return;
        }
        response.writeHead(303, {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
          "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
          "X-Request-Id": requestId,
          Location: redirectTo,
          "Set-Cookie": [
            sessionCookie,
            `${ADMIN_CSRF_COOKIE}=${csrfToken}; Path=/; Secure; SameSite=Lax; Max-Age=${maxAge}`,
            clearOidcStateCookie(),
          ],
          ...corsHeaders,
        });
        response.end();
        return;
      }

      if (pathname === WORKSPACE_SELECTION_PATH) {
        if (request.method !== "POST") {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Only POST is allowed." } },
            requestId,
            {
              ...corsHeaders,
              Allow: "POST",
            },
          );
          return;
        }
        if (
          typeof sessionSecurity?.authenticate !== "function" ||
          typeof sessionSecurity?.verifyMutationCsrf !== "function" ||
          typeof sessionSecurity?.selectWorkspace !== "function"
        ) {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative workspace selection is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        let principal;
        try {
          principal = await sessionSecurity.authenticate(request);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!principal) {
          sendJson(
            response,
            401,
            { error: { code: "UNAUTHORIZED", message: "An active administrative session is required." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let csrfValid = false;
        try {
          csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!csrfValid) {
          sendJson(
            response,
            403,
            { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let body;
        try {
          body = await readCanonicalJsonObject(request);
        } catch (error) {
          const status = error instanceof RangeError ? 413 : error instanceof TypeError ? 400 : 400;
          sendJson(
            response,
            status,
            { error: { code: "BAD_REQUEST", message: "Workspace selection request is invalid." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (
          Object.keys(body).length !== 1 ||
          typeof body.workspaceId !== "string" ||
          !ADMIN_USER_ID.test(body.workspaceId)
        ) {
          sendJson(
            response,
            400,
            { error: { code: "BAD_REQUEST", message: "Only a valid workspaceId may be supplied." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let selected;
        try {
          selected = await sessionSecurity.selectWorkspace(principal, body.workspaceId);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "WORKSPACE_SELECTION_UNAVAILABLE",
                message: "Workspace selection could not be completed.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!selected) {
          sendJson(
            response,
            403,
            {
              error: {
                code: "WORKSPACE_ACCESS_DENIED",
                message: "An active workspace membership is required.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        sendJson(
          response,
          200,
          {
            tenantId: selected.tenantId,
            workspaceId: selected.workspaceId,
            membershipId: selected.membershipId,
            role: selected.role,
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (pathname === LOGOUT_PATH) {
        if (request.method !== "POST") {
          sendJson(
            response,
            405,
            { error: { code: "METHOD_NOT_ALLOWED", message: "Only POST is allowed." } },
            requestId,
            {
              ...corsHeaders,
              Allow: "POST",
            },
          );
          return;
        }
        if (
          typeof sessionSecurity?.authenticate !== "function" ||
          typeof sessionSecurity?.verifyMutationCsrf !== "function" ||
          typeof sessionSecurity?.revokeCurrentSession !== "function"
        ) {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (
          (request.headers["content-length"] && request.headers["content-length"] !== "0") ||
          request.headers["transfer-encoding"]
        ) {
          sendJson(
            response,
            400,
            { error: { code: "BAD_REQUEST", message: "Logout does not accept a request body." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let principal;
        try {
          principal = await sessionSecurity.authenticate(request);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!principal) {
          sendJson(
            response,
            401,
            { error: { code: "UNAUTHORIZED", message: "An active administrative session is required." } },
            requestId,
            {
              ...corsHeaders,
              "Set-Cookie": [clearAdminSessionCookie(), clearAdminCsrfCookie()],
            },
          );
          return;
        }
        let csrfValid = false;
        try {
          csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_SECURITY_UNAVAILABLE",
                message: "Administrative session security is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!csrfValid) {
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.session.logout.denied",
            "denied",
            { reason: "csrf_validation_failed" },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(
            response,
            403,
            { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        let revoked = false;
        try {
          revoked = (await sessionSecurity.revokeCurrentSession(principal)) === true;
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "SESSION_REVOCATION_UNAVAILABLE",
                message: "Administrative session revocation is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (!revoked) {
          sendJson(
            response,
            401,
            { error: { code: "SESSION_NOT_ACTIVE", message: "Administrative session is no longer active." } },
            requestId,
            {
              ...corsHeaders,
              "Set-Cookie": [clearAdminSessionCookie(), clearAdminCsrfCookie()],
            },
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.session.logout.succeeded",
          "success",
          {},
        );
        if (!recorded) {
          sendJson(
            response,
            503,
            {
              error: { code: "AUDIT_UNAVAILABLE", message: "Administrative audit recording is unavailable." },
            },
            requestId,
            {
              ...corsHeaders,
              "Set-Cookie": [clearAdminSessionCookie(), clearAdminCsrfCookie()],
            },
          );
          return;
        }
        response.writeHead(204, {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          "Referrer-Policy": "no-referrer",
          "X-Request-Id": requestId,
          "Set-Cookie": [clearAdminSessionCookie(), clearAdminCsrfCookie()],
          ...corsHeaders,
        });
        response.end();
        return;
      }
    }

    if (request.method === "POST" && CHANGE_REQUEST_MUTATION_PATH.test(pathname)) {
      if (typeof auditWriter?.write !== "function") {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      if (typeof authenticate !== "function" || typeof authorize !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter,
          null,
          pathname,
          requestId,
          "admin.authentication.unavailable",
          "failure",
          { reason: "adapter_not_configured" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "AUTHENTICATION_UNAVAILABLE",
              message: "Administrative authentication is not configured.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      let principal;
      try {
        principal = await authenticate(request);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          null,
          pathname,
          requestId,
          "admin.authentication.failed",
          "failure",
          { reason: "authentication_adapter_failed" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "AUTHENTICATION_UNAVAILABLE",
              message: "Administrative authentication is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!principal) {
        const recorded = await recordAdminAttempt(
          auditWriter,
          null,
          pathname,
          requestId,
          "admin.change_request.mutation.denied",
          "denied",
          { reason: "unauthenticated" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          401,
          { error: { code: "UNAUTHORIZED", message: "Authentication is required." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      const requiredPermission =
        pathname === CHANGE_REQUESTS_PATH
          ? "admin:change_request:create"
          : pathname.endsWith("/decision")
            ? "admin:change_request:decide"
            : "admin:change_request:cancel";
      let permitted = false;
      try {
        permitted = await authorize(principal, requiredPermission);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.authorization.failed",
          "failure",
          { permission: requiredPermission },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "AUTHORIZATION_UNAVAILABLE",
              message: "Administrative authorization is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (permitted !== true) {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.mutation.denied",
          "denied",
          { permission: requiredPermission },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          403,
          {
            error: {
              code: "FORBIDDEN",
              message: "The required change-request permission is not granted.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.mutation.disabled",
          "failure",
          { permission: requiredPermission, reason: "session_bound_csrf_verifier_not_configured" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "MUTATION_SECURITY_NOT_CONFIGURED",
              message: "Change-request mutations require session-bound CSRF verification.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.csrf.unavailable",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "CSRF_UNAVAILABLE",
              message: "Administrative request protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.mutation.denied",
          "denied",
          { reason: "csrf_invalid" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (
        typeof changeRequestService?.createRequest !== "function" ||
        typeof changeRequestService?.decideRequest !== "function" ||
        typeof changeRequestService?.cancelRequest !== "function"
      ) {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CHANGE_REQUESTS_UNAVAILABLE",
              message: "Change-request operations are unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let body;
      try {
        body = await readCanonicalJsonObject(request, 16_384);
      } catch {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "Change-request payload is invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const requestIdForAudit = requestId;
      const match = pathname.match(
        /^\/v1\/admin\/change-requests(?:\/([0-9a-f-]{36})\/(decision|cancel))?$/i,
      );
      try {
        let result;
        if (pathname === CHANGE_REQUESTS_PATH) {
          result = await changeRequestService.createRequest({
            ...body,
            requesterId: principal.adminUserId,
            requestId: requestIdForAudit,
          });
        } else if (match?.[2] === "decision") {
          result = await changeRequestService.decideRequest({
            ...body,
            changeRequestId: match[1],
            approverId: principal.adminUserId,
            requestId: requestIdForAudit,
          });
        } else if (match?.[2] === "cancel") {
          result = await changeRequestService.cancelRequest({
            ...body,
            changeRequestId: match[1],
            requesterId: principal.adminUserId,
            requestId: requestIdForAudit,
          });
        } else {
          sendJson(
            response,
            404,
            { error: { code: "NOT_FOUND", message: "Change-request operation not found." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.mutation.succeeded",
          "success",
          { operation: match?.[2] ?? "create" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, { item: result }, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.mutation.failed",
          "failure",
          { operation: match?.[2] ?? "create" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          409,
          {
            error: {
              code: "CHANGE_REQUEST_REJECTED",
              message: "Change-request operation could not be completed.",
            },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    const developerKeyMutationMatch = DEVELOPER_API_KEYS_MUTATION_PATH.exec(pathname);
    const noticeMutationMatch = NOTICE_BOARD_MUTATION_PATH.exec(pathname);
    const noticeAcknowledgementSummaryMatch = NOTICE_BOARD_ACK_SUMMARY_PATH.exec(pathname);
    const noticeNotificationMutationMatch = NOTICE_NOTIFICATION_MUTATION_PATH.exec(pathname);
    const woocommerceStoreMutationMatch = WOOCOMMERCE_STORE_MUTATION_PATH.exec(pathname);
    if (
      !ADMIN_PATHS.has(pathname) &&
      !developerKeyMutationMatch &&
      !noticeMutationMatch &&
      !noticeAcknowledgementSummaryMatch &&
      !noticeNotificationMutationMatch &&
      !woocommerceStoreMutationMatch
    ) {
      sendJson(
        response,
        404,
        { error: { code: "NOT_FOUND", message: "Resource not found." } },
        requestId,
        corsHeaders,
      );
      return;
    }

    const expectedAdminMethod =
      POST_ADMIN_PATHS.has(pathname) ||
      Boolean(developerKeyMutationMatch) ||
      Boolean(noticeMutationMatch) ||
      Boolean(noticeNotificationMutationMatch) ||
      Boolean(woocommerceStoreMutationMatch)
        ? "POST"
        : "GET";
    const developerKeysCollectionMethodAllowed =
      pathname === DEVELOPER_API_KEYS_PATH && ["GET", "POST"].includes(request.method);
    const noticeCollectionMethodAllowed =
      pathname === NOTICE_BOARD_PATH && ["GET", "POST"].includes(request.method);
    const woocommerceStoresCollectionMethodAllowed =
      pathname === WOOCOMMERCE_STORES_PATH && ["GET", "POST"].includes(request.method);
    if (
      pathname === DEVELOPER_API_KEYS_PATH
        ? !developerKeysCollectionMethodAllowed
        : pathname === NOTICE_BOARD_PATH
          ? !noticeCollectionMethodAllowed
          : pathname === WOOCOMMERCE_STORES_PATH
            ? !woocommerceStoresCollectionMethodAllowed
            : request.method !== expectedAdminMethod
    ) {
      const allowedMethods =
        pathname === DEVELOPER_API_KEYS_PATH ||
        pathname === NOTICE_BOARD_PATH ||
        pathname === WOOCOMMERCE_STORES_PATH
          ? "GET, POST"
          : expectedAdminMethod;
      sendJson(
        response,
        405,
        {
          error: {
            code: "METHOD_NOT_ALLOWED",
            message:
              allowedMethods === "POST"
                ? "This administrative resource accepts POST only."
                : allowedMethods === "GET"
                  ? "This administrative resource accepts GET only."
                  : "This Developer Platform resource accepts GET and POST only.",
          },
        },
        requestId,
        { ...corsHeaders, Allow: allowedMethods },
      );
      return;
    }

    if (typeof auditWriter?.write !== "function") {
      auditUnavailable(response, requestId, corsHeaders);
      return;
    }

    if (typeof authenticate !== "function" || typeof authorize !== "function") {
      const recorded = await recordAdminAttempt(
        auditWriter,
        null,
        pathname,
        requestId,
        "admin.authentication.unavailable",
        "failure",
        { reason: "adapter_not_configured" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        503,
        {
          error: {
            code: "AUTHENTICATION_UNAVAILABLE",
            message: "Administrative authentication is not configured.",
          },
        },
        requestId,
        corsHeaders,
      );
      return;
    }

    let principal;
    try {
      principal = await authenticate(request);
    } catch {
      const recorded = await recordAdminAttempt(
        auditWriter,
        null,
        pathname,
        requestId,
        "admin.authentication.failed",
        "failure",
        { reason: "authentication_adapter_failed" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        503,
        {
          error: {
            code: "AUTHENTICATION_UNAVAILABLE",
            message: "Administrative authentication is unavailable.",
          },
        },
        requestId,
        corsHeaders,
      );
      return;
    }
    if (!principal) {
      const recorded = await recordAdminAttempt(
        auditWriter,
        null,
        pathname,
        requestId,
        "admin.read.denied",
        "denied",
        { reason: "unauthenticated" },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        401,
        { error: { code: "UNAUTHORIZED", message: "Authentication is required." } },
        requestId,
        corsHeaders,
      );
      return;
    }

    const requiredPermission =
      pathname === PERMISSIONS_PATH
        ? "admin:read"
        : pathname === CONFIGURATION_SYNC_PATH
          ? "admin:configuration:sync"
          : pathname === CONFIGURATION_VARIABLE_REQUESTS_PATH
            ? "admin:configuration:manage"
            : pathname === CONFIGURATION_PATH
              ? "admin:configuration:read"
              : pathname === DEMO_DATA_PATH
                ? "admin:demo-data:read"
                : pathname === DEMO_DATA_OPERATIONS_PATH
                  ? "admin:demo-data:manage"
                  : pathname === CHANGE_REQUESTS_PATH
                    ? "admin:change_request:read"
                    : pathname === NOTICE_NOTIFICATIONS_PATH || noticeNotificationMutationMatch
                      ? "admin:notice:read"
                      : pathname === DEVELOPER_API_KEYS_PATH
                        ? request.method === "POST"
                          ? "admin:developer-api-keys:manage"
                          : "admin:developer-api-keys:read"
                        : developerKeyMutationMatch
                          ? "admin:developer-api-keys:manage"
                          : pathname === NOTICE_BOARD_DRAFTS_PATH
                            ? "admin:notice:manage"
                            : pathname === NOTICE_BOARD_PATH
                              ? request.method === "POST"
                                ? "admin:notice:manage"
                                : "admin:notice:read"
                              : noticeAcknowledgementSummaryMatch
                                ? "admin:notice:manage"
                                : noticeMutationMatch
                                  ? "admin:notice:manage"
                                  : pathname === WOOCOMMERCE_STORES_PATH
                                    ? request.method === "POST"
                                      ? "admin:woocommerce:manage"
                                      : "admin:woocommerce:read"
                                    : woocommerceStoreMutationMatch
                                      ? "admin:woocommerce:manage"
                                      : "admin:read";
    let permitted = false;
    try {
      permitted = await authorize(principal, requiredPermission);
    } catch {
      const recorded = await recordAdminAttempt(
        auditWriter,
        principal,
        pathname,
        requestId,
        "admin.authorization.failed",
        "failure",
        { permission: requiredPermission },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        503,
        {
          error: {
            code: "AUTHORIZATION_UNAVAILABLE",
            message: "Administrative authorization is unavailable.",
          },
        },
        requestId,
        corsHeaders,
      );
      return;
    }
    if (permitted !== true) {
      const recorded = await recordAdminAttempt(
        auditWriter,
        principal,
        pathname,
        requestId,
        "admin.read.denied",
        "denied",
        { permission: requiredPermission },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        403,
        { error: { code: "FORBIDDEN", message: "Administrative read permission is required." } },
        requestId,
        corsHeaders,
      );
      return;
    }

    if (
      pathname === NOTICE_BOARD_PATH ||
      pathname === NOTICE_BOARD_DRAFTS_PATH ||
      pathname === NOTICE_NOTIFICATIONS_PATH ||
      noticeNotificationMutationMatch ||
      noticeMutationMatch ||
      noticeAcknowledgementSummaryMatch
    ) {
      if (!noticeBoardStore) {
        sendJson(
          response,
          503,
          {
            error: {
              code: "NOTICE_BOARD_UNAVAILABLE",
              message: "Notice Board storage is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let context;
      try {
        context = requireCoreRequestContext(request);
      } catch {
        sendJson(
          response,
          403,
          {
            error: {
              code: "WORKSPACE_CONTEXT_REQUIRED",
              message: "A verified active workspace session is required.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (request.method === "GET" && pathname === NOTICE_BOARD_DRAFTS_PATH) {
        const limitValues = searchParams.getAll("limit");
        const limit = limitValues.length === 0 ? 50 : Number(limitValues[0]);
        if (limitValues.length > 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
          sendJson(
            response,
            400,
            { error: { code: "INVALID_LIMIT", message: "Notice draft limit must be between 1 and 100." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        try {
          const items = await noticeBoardStore.listDrafts({
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
            limit,
          });
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.notice_board.drafts.read",
            "success",
            { returnedCount: items.length, tenantId: context.tenantId, workspaceId: context.workspaceId },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(response, 200, { items }, requestId, corsHeaders);
        } catch {
          sendJson(
            response,
            503,
            { error: { code: "NOTICE_DRAFTS_UNAVAILABLE", message: "Notice drafts could not be loaded." } },
            requestId,
            corsHeaders,
          );
        }
        return;
      }

      if (request.method === "GET" && noticeAcknowledgementSummaryMatch) {
        try {
          const summary = await noticeBoardStore.getAcknowledgementSummary({
            noticeId: noticeAcknowledgementSummaryMatch[1],
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
          });
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.notice_board.acknowledgements.read",
            "success",
            { tenantId: context.tenantId, workspaceId: context.workspaceId },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(
            response,
            summary.found ? 200 : 404,
            summary.found
              ? summary
              : {
                  error: {
                    code: "NOTICE_NOT_FOUND",
                    message: "Notice was not found in the active workspace.",
                  },
                },
            requestId,
            corsHeaders,
          );
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "NOTICE_ANALYTICS_UNAVAILABLE",
                message: "Notice acknowledgement analytics are unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
        }
        return;
      }

      if (request.method === "GET" && pathname === NOTICE_NOTIFICATIONS_PATH) {
        const limitValues = searchParams.getAll("limit");
        const limit = limitValues.length === 0 ? 50 : Number(limitValues[0]);
        if (limitValues.length > 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
          sendJson(
            response,
            400,
            {
              error: {
                code: "INVALID_LIMIT",
                message: "Notice notification limit must be between 1 and 100.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        try {
          const items = await noticeBoardStore.getNotificationInbox({
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            userId: context.actorId,
            limit,
          });
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.notice_board.notifications.read",
            "success",
            { returnedCount: items.length, tenantId: context.tenantId, workspaceId: context.workspaceId },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(response, 200, { items }, requestId, corsHeaders);
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "NOTICE_NOTIFICATIONS_UNAVAILABLE",
                message: "Notice notifications could not be loaded.",
              },
            },
            requestId,
            corsHeaders,
          );
        }
        return;
      }

      if (request.method === "GET" && pathname === NOTICE_BOARD_PATH) {
        const limitValues = searchParams.getAll("limit");
        const searchValues = searchParams.getAll("q");
        const limit = limitValues.length === 0 ? 100 : Number(limitValues[0]);
        const search = searchValues.length === 0 ? "" : searchValues[0].trim();
        if (limitValues.length > 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
          sendJson(
            response,
            400,
            { error: { code: "INVALID_LIMIT", message: "Notice feed limit must be between 1 and 200." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (searchValues.length > 1 || search.length > 120) {
          sendJson(
            response,
            400,
            {
              error: {
                code: "INVALID_SEARCH",
                message: "Notice search must be a single term of at most 120 characters.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        try {
          const items = await noticeBoardStore.getFeed({
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            userId: context.actorId,
            roles: context.role ? [context.role] : [],
            limit,
            search,
          });
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.notice_board.feed.read",
            "success",
            { returnedCount: items.length, tenantId: context.tenantId, workspaceId: context.workspaceId },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(response, 200, { items }, requestId, corsHeaders);
        } catch {
          sendJson(
            response,
            503,
            { error: { code: "NOTICE_FEED_UNAVAILABLE", message: "Notice feed could not be loaded." } },
            requestId,
            corsHeaders,
          );
        }
        return;
      }

      if (request.method !== "POST") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "Notice Board mutations accept POST only." } },
          requestId,
          { ...corsHeaders, Allow: "POST" },
        );
        return;
      }
      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CSRF_UNAVAILABLE",
              message: "Notice Board mutations require browser-session protection.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        sendJson(
          response,
          503,
          { error: { code: "CSRF_UNAVAILABLE", message: "Notice Board request protection is unavailable." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      let result;
      let action;
      try {
        if (pathname === NOTICE_BOARD_PATH) {
          const body = await readCanonicalJsonObject(request, 24_576);
          result = await noticeBoardStore.create({
            ...body,
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            createdBy: context.actorId,
          });
          action = "admin.notice_board.created";
        } else if (noticeMutationMatch?.[2] === "publish") {
          result = await noticeBoardStore.publish({
            noticeId: noticeMutationMatch[1],
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
          });
          action = "admin.notice_board.published";
        } else if (noticeMutationMatch?.[2] === "archive") {
          result = await noticeBoardStore.archive({
            noticeId: noticeMutationMatch[1],
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
          });
          action = "admin.notice_board.archived";
        } else if (noticeNotificationMutationMatch) {
          result = await noticeBoardStore.markNotificationRead({
            notificationId: noticeNotificationMutationMatch[1],
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            userId: context.actorId,
          });
          action = "admin.notice_board.notification.read";
        } else if (noticeMutationMatch?.[2] === "acknowledgement") {
          result = await noticeBoardStore.acknowledge({
            noticeId: noticeMutationMatch[1],
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            userId: context.actorId,
            roles: context.role ? [context.role] : [],
          });
          action = "admin.notice_board.acknowledged";
        } else {
          sendJson(
            response,
            404,
            { error: { code: "NOT_FOUND", message: "Notice Board operation was not found." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          action,
          "success",
          { tenantId: context.tenantId, workspaceId: context.workspaceId },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          pathname === NOTICE_BOARD_PATH ? 201 : 200,
          { item: result },
          requestId,
          corsHeaders,
        );
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.notice_board.mutation.failed",
          "failure",
          { tenantId: context.tenantId, workspaceId: context.workspaceId },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          400,
          {
            error: {
              code: "NOTICE_OPERATION_REJECTED",
              message: "Notice Board operation could not be completed.",
            },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === WOOCOMMERCE_STORES_PATH || woocommerceStoreMutationMatch) {
      if (!woocommerceStoreRegistry) {
        sendJson(
          response,
          503,
          {
            error: {
              code: "WOOCOMMERCE_UNAVAILABLE",
              message: "WooCommerce store management is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let context;
      try {
        context = requireCoreRequestContext(request);
      } catch {
        sendJson(
          response,
          403,
          {
            error: {
              code: "WORKSPACE_CONTEXT_REQUIRED",
              message: "A verified active workspace session is required.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (request.method === "GET" && pathname === WOOCOMMERCE_STORES_PATH) {
        const values = searchParams.getAll("limit");
        const limit = values.length === 0 ? 50 : Number(values[0]);
        if (values.length > 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
          sendJson(
            response,
            400,
            { error: { code: "INVALID_LIMIT", message: "Store listing limit must be between 1 and 100." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        try {
          const items = await woocommerceStoreRegistry.listForWorkspace({
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            limit,
          });
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.woocommerce.stores.read",
            "success",
            { returnedCount: items.length, tenantId: context.tenantId, workspaceId: context.workspaceId },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(response, 200, { items }, requestId, corsHeaders);
        } catch {
          sendJson(
            response,
            503,
            { error: { code: "WOOCOMMERCE_STORES_UNAVAILABLE", message: "Stores could not be listed." } },
            requestId,
            corsHeaders,
          );
        }
        return;
      }

      if (request.method !== "POST") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "WooCommerce store mutations accept POST only." } },
          requestId,
          { ...corsHeaders, Allow: "POST" },
        );
        return;
      }
      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CSRF_UNAVAILABLE",
              message: "Store mutations require browser-session protection.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        sendJson(
          response,
          503,
          { error: { code: "CSRF_UNAVAILABLE", message: "Store request protection is unavailable." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      try {
        const body = await readCanonicalJsonObject(request, 8_192);
        let item;
        let action;
        if (pathname === WOOCOMMERCE_STORES_PATH) {
          item = await woocommerceStoreRegistry.register({
            storeUrl: body.storeUrl,
            consumerKeyReference: body.consumerKeyReference,
            consumerSecretReference: body.consumerSecretReference,
            webhookSecretReference: body.webhookSecretReference,
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
          });
          action = "admin.woocommerce.store.registered";
        } else if (woocommerceStoreMutationMatch) {
          item = await woocommerceStoreRegistry.setStatus({
            storeId: woocommerceStoreMutationMatch[1],
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
            status: body.status,
          });
          if (!item) {
            sendJson(
              response,
              404,
              { error: { code: "STORE_NOT_FOUND", message: "Store was not found in this workspace." } },
              requestId,
              corsHeaders,
            );
            return;
          }
          action = "admin.woocommerce.store.status_changed";
        } else {
          sendJson(
            response,
            404,
            { error: { code: "NOT_FOUND", message: "WooCommerce store operation was not found." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          action,
          "success",
          { tenantId: context.tenantId, workspaceId: context.workspaceId },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          pathname === WOOCOMMERCE_STORES_PATH ? 201 : 200,
          { item },
          requestId,
          corsHeaders,
        );
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.woocommerce.store.mutation.failed",
          "failure",
          { tenantId: context.tenantId, workspaceId: context.workspaceId },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          400,
          {
            error: {
              code: "WOOCOMMERCE_STORE_OPERATION_REJECTED",
              message: "WooCommerce store operation could not be completed.",
            },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === DEVELOPER_API_KEYS_PATH || developerKeyMutationMatch) {
      if (!developerApiKeyService) {
        sendJson(
          response,
          503,
          {
            error: {
              code: "DEVELOPER_PLATFORM_UNAVAILABLE",
              message: "Developer API-key management is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let context;
      try {
        context = requireCoreRequestContext(request);
      } catch {
        sendJson(
          response,
          403,
          {
            error: {
              code: "WORKSPACE_CONTEXT_REQUIRED",
              message: "A verified active workspace session is required.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (request.method === "GET" && pathname === DEVELOPER_API_KEYS_PATH) {
        const values = searchParams.getAll("limit");
        const limit = values.length === 0 ? 50 : Number(values[0]);
        if (values.length > 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
          sendJson(
            response,
            400,
            { error: { code: "INVALID_LIMIT", message: "API-key listing limit must be between 1 and 100." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        try {
          const items = await developerApiKeyService.list({
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            limit,
          });
          const recorded = await recordAdminAttempt(
            auditWriter,
            principal,
            pathname,
            requestId,
            "admin.developer_api_keys.read",
            "success",
            { returnedCount: items.length, tenantId: context.tenantId, workspaceId: context.workspaceId },
          );
          if (!recorded) {
            auditUnavailable(response, requestId, corsHeaders);
            return;
          }
          sendJson(response, 200, { items }, requestId, corsHeaders);
        } catch {
          sendJson(
            response,
            503,
            { error: { code: "DEVELOPER_API_KEYS_UNAVAILABLE", message: "API keys could not be listed." } },
            requestId,
            corsHeaders,
          );
        }
        return;
      }

      if (request.method !== "POST") {
        sendJson(
          response,
          405,
          { error: { code: "METHOD_NOT_ALLOWED", message: "Developer API-key mutations accept POST only." } },
          requestId,
          { ...corsHeaders, Allow: "POST" },
        );
        return;
      }
      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CSRF_UNAVAILABLE",
              message: "API-key mutations require browser-session protection.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        sendJson(
          response,
          503,
          { error: { code: "CSRF_UNAVAILABLE", message: "API-key request protection is unavailable." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      let result;
      let action;
      try {
        if (pathname === DEVELOPER_API_KEYS_PATH) {
          const body = await readCanonicalJsonObject(request, 8_192);
          result = await developerApiKeyService.issue({
            environment: body.environment,
            scopes: body.scopes,
            expiresAt: body.expiresAt,
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            actorId: context.actorId,
          });
          action = "admin.developer_api_key.created";
        } else if (developerKeyMutationMatch[2] === "rotate") {
          result = await developerApiKeyService.rotate({
            keyId: developerKeyMutationMatch[1],
            actorId: context.actorId,
          });
          action = "admin.developer_api_key.rotated";
        } else if (developerKeyMutationMatch[2] === "revoke") {
          result = await developerApiKeyService.revoke({
            keyId: developerKeyMutationMatch[1],
            actorId: context.actorId,
          });
          action = "admin.developer_api_key.revoked";
        } else {
          sendJson(
            response,
            404,
            { error: { code: "NOT_FOUND", message: "Developer API-key operation was not found." } },
            requestId,
            corsHeaders,
          );
          return;
        }
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          action,
          "success",
          {
            tenantId: context.tenantId,
            workspaceId: context.workspaceId,
            ...(result?.key?.environment ? { environment: result.key.environment } : {}),
            ...(result?.key?.scopes ? { scopeCount: result.key.scopes.length } : {}),
          },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          pathname === DEVELOPER_API_KEYS_PATH || developerKeyMutationMatch?.[2] === "rotate" ? 201 : 200,
          { item: result },
          requestId,
          corsHeaders,
        );
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.developer_api_key.mutation.failed",
          "failure",
          { tenantId: context.tenantId, workspaceId: context.workspaceId },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          400,
          {
            error: {
              code: "DEVELOPER_API_KEY_OPERATION_REJECTED",
              message: "API-key operation could not be completed.",
            },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === PERMISSIONS_PATH) {
      if (typeof authorize.listPermissions !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "AUTHORIZATION_UNAVAILABLE",
              message: "Administrative permission discovery is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let permissionKeys;
      try {
        permissionKeys = await authorize.listPermissions(principal);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.permissions.read_failed",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "AUTHORIZATION_UNAVAILABLE",
              message: "Administrative permission discovery is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      const recorded = await recordAdminAttempt(
        auditWriter,
        principal,
        pathname,
        requestId,
        "admin.permissions.read",
        "success",
        { permissionCount: permissionKeys.length },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 200, { permissionKeys }, requestId, corsHeaders);
      return;
    }

    if (pathname === CONFIGURATION_PATH) {
      if (typeof configurationRegistry?.getVariables !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.unavailable",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          { error: { code: "CONFIGURATION_UNAVAILABLE", message: "Environment metadata is unavailable." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      try {
        const variables = await configurationRegistry.getVariables();
        if (!Array.isArray(variables) || variables.length > 10_000)
          throw new Error("Invalid environment metadata collection");
        const items = variables.map(projectEnvironmentVariable);
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.read.succeeded",
          "success",
          { returnedCount: items.length },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, { items }, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.read.failed",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          { error: { code: "CONFIGURATION_UNAVAILABLE", message: "Environment metadata is unavailable." } },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === CONFIGURATION_VARIABLE_REQUESTS_PATH) {
      if (typeof changeRequestService?.createRequest !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CHANGE_REQUEST_UNAVAILABLE",
              message: "Configuration variable change requests are unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "SESSION_SECURITY_UNAVAILABLE",
              message: "Browser-session protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        sendJson(
          response,
          503,
          {
            error: {
              code: "SESSION_SECURITY_UNAVAILABLE",
              message: "Browser-session protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      let body;
      try {
        body = await readCanonicalJsonObject(request);
      } catch {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "Configuration variable request is invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const allowedFields = new Set([
        "variableName",
        "classification",
        "scope",
        "environment",
        "secretReference",
        "changeReason",
      ]);
      const variableNamePattern = /^[A-Z][A-Z0-9_]{1,127}$/;
      const secretReferencePattern = /^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/;
      if (
        Object.keys(body).some((key) => !allowedFields.has(key)) ||
        Object.keys(body).length !== allowedFields.size ||
        typeof body.variableName !== "string" ||
        !variableNamePattern.test(body.variableName) ||
        !["public", "internal", "confidential", "secret"].includes(body.classification) ||
        typeof body.scope !== "string" ||
        body.scope.trim().length < 1 ||
        body.scope.length > 200 ||
        /[\u0000-\u001f]/.test(body.scope) ||
        !["development", "preview", "production"].includes(body.environment) ||
        typeof body.secretReference !== "string" ||
        !secretReferencePattern.test(body.secretReference) ||
        typeof body.changeReason !== "string" ||
        body.changeReason.trim().length < 10 ||
        body.changeReason.length > 500 ||
        /[\u0000-\u001f]/.test(body.changeReason)
      ) {
        sendJson(
          response,
          400,
          {
            error: {
              code: "BAD_REQUEST",
              message: "Variable metadata, secret reference or change reason is invalid.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      const idempotencyKey = request.headers["idempotency-key"];
      if (typeof idempotencyKey !== "string") {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "An idempotency key is required." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      try {
        const targetReference = [
          "configuration",
          "variable",
          body.variableName,
          body.scope,
          body.environment,
        ].join(":");
        const created = await changeRequestService.createRequest({
          requesterId: principal.adminUserId,
          idempotencyKey,
          operation: "environment_variable.set",
          targetReference,
          changeReason: body.changeReason,
          payload: {
            variableName: body.variableName,
            classification: body.classification,
            scope: body.scope,
            environment: body.environment,
            secretReference: body.secretReference,
          },
          requestId,
        });
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.variable.requested",
          "success",
          { changeRequestId: created.id, state: created.state, replayed: created.replayed === true },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          202,
          {
            operationId: created.id,
            state: created.state,
            acceptedAt: created.createdAt,
            replayed: created.replayed === true,
          },
          requestId,
          corsHeaders,
        );
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.variable.request_failed",
          "failure",
          { variableName: body.variableName, environment: body.environment },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "CONFIGURATION_VARIABLE_REQUEST_FAILED",
              message: "Configuration variable change request could not be recorded.",
            },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === CONFIGURATION_SYNC_PATH) {
      if (typeof changeRequestService?.createRequest !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CHANGE_REQUEST_UNAVAILABLE",
              message: "Configuration sync approval requests are unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "SESSION_SECURITY_UNAVAILABLE",
              message: "Browser-session protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        sendJson(
          response,
          503,
          {
            error: {
              code: "SESSION_SECURITY_UNAVAILABLE",
              message: "Browser-session protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      let body;
      try {
        body = await readCanonicalJsonObject(request);
      } catch {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "Configuration sync request is invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const allowedFields = new Set(["targetId", "environment", "variableReferences", "changeReason"]);
      const referencePattern = /^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/;
      if (
        Object.keys(body).some((key) => !allowedFields.has(key)) ||
        !["targetId", "environment", "variableReferences", "changeReason"].every((key) =>
          Object.hasOwn(body, key),
        ) ||
        typeof body.targetId !== "string" ||
        !/^[A-Za-z0-9_-]{1,160}$/.test(body.targetId) ||
        !["development", "preview"].includes(body.environment) ||
        !Array.isArray(body.variableReferences) ||
        body.variableReferences.length < 1 ||
        body.variableReferences.length > 25 ||
        !body.variableReferences.every(
          (reference) => typeof reference === "string" && referencePattern.test(reference),
        ) ||
        new Set(body.variableReferences).size !== body.variableReferences.length ||
        typeof body.changeReason !== "string" ||
        body.changeReason.trim().length < 10 ||
        body.changeReason.length > 500
      ) {
        sendJson(
          response,
          400,
          {
            error: {
              code: "BAD_REQUEST",
              message: "Target, environment, secret references or change reason are invalid.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (!vercelTargets.has(body.targetId)) {
        sendJson(
          response,
          403,
          {
            error: {
              code: "VERCEL_TARGET_NOT_ALLOWLISTED",
              message: "The requested Vercel project is not in the server-side allowlist.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      if (typeof configurationRegistry?.getVariables !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CONFIGURATION_UNAVAILABLE",
              message: "Authoritative environment metadata is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let selectedVariables;
      try {
        const configuredVariables = await configurationRegistry.getVariables();
        if (!Array.isArray(configuredVariables)) throw new Error("Invalid configuration inventory.");
        selectedVariables = body.variableReferences.map((reference) => {
          const matches = configuredVariables.filter(
            (variable) =>
              variable?.secretReference === reference && variable.environment === body.environment,
          );
          return matches.length === 1 ? matches[0] : null;
        });
      } catch {
        sendJson(
          response,
          503,
          {
            error: {
              code: "CONFIGURATION_UNAVAILABLE",
              message: "Authoritative environment metadata could not be verified.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      const selectedScope = selectedVariables[0]?.scope;
      if (
        selectedVariables.some(
          (variable) =>
            !variable ||
            typeof variable.name !== "string" ||
            typeof variable.classification !== "string" ||
            typeof variable.secretReference !== "string" ||
            variable.scope !== selectedScope,
        )
      ) {
        sendJson(
          response,
          400,
          {
            error: {
              code: "CONFIGURATION_REFERENCE_INVALID",
              message:
                "Every selected reference must resolve to one variable in the requested environment and scope.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      const idempotencyKey = request.headers["idempotency-key"];
      if (typeof idempotencyKey !== "string") {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "An idempotency key is required." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      try {
        const created = await changeRequestService.createRequest({
          requesterId: principal.adminUserId,
          idempotencyKey,
          operation: "environment_variable.sync",
          targetReference: `vercel:project:${body.environment}:${body.targetId}`,
          changeReason: body.changeReason,
          payload: {
            scope: selectedScope,
            target: {
              projectId: body.targetId,
              environment: body.environment,
            },
            variables: selectedVariables.map((variable) => ({
              variableName: variable.name,
              classification: variable.classification,
              secretReference: variable.secretReference,
            })),
          },
          requestId,
        });
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.sync.requested",
          "success",
          { changeRequestId: created.id, state: created.state, replayed: created.replayed === true },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          202,
          {
            operationId: created.id,
            state: created.state,
            acceptedAt: created.createdAt,
            replayed: created.replayed === true,
          },
          requestId,
          corsHeaders,
        );
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.configuration.sync.request_failed",
          "failure",
          { environment: body.environment },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: {
              code: "CONFIGURATION_SYNC_REQUEST_FAILED",
              message: "Configuration sync approval request could not be recorded.",
            },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === DEMO_DATA_OPERATIONS_PATH) {
      if (typeof demoDataRegistry?.requestOperation !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "DEMO_DATA_UNAVAILABLE",
              message: "Synthetic demo-data operations are unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (typeof sessionSecurity?.verifyMutationCsrf !== "function") {
        sendJson(
          response,
          503,
          {
            error: {
              code: "SESSION_SECURITY_UNAVAILABLE",
              message: "Browser-session protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      let csrfValid = false;
      try {
        csrfValid = (await sessionSecurity.verifyMutationCsrf(request, principal)) === true;
      } catch {
        sendJson(
          response,
          503,
          {
            error: {
              code: "SESSION_SECURITY_UNAVAILABLE",
              message: "Browser-session protection is unavailable.",
            },
          },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (!csrfValid) {
        sendJson(
          response,
          403,
          { error: { code: "CSRF_INVALID", message: "Administrative session protection failed." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      let body;
      try {
        body = await readCanonicalJsonObject(request);
      } catch {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "Demo-data operation request is invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const allowedFields = new Set(["action", "scopeId", "datasetId", "confirmation", "changeReason"]);
      if (
        Object.keys(body).some((key) => !allowedFields.has(key)) ||
        !["action", "scopeId", "datasetId", "changeReason"].every((key) => Object.hasOwn(body, key)) ||
        typeof body.action !== "string" ||
        typeof body.scopeId !== "string" ||
        typeof body.datasetId !== "string" ||
        typeof body.changeReason !== "string" ||
        (body.confirmation !== undefined && typeof body.confirmation !== "string")
      ) {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "Demo-data operation fields are invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      const idempotencyKey = request.headers["idempotency-key"];
      if (typeof idempotencyKey !== "string") {
        sendJson(
          response,
          400,
          { error: { code: "BAD_REQUEST", message: "An idempotency key is required." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      if (body.action === "remove") {
        let removePermitted = false;
        try {
          removePermitted = await authorize(principal, "admin:demo-data:remove");
        } catch {
          sendJson(
            response,
            503,
            {
              error: {
                code: "AUTHORIZATION_UNAVAILABLE",
                message: "Administrative authorization is unavailable.",
              },
            },
            requestId,
            corsHeaders,
          );
          return;
        }
        if (removePermitted !== true) {
          sendJson(
            response,
            403,
            { error: { code: "FORBIDDEN", message: "Dataset removal permission is required." } },
            requestId,
            corsHeaders,
          );
          return;
        }
      }

      try {
        const operation = await demoDataRegistry.requestOperation({
          ...body,
          actorId: principal.adminUserId,
          idempotencyKey,
          requestId,
        });
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.demo_data.operation.accepted",
          "success",
          { action: body.action, operationId: operation.operationId, replayed: operation.replayed === true },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 202, operation, requestId, corsHeaders);
      } catch (error) {
        const status = Number.isInteger(error?.status) ? error.status : 503;
        const code = typeof error?.code === "string" ? error.code : "DEMO_DATA_OPERATION_FAILED";
        const message =
          status === 400 || status === 404 || status === 409 || status === 503
            ? error.message
            : "Synthetic demo-data operation could not be completed.";
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.demo_data.operation.failed",
          "failure",
          { action: body.action, code },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, status, { error: { code, message } }, requestId, corsHeaders);
      }
      return;
    }

    if (pathname === DEMO_DATA_PATH) {
      if (typeof demoDataRegistry?.getSnapshot !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.demo_data.unavailable",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: { code: "DEMO_DATA_UNAVAILABLE", message: "Synthetic demo-data metadata is unavailable." },
          },
          requestId,
          corsHeaders,
        );
        return;
      }

      try {
        const snapshot = projectDemoDataSnapshot(await demoDataRegistry.getSnapshot());
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.demo_data.read.succeeded",
          "success",
          { returnedCount: snapshot.datasets.length },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, snapshot, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.demo_data.read.failed",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          {
            error: { code: "DEMO_DATA_UNAVAILABLE", message: "Synthetic demo-data metadata is unavailable." },
          },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (pathname === CHANGE_REQUESTS_PATH) {
      if (typeof changeRequestService?.listRequests !== "function") {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.list.unavailable",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          { error: { code: "CHANGE_REQUESTS_UNAVAILABLE", message: "Change-request queue is unavailable." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      const requestedState = searchParams.get("state");
      if (requestedState && !CHANGE_REQUEST_STATES.has(requestedState)) {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.list.invalid_filter",
          "denied",
          { filterType: "state" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          400,
          { error: { code: "INVALID_FILTER", message: "Change-request state filter is invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }

      try {
        const state = requestedState || undefined;
        const records = await changeRequestService.listRequests({ state, limit: 100 });
        if (!Array.isArray(records) || records.length > 100) throw new Error("Invalid change-request queue");
        const items = records.map(projectChangeRequestSummary);
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.list.succeeded",
          "success",
          { returnedCount: items.length },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(response, 200, { items }, requestId, corsHeaders);
      } catch {
        const recorded = await recordAdminAttempt(
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.change_request.list.failed",
          "failure",
          {},
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          503,
          { error: { code: "CHANGE_REQUESTS_UNAVAILABLE", message: "Change-request queue is unavailable." } },
          requestId,
          corsHeaders,
        );
      }
      return;
    }

    if (!registry || typeof registry.getModules !== "function") {
      const recorded = await recordAdminAttempt(
        auditWriter,
        principal,
        pathname,
        requestId,
        "admin.registry.unavailable",
        "failure",
        {},
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        503,
        {
          error: {
            code: "REGISTRY_UNAVAILABLE",
            message: "Authoritative module registry is not configured.",
          },
        },
        requestId,
        corsHeaders,
      );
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
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.read.succeeded",
          "success",
          { verifiedBuilt, totalModules: 24 },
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
          auditWriter,
          principal,
          pathname,
          requestId,
          "admin.read.invalid_filter",
          "denied",
          { filterType: status ? "status" : "query" },
        );
        if (!recorded) {
          auditUnavailable(response, requestId, corsHeaders);
          return;
        }
        sendJson(
          response,
          400,
          { error: { code: "INVALID_FILTER", message: "Module filters are invalid." } },
          requestId,
          corsHeaders,
        );
        return;
      }
      const normalizedQuery = query.trim().toLocaleLowerCase();
      const items = modules.filter((module) => {
        const statusMatches = !status || module.status === status;
        const queryMatches =
          !normalizedQuery ||
          `${module.id} ${module.name} ${module.owner ?? ""}`.toLocaleLowerCase().includes(normalizedQuery);
        return statusMatches && queryMatches;
      });
      const recorded = await recordAdminAttempt(
        auditWriter,
        principal,
        pathname,
        requestId,
        "admin.read.succeeded",
        "success",
        { returnedCount: items.length },
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(response, 200, { items, total: items.length }, requestId, corsHeaders);
    } catch {
      const recorded = await recordAdminAttempt(
        auditWriter,
        principal,
        pathname,
        requestId,
        "admin.registry.failed",
        "failure",
        {},
      );
      if (!recorded) {
        auditUnavailable(response, requestId, corsHeaders);
        return;
      }
      sendJson(
        response,
        503,
        { error: { code: "REGISTRY_UNAVAILABLE", message: "Authoritative module data is unavailable." } },
        requestId,
        corsHeaders,
      );
    }
  });
}
