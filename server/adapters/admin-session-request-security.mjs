import { readAdminSessionCookie } from "./admin-session-cookies.mjs";

const CSRF_HEADER = "x-odei-csrf-token";
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Compose the opaque-cookie parser and PostgreSQL session repository into a
 * request security adapter. This adapter does not issue sessions or CSRF
 * tokens; a trusted login callback must do that before browser use.
 */
export function createAdminSessionRequestSecurity({
  sessionService,
  allowedOrigins = [],
} = {}) {
  if (typeof sessionService?.getSession !== "function"
    || typeof sessionService?.verifyCsrfToken !== "function") {
    throw new Error("Administrative session lookup and CSRF verification are required.");
  }
  if (!Array.isArray(allowedOrigins) || allowedOrigins.length === 0
    || allowedOrigins.some((origin) => {
      if (typeof origin !== "string") return true;
      try {
        const parsed = new URL(origin);
        const loopback = parsed.protocol === "http:"
          && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
        return (parsed.protocol !== "https:" && !loopback)
          || parsed.origin !== origin || parsed.username || parsed.password
          || parsed.pathname !== "/" || parsed.search || parsed.hash;
      } catch {
        return true;
      }
    })) {
    throw new Error("Administrative session security requires exact trusted origins.");
  }

  const origins = new Set(allowedOrigins);
  const principals = new WeakMap();

  async function authenticate(request) {
    const sessionId = readAdminSessionCookie(request?.headers?.cookie);
    if (!sessionId) return null;
    let session;
    try {
      session = await sessionService.getSession(sessionId);
    } catch {
      throw new Error("Administrative session authentication is unavailable.");
    }
    if (!session
      || typeof session.adminUserId !== "string"
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(session.adminUserId)
      || typeof session.subject !== "string" || session.subject.length < 1
      || session.subject.length > 255 || /[\\u0000-\\u001f\\u007f]/.test(session.subject)
      || typeof session.issuer !== "string" || session.issuer.length < 1
      || session.issuer.length > 500 || /[\\u0000-\\u0020\\u007f]/.test(session.issuer)
      || typeof session.mfaContext !== "string" || session.mfaContext.length < 1
      || session.mfaContext.length > 256 || /[\\u0000-\\u001f\\u007f]/.test(session.mfaContext)
      || !Number.isSafeInteger(session.authTime) || session.authTime < 1
      || session.authTime > Math.floor(Date.now() / 1000) + 30) return null;

    let issuerUrl;
    try {
      issuerUrl = new URL(session.issuer);
    } catch {
      return null;
    }
    if (issuerUrl.protocol !== "https:" || issuerUrl.username || issuerUrl.password
      || issuerUrl.search || issuerUrl.hash) return null;

    const principal = Object.freeze({
      adminUserId: session.adminUserId,
      subject: session.subject,
      issuer: session.issuer,
      authTime: session.authTime,
      mfaContext: session.mfaContext,
    });
    principals.set(principal, sessionId);
    return principal;
  }

  async function verifyMutationCsrf(request, principal) {
    const sessionId = principal && typeof principal === "object"
      ? principals.get(principal)
      : undefined;
    if (!sessionId || !["POST", "PUT", "PATCH", "DELETE"].includes(request?.method)) return false;

    const origin = request.headers?.origin;
    if (typeof origin !== "string" || !origins.has(origin)) return false;
    const fetchSite = request.headers?.["sec-fetch-site"];
    if (fetchSite !== undefined && fetchSite !== "same-origin") return false;

    // Node's normalized headers cannot represent duplicate field lines safely;
    // reject non-string values and any token outside canonical base64url shape.
    const csrfToken = request.headers?.[CSRF_HEADER];
    if (typeof csrfToken !== "string" || !TOKEN.test(csrfToken)) return false;
    const decodedCsrfToken = Buffer.from(csrfToken, "base64url");
    if (decodedCsrfToken.length !== 32 || decodedCsrfToken.toString("base64url") !== csrfToken) return false;
    if (readAdminSessionCookie(request.headers?.cookie) !== sessionId) return false;

    try {
      return await sessionService.verifyCsrfToken(sessionId, csrfToken) === true;
    } catch {
      throw new Error("Administrative CSRF verification is unavailable.");
    }
  }

  async function revokeCurrentSession(principal) {
    const sessionId = principal && typeof principal === "object"
      ? principals.get(principal)
      : undefined;
    if (!sessionId || typeof principal.adminUserId !== "string") return false;
    try {
      return await sessionService.revokeSession({
        sessionId,
        actorId: principal.adminUserId,
        reason: "administrator_logout",
      }) === true;
    } catch {
      throw new Error("Administrative session revocation is unavailable.");
    }
  }

  if (typeof sessionService.revokeSession !== "function") {
    throw new Error("Administrative session revocation is required.");
  }
  return Object.freeze({ authenticate, verifyMutationCsrf, revokeCurrentSession });
}
