import { createAdminOidcLogin } from "./admin-oidc-login.mjs";
import { createPostgresAdminOidcTransactionStore } from "./postgres-admin-oidc-transactions.mjs";
import { createMongoAdminOidcTransactionStore } from "./mongodb-admin-oidc-transactions.mjs";
import { createOidcAuthorizationCodeClient } from "./oidc-authorization-code-client.mjs";

/**
 * Build the complete provider-neutral OIDC login integration from already
 * approved server-only dependencies. This factory deliberately accepts KMS
 * and client-secret providers as injected capabilities; it never reads,
 * creates, or guesses secrets, issuer metadata, or deployment endpoints.
 */
export function createAdminOidcRuntimeLogin({
  pool,
  sessionBootstrap,
  allowedOrigins = [],
  kms,
  clientSecretProvider,
  issuer,
  clientId,
  authorizationEndpoint,
  tokenEndpoint,
  jwksUri,
  redirectUri,
  authorizationOrigins = [],
  allowedEndpointOrigins,
  requiredAcr,
  requiredAmr = [],
  ttlSeconds = 300,
  maxAuthenticationAgeSeconds = 300,
  timeoutMs = 5_000,
  fetchImpl = globalThis.fetch,
  now = () => Math.floor(Date.now() / 1000),
  callbackPath = "/v1/auth/oidc/callback",
  redirectTo = "/admin",
} = {}) {
  if (
    !pool ||
    typeof pool.connect !== "function" ||
    typeof pool.query !== "function" ||
    !sessionBootstrap ||
    typeof sessionBootstrap.establish !== "function" ||
    !Array.isArray(allowedOrigins) ||
    allowedOrigins.length < 1 ||
    typeof kms?.encrypt !== "function" ||
    typeof kms?.decrypt !== "function" ||
    typeof clientSecretProvider?.getSecret !== "function"
  ) {
    throw new Error(
      "PostgreSQL, session bootstrap, trusted origins, KMS and client-secret providers are required.",
    );
  }

  const transactionStore = createPostgresAdminOidcTransactionStore(pool, {
    kms,
    clientId,
    issuer,
    redirectUri,
    authorizationEndpoint,
    ttlSeconds,
    maxAuthenticationAgeSeconds,
    now,
  });
  const oidcClient = createOidcAuthorizationCodeClient({
    issuer,
    clientId,
    tokenEndpoint,
    jwksUri,
    redirectUri,
    pool,
    clientSecretProvider,
    requiredAcr,
    requiredAmr,
    allowedEndpointOrigins,
    fetchImpl,
    now,
    maxAuthenticationAgeSeconds,
    timeoutMs,
  });

  return createAdminOidcLogin({
    transactionStore,
    oidcClient,
    sessionBootstrap,
    allowedOrigins,
    trustedIssuers: [issuer],
    redirectUri,
    authorizationOrigins,
    callbackPath,
    redirectTo,
  });
}

/**
 * MongoDB-native OIDC login composition. Existing identities resolve from the
 * MongoDB admin_users collection; an unmapped subject can proceed only when
 * an encrypted invitation digest is present in the one-time OIDC transaction.
 */
export function createMongoAdminOidcRuntimeLogin({
  client,
  transactions,
  adminUsers,
  auditWriter,
  sessionBootstrap,
  workspaceInvitations,
  allowedOrigins = [],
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
  requiredAmr = [],
  ttlSeconds = 300,
  maxAuthenticationAgeSeconds = 300,
  timeoutMs = 5_000,
  fetchImpl = globalThis.fetch,
  now = () => Math.floor(Date.now() / 1000),
  callbackPath = "/v1/auth/oidc/callback",
  redirectTo = "/admin",
} = {}) {
  if (
    !client ||
    typeof client.startSession !== "function" ||
    !transactions ||
    !adminUsers ||
    typeof adminUsers.findOne !== "function" ||
    typeof auditWriter?.appendInTransaction !== "function" ||
    !sessionBootstrap ||
    typeof sessionBootstrap.establish !== "function" ||
    !Array.isArray(allowedOrigins) ||
    allowedOrigins.length < 1 ||
    typeof kms?.encrypt !== "function" ||
    typeof kms?.decrypt !== "function" ||
    typeof clientSecretProvider?.getSecret !== "function"
  ) {
    throw new Error(
      "MongoDB, session bootstrap, trusted origins, KMS and OIDC client-secret providers are required.",
    );
  }
  const issuerUrl = new URL(issuer);
  const authorizationUrl = new URL(authorizationEndpoint);
  const tokenUrl = new URL(tokenEndpoint);
  const jwksUrl = new URL(jwksUri);
  const resolvedAuthorizationOrigins = authorizationOrigins ?? [authorizationUrl.origin];
  const resolvedEndpointOrigins = allowedEndpointOrigins ?? [
    ...new Set([issuerUrl.origin, tokenUrl.origin, jwksUrl.origin]),
  ];
  const transactionStore = createMongoAdminOidcTransactionStore(client, transactions, {
    auditWriter,
    kms,
    clientId,
    issuer,
    redirectUri,
    authorizationEndpoint,
    ttlSeconds,
    maxAuthenticationAgeSeconds,
    now,
  });
  const oidcClient = createOidcAuthorizationCodeClient({
    issuer,
    clientId,
    tokenEndpoint,
    jwksUri,
    redirectUri,
    resolveAdminUser: async ({ issuer: tokenIssuer, subject }) => {
      const admin = await adminUsers.findOne({
        externalIssuer: tokenIssuer,
        externalSubject: subject,
        active: true,
      });
      return admin && typeof admin.id === "string" ? { id: admin.id } : null;
    },
    allowUnmappedIdentity: true,
    clientSecretProvider,
    requiredAcr,
    requiredAmr,
    allowedEndpointOrigins: resolvedEndpointOrigins,
    fetchImpl,
    now,
    maxAuthenticationAgeSeconds,
    timeoutMs,
  });

  const login = createAdminOidcLogin({
    transactionStore,
    oidcClient,
    sessionBootstrap,
    workspaceInvitations,
    allowedOrigins,
    trustedIssuers: [issuer],
    redirectUri,
    authorizationOrigins: resolvedAuthorizationOrigins,
    callbackPath,
    redirectTo,
  });
  let indexesPromise;
  const ensureIndexes = () => {
    if (!indexesPromise) indexesPromise = transactionStore.ensureIndexes();
    return indexesPromise;
  };
  return Object.freeze({
    authorizationOrigins: login.authorizationOrigins,
    redirectUri: login.redirectUri,
    beginLogin: async (input) => {
      await ensureIndexes();
      return login.beginLogin(input);
    },
    callback: Object.freeze({
      handle: async (request) => {
        await ensureIndexes();
        return login.callback.handle(request);
      },
    }),
  });
}
