const PROJECT_ID = /^[A-Za-z0-9_-]{1,160}$/;
const VARIABLE_NAME = /^[A-Z][A-Z0-9_]{1,127}$/;
const ENVIRONMENTS = new Set(["development", "preview"]);
const VARIABLE_TYPES = new Set(["plain", "encrypted"]);
const MAX_VALUE_LENGTH = 65_536;

function requiredString(value, label, maxLength = 512) {
  if (typeof value !== "string" || value.trim() === "" || value.length > maxLength) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value;
}

/**
 * Create a server-only Vercel environment-variable adapter for the MAC sync
 * worker. The token is captured in the closure and is never returned or logged.
 *
 * This adapter intentionally supports only development and preview targets.
 * Production activation requires a separate release and approval design.
 */
export function createVercelEnvironmentVariableClient({
  token,
  teamId,
  slug,
  fetchImpl = globalThis.fetch,
  timeoutMs = 10_000,
} = {}) {
  const accessToken = requiredString(token, "Vercel access token", 4_096);
  if (teamId !== undefined && slug !== undefined) {
    throw new TypeError("Provide either a Vercel team ID or team slug, not both.");
  }
  const team = teamId === undefined ? undefined : requiredString(teamId, "Vercel team ID", 256);
  const teamSlug = slug === undefined ? undefined : requiredString(slug, "Vercel team slug", 128);
  if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required.");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) {
    throw new TypeError("Vercel API timeout must be between 1 and 60000 milliseconds.");
  }

  return Object.freeze({
    async upsertEnvironmentVariable({ projectId, environment, key, value, type } = {}) {
      if (typeof projectId !== "string" || !PROJECT_ID.test(projectId)) {
        throw new TypeError("Vercel project ID is invalid.");
      }
      if (!ENVIRONMENTS.has(environment)) {
        throw new TypeError("Vercel environment must be development or preview.");
      }
      if (typeof key !== "string" || !VARIABLE_NAME.test(key)) {
        throw new TypeError("Vercel environment-variable name is invalid.");
      }
      if (typeof value !== "string" || value.length < 1 || value.length > MAX_VALUE_LENGTH) {
        throw new TypeError("Vercel environment-variable value is invalid.");
      }
      if (!VARIABLE_TYPES.has(type)) throw new TypeError("Vercel environment-variable type is invalid.");
      if (type === "encrypted" && key.startsWith("VITE_")) {
        throw new TypeError("Secret environment variables cannot use the Vite public prefix.");
      }

      const url = new URL(
        `/v10/projects/${encodeURIComponent(projectId)}/env`,
        "https://api.vercel.com",
      );
      url.searchParams.set("upsert", "true");
      if (team) url.searchParams.set("teamId", team);
      if (teamSlug) url.searchParams.set("slug", teamSlug);

      let response;
      try {
        response = await fetchImpl(url, {
          method: "POST",
          redirect: "error",
          cache: "no-store",
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            key,
            value,
            type,
            target: [environment],
          }),
        });
      } catch {
        throw new Error("Vercel environment-variable request failed.");
      }

      if (!response || response.ok !== true || typeof response.json !== "function") {
        throw new Error("Vercel did not accept the environment-variable request.");
      }

      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Vercel returned an invalid environment-variable response.");
      }

      if (
        !payload ||
        typeof payload !== "object" ||
        Array.isArray(payload) ||
        !payload.created ||
        typeof payload.created !== "object" ||
        Array.isArray(payload.created) ||
        typeof payload.created.id !== "string" ||
        payload.created.id.trim() === "" ||
        (Array.isArray(payload.failed) && payload.failed.length > 0)
      ) {
        throw new Error("Vercel did not confirm the environment-variable mutation.");
      }

      return Object.freeze({ id: payload.created.id });
    },
  });
}
