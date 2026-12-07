import { createAdminSessionCookie } from "./admin-session-cookies.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const MAX_COOKIE_AGE_SECONDS = 43_200;

function isCanonicalToken(value) {
  if (typeof value !== "string" || !TOKEN.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === 32 && decoded.toString("base64url") === value;
}

function validateVerifiedIdentity(identity, now, maxAuthenticationAgeSeconds) {
  if (
    !identity ||
    typeof identity !== "object" ||
    typeof identity.adminUserId !== "string" ||
    !UUID.test(identity.adminUserId) ||
    typeof identity.issuer !== "string" ||
    identity.issuer.length < 1 ||
    identity.issuer.length > 500 ||
    /[\u0000-\u0020\u007f]/.test(identity.issuer) ||
    typeof identity.subject !== "string" ||
    identity.subject.length < 1 ||
    identity.subject.length > 255 ||
    /[\u0000-\u001f\u007f]/.test(identity.subject) ||
    !Number.isSafeInteger(identity.authTime) ||
    identity.authTime < 1 ||
    identity.authTime > now + 30 ||
    typeof identity.mfaContext !== "string" ||
    identity.mfaContext.length < 1 ||
    identity.mfaContext.length > 256 ||
    /[\u0000-\u001f\u007f]/.test(identity.mfaContext)
  ) {
    throw new Error("Verified administrative identity is invalid.");
  }

  let issuer;
  try {
    issuer = new URL(identity.issuer);
  } catch {
    throw new Error("Verified administrative identity is invalid.");
  }
  if (
    issuer.protocol !== "https:" ||
    issuer.username ||
    issuer.password ||
    issuer.search ||
    issuer.hash ||
    now - identity.authTime > maxAuthenticationAgeSeconds
  ) {
    throw new Error("A recent MFA-authenticated identity from a trusted HTTPS issuer is required.");
  }
}

/**
 * Converts an already-verified OIDC/MFA principal into a browser session.
 * The caller must enforce the login transaction's state/nonce and trusted
 * request Origin before calling this boundary. Access/refresh tokens are
 * deliberately neither accepted nor returned here.
 */
export function createAdminSessionBootstrap({
  sessionService,
  maxAuthenticationAgeSeconds = 300,
  now = () => Math.floor(Date.now() / 1000),
} = {}) {
  if (typeof sessionService?.createSession !== "function") {
    throw new Error("Administrative session creation service is required.");
  }
  if (
    !Number.isInteger(maxAuthenticationAgeSeconds) ||
    maxAuthenticationAgeSeconds < 60 ||
    maxAuthenticationAgeSeconds > 900 ||
    typeof now !== "function"
  ) {
    throw new Error("Administrative session bootstrap policy is invalid.");
  }

  return Object.freeze({
    async establish(verifiedIdentity) {
      const currentTime = now();
      if (!Number.isSafeInteger(currentTime) || currentTime < 1) {
        throw new Error("Administrative session bootstrap clock is invalid.");
      }
      validateVerifiedIdentity(verifiedIdentity, currentTime, maxAuthenticationAgeSeconds);

      let created;
      try {
        created = await sessionService.createSession({
          adminUserId: verifiedIdentity.adminUserId,
          issuer: verifiedIdentity.issuer,
          subject: verifiedIdentity.subject,
          authTime: verifiedIdentity.authTime,
          mfaContext: verifiedIdentity.mfaContext,
        });
      } catch {
        throw new Error("Administrative session establishment failed.");
      }

      const expiresAt = created?.session?.expiresAt;
      const expiry = typeof expiresAt === "string" ? Date.parse(expiresAt) : NaN;
      const remainingSeconds = Number.isFinite(expiry) ? Math.floor(expiry / 1000) - currentTime : 0;
      if (
        !isCanonicalToken(created?.sessionId) ||
        !isCanonicalToken(created?.csrfToken) ||
        created?.session?.adminUserId !== verifiedIdentity.adminUserId ||
        created?.session?.subject !== verifiedIdentity.subject ||
        created?.session?.issuer !== verifiedIdentity.issuer ||
        remainingSeconds < 1
      ) {
        throw new Error("Administrative session establishment returned invalid session material.");
      }

      const maxAgeSeconds = Math.min(remainingSeconds, MAX_COOKIE_AGE_SECONDS);
      try {
        return Object.freeze({
          setCookie: createAdminSessionCookie(created.sessionId, maxAgeSeconds),
          csrfToken: created.csrfToken,
          expiresAt: new Date(expiry).toISOString(),
        });
      } catch {
        throw new Error("Administrative session cookie creation failed.");
      }
    },
  });
}
