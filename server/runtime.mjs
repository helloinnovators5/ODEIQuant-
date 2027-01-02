import { createAdminServer } from "./app.mjs";
import { createPostgresAuditWriter } from "./adapters/postgres-audit.mjs";
import { createPostgresAuthorizer } from "./adapters/postgres-authorization.mjs";
import { createPostgresPool } from "./adapters/postgres-registry.mjs";
import { createPostgresRegistry } from "./adapters/postgres-registry.mjs";
import { createOidcBearerAuthenticator } from "./adapters/oidc-authentication.mjs";
import { createPostgresConfigurationRegistry } from "./adapters/postgres-configuration.mjs";
import { createPostgresDemoDataRegistry } from "./adapters/postgres-demo-data.mjs";
import { createPostgresDemoMarketDataFixtureStore } from "./adapters/postgres-demo-market-data-fixtures.mjs";
import { createQuantMarketDataFixtureProvider } from "./modules/demo-market-data-fixture-provider.mjs";
import { createPostgresNoticeBoardStore } from "./adapters/postgres-notice-board.mjs";
import { createPostgresWooCommerceStoreRegistry } from "./adapters/postgres-woocommerce-stores.mjs";
import { createPostgresDeveloperApiKeyRepository } from "./adapters/postgres-developer-api-keys.mjs";
import { createDeveloperApiKeyService } from "./modules/developer-api-keys.mjs";
import { createPostgresChangeRequestService } from "./adapters/postgres-change-requests.mjs";
import { createPostgresVercelEnvironmentSyncStore } from "./adapters/postgres-vercel-environment-sync.mjs";
import { createPostgresBillingStore } from "./adapters/postgres-billing.mjs";
import { createVercelEnvironmentSyncWorker } from "./modules/vercel-environment-sync.mjs";
import { createPostgresAdminSessionService } from "./adapters/postgres-admin-sessions.mjs";
import { createPostgresAdminSessionWorkspaceService } from "./adapters/postgres-admin-session-workspaces.mjs";
import { createAdminSessionBootstrap } from "./adapters/admin-session-bootstrap.mjs";
import { createAdminSessionRequestSecurity } from "./adapters/admin-session-request-security.mjs";
import { createPostgresTenantWorkspaceResolver } from "./adapters/postgres-tenant-workspaces.mjs";
import { attachCoreRequestContext } from "./modules/core-context.mjs";
import { createMongoRuntime } from "./adapters/mongodb-runtime.mjs";
import { createMongoAdminOidcRuntimeLogin } from "./adapters/admin-oidc-runtime.mjs";
import {
  createEnvironmentAesGcmKms,
  createEnvironmentOidcClientSecretProvider,
} from "./adapters/environment-oidc-secrets.mjs";
import { evaluateWalkForwardBacktest } from "./modules/walk-forward-backtesting.mjs";
import { evaluateAndRecordWalkForwardBacktest as evaluateAndRecordWalkForwardBacktestModule } from "./modules/walk-forward-experiment.mjs";
import { createWebhookIngress } from "./modules/webhook-ingress.mjs";
import { createWebhookInboxWorker } from "./modules/webhook-inbox-worker.mjs";
import { createWooCommerceWebhookProvider } from "./modules/woocommerce-webhook-provider.mjs";
import { executePaperWorkflow } from "./modules/execution-workflow.mjs";
import {
  createPaperTradingQualificationEvaluator,
  evaluatePaperTradingQualification,
} from "./modules/paper-trading-qualification.mjs";
import { createAccountReservationExpiryWorker as createAccountReservationExpiryWorkerModule } from "./modules/account-reservation-expiry-worker.mjs";
import {
  postSettledSettlementToLedger,
  reconcileSettledLedgerPostings,
} from "./modules/settlement-ledger-posting.mjs";
import { createSettlementLedgerReconciliationWorker as createSettlementLedgerReconciliationWorkerModule } from "./modules/settlement-ledger-reconciliation-worker.mjs";

function mergeDemoDataFixtureProviders(additional = {}) {
  if (
    !additional ||
    typeof additional !== "object" ||
    Array.isArray(additional) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(additional))
  ) {
    throw new TypeError("demoDataFixtureProviders must be a plain provider registry.");
  }
  const providers = Object.create(null);
  providers["quant-market-data"] = createQuantMarketDataFixtureProvider();
  const descriptors = Object.getOwnPropertyDescriptors(additional);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      !/^[a-z][a-z0-9._-]{1,63}$/.test(key) ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError("demoDataFixtureProviders must contain valid own provider records.");
    }
    if (Object.hasOwn(providers, key)) {
      throw new TypeError("A built-in demo-data fixture provider cannot be replaced.");
    }
    providers[key] = descriptor.value;
  }
  return Object.freeze(providers);
}

export function parseAllowedWooCommerceStoreHosts(value = "") {
  if (typeof value !== "string") {
    throw new Error("WOOCOMMERCE_ALLOWED_STORE_HOSTS must be a comma-separated hostname list.");
  }
  if (value.trim() === "") return [];
  const hosts = value.split(",").map((host) => host.trim().toLowerCase());
  const hostnamePattern = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
  if (
    hosts.length > 500 ||
    hosts.some(
      (host) =>
        !hostnamePattern.test(host) ||
        /^\d+(?:\.\d+){3}$/.test(host) ||
        host === "localhost" ||
        host.endsWith(".localhost") ||
        host.endsWith(".local") ||
        host.endsWith(".internal"),
    ) ||
    new Set(hosts).size !== hosts.length
  ) {
    throw new Error("WOOCOMMERCE_ALLOWED_STORE_HOSTS contains invalid or duplicate hostnames.");
  }
  return hosts;
}

export function parseAllowedDeveloperApiScopes(value = "") {
  if (typeof value !== "string") {
    throw new Error("DEVELOPER_API_ALLOWED_SCOPES must be a comma-separated scope list.");
  }
  if (value.trim() === "") return [];
  const scopes = value.split(",").map((scope) => scope.trim());
  if (
    scopes.length > 64 ||
    scopes.some((scope) => !/^[a-z][a-z0-9:._-]{1,95}$/.test(scope)) ||
    new Set(scopes).size !== scopes.length
  ) {
    throw new Error("DEVELOPER_API_ALLOWED_SCOPES contains invalid or duplicate scopes.");
  }
  return scopes;
}

export function parseDeveloperApiQuotaPolicy(env = {}) {
  const sandboxLimit = env.DEVELOPER_API_SANDBOX_QUOTA_LIMIT;
  const productionLimit = env.DEVELOPER_API_PRODUCTION_QUOTA_LIMIT;
  const windowDurationMs = env.DEVELOPER_API_QUOTA_WINDOW_MS;
  const configured = [sandboxLimit, productionLimit, windowDurationMs].some(
    (value) => value !== undefined && value !== "",
  );
  if (!configured) return undefined;
  const parsePositiveInteger = (value, name, maximum) => {
    if (
      typeof value !== "string" ||
      !/^[1-9][0-9]*$/.test(value) ||
      !Number.isSafeInteger(Number(value)) ||
      Number(value) > maximum
    ) {
      throw new Error(`${name} must be a positive integer no greater than ${maximum}.`);
    }
    return Number(value);
  };
  if (sandboxLimit === undefined || productionLimit === undefined || windowDurationMs === undefined) {
    throw new Error(
      "Developer API quota policy requires sandbox limit, production limit and window duration together.",
    );
  }
  const limits = Object.freeze({
    sandbox: parsePositiveInteger(sandboxLimit, "DEVELOPER_API_SANDBOX_QUOTA_LIMIT", 1_000_000_000),
    production: parsePositiveInteger(productionLimit, "DEVELOPER_API_PRODUCTION_QUOTA_LIMIT", 1_000_000_000),
  });
  const window = parsePositiveInteger(windowDurationMs, "DEVELOPER_API_QUOTA_WINDOW_MS", 86_400_000);
  if (window < 1_000) {
    throw new Error("DEVELOPER_API_QUOTA_WINDOW_MS must be at least 1000 milliseconds.");
  }
  return async ({ environment } = {}) => {
    if (!Object.hasOwn(limits, environment)) {
      throw new TypeError("Developer API quota environment is invalid.");
    }
    return Object.freeze({ limit: limits[environment], windowDurationMs: window });
  };
}

export function parseAllowedVercelTargets(value = "") {
  if (typeof value !== "string") {
    throw new Error("VERCEL_ALLOWED_PROJECT_IDS must be a comma-separated project ID list.");
  }
  if (value.trim() === "") return [];

  const targets = value.split(",").map((target) => target.trim());
  if (targets.some((target) => !/^[A-Za-z0-9_-]{1,160}$/.test(target))) {
    throw new Error("VERCEL_ALLOWED_PROJECT_IDS contains an invalid project ID.");
  }
  return [...new Set(targets)];
}

function parseAllowedOrigins(value = "") {
  if (typeof value !== "string")
    throw new Error("ADMIN_ALLOWED_ORIGINS must be a comma-separated origin list.");
  if (value.trim() === "") return [];

  return [
    ...new Set(
      value.split(",").map((entry) => {
        const origin = entry.trim();
        let parsed;
        try {
          parsed = new URL(origin);
        } catch {
          throw new Error("ADMIN_ALLOWED_ORIGINS contains an invalid origin.");
        }
        const localHttp =
          parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
        if (
          (parsed.protocol !== "https:" && !localHttp) ||
          parsed.origin !== origin ||
          parsed.username ||
          parsed.password ||
          parsed.pathname !== "/" ||
          parsed.search ||
          parsed.hash
        ) {
          throw new Error(
            "ADMIN_ALLOWED_ORIGINS must contain exact HTTPS origins (or loopback HTTP origins).",
          );
        }
        return origin;
      }),
    ),
  ];
}

function parseOidcAmr(value = "") {
  if (typeof value !== "string") throw new Error("OIDC_REQUIRED_AMR must be a comma-separated method list.");
  if (value.trim() === "") return [];
  const methods = value.split(",").map((entry) => entry.trim());
  if (
    methods.length > 10 ||
    methods.some((entry) => !/^[A-Za-z0-9._:-]{1,80}$/.test(entry)) ||
    new Set(methods).size !== methods.length
  ) {
    throw new Error("OIDC_REQUIRED_AMR contains invalid or duplicate methods.");
  }
  return methods;
}

function hasCompleteMongoOidcConfig(env, allowedOrigins) {
  const required = [
    env.OIDC_ISSUER,
    env.OIDC_CLIENT_ID,
    env.OIDC_AUDIENCE,
    env.OIDC_JWKS_URL,
    env.OIDC_CLIENT_SECRET,
    env.OIDC_AUTHORIZATION_ENDPOINT,
    env.OIDC_TOKEN_ENDPOINT,
    env.OIDC_JWKS_URI,
    env.OIDC_REDIRECT_URI,
    env.OIDC_STATE_ENCRYPTION_KEY,
    env.OIDC_STATE_ENCRYPTION_KEY_ID,
  ];
  const hasMfaPolicy =
    (typeof env.OIDC_REQUIRED_ACR === "string" && env.OIDC_REQUIRED_ACR.trim().length > 0) ||
    (typeof env.OIDC_REQUIRED_AMR === "string" && env.OIDC_REQUIRED_AMR.trim().length > 0);
  return (
    allowedOrigins.length > 0 &&
    hasMfaPolicy &&
    required.every((value) => typeof value === "string" && value.trim().length > 0)
  );
}

function createEnvironmentMongoOidcLogin({ env, mongoRuntimePromise, sessionBootstrap, allowedOrigins }) {
  const issuer = env.OIDC_ISSUER;
  const clientId = env.OIDC_CLIENT_ID;
  const authorizationEndpoint = env.OIDC_AUTHORIZATION_ENDPOINT;
  const tokenEndpoint = env.OIDC_TOKEN_ENDPOINT;
  const jwksUri = env.OIDC_JWKS_URI;
  const redirectUri = env.OIDC_REDIRECT_URI;
  const authorizationOrigins = parseAllowedOrigins(
    env.OIDC_AUTHORIZATION_ORIGINS ?? new URL(authorizationEndpoint).origin,
  );
  const defaultEndpointOrigins = [
    ...new Set([new URL(issuer).origin, new URL(tokenEndpoint).origin, new URL(jwksUri).origin]),
  ].join(",");
  const allowedEndpointOrigins = parseAllowedOrigins(
    env.OIDC_ALLOWED_ENDPOINT_ORIGINS ?? defaultEndpointOrigins,
  );
  const requiredAmr = parseOidcAmr(env.OIDC_REQUIRED_AMR ?? "");
  const requiredAcr =
    typeof env.OIDC_REQUIRED_ACR === "string" && env.OIDC_REQUIRED_ACR.trim() !== ""
      ? env.OIDC_REQUIRED_ACR.trim()
      : undefined;
  const kms = createEnvironmentAesGcmKms({
    keyBase64: env.OIDC_STATE_ENCRYPTION_KEY,
    keyReference: env.OIDC_STATE_ENCRYPTION_KEY_ID,
  });
  const clientSecretProvider = createEnvironmentOidcClientSecretProvider(env);
  const ttlSeconds = env.OIDC_LOGIN_TTL_SECONDS === undefined ? 300 : Number(env.OIDC_LOGIN_TTL_SECONDS);
  const maxAuthenticationAgeSeconds =
    env.OIDC_MAX_AUTHENTICATION_AGE_SECONDS === undefined
      ? 300
      : Number(env.OIDC_MAX_AUTHENTICATION_AGE_SECONDS);
  const timeoutMs = env.OIDC_REQUEST_TIMEOUT_MS === undefined ? 5_000 : Number(env.OIDC_REQUEST_TIMEOUT_MS);
  let loginPromise;
  const getLogin = () => {
    if (!loginPromise) {
      loginPromise = mongoRuntimePromise.then((mongo) =>
        createMongoAdminOidcRuntimeLogin({
          client: mongo.client,
          transactions: mongo.oidcTransactions,
          adminUsers: mongo.adminUsers,
          auditWriter: mongo.audit,
          sessionBootstrap,
          workspaceInvitations: mongo.workspaceInvitations,
          allowedOrigins,
          kms,
          clientSecretProvider,
          issuer,
          clientId,
          authorizationEndpoint,
          tokenEndpoint,
          jwksUri,
          redirectUri,
          authorizationOrigins,
          allowedEndpointOrigins,
          requiredAcr,
          requiredAmr,
          ttlSeconds,
          maxAuthenticationAgeSeconds,
          timeoutMs,
          redirectTo: env.OIDC_REDIRECT_TO ?? "/admin",
        }),
      );
    }
    return loginPromise;
  };
  return Object.freeze({
    authorizationOrigins: Object.freeze(authorizationOrigins),
    redirectUri,
    beginLogin: async (input) => (await getLogin()).beginLogin(input),
    callback: Object.freeze({ handle: async (request) => (await getLogin()).callback.handle(request) }),
  });
}

/**
 * Build the HTTP runtime from server-only environment configuration.
 * Authentication may be injected or wired to an externally operated OIDC
 * issuer. It exposes the session bootstrap/security services to a trusted login
 * integration, but deliberately does not invent an ODEI ID callback or login flow.
 */
export function createServerRuntime({
  env = process.env,
  authenticate,
  PoolClass,
  MongoClientClass,
  oidcLogin,
  oidcLoginFactory,
  webhookProviders = [],
  woocommerceWebhookSecretResolver,
  woocommerceWebhookDispatch,
  vercelSecretResolver,
  vercelClient,
  vercelSyncAudit,
  demoDataFixtureProviders = {},
} = {}) {
  const hasPaperEvidenceKeyConfig =
    env.PAPER_TRADING_EVIDENCE_PUBLIC_KEY !== undefined || env.PAPER_TRADING_EVIDENCE_KEY_ID !== undefined;
  const paperTradingQualificationEvaluator = hasPaperEvidenceKeyConfig
    ? createPaperTradingQualificationEvaluator({
        publicKeyPem: env.PAPER_TRADING_EVIDENCE_PUBLIC_KEY,
        keyId: env.PAPER_TRADING_EVIDENCE_KEY_ID,
      })
    : (input) => evaluatePaperTradingQualification(input);
  const allowedOrigins = parseAllowedOrigins(env.ADMIN_ALLOWED_ORIGINS ?? "");
  const allowedVercelTargets = parseAllowedVercelTargets(env.VERCEL_ALLOWED_PROJECT_IDS ?? "");
  const allowedDeveloperApiScopes = parseAllowedDeveloperApiScopes(env.DEVELOPER_API_ALLOWED_SCOPES ?? "");
  const resolveDeveloperApiQuota = parseDeveloperApiQuotaPolicy(env);
  const allowedWooCommerceStoreHosts = parseAllowedWooCommerceStoreHosts(
    env.WOOCOMMERCE_ALLOWED_STORE_HOSTS ?? "",
  );
  const resolvedDemoDataFixtureProviders = mergeDemoDataFixtureProviders(demoDataFixtureProviders);
  const pool = env.DATABASE_URL ? createPostgresPool({ env, PoolClass }) : null;
  const mongoConfigured = typeof env.MONGODB_URI === "string" && env.MONGODB_URI.trim().length > 0;
  if (mongoConfigured && typeof MongoClientClass !== "function") {
    throw new Error("MONGODB_URI requires an injected MongoDB driver MongoClient class.");
  }
  if (mongoConfigured && typeof env.MONGODB_DATABASE !== "string") {
    throw new Error("MONGODB_DATABASE is required when MONGODB_URI is configured.");
  }
  const mongoRuntimePromise = mongoConfigured
    ? createMongoRuntime({
        uri: env.MONGODB_URI,
        databaseName: env.MONGODB_DATABASE,
        MongoClientClass,
      })
    : null;

  if (!Array.isArray(webhookProviders) || webhookProviders.length > 20) {
    throw new TypeError("webhookProviders must be an array containing at most 20 provider adapters.");
  }
  const hasWooCommerceWebhookSecretResolver = woocommerceWebhookSecretResolver !== undefined;
  const hasWooCommerceWebhookDispatch = woocommerceWebhookDispatch !== undefined;
  if (hasWooCommerceWebhookSecretResolver !== hasWooCommerceWebhookDispatch) {
    throw new TypeError(
      "WooCommerce webhook runtime wiring requires both a server-side secret resolver and an idempotent dispatcher.",
    );
  }
  if (hasWooCommerceWebhookSecretResolver) {
    if (
      typeof woocommerceWebhookSecretResolver?.resolve !== "function" ||
      typeof woocommerceWebhookDispatch !== "function"
    ) {
      throw new TypeError("WooCommerce webhook runtime dependencies are invalid.");
    }
    if (!pool || !mongoConfigured || allowedWooCommerceStoreHosts.length === 0) {
      throw new Error(
        "WooCommerce webhook runtime wiring requires PostgreSQL, MongoDB and an explicit store-host allowlist.",
      );
    }
    if (webhookProviders.length >= 20) {
      throw new RangeError("The combined webhook provider limit is 20.");
    }
  }
  const providerIds = new Set();
  for (const provider of webhookProviders) {
    if (
      !provider ||
      typeof provider !== "object" ||
      typeof provider.providerId !== "string" ||
      !/^[a-z0-9][a-z0-9._-]{0,63}$/.test(provider.providerId) ||
      typeof provider.verifyRequest !== "function" ||
      typeof provider.dispatch !== "function" ||
      providerIds.has(provider.providerId)
    ) {
      throw new TypeError("Each webhook provider requires a unique normalized ID, verifier and dispatcher.");
    }
    providerIds.add(provider.providerId);
  }
  if (webhookProviders.length > 0 && !mongoConfigured) {
    throw new Error("Webhook providers require the durable MongoDB replay-protection runtime.");
  }

  const registry = pool ? createPostgresRegistry(pool) : undefined;
  const configurationRegistry = pool ? createPostgresConfigurationRegistry(pool) : undefined;
  const demoDataRegistry = pool
    ? createPostgresDemoDataRegistry(pool, { fixtureProviders: resolvedDemoDataFixtureProviders })
    : undefined;
  const demoMarketDataFixtures = pool ? createPostgresDemoMarketDataFixtureStore(pool) : undefined;
  const noticeBoardStore = pool ? createPostgresNoticeBoardStore(pool) : undefined;
  const woocommerceStoreRegistry = pool
    ? createPostgresWooCommerceStoreRegistry(pool, { allowedHosts: allowedWooCommerceStoreHosts })
    : undefined;
  const runtimeWebhookProviders = [...webhookProviders];
  if (hasWooCommerceWebhookSecretResolver) {
    if (providerIds.has("woocommerce")) {
      throw new Error("The WooCommerce webhook provider is already registered.");
    }
    runtimeWebhookProviders.push(
      createWooCommerceWebhookProvider({
        storeRegistry: woocommerceStoreRegistry,
        secretResolver: woocommerceWebhookSecretResolver,
        dispatch: woocommerceWebhookDispatch,
      }),
    );
  }
  const developerApiKeyRepository = mongoConfigured
    ? Object.freeze({
        create: (...args) => mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.create(...args)),
        findByPrefix: (...args) =>
          mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.findByPrefix(...args)),
        findById: (...args) => mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.findById(...args)),
        revoke: (...args) => mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.revoke(...args)),
        rotate: (...args) => mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.rotate(...args)),
        listForWorkspace: (...args) =>
          mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.listForWorkspace(...args)),
        listQuotaUsageForWorkspace: (...args) =>
          mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.listQuotaUsageForWorkspace(...args)),
        consumeQuota: (...args) =>
          mongoRuntimePromise.then((mongo) => mongo.developerApiKeys.consumeQuota(...args)),
      })
    : pool
      ? createPostgresDeveloperApiKeyRepository(pool)
      : undefined;
  const developerApiKeyService = developerApiKeyRepository
    ? createDeveloperApiKeyService({
        repository: developerApiKeyRepository,
        allowedScopes: allowedDeveloperApiScopes,
        resolveQuota: resolveDeveloperApiQuota,
      })
    : undefined;
  const changeRequestService = pool ? createPostgresChangeRequestService(pool) : undefined;
  const billingStore = pool ? createPostgresBillingStore(pool) : undefined;
  const vercelEnvironmentSyncStore = pool ? createPostgresVercelEnvironmentSyncStore(pool) : undefined;
  const vercelSyncDependencies = [vercelSecretResolver, vercelClient, vercelSyncAudit];
  const hasVercelSyncDependency = vercelSyncDependencies.some((dependency) => dependency !== undefined);
  if (
    hasVercelSyncDependency &&
    (!pool ||
      typeof vercelSecretResolver?.resolve !== "function" ||
      typeof vercelClient?.upsertEnvironmentVariable !== "function" ||
      typeof vercelSyncAudit !== "function")
  ) {
    throw new Error(
      "Vercel sync execution requires PostgreSQL, a server-side secret resolver, a Vercel client and an audit writer.",
    );
  }
  const vercelEnvironmentSyncWorker = hasVercelSyncDependency
    ? createVercelEnvironmentSyncWorker({
        requestStore: vercelEnvironmentSyncStore,
        secretResolver: vercelSecretResolver,
        vercelClient,
        allowedProjectIds: allowedVercelTargets,
        audit: vercelSyncAudit,
      })
    : null;
  // MongoDB is authoritative for browser sessions, workspace selection, membership resolution and RBAC.
  // PostgreSQL remains a development-only compatibility path until remaining domain repositories migrate.
  // PostgreSQL may still construct the transitional control plane when MongoDB is absent,
  // but production readiness below remains closed unless the native MongoDB runtime is present.
  // When MongoDB is configured, it always takes authority and PostgreSQL is never a fallback.
  const legacyPostgresControlPlaneAllowed = !mongoConfigured;
  const sessionService = mongoConfigured
    ? Object.freeze({
        createSession: async (identity) => (await mongoRuntimePromise).adminSessions.createSession(identity),
        getSession: async (sessionId) => (await mongoRuntimePromise).adminSessions.getSession(sessionId),
        verifyCsrfToken: async (sessionId, csrfToken) =>
          (await mongoRuntimePromise).adminSessions.verifyCsrfToken(sessionId, csrfToken),
        revokeSession: async (input) => (await mongoRuntimePromise).adminSessions.revokeSession(input),
      })
    : legacyPostgresControlPlaneAllowed && pool
      ? createPostgresAdminSessionService(pool)
      : undefined;
  const workspaceSelectionService = mongoConfigured
    ? Object.freeze({
        listWorkspaces: async (input) =>
          (await mongoRuntimePromise).adminSessionWorkspaces.listWorkspaces(input),
        selectWorkspace: async (input) =>
          (await mongoRuntimePromise).adminSessionWorkspaces.selectWorkspace(input),
      })
    : legacyPostgresControlPlaneAllowed && pool
      ? createPostgresAdminSessionWorkspaceService(pool)
      : undefined;
  const workspaceInvitations = mongoConfigured
    ? Object.freeze({
        create: async (input) => (await mongoRuntimePromise).workspaceInvitations.create(input),
        list: async (input) => (await mongoRuntimePromise).workspaceInvitations.list(input),
        revoke: async (input) => (await mongoRuntimePromise).workspaceInvitations.revoke(input),
      })
    : undefined;
  const tenantWorkspaceResolver = mongoConfigured
    ? async (...args) => (await mongoRuntimePromise).tenantWorkspaceResolver(...args)
    : legacyPostgresControlPlaneAllowed && pool
      ? createPostgresTenantWorkspaceResolver(pool)
      : undefined;
  const sessionBootstrap = sessionService ? createAdminSessionBootstrap({ sessionService }) : undefined;
  // Browser-session CSRF enforcement is enabled only when an explicit trusted
  // origin allowlist exists. A session cookie is still authoritative below:
  // without this configuration it is rejected, never downgraded to bearer auth.
  const sessionSecurity =
    sessionService && allowedOrigins.length > 0
      ? createAdminSessionRequestSecurity({
          sessionService,
          workspaceSelectionService,
          allowedOrigins,
        })
      : undefined;
  const authorize = mongoConfigured
    ? Object.assign(async (...args) => (await mongoRuntimePromise).authorizer(...args), {
        listPermissions: async (...args) => (await mongoRuntimePromise).authorizer.listPermissions(...args),
      })
    : legacyPostgresControlPlaneAllowed && pool
      ? createPostgresAuthorizer(pool)
      : undefined;
  const auditWriter = mongoConfigured
    ? Object.freeze({ write: async (event) => (await mongoRuntimePromise).audit.write(event) })
    : legacyPostgresControlPlaneAllowed && pool
      ? createPostgresAuditWriter(pool)
      : undefined;
  if (oidcLogin !== undefined && oidcLoginFactory !== undefined) {
    throw new Error("Provide either an OIDC login adapter or an OIDC login factory, not both.");
  }
  let resolvedOidcLogin = oidcLogin;
  if (oidcLoginFactory !== undefined) {
    if (typeof oidcLoginFactory !== "function" || !pool || !sessionBootstrap || !sessionSecurity) {
      throw new Error(
        "OIDC login factory requires PostgreSQL, session bootstrap and trusted browser session security.",
      );
    }
    try {
      resolvedOidcLogin = oidcLoginFactory({
        pool,
        sessionBootstrap,
        sessionSecurity,
        allowedOrigins: Object.freeze([...allowedOrigins]),
      });
    } catch {
      throw new Error("Configured OIDC login integration could not be initialized.");
    }
  } else if (
    resolvedOidcLogin === undefined &&
    mongoConfigured &&
    hasCompleteMongoOidcConfig(env, allowedOrigins)
  ) {
    if (!sessionBootstrap || !sessionSecurity) {
      throw new Error("MongoDB OIDC login requires session bootstrap and trusted browser session security.");
    }
    try {
      resolvedOidcLogin = createEnvironmentMongoOidcLogin({
        env,
        mongoRuntimePromise,
        sessionBootstrap,
        allowedOrigins: Object.freeze([...allowedOrigins]),
      });
    } catch {
      throw new Error("Environment-configured MongoDB OIDC login could not be initialized.");
    }
  }

  if (
    resolvedOidcLogin !== undefined &&
    ((!pool && !mongoConfigured) ||
      !sessionBootstrap ||
      !sessionSecurity ||
      typeof resolvedOidcLogin?.beginLogin !== "function" ||
      typeof resolvedOidcLogin?.callback?.handle !== "function" ||
      typeof resolvedOidcLogin?.redirectUri !== "string" ||
      !Array.isArray(resolvedOidcLogin?.authorizationOrigins) ||
      resolvedOidcLogin.authorizationOrigins.length < 1)
  ) {
    throw new Error(
      "OIDC browser login requires a configured native datastore, session security, an audited login adapter and trusted authorization origins.",
    );
  }

  const oidcIssuer = env.OIDC_ISSUER;
  const oidcAudience = env.OIDC_AUDIENCE;
  const oidcJwksUrl = env.OIDC_JWKS_URL;
  const oidcConfigured = [
    oidcIssuer,
    oidcAudience,
    oidcJwksUrl,
    env.OIDC_REQUIRED_ACR,
    env.OIDC_REQUIRED_AMR,
  ].some((value) => typeof value === "string" && value.trim().length > 0);
  const hasCompleteOidcConfig = [oidcIssuer, oidcAudience, oidcJwksUrl].every(
    (value) => typeof value === "string" && value.trim().length > 0,
  );

  if (
    oidcConfigured &&
    ((!pool && !mongoConfigured) || !hasCompleteOidcConfig || typeof authenticate === "function")
  ) {
    throw new Error(
      "OIDC authentication requires a native identity datastore and a complete, non-conflicting OIDC configuration.",
    );
  }

  const requiredAmr =
    typeof env.OIDC_REQUIRED_AMR === "string"
      ? env.OIDC_REQUIRED_AMR.split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      : [];
  // A loopback HTTP issuer is how a developer runs scripts/dev-oidc-issuer.mjs. It is opt-in,
  // and it can never be enabled in a production process.
  const allowInsecureLoopback = env.OIDC_ALLOW_INSECURE_LOOPBACK === "1" && env.NODE_ENV !== "production";
  const resolvedAuthenticate =
    authenticate ??
    (oidcConfigured
      ? createOidcBearerAuthenticator({
          issuer: oidcIssuer,
          audience: oidcAudience,
          jwksUrl: oidcJwksUrl,
          requiredAcr: env.OIDC_REQUIRED_ACR || undefined,
          requiredAmr,
          allowInsecureLoopback,
          ...(mongoConfigured
            ? {
                resolveAdminUser: async ({ issuer, subject }) => {
                  const admin = await (await mongoRuntimePromise).adminUsers.findOne({
                    externalIssuer: issuer,
                    externalSubject: subject,
                    active: true,
                  });
                  return admin && typeof admin.id === "string" ? { id: admin.id } : null;
                },
              }
            : { pool }),
        })
      : undefined);
  // Browser sessions take precedence when the dedicated opaque cookie is present.
  // Bearer OIDC remains available for service clients and existing integrations.
  // An invalid session cookie never falls back to bearer authentication.
  const authenticateRequest = sessionService
    ? async (request) => {
        const cookieHeader = request?.headers?.cookie;
        const hasSessionCookie =
          typeof cookieHeader === "string" &&
          cookieHeader.split(";").some((part) => part.trim().startsWith("__Host-odei_admin_session="));
        if (hasSessionCookie) {
          if (!sessionSecurity) {
            throw new Error("Administrative browser-session security is not configured.");
          }
          const principal = await sessionSecurity.authenticate(request);
          if (!principal) {
            request.coreContext = null;
            return null;
          }
          try {
            await attachCoreRequestContext(request, principal, tenantWorkspaceResolver);
          } catch {
            throw new Error("Tenant/workspace request context resolution is unavailable.");
          }
          // A valid browser session is not sufficient for tenant-scoped APIs:
          // the selected workspace must still resolve to an active database membership.
          if (!request.coreContext) return null;
          return principal;
        }
        if (typeof resolvedAuthenticate !== "function") {
          throw new Error("Administrative bearer authentication is not configured.");
        }
        return resolvedAuthenticate(request);
      }
    : resolvedAuthenticate;

  const readinessReport = async () => {
    // Production readiness represents the complete browser-admin lifecycle, not merely
    // bearer-token API availability. A production server must have PostgreSQL, the
    // trusted-origin/session-security boundary and the composed OIDC authorization-code
    // start/callback adapter before it can receive authenticated browser traffic.
    // In production, the browser's opaque session plus the composed OIDC
    // authorization-code lifecycle is the required authentication path. A
    // separate bearer-token authenticator is optional and must not be required
    // for readiness when browser authentication is correctly configured.
    const authenticationReady =
      env.NODE_ENV === "production"
        ? Boolean(sessionSecurity && resolvedOidcLogin)
        : typeof resolvedAuthenticate === "function" || Boolean(sessionSecurity && resolvedOidcLogin);
    const checks = {
      authentication: authenticationReady,
      postgres: null,
      mongodb: null,
    };
    const probes = [];
    if (pool) {
      probes.push(
        pool
          .query("SELECT 1 AS healthy")
          .then(() => {
            checks.postgres = true;
          })
          .catch(() => {
            checks.postgres = false;
          }),
      );
    } else {
      checks.postgres = false;
    }
    if (mongoRuntimePromise) {
      probes.push(
        mongoRuntimePromise
          .then(async (mongo) => {
            await mongo.ping();
            checks.mongodb = true;
          })
          .catch(() => {
            checks.mongodb = false;
          }),
      );
    } else {
      checks.mongodb = env.NODE_ENV === "production" ? false : null;
    }
    await Promise.all(probes);
    const mongoRequired = env.NODE_ENV === "production" || Boolean(mongoRuntimePromise);
    const ready =
      checks.postgres === true &&
      checks.authentication === true &&
      (!mongoRequired || checks.mongodb === true);
    return Object.freeze({ ready, checks: Object.freeze({ ...checks }) });
  };
  const readiness = async () => (await readinessReport()).ready;

  const webhookHandlers = Object.fromEntries(
    runtimeWebhookProviders.map(({ providerId, verifyRequest }) => [
      providerId,
      {
        receive: async ({ headers, rawBody }) => {
          const mongo = await mongoRuntimePromise;
          const ingress = createWebhookIngress({
            providerId,
            verifyRequest,
            inbox: mongo.webhookInbox,
          });
          return ingress.receive({ headers, rawBody });
        },
      },
    ]),
  );

  const server = createAdminServer({
    authenticate: authenticateRequest,
    authorize,
    registry,
    configurationRegistry,
    demoDataRegistry,
    changeRequestService,
    auditWriter,
    readiness,
    readinessReport,
    allowedOrigins,
    allowedVercelTargets,
    oidcLogin: resolvedOidcLogin,
    sessionSecurity,
    workspaceInvitations,
    webhookHandlers,
    developerApiKeyService,
    noticeBoardStore,
    woocommerceStoreRegistry,
  });

  return {
    server,
    readiness,
    readinessReport,
    sessionBootstrap,
    sessionSecurity,
    oidcLogin: resolvedOidcLogin,
    vercelEnvironmentSyncStore,
    auditWriter,
    billingStore,
    woocommerceStoreRegistry,
    noticeBoardStore,
    demoMarketDataFixtures,
    demoDataFixtureProviderKeys: Object.freeze(Object.keys(resolvedDemoDataFixtureProviders)),
    developerApiKeyRepository,
    developerApiKeyService,
    allowedDeveloperApiScopes: Object.freeze([...allowedDeveloperApiScopes]),
    processVercelEnvironmentSyncBatch: vercelEnvironmentSyncWorker
      ? async ({ workerId, limit, nowMs } = {}) =>
          vercelEnvironmentSyncWorker.runBatch({
            workerId,
            ...(limit === undefined ? {} : { limit }),
            ...(nowMs === undefined ? {} : { nowMs }),
          })
      : null,
    processVercelEnvironmentSyncRequest: vercelEnvironmentSyncWorker
      ? async ({ requestId, workerId } = {}) => vercelEnvironmentSyncWorker.execute({ requestId, workerId })
      : null,
    listApprovedVercelEnvironmentSyncRequestIds: vercelEnvironmentSyncStore
      ? async ({ limit, nowMs } = {}) =>
          vercelEnvironmentSyncStore.listApprovedSyncRequestIds({
            ...(limit === undefined ? {} : { limit }),
            ...(nowMs === undefined ? {} : { nowMs }),
            allowedProjectIds: allowedVercelTargets,
          })
      : null,
    workspaceSelectionService,
    workspaceInvitations,
    tenantWorkspaceResolver,
    mongoRuntime: mongoRuntimePromise,
    macControlPlaneStore: mongoRuntimePromise
      ? mongoRuntimePromise.then((mongo) => mongo.macControlPlane)
      : null,
    marketDataStore: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.marketData) : null,
    paperPortfolioStore: mongoRuntimePromise
      ? mongoRuntimePromise.then((mongo) => mongo.paperPortfolios)
      : null,
    coreDomainEvents: mongoRuntimePromise
      ? mongoRuntimePromise.then((mongo) => mongo.coreDomainEvents)
      : null,
    webhookReplay: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.webhookReplay) : null,
    webhookInbox: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.webhookInbox) : null,
    webhookProviderIds: Object.freeze(runtimeWebhookProviders.map(({ providerId }) => providerId)),
    processNoticeBoardLifecycleOnce: noticeBoardStore
      ? async ({ now, limit } = {}) =>
          noticeBoardStore.processLifecycleBatch({
            ...(now === undefined ? {} : { now }),
            ...(limit === undefined ? {} : { limit }),
          })
      : null,
    evaluateWalkForwardBacktest,
    evaluatePaperTradingQualification: paperTradingQualificationEvaluator,
    evaluateAndRecordWalkForwardBacktest: mongoRuntimePromise
      ? async (input) => {
          const mongo = await mongoRuntimePromise;
          return evaluateAndRecordWalkForwardBacktestModule({
            ...input,
            researchExperimentStore: mongo.researchExperiments,
          });
        }
      : null,
    processWebhookInboxOnce: mongoRuntimePromise
      ? async ({ workerId, leaseId, nowMs } = {}) => {
          const mongo = await mongoRuntimePromise;
          const worker = createWebhookInboxWorker({
            inbox: mongo.webhookInbox,
            dispatchers: Object.fromEntries(
              runtimeWebhookProviders.map(({ providerId, dispatch }) => [providerId, dispatch]),
            ),
          });
          return worker.processOnce({ workerId, leaseId, ...(nowMs === undefined ? {} : { nowMs }) });
        }
      : null,
    executionIdempotency: mongoRuntimePromise
      ? mongoRuntimePromise.then((mongo) => mongo.executionIdempotency)
      : null,
    emergencyStop: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.emergencyStop) : null,
    simulatedOrders: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.simulatedOrders) : null,
    portfolioSnapshots: mongoRuntimePromise
      ? mongoRuntimePromise.then((mongo) => mongo.portfolioSnapshots)
      : null,
    ledger: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.ledger) : null,
    settlements: mongoRuntimePromise ? mongoRuntimePromise.then((mongo) => mongo.settlements) : null,
    accountReservations: mongoRuntimePromise
      ? mongoRuntimePromise.then((mongo) => mongo.accountReservations)
      : null,
    expireDueAccountReservations: mongoRuntimePromise
      ? async ({ now, limit } = {}) => {
          const mongo = await mongoRuntimePromise;
          return mongo.accountReservations.expireDue({
            ...(now === undefined ? {} : { now }),
            ...(limit === undefined ? {} : { limit }),
          });
        }
      : null,
    createAccountReservationExpiryWorker: mongoRuntimePromise
      ? () =>
          createAccountReservationExpiryWorkerModule({
            expireDue: async ({ now, limit }) => {
              const mongo = await mongoRuntimePromise;
              return mongo.accountReservations.expireDue({ now, limit });
            },
          })
      : null,
    postSettledSettlementToLedger: mongoRuntimePromise
      ? async (input) => {
          const mongo = await mongoRuntimePromise;
          return postSettledSettlementToLedger(input, {
            settlementStore: mongo.settlements,
            ledgerStore: mongo.ledger,
          });
        }
      : null,
    reconcileSettledLedgerPostings: mongoRuntimePromise
      ? async (input) => {
          const mongo = await mongoRuntimePromise;
          return reconcileSettledLedgerPostings({
            ...input,
            settlementStore: mongo.settlements,
            ledgerStore: mongo.ledger,
          });
        }
      : null,
    createSettlementLedgerReconciliationWorker: mongoRuntimePromise
      ? (options = {}) =>
          createSettlementLedgerReconciliationWorkerModule(async (input) => {
            const mongo = await mongoRuntimePromise;
            return reconcileSettledLedgerPostings({
              ...input,
              settlementStore: mongo.settlements,
              ledgerStore: mongo.ledger,
            });
          }, options)
      : null,
    executePaperWorkflow: mongoRuntimePromise
      ? async (input) => {
          const mongo = await mongoRuntimePromise;
          return executePaperWorkflow({
            ...input,
            idempotencyStore: mongo.executionIdempotency,
            emergencyStopStore: mongo.emergencyStop,
            orderStore: mongo.simulatedOrders,
            accountReservations: mongo.accountReservations,
          });
        }
      : null,
    async close() {
      if (mongoRuntimePromise) {
        try {
          const mongo = await mongoRuntimePromise;
          await mongo.close();
        } catch {
          // A failed connection attempt is already fail-closed; there is no live client to close.
        }
      }
      if (pool) await pool.end();
    },
  };
}
