import { createHash } from "node:crypto";

const STATE = /^[A-Za-z0-9_-]{43}$/;
const CODE = /^[!-~]{1,2048}$/;
const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;

function isCanonicalOpaqueToken(value) {
  if (typeof value !== "string" || !STATE.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === 32 && decoded.toString("base64url") === value;
}

function safeHttpsUrl(value) {
  try {
    const parsed = new URL(value);
    return (
      parsed.protocol === "https:" && !parsed.username && !parsed.password && !parsed.search && !parsed.hash
    );
  } catch {
    return false;
  }
}

function safeLocalPath(value) {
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

/**
 * OIDC authorization-code callback orchestration.
 *
 * Security-critical adapters are injected deliberately:
 * - transactionStore.consumeState must atomically consume a persisted,
 *   one-time state record and return its PKCE verifier and nonce.
 * - oidcClient.exchangeAndVerify must exchange the code at the configured
 *   issuer's token endpoint and cryptographically validate the ID token,
 *   including signature, issuer, audience/azp, exp/iat, nonce and auth_time.
 * - sessionBootstrap.establish accepts only the resulting verified identity.
 *
 * This boundary never accepts tokens from the browser or exposes them.
 */
export function createAdminOidcCallback({
  transactionStore,
  oidcClient,
  sessionBootstrap,
  workspaceInvitations,
  allowedOrigins = [],
  trustedIssuers = [],
  redirectUri,
  callbackPath = "/v1/auth/oidc/callback",
  redirectTo = "/admin",
  now = () => Math.floor(Date.now() / 1000),
} = {}) {
  if (
    typeof transactionStore?.consumeState !== "function" ||
    typeof oidcClient?.exchangeAndVerify !== "function" ||
    typeof sessionBootstrap?.establish !== "function"
  ) {
    throw new Error(
      "Durable OIDC transaction, verified OIDC client and session bootstrap adapters are required.",
    );
  }
  if (
    !Array.isArray(trustedIssuers) ||
    trustedIssuers.length === 0 ||
    trustedIssuers.some((issuer) => !safeHttpsUrl(issuer) || new URL(issuer).search) ||
    typeof redirectUri !== "string" ||
    !safeHttpsUrl(redirectUri) ||
    new URL(redirectUri).search ||
    !Array.isArray(allowedOrigins) ||
    allowedOrigins.length === 0 ||
    allowedOrigins.some((origin) => {
      try {
        const parsed = new URL(origin);
        return (
          parsed.protocol !== "https:" ||
          parsed.origin !== origin ||
          parsed.username ||
          parsed.password ||
          parsed.pathname !== "/" ||
          parsed.search ||
          parsed.hash
        );
      } catch {
        return true;
      }
    })
  ) {
    throw new Error("OIDC callback requires exact trusted HTTPS origins.");
  }
  if (
    typeof callbackPath !== "string" ||
    !callbackPath.startsWith("/") ||
    callbackPath.startsWith("//") ||
    callbackPath.includes("?") ||
    callbackPath.includes("#") ||
    !safeLocalPath(redirectTo) ||
    typeof now !== "function"
  ) {
    throw new Error("OIDC callback route configuration is invalid.");
  }

  const origins = new Set(allowedOrigins);
  const issuers = new Set(trustedIssuers);
  const configuredRedirectUri = redirectUri;
  const configuredPath = callbackPath;
  const successPath = redirectTo;

  return Object.freeze({
    async handle(request) {
      if (request?.method !== "GET") {
        return Object.freeze({ status: 405, headers: { allow: "GET", "cache-control": "no-store" } });
      }
      const origin = request?.headers?.origin;
      if (origin !== undefined && (typeof origin !== "string" || !origins.has(origin))) {
        return Object.freeze({ status: 403, headers: { "cache-control": "no-store" } });
      }

      let url;
      try {
        url = new URL(request.url, "https://callback.invalid");
      } catch {
        return Object.freeze({ status: 400, headers: { "cache-control": "no-store" } });
      }
      if (url.pathname !== configuredPath) {
        return Object.freeze({ status: 404, headers: { "cache-control": "no-store" } });
      }

      const states = url.searchParams.getAll("state");
      const codes = url.searchParams.getAll("code");
      const errors = url.searchParams.getAll("error");
      if (
        states.length !== 1 ||
        codes.length !== 1 ||
        errors.length !== 0 ||
        !isCanonicalOpaqueToken(states[0]) ||
        !CODE.test(codes[0])
      ) {
        return Object.freeze({ status: 400, headers: { "cache-control": "no-store" } });
      }

      const currentTime = now();
      if (!Number.isSafeInteger(currentTime) || currentTime < 1) {
        return Object.freeze({ status: 503, headers: { "cache-control": "no-store" } });
      }

      let transaction;
      try {
        // Atomic consume prevents callback replay and state fixation.
        transaction = await transactionStore.consumeState({
          stateHash: createHash("sha256").update(states[0], "utf8").digest("hex"),
          now: currentTime,
        });
      } catch {
        return Object.freeze({ status: 503, headers: { "cache-control": "no-store" } });
      }
      if (
        !transaction ||
        !VERIFIER.test(transaction.codeVerifier ?? "") ||
        typeof transaction.nonce !== "string" ||
        transaction.nonce.length < 16 ||
        transaction.nonce.length > 256 ||
        typeof transaction.issuer !== "string" ||
        !issuers.has(transaction.issuer) ||
        transaction.redirectUri !== configuredRedirectUri ||
        !Number.isSafeInteger(transaction.expiresAt) ||
        transaction.expiresAt <= currentTime
      ) {
        return Object.freeze({ status: 401, headers: { "cache-control": "no-store" } });
      }

      let verifiedIdentity;
      try {
        verifiedIdentity = await oidcClient.exchangeAndVerify({
          code: codes[0],
          codeVerifier: transaction.codeVerifier,
          nonce: transaction.nonce,
          issuer: transaction.issuer,
          redirectUri: transaction.redirectUri,
        });
      } catch {
        return Object.freeze({ status: 401, headers: { "cache-control": "no-store" } });
      }
      if (
        !verifiedIdentity ||
        verifiedIdentity.issuer !== transaction.issuer ||
        verifiedIdentity.nonce !== transaction.nonce
      ) {
        return Object.freeze({ status: 401, headers: { "cache-control": "no-store" } });
      }

      let identityForSession = verifiedIdentity;
      if (transaction.invitationTokenHash !== null && transaction.invitationTokenHash !== undefined) {
        if (
          typeof transaction.invitationTokenHash !== "string" ||
          !/^[0-9a-f]{64}$/i.test(transaction.invitationTokenHash) ||
          typeof workspaceInvitations?.accept !== "function"
        ) {
          return Object.freeze({ status: 503, headers: { "cache-control": "no-store" } });
        }
        try {
          const accepted = await workspaceInvitations.accept({
            tokenHash: transaction.invitationTokenHash,
            verifiedIdentity,
          });
          if (typeof accepted?.adminUserId !== "string") {
            return Object.freeze({ status: 401, headers: { "cache-control": "no-store" } });
          }
          identityForSession = Object.freeze({ ...verifiedIdentity, adminUserId: accepted.adminUserId });
        } catch {
          return Object.freeze({ status: 401, headers: { "cache-control": "no-store" } });
        }
      } else if (typeof verifiedIdentity.adminUserId !== "string") {
        return Object.freeze({ status: 401, headers: { "cache-control": "no-store" } });
      }

      let established;
      try {
        established = await sessionBootstrap.establish(identityForSession);
      } catch {
        return Object.freeze({ status: 503, headers: { "cache-control": "no-store" } });
      }
      if (
        typeof established?.setCookie !== "string" ||
        !established.setCookie.startsWith("__Host-odei_admin_session=") ||
        !established.setCookie.includes("; Path=/") ||
        !established.setCookie.includes("; HttpOnly") ||
        !established.setCookie.includes("; Secure") ||
        !established.setCookie.includes("; SameSite=Lax") ||
        established.setCookie.toLowerCase().includes("; domain=") ||
        !established.setCookie.includes("; Max-Age=") ||
        typeof established.csrfToken !== "string" ||
        !isCanonicalOpaqueToken(established.csrfToken) ||
        typeof established.expiresAt !== "string" ||
        Number.isNaN(Date.parse(established.expiresAt))
      ) {
        return Object.freeze({ status: 503, headers: { "cache-control": "no-store" } });
      }

      return Object.freeze({
        status: 200,
        headers: Object.freeze({
          "cache-control": "no-store",
          "content-type": "application/json; charset=utf-8",
          "set-cookie": established.setCookie,
          "referrer-policy": "no-referrer",
          "x-content-type-options": "nosniff",
        }),
        body: Object.freeze({
          redirectTo: successPath,
          csrfToken: established.csrfToken,
          expiresAt: established.expiresAt,
        }),
      });
    },
  });
}
