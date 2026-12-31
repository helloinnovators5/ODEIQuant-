import { createLocalJWKSet, jwtVerify } from "jose";

const MAX_TOKEN_RESPONSE_BYTES = 65_536;
const MAX_JWKS_RESPONSE_BYTES = 65_536;
const MAX_ID_TOKEN_LENGTH = 16_384;

function httpsUrl(value, label, allowedOrigins) {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${label} must be a valid HTTPS URL.`);
  }
  if (
    parsed.protocol !== "https:" ||
    parsed.username ||
    parsed.password ||
    parsed.search ||
    parsed.hash ||
    !allowedOrigins.has(parsed.origin)
  ) {
    throw new Error(`${label} is outside the configured HTTPS endpoint allowlist.`);
  }
  return parsed;
}

function formEncode(value) {
  return new URLSearchParams({ value }).toString().slice("value=".length);
}

function validateClaims(
  payload,
  {
    issuer,
    clientId,
    nonce,
    now,
    clockToleranceSeconds,
    maxIdTokenAgeSeconds,
    maxAuthenticationAgeSeconds,
    requiredAcr,
    requiredAmr,
  },
) {
  if (
    !payload ||
    payload.iss !== issuer ||
    typeof payload.sub !== "string" ||
    payload.sub.length < 1 ||
    payload.sub.length > 255 ||
    /[\u0000-\u001f\u007f]/.test(payload.sub) ||
    typeof payload.nonce !== "string" ||
    payload.nonce !== nonce ||
    typeof payload.exp !== "number" ||
    !Number.isSafeInteger(payload.exp) ||
    payload.exp <= now - clockToleranceSeconds ||
    typeof payload.iat !== "number" ||
    !Number.isSafeInteger(payload.iat) ||
    payload.iat > now + clockToleranceSeconds ||
    payload.iat < now - maxIdTokenAgeSeconds ||
    payload.exp <= payload.iat ||
    typeof payload.auth_time !== "number" ||
    !Number.isSafeInteger(payload.auth_time) ||
    payload.auth_time < 1 ||
    payload.auth_time > now + clockToleranceSeconds ||
    now - payload.auth_time > maxAuthenticationAgeSeconds
  ) {
    throw new Error("OIDC ID token claims failed validation.");
  }

  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (
    !audiences.includes(clientId) ||
    (audiences.length > 1 && payload.azp !== clientId) ||
    (payload.azp !== undefined && payload.azp !== clientId)
  ) {
    throw new Error("OIDC ID token audience validation failed.");
  }
  if (requiredAcr && payload.acr !== requiredAcr) {
    throw new Error("OIDC ID token MFA assurance validation failed.");
  }
  const methods = payload.amr === undefined ? [] : payload.amr;
  if (
    !Array.isArray(methods) ||
    methods.length > 10 ||
    methods.some(
      (value) =>
        typeof value !== "string" ||
        value.length < 1 ||
        value.length > 80 ||
        /[\\u0000-\\u001f\\u007f]/.test(value),
    ) ||
    !requiredAmr.every((method) => methods.includes(method))
  ) {
    throw new Error("OIDC ID token MFA method validation failed.");
  }
  if (
    payload.acr !== undefined &&
    (typeof payload.acr !== "string" ||
      payload.acr.length < 1 ||
      payload.acr.length > 256 ||
      /[\u0000-\u001f\u007f]/.test(payload.acr))
  ) {
    throw new Error("OIDC ID token MFA assurance context is invalid.");
  }
  const mfaContext = `${payload.acr ?? "urn:odei:mfa:amr"};${[...methods].sort().join(",")}`;
  if (mfaContext.length > 256) throw new Error("OIDC ID token MFA context is too large.");
  let emailClaims = {};
  if (payload.email !== undefined) {
    if (
      typeof payload.email !== "string" ||
      payload.email.length < 3 ||
      payload.email.length > 254 ||
      /[\u0000-\u0020\u007f]/.test(payload.email) ||
      !payload.email.includes("@") ||
      (payload.email_verified !== undefined && typeof payload.email_verified !== "boolean")
    ) {
      throw new Error("OIDC verified email claim is invalid.");
    }
    emailClaims = { email: payload.email.toLowerCase(), emailVerified: payload.email_verified === true };
  } else if (payload.email_verified !== undefined) {
    throw new Error("OIDC verified email claim is invalid.");
  }
  let displayName;
  if (payload.name !== undefined) {
    if (
      typeof payload.name !== "string" ||
      payload.name.length < 1 ||
      payload.name.length > 160 ||
      payload.name.trim() !== payload.name ||
      /[\u0000-\u001f\u007f]/.test(payload.name)
    ) {
      throw new Error("OIDC display-name claim is invalid.");
    }
    displayName = payload.name;
  }
  return Object.freeze({
    subject: payload.sub,
    authTime: payload.auth_time,
    mfaContext,
    ...emailClaims,
    ...(displayName ? { displayName } : {}),
  });
}

async function readJsonBounded(response, maximumBytes, label) {
  const contentType = response.headers?.get?.("content-type");
  const mediaType = typeof contentType === "string" ? contentType.split(";")[0].trim().toLowerCase() : "";
  if (
    mediaType !== "application/json" &&
    !(mediaType.startsWith("application/") && mediaType.endsWith("+json"))
  ) {
    throw new Error(`${label} response content type is invalid.`);
  }
  const declaredLength = response.headers?.get?.("content-length");
  if (
    declaredLength !== null &&
    declaredLength !== undefined &&
    (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maximumBytes)
  ) {
    throw new Error(`${label} response exceeds the permitted size.`);
  }
  const reader = response.body?.getReader?.();
  let bytes;
  if (reader) {
    const chunks = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximumBytes) {
        try {
          await reader.cancel();
        } catch {
          /* preserve bounded failure */
        }
        throw new Error(`${label} response exceeds the permitted size.`);
      }
      chunks.push(Buffer.from(value));
    }
    bytes = Buffer.concat(chunks, total);
  } else {
    const text = await response.text();
    bytes = Buffer.from(text, "utf8");
    if (bytes.byteLength > maximumBytes) {
      throw new Error(`${label} response exceeds the permitted size.`);
    }
  }
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new Error(`${label} response is not valid JSON.`);
  }
}

/**
 * Confidential-client OIDC authorization-code exchange and ID-token verifier.
 * Client credentials are obtained only from an injected server-side secret
 * provider. Access and refresh tokens are never returned or persisted.
 */
export function createOidcAuthorizationCodeClient({
  issuer,
  clientId,
  tokenEndpoint,
  jwksUri,
  redirectUri,
  pool,
  resolveAdminUser,
  allowUnmappedIdentity = false,
  clientSecretProvider,
  requiredAcr,
  requiredAmr = [],
  allowedEndpointOrigins,
  fetchImpl = globalThis.fetch,
  now = () => Math.floor(Date.now() / 1000),
  clockToleranceSeconds = 5,
  maxIdTokenAgeSeconds = 600,
  maxAuthenticationAgeSeconds = 300,
  timeoutMs = 5_000,
} = {}) {
  let issuerUrl;
  try {
    issuerUrl = new URL(issuer);
  } catch {
    throw new Error("OIDC issuer must be a valid HTTPS URL.");
  }
  if (
    issuerUrl.protocol !== "https:" ||
    issuerUrl.username ||
    issuerUrl.password ||
    issuerUrl.search ||
    issuerUrl.hash
  ) {
    throw new Error("OIDC issuer must be a trusted HTTPS URL.");
  }
  const endpointOrigins = new Set(allowedEndpointOrigins ?? [issuerUrl.origin]);
  if (
    endpointOrigins.size < 1 ||
    [...endpointOrigins].some((origin) => {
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
    }) ||
    !endpointOrigins.has(issuerUrl.origin)
  ) {
    throw new Error("OIDC endpoint origin allowlist is invalid.");
  }
  const tokenUrl = httpsUrl(tokenEndpoint, "OIDC token endpoint", endpointOrigins);
  let redirectUrl;
  try {
    redirectUrl = new URL(redirectUri);
  } catch {
    throw new Error("OIDC redirect URI must be a valid HTTPS URL.");
  }
  if (
    redirectUrl.protocol !== "https:" ||
    redirectUrl.username ||
    redirectUrl.password ||
    redirectUrl.search ||
    redirectUrl.hash ||
    redirectUrl.toString() !== redirectUri
  ) {
    throw new Error("OIDC redirect URI must be an exact HTTPS callback URL.");
  }
  const configuredRedirectUri = redirectUri;
  const jwksUrl = httpsUrl(jwksUri, "OIDC JWKS endpoint", endpointOrigins);

  if (
    typeof clientId !== "string" ||
    clientId.length < 1 ||
    clientId.length > 500 ||
    /[\u0000-\u0020\u007f]/.test(clientId) ||
    ((!pool || typeof pool.query !== "function") && typeof resolveAdminUser !== "function") ||
    (resolveAdminUser !== undefined && typeof resolveAdminUser !== "function") ||
    typeof allowUnmappedIdentity !== "boolean" ||
    typeof clientSecretProvider?.getSecret !== "function" ||
    typeof fetchImpl !== "function" ||
    typeof now !== "function"
  ) {
    throw new Error(
      "OIDC client, secret provider, fetch and administrator lookup configuration are required.",
    );
  }
  if (
    !Array.isArray(requiredAmr) ||
    ((!requiredAcr || requiredAcr.length === 0) && requiredAmr.length === 0)
  ) {
    throw new Error("OIDC authorization-code client requires an explicit MFA policy.");
  }
  if (
    requiredAcr !== undefined &&
    (typeof requiredAcr !== "string" ||
      requiredAcr.length < 1 ||
      requiredAcr.length > 256 ||
      /[\u0000-\u001f\u007f]/.test(requiredAcr))
  ) {
    throw new Error("OIDC required ACR policy is invalid.");
  }
  if (
    !Array.isArray(requiredAmr) ||
    requiredAmr.length > 10 ||
    requiredAmr.some(
      (value) =>
        typeof value !== "string" ||
        value.length < 1 ||
        value.length > 80 ||
        /[\u0000-\u001f\u007f]/.test(value),
    )
  ) {
    throw new Error("OIDC required AMR policy is invalid.");
  }
  if (
    !Number.isInteger(clockToleranceSeconds) ||
    clockToleranceSeconds < 0 ||
    clockToleranceSeconds > 30 ||
    !Number.isInteger(maxIdTokenAgeSeconds) ||
    maxIdTokenAgeSeconds < 60 ||
    maxIdTokenAgeSeconds > 3_600 ||
    !Number.isInteger(maxAuthenticationAgeSeconds) ||
    maxAuthenticationAgeSeconds < 60 ||
    maxAuthenticationAgeSeconds > 900 ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 250 ||
    timeoutMs > 15_000
  ) {
    throw new Error("OIDC verification timing policy is invalid.");
  }

  let cachedJwks;
  let cachedJwksUntil = 0;
  let jwksPromise;
  async function getKeyResolver() {
    const currentTime = now();
    if (cachedJwks && cachedJwksUntil > currentTime) return cachedJwks;
    if (jwksPromise) return jwksPromise;
    jwksPromise = (async () => {
      let response;
      try {
        response = await fetchImpl(jwksUrl, {
          method: "GET",
          redirect: "error",
          headers: { accept: "application/json" },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch {
        throw new Error("OIDC signing-key retrieval is unavailable.");
      }
      if (!response?.ok || response.status !== 200) {
        throw new Error("OIDC signing-key retrieval was rejected.");
      }
      const document = await readJsonBounded(response, MAX_JWKS_RESPONSE_BYTES, "OIDC JWKS");
      if (
        !Array.isArray(document?.keys) ||
        document.keys.length < 1 ||
        document.keys.length > 20 ||
        document.keys.some(
          (key) =>
            key?.kty !== "RSA" ||
            (key?.use !== undefined && key.use !== "sig") ||
            (key?.alg !== undefined && key.alg !== "RS256") ||
            (key?.key_ops !== undefined &&
              (!Array.isArray(key.key_ops) ||
                !key.key_ops.includes("verify") ||
                key.key_ops.includes("sign"))) ||
            ["d", "p", "q", "dp", "dq", "qi", "oth"].some((name) => key?.[name] !== undefined) ||
            typeof key?.kid !== "string" ||
            key.kid.length < 1 ||
            key.kid.length > 256,
        )
      ) {
        throw new Error("OIDC signing-key set is invalid.");
      }
      try {
        cachedJwks = createLocalJWKSet(document);
        cachedJwksUntil = now() + 300;
        return cachedJwks;
      } catch {
        throw new Error("OIDC signing-key set is invalid.");
      } finally {
        jwksPromise = undefined;
      }
    })();
    try {
      return await jwksPromise;
    } catch (error) {
      jwksPromise = undefined;
      throw error;
    }
  }

  return Object.freeze({
    async exchangeAndVerify({ code, codeVerifier, nonce, issuer: transactionIssuer, redirectUri } = {}) {
      if (
        typeof code !== "string" ||
        code.length < 1 ||
        code.length > 2_048 ||
        !/^[!-~]+$/.test(code) ||
        typeof codeVerifier !== "string" ||
        !/^[A-Za-z0-9_-]{43,128}$/.test(codeVerifier) ||
        typeof nonce !== "string" ||
        !/^[A-Za-z0-9_-]{43}$/.test(nonce) ||
        transactionIssuer !== issuer ||
        redirectUri !== configuredRedirectUri
      ) {
        throw new Error("OIDC authorization-code transaction input is invalid.");
      }
      const currentTime = now();
      if (!Number.isSafeInteger(currentTime) || currentTime < 1) {
        throw new Error("OIDC verification clock is invalid.");
      }

      let secret;
      try {
        secret = await clientSecretProvider.getSecret();
      } catch {
        throw new Error("OIDC client credential retrieval is unavailable.");
      }
      if (
        typeof secret !== "string" ||
        secret.length < 1 ||
        secret.length > 8_192 ||
        /[\u0000-\u001f\u007f]/.test(secret)
      ) {
        throw new Error("OIDC client credential is invalid.");
      }

      const body = new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: clientId,
        code_verifier: codeVerifier,
      });
      const authorization = Buffer.from(`${formEncode(clientId)}:${formEncode(secret)}`, "utf8").toString(
        "base64",
      );
      let tokenResponse;
      try {
        const response = await fetchImpl(tokenUrl, {
          method: "POST",
          redirect: "error",
          headers: {
            accept: "application/json",
            "content-type": "application/x-www-form-urlencoded",
            authorization: `Basic ${authorization}`,
          },
          body,
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!response?.ok || response.status !== 200) {
          throw new Error("OIDC token endpoint rejected the authorization code.");
        }
        tokenResponse = await readJsonBounded(response, MAX_TOKEN_RESPONSE_BYTES, "OIDC token");
      } catch {
        throw new Error("OIDC authorization-code exchange failed.");
      }
      if (
        typeof tokenResponse?.id_token !== "string" ||
        tokenResponse.id_token.length < 1 ||
        tokenResponse.id_token.length > MAX_ID_TOKEN_LENGTH
      ) {
        throw new Error("OIDC token response did not contain a valid ID token.");
      }

      let payload;
      try {
        const keyResolver = await getKeyResolver();
        const verified = await jwtVerify(tokenResponse.id_token, keyResolver, {
          issuer,
          audience: clientId,
          algorithms: ["RS256"],
          clockTolerance: clockToleranceSeconds,
        });
        payload = verified.payload;
      } catch {
        throw new Error("OIDC ID token signature or registered claims are invalid.");
      }

      const claims = validateClaims(payload, {
        issuer,
        clientId,
        nonce,
        now: currentTime,
        clockToleranceSeconds,
        maxIdTokenAgeSeconds,
        maxAuthenticationAgeSeconds,
        requiredAcr,
        requiredAmr,
      });
      let adminUserId = null;
      if (typeof resolveAdminUser === "function") {
        let user;
        try {
          user = await resolveAdminUser({
            issuer,
            subject: claims.subject,
            email: claims.email,
            emailVerified: claims.emailVerified === true,
          });
        } catch {
          throw new Error("OIDC administrator lookup is unavailable.");
        }
        const userId = typeof user === "string" ? user : user?.id;
        if (
          typeof userId === "string" &&
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)
        ) {
          adminUserId = userId;
        } else if (!allowUnmappedIdentity) {
          throw new Error("OIDC identity is not mapped to one active administrator.");
        }
      } else {
        let result;
        try {
          result = await pool.query(
            `SELECT id
               FROM control_plane.admin_users
              WHERE external_subject = $1
                AND active = TRUE
              LIMIT 2`,
            [claims.subject],
          );
        } catch {
          throw new Error("OIDC administrator lookup is unavailable.");
        }
        if (
          !Array.isArray(result?.rows) ||
          result.rows.length !== 1 ||
          typeof result.rows[0]?.id !== "string"
        ) {
          throw new Error("OIDC identity is not mapped to one active administrator.");
        }
        adminUserId = result.rows[0].id;
      }
      return Object.freeze({
        issuer,
        nonce,
        adminUserId,
        subject: claims.subject,
        authTime: claims.authTime,
        mfaContext: claims.mfaContext,
        ...(claims.email !== undefined ? { email: claims.email } : {}),
        ...(claims.emailVerified !== undefined ? { emailVerified: claims.emailVerified } : {}),
        ...(claims.displayName !== undefined ? { displayName: claims.displayName } : {}),
      });
    },
  });
}
