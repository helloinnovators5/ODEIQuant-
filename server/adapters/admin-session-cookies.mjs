const COOKIE_NAME = "__Host-odei_admin_session";
const OPAQUE_SESSION_ID = /^[A-Za-z0-9_-]{43}$/;
const MAX_COOKIE_HEADER_LENGTH = 8_192;
const MAX_SESSION_AGE_SECONDS = 43_200;

function isSessionId(value) {
  if (typeof value !== "string" || !OPAQUE_SESSION_ID.test(value)) return false;
  const decoded = Buffer.from(value, "base64url");
  return decoded.length === 32 && decoded.toString("base64url") === value;
}

/**
 * Serialize the sole browser credential for an administrative backend session.
 * Secure is unconditional: this cookie deliberately has no insecure HTTP mode.
 */
export function createAdminSessionCookie(sessionId, maxAgeSeconds) {
  if (!isSessionId(sessionId)) {
    throw new Error("Administrative session cookie identifier is invalid.");
  }
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > MAX_SESSION_AGE_SECONDS) {
    throw new Error("Administrative session cookie lifetime is invalid.");
  }

  return `${COOKIE_NAME}=${sessionId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

/** Clear the cookie using exactly the same scope and security attributes. */
export function clearAdminSessionCookie() {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`;
}

/**
 * Read a single canonical session cookie. Duplicate cookie names are rejected
 * rather than choosing a value, preventing ambiguous proxy/browser parsing.
 */
export function readAdminSessionCookie(cookieHeader) {
  if (
    typeof cookieHeader !== "string" ||
    cookieHeader.length > MAX_COOKIE_HEADER_LENGTH ||
    cookieHeader.split("").some((character) => {
      const code = character.charCodeAt(0);
      return code <= 0x1f || code === 0x7f;
    })
  ) {
    return null;
  }

  let found = false;
  let value = null;
  for (const segment of cookieHeader.split(";")) {
    const part = segment.trim();
    const separator = part.indexOf("=");
    const name = separator < 0 ? part : part.slice(0, separator).trim();
    if (name !== COOKIE_NAME) continue;
    if (found || separator < 0) return null;
    found = true;
    value = part.slice(separator + 1).trim();
  }

  return isSessionId(value) ? value : null;
}
