import { createAdminOidcCallback } from "./admin-oidc-callback.mjs";

function exactHttpsOrigin(origin) {
  if (typeof origin !== "string") return false;
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" && parsed.origin === origin
      && !parsed.username && !parsed.password
      && parsed.pathname === "/" && !parsed.search && !parsed.hash;
  } catch {
    return false;
  }
}

/**
 * Compose the durable login transaction, verified code exchange and existing
 * backend session bootstrap into the HTTP adapter contract.
 */
export function createAdminOidcLogin({
  transactionStore,
  oidcClient,
  sessionBootstrap,
  allowedOrigins = [],
  trustedIssuers = [],
  redirectUri,
  authorizationOrigins = [],
  callbackPath = "/v1/auth/oidc/callback",
  redirectTo = "/admin",
} = {}) {
  if (typeof transactionStore?.beginLogin !== "function"
    || typeof transactionStore?.consumeState !== "function"
    || !Array.isArray(authorizationOrigins) || authorizationOrigins.length < 1
    || authorizationOrigins.some(origin => !exactHttpsOrigin(origin))) {
    throw new Error("Durable OIDC transactions and exact authorization endpoint origins are required.");
  }
  const callback = createAdminOidcCallback({
    transactionStore,
    oidcClient,
    sessionBootstrap,
    allowedOrigins,
    trustedIssuers,
    redirectUri,
    callbackPath,
    redirectTo,
  });
  return Object.freeze({
    authorizationOrigins: Object.freeze([...new Set(authorizationOrigins)]),
    redirectUri,
    beginLogin: () => transactionStore.beginLogin(),
    callback,
  });
}
