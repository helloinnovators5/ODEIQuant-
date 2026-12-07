#!/usr/bin/env node
/**
 * A local, development-only OpenID Provider for exercising administrator sign-in.
 *
 * The repository ships no provider registration, so administrator sign-in is disabled by
 * default and `npm run verify:oidc` fails on a clean checkout. That is deliberate: the docs
 * forbid placeholder values, because a sign-in that looks like it works but cannot verify a
 * token is worse than a visibly disabled one.
 *
 * This script is the honest way to get a *real* provider on a developer machine. It signs
 * genuine RS256 tokens against a discovery document and a JWKS endpoint, implements
 * Authorization Code + PKCE (S256), and issues `acr`, `amr` and `auth_time` claims so the API
 * server's MFA policy can be satisfied. It is not a mock: tokens it issues verify against
 * `server/adapters/oidc-authentication.mjs` without any bypass.
 *
 * It is deliberately hostile to misuse:
 *   - it binds to the loopback interface only, and refuses any non-loopback `Host`;
 *   - it refuses to run when `NODE_ENV=production`;
 *   - it validates that both redirect URIs are loopback, so it cannot be used as an open
 *     redirector to a third-party host;
 *   - it generates a fresh RSA key at every start, so no key material is ever written to
 *     disk or committed, and tokens die with the process.
 *
 * Usage:
 *   npm run dev:oidc          # http://127.0.0.1:9400
 *   npm run dev               # in another terminal
 *   npm run verify:oidc -- --mode development
 *
 * Then set, in the shell that runs the API server:
 *   OIDC_ISSUER=http://127.0.0.1:9400
 *   OIDC_AUDIENCE=urn:odei:admin-api
 *   OIDC_JWKS_URL=http://127.0.0.1:9400/jwks
 *   OIDC_REQUIRED_ACR=urn:odei:mfa
 *   OIDC_ALLOW_INSECURE_LOOPBACK=1
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { SignJWT, exportJWK, generateKeyPair } from "jose";

const LOOPBACK_HOST = "127.0.0.1";
const DEFAULT_PORT = 9_400;
const KEY_ID = "odei-dev-issuer";
const CODE_TTL_MS = 60_000;
const TOKEN_TTL_SECONDS = 300;
const ACR = "urn:odei:mfa";
const AMR = ["pwd", "otp"];

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

if (process.env.NODE_ENV === "production") {
  fail("The development OIDC issuer refuses to run with NODE_ENV=production.");
}

function readPort() {
  const configured = process.env.OIDC_DEV_ISSUER_PORT?.trim();
  if (!configured) return DEFAULT_PORT;
  const port = Number(configured);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    fail(`OIDC_DEV_ISSUER_PORT must be an integer between 1 and 65535, not "${configured}".`);
  }
  return port;
}

const PORT = readPort();
const ISSUER = `http://${LOOPBACK_HOST}:${PORT}`;
const CLIENT_ID = process.env.OIDC_DEV_CLIENT_ID?.trim() || "odei-admin-dev";
const AUDIENCE = process.env.OIDC_DEV_AUDIENCE?.trim() || "urn:odei:admin-api";
const SUBJECT = process.env.OIDC_DEV_SUBJECT?.trim() || "odei-dev-admin";
const EMAIL = process.env.OIDC_DEV_EMAIL?.trim() || "dev-admin@odei.local";

/** One-time authorization codes, keyed by code, removed on first use. */
const codes = new Map();

function isLoopbackUrl(value) {
  try {
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

const { publicKey, privateKey } = await generateKeyPair("RS256", { extractable: true });
const publicJwk = { ...(await exportJWK(publicKey)), kid: KEY_ID, alg: "RS256", use: "sig" };

async function sign(claims, lifetimeSeconds, audience) {
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ ...claims, aud: audience })
    .setProtectedHeader({ alg: "RS256", kid: KEY_ID, typ: "JWT" })
    .setIssuer(ISSUER)
    .setIssuedAt(now)
    .setExpirationTime(now + lifetimeSeconds)
    .setSubject(SUBJECT)
    .sign(privateKey);
}

function discoveryDocument() {
  return {
    issuer: ISSUER,
    authorization_endpoint: `${ISSUER}/authorize`,
    token_endpoint: `${ISSUER}/token`,
    jwks_uri: `${ISSUER}/jwks`,
    end_session_endpoint: `${ISSUER}/logout`,
    userinfo_endpoint: `${ISSUER}/userinfo`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: ["RS256"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: ["openid", "profile", "email"],
    claims_supported: ["iss", "sub", "aud", "exp", "iat", "auth_time", "acr", "amr", "email"],
  };
}

function sendJson(response, status, body) {
  const payload = `${JSON.stringify(body)}\n`;
  response.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(payload),
    "Cache-Control": "no-store",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(payload);
}

function redirect(response, location) {
  response.writeHead(302, { Location: location, "Cache-Control": "no-store" });
  response.end();
}

/** RFC 7636 S256 verifier check. */
function pkceMatches(verifier, challenge) {
  if (typeof verifier !== "string" || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return false;
  return createHash("sha256").update(verifier).digest("base64url") === challenge;
}

function handleAuthorize(url, response) {
  const parameters = url.searchParams;
  const redirectUri = parameters.get("redirect_uri") ?? "";
  const state = parameters.get("state");

  if (parameters.get("response_type") !== "code") {
    return sendJson(response, 400, { error: "unsupported_response_type" });
  }
  if (parameters.get("client_id") !== CLIENT_ID) {
    return sendJson(response, 400, { error: "invalid client_id" });
  }
  if (!isLoopbackUrl(redirectUri)) {
    return sendJson(response, 400, {
      error: "invalid_request",
      error_description: "redirect_uri must be an absolute loopback URL",
    });
  }
  const challenge = parameters.get("code_challenge");
  if (!challenge || parameters.get("code_challenge_method") !== "S256") {
    return sendJson(response, 400, {
      error: "invalid_request",
      error_description: "PKCE with method S256 is required",
    });
  }

  const code = randomBytes(32).toString("base64url");
  codes.set(code, {
    challenge,
    redirectUri,
    nonce: parameters.get("nonce") ?? undefined,
    scope: parameters.get("scope") ?? "openid profile email",
    resource: parameters.get("resource") ?? undefined,
    acrValues: parameters.get("acr_values") ?? undefined,
    issuedAt: Date.now(),
  });

  const target = new URL(redirectUri);
  target.searchParams.set("code", code);
  if (state !== null) target.searchParams.set("state", state);
  return redirect(response, target.href);
}

async function readForm(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16_384) throw new Error("Request body is too large.");
    chunks.push(chunk);
  }
  return new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
}

async function handleToken(request, response) {
  let form;
  try {
    form = await readForm(request);
  } catch {
    return sendJson(response, 413, { error: "invalid_request" });
  }

  if (form.get("grant_type") !== "authorization_code") {
    return sendJson(response, 400, { error: "unsupported_grant_type" });
  }
  const code = form.get("code") ?? "";
  const entry = codes.get(code);
  // Always consume: a replayed code must fail exactly like an unknown one.
  codes.delete(code);
  if (!entry) return sendJson(response, 400, { error: "invalid_grant" });
  if (Date.now() - entry.issuedAt > CODE_TTL_MS) {
    return sendJson(response, 400, { error: "invalid_grant", error_description: "code expired" });
  }
  if (form.get("client_id") !== CLIENT_ID) {
    return sendJson(response, 400, { error: "invalid_grant", error_description: "client mismatch" });
  }
  if (form.get("redirect_uri") !== entry.redirectUri) {
    return sendJson(response, 400, {
      error: "invalid_grant",
      error_description: "redirect_uri mismatch",
    });
  }
  if (!pkceMatches(form.get("code_verifier"), entry.challenge)) {
    return sendJson(response, 400, { error: "invalid_grant", error_description: "PKCE mismatch" });
  }

  const authTime = Math.floor(Date.now() / 1000);
  const mfaClaims = { auth_time: authTime, acr: entry.acrValues || ACR, amr: AMR };
  const accessToken = await sign(
    { token_use: "access", ...mfaClaims, resource: entry.resource },
    TOKEN_TTL_SECONDS,
    entry.resource || AUDIENCE,
  );
  const idToken = await sign(
    { email: EMAIL, email_verified: true, nonce: entry.nonce, ...mfaClaims },
    TOKEN_TTL_SECONDS,
    CLIENT_ID,
  );

  return sendJson(response, 200, {
    access_token: accessToken,
    id_token: idToken,
    token_type: "Bearer",
    expires_in: TOKEN_TTL_SECONDS,
    scope: entry.scope,
  });
}

function handleLogout(url, response) {
  const target = url.searchParams.get("post_logout_redirect_uri");
  if (target && isLoopbackUrl(target)) return redirect(response, target);
  return sendJson(response, 200, { signed_out: true });
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", ISSUER);
  const host = request.headers.host;
  // The provider must never be reachable through a hostname it did not advertise.
  if (host !== `${LOOPBACK_HOST}:${PORT}` && host !== `localhost:${PORT}`) {
    response.writeHead(421, { "Content-Type": "text/plain" });
    response.end("Misdirected request.\n");
    return;
  }

  try {
    if (request.method === "GET" && url.pathname === "/.well-known/openid-configuration") {
      return sendJson(response, 200, discoveryDocument());
    }
    if (request.method === "GET" && url.pathname === "/jwks") {
      return sendJson(response, 200, { keys: [publicJwk] });
    }
    if (request.method === "GET" && url.pathname === "/authorize") {
      return handleAuthorize(url, response);
    }
    if (request.method === "POST" && url.pathname === "/token") {
      return await handleToken(request, response);
    }
    if ((request.method === "GET" || request.method === "POST") && url.pathname === "/logout") {
      return handleLogout(url, response);
    }
    if (request.method === "GET" && url.pathname === "/userinfo") {
      return sendJson(response, 200, { sub: SUBJECT, email: EMAIL, email_verified: true });
    }
    return sendJson(response, 404, { error: "not_found" });
  } catch {
    return sendJson(response, 500, { error: "server_error" });
  }
});

setInterval(() => {
  const cutoff = Date.now() - CODE_TTL_MS;
  for (const [code, entry] of codes) if (entry.issuedAt < cutoff) codes.delete(code);
}, CODE_TTL_MS).unref();

server.listen(PORT, LOOPBACK_HOST, () => {
  process.stdout.write(
    [
      "ODEI Quant development OpenID Provider",
      "",
      `  issuer        ${ISSUER}`,
      `  discovery     ${ISSUER}/.well-known/openid-configuration`,
      `  client id     ${CLIENT_ID}`,
      `  audience      ${AUDIENCE}`,
      `  subject       ${SUBJECT}`,
      `  MFA claims    acr=${ACR}  amr=${AMR.join("+")}`,
      "",
      "Loopback only, development only, ephemeral RS256 key: tokens stop verifying when this",
      "process stops. Never expose this issuer to another machine.",
      "",
      "Point the SPA at it with VITE_OIDC_AUTHORITY and the API at it with OIDC_ISSUER.",
      "See docs/operations/OIDC_ADMIN_SIGNIN_SETUP.md, section 9.",
      "",
    ].join("\n"),
  );
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}

process.stdout.write(`Signing key id ${KEY_ID}, random id ${randomUUID().slice(0, 8)}\n`);
