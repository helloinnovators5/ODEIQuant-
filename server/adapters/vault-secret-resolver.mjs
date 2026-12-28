const PATH_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const MOUNT = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const MAX_SECRET_LENGTH = 65_536;

function requiredString(value, label, maximum = 4_096) {
  if (typeof value !== "string" || value.trim() === "" || value.length > maximum) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value;
}

function normalizeAddress(value) {
  const raw = requiredString(value, "Vault address", 2_048);
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new TypeError("Vault address must be a valid HTTPS URL.");
  }
  const localHttp =
    url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname.toLowerCase());
  if (
    (url.protocol !== "https:" && !localHttp) ||
    !url.hostname ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw new TypeError("Vault address must use HTTPS and cannot include credentials, query or fragment.");
  }
  return url.toString().replace(/\/$/, "");
}

function parseReference(reference) {
  if (
    typeof reference !== "string" ||
    reference.length < 1 ||
    reference.length > 500 ||
    (!reference.startsWith("vault://") && !reference.startsWith("secret://"))
  ) {
    throw new TypeError("Only Vault-backed secret references are supported by this resolver.");
  }
  let url;
  try {
    url = new URL(reference);
  } catch {
    throw new TypeError("Vault secret reference is invalid.");
  }
  const segments = [url.hostname, ...url.pathname.split("/").filter(Boolean)];
  if (
    !["vault:", "secret:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    segments.length < 2 ||
    segments.some((segment) => !PATH_SEGMENT.test(segment) || segment === "." || segment === "..")
  ) {
    throw new TypeError("Vault secret reference path is invalid.");
  }
  return segments.join("/");
}

/** Resolve approved opaque references from Vault KV v2 without logging or returning credentials. */
export function createVaultSecretResolver({
  address,
  token,
  mount = "secret",
  field = "value",
  fetchImpl = globalThis.fetch,
  timeoutMs = 10_000,
} = {}) {
  const baseUrl = normalizeAddress(address);
  const accessToken = requiredString(token, "Vault token");
  if (typeof mount !== "string" || !MOUNT.test(mount)) {
    throw new TypeError("Vault KV mount is invalid.");
  }
  if (typeof field !== "string" || !PATH_SEGMENT.test(field)) {
    throw new TypeError("Vault KV field is invalid.");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("A fetch implementation is required.");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) {
    throw new TypeError("Vault API timeout must be between 1 and 60000 milliseconds.");
  }

  return Object.freeze({
    async resolve(reference) {
      const path = parseReference(reference);
      let response;
      try {
        response = await fetchImpl(
          new URL(`/v1/${mount}/data/${path.split("/").map(encodeURIComponent).join("/")}`, baseUrl),
          {
            method: "GET",
            redirect: "error",
            cache: "no-store",
            signal: AbortSignal.timeout(timeoutMs),
            headers: {
              "X-Vault-Token": accessToken,
              Accept: "application/json",
            },
          },
        );
      } catch {
        throw new Error("Vault secret resolution request failed.");
      }
      if (!response || response.ok !== true || typeof response.json !== "function") {
        throw new Error("Vault did not authorize secret resolution.");
      }
      let payload;
      try {
        payload = await response.json();
      } catch {
        throw new Error("Vault returned an invalid secret response.");
      }
      const value = payload?.data?.data?.[field];
      if (typeof value !== "string" || value.length < 1 || value.length > MAX_SECRET_LENGTH) {
        throw new Error("Vault secret value is missing or invalid.");
      }
      return value;
    },
  });
}
