import { createRemoteJWKSet, jwtVerify } from "jose";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isTrustedIssuerUrl(url, allowInsecureLoopback) {
  if (url.protocol === "https:") return true;
  return allowInsecureLoopback && url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
}

function validateConfig({ issuer, audience, jwksUrl, requiredAcr, requiredAmr, allowInsecureLoopback }) {
  if (
    typeof issuer !== "string" ||
    issuer.length < 1 ||
    issuer.length > 500 ||
    /[\u0000-\u0020\u007f]/.test(issuer) ||
    typeof audience !== "string" ||
    audience.length < 1 ||
    audience.length > 256 ||
    /[\u0000-\u0020\u007f]/.test(audience) ||
    typeof jwksUrl !== "string" ||
    jwksUrl.length < 1 ||
    jwksUrl.length > 2_048
  ) {
    throw new Error("OIDC issuer, audience and JWKS URL are required and must be bounded.");
  }

  let issuerUrl;
  let jwks;
  try {
    issuerUrl = new URL(issuer);
    jwks = new URL(jwksUrl);
  } catch {
    throw new Error("OIDC issuer and JWKS URL must be valid URLs.");
  }

  if (
    !isTrustedIssuerUrl(issuerUrl, allowInsecureLoopback) ||
    !isTrustedIssuerUrl(jwks, allowInsecureLoopback) ||
    issuerUrl.username ||
    issuerUrl.password ||
    issuerUrl.search ||
    issuerUrl.hash ||
    jwks.username ||
    jwks.password ||
    jwks.search ||
    jwks.hash ||
    issuerUrl.origin !== jwks.origin
  ) {
    throw new Error("OIDC issuer and JWKS must use the same trusted HTTPS origin.");
  }

  if (
    (!requiredAcr || requiredAcr.length === 0) &&
    (!Array.isArray(requiredAmr) || requiredAmr.length === 0)
  ) {
    throw new Error("OIDC MFA policy requires OIDC_REQUIRED_ACR or OIDC_REQUIRED_AMR.");
  }

  if (
    requiredAcr !== undefined &&
    (typeof requiredAcr !== "string" ||
      requiredAcr.length < 1 ||
      requiredAcr.length > 256 ||
      /[\u0000-\u001f\u007f]/.test(requiredAcr))
  ) {
    throw new Error("OIDC required ACR is invalid.");
  }
  if (
    !Array.isArray(requiredAmr) ||
    requiredAmr.length > 16 ||
    requiredAmr.some(
      (value) =>
        typeof value !== "string" ||
        value.length < 1 ||
        value.length > 80 ||
        /[\u0000-\u001f\u007f]/.test(value),
    ) ||
    new Set(requiredAmr).size !== requiredAmr.length
  ) {
    throw new Error("OIDC required AMR values are invalid.");
  }

  return { issuer, audience, jwksUrl, requiredAcr, requiredAmr };
}

/**
 * Verifies an OIDC JWT bearer token and maps its trusted subject to an active
 * administrator record. It never trusts identity or role IDs from the browser.
 */
export function createOidcBearerAuthenticator({
  issuer,
  audience,
  jwksUrl,
  requiredAcr,
  requiredAmr = [],
  allowInsecureLoopback = false,
  pool,
  resolveAdminUser,
  jwks,
  clockToleranceSeconds = 5,
  maxTokenLifetimeSeconds = 3_600,
} = {}) {
  const config = validateConfig({
    issuer,
    audience,
    jwksUrl,
    requiredAcr,
    requiredAmr,
    allowInsecureLoopback,
  });
  if ((!pool || typeof pool.query !== "function") && typeof resolveAdminUser !== "function") {
    throw new Error(
      "A MongoDB identity resolver or PostgreSQL pool is required for OIDC administrator lookup.",
    );
  }
  if (jwks !== undefined && typeof jwks !== "function") {
    throw new Error("A JOSE-compatible JWKS resolver is required.");
  }
  if (!Number.isInteger(clockToleranceSeconds) || clockToleranceSeconds < 0 || clockToleranceSeconds > 30) {
    throw new Error("OIDC clock tolerance must be between 0 and 30 seconds.");
  }
  if (
    !Number.isInteger(maxTokenLifetimeSeconds) ||
    maxTokenLifetimeSeconds < 60 ||
    maxTokenLifetimeSeconds > 3_600
  ) {
    throw new Error("OIDC maximum token lifetime must be between 60 and 3600 seconds.");
  }

  const keyResolver =
    jwks ??
    createRemoteJWKSet(new URL(config.jwksUrl), {
      timeoutDuration: 5_000,
      cooldownDuration: 30_000,
      cacheMaxAge: 300_000,
    });

  return async function authenticate(request) {
    const authorization = request?.headers?.authorization;
    if (typeof authorization !== "string" || authorization.length > 8_199) return null;
    const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(authorization.trim());
    if (!match) return null;

    let payload;
    try {
      const verified = await jwtVerify(match[1], keyResolver, {
        issuer: config.issuer,
        audience: config.audience,
        algorithms: ["RS256"],
        clockTolerance: clockToleranceSeconds,
      });
      payload = verified.payload;
    } catch {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (
      typeof payload.sub !== "string" ||
      payload.sub.length < 1 ||
      payload.sub.length > 255 ||
      /[\u0000-\u001f\u007f]/.test(payload.sub) ||
      typeof payload.exp !== "number" ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= now ||
      typeof payload.iat !== "number" ||
      !Number.isFinite(payload.iat) ||
      payload.iat > now + clockToleranceSeconds ||
      payload.exp <= payload.iat ||
      payload.exp - payload.iat > maxTokenLifetimeSeconds
    ) {
      return null;
    }

    if (payload.azp !== undefined && payload.azp !== config.audience) return null;
    if (Array.isArray(payload.aud) && payload.aud.length > 1 && payload.azp !== config.audience) {
      return null;
    }
    // Validate optional MFA claims even when the configured policy is met by
    // the other claim. A signed but malformed claim must never enter session
    // metadata or be coerced into an authentication-context string.
    if (
      payload.acr !== undefined &&
      (typeof payload.acr !== "string" ||
        payload.acr.length < 1 ||
        payload.acr.length > 256 ||
        /[\u0000-\u001f\u007f]/.test(payload.acr))
    ) {
      return null;
    }
    if (
      payload.amr !== undefined &&
      (!Array.isArray(payload.amr) ||
        payload.amr.length < 1 ||
        payload.amr.length > 16 ||
        payload.amr.some(
          (method) =>
            typeof method !== "string" ||
            method.length < 1 ||
            method.length > 80 ||
            /[\u0000-\u001f\u007f]/.test(method),
        ) ||
        new Set(payload.amr).size !== payload.amr.length)
    ) {
      return null;
    }
    if (config.requiredAcr && payload.acr !== config.requiredAcr) return null;
    if (
      config.requiredAmr.length > 0 &&
      (!Array.isArray(payload.amr) || !config.requiredAmr.every((method) => payload.amr.includes(method)))
    ) {
      return null;
    }

    // Preserve only signed, verified authentication context for the backend
    // session bootstrap. auth_time is optional in OIDC access tokens; without
    // it the caller must not create a session that claims a verified login time.
    if (
      payload.auth_time !== undefined &&
      (!Number.isSafeInteger(payload.auth_time) ||
        payload.auth_time < 1 ||
        payload.auth_time > now + clockToleranceSeconds)
    ) {
      return null;
    }
    const mfaContext =
      typeof payload.acr === "string" ? payload.acr : `amr:${[...payload.amr].sort().join("+")}`;

    try {
      const admin =
        typeof resolveAdminUser === "function"
          ? await resolveAdminUser({ issuer: config.issuer, subject: payload.sub })
          : (
              await pool.query(
                `SELECT id
                   FROM control_plane.admin_users
                  WHERE external_subject = $1
                    AND active = TRUE
                  LIMIT 1`,
                [payload.sub],
              )
            ).rows[0];
      if (!admin || typeof admin.id !== "string") return null;
      return {
        subject: payload.sub,
        adminUserId: admin.id,
        issuer: config.issuer,
        authTime: Number.isSafeInteger(payload.auth_time) ? payload.auth_time : null,
        mfaContext,
      };
    } catch {
      throw new Error("OIDC administrator lookup is unavailable.");
    }
  };
}
