const SAME_ORIGIN_SENTINEL = "same-origin";
const CONFIGURED_API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/$/, "") ?? "";
/**
 * `same-origin` sends every request to the origin that served the SPA.
 *
 * The Vite dev server forwards `/v1` to the loopback administrative API, so a phone on the
 * LAN can use `http://<lan-ip>:5173` without a tunnel, a second insecure origin or a CORS
 * exception; the browser only ever talks to the origin it loaded from.
 */
const SAME_ORIGIN =
  CONFIGURED_API_BASE_URL === SAME_ORIGIN_SENTINEL ||
  (import.meta.env.PROD && CONFIGURED_API_BASE_URL === "");
const API_BASE_URL = SAME_ORIGIN ? "" : CONFIGURED_API_BASE_URL;

export type ApiAccessTokenProvider = () => string | null | Promise<string | null>;

let accessTokenProvider: ApiAccessTokenProvider | null = null;

/**
 * Register an in-memory OIDC token provider from the host identity SDK.
 * Tokens are never persisted by this API client.
 */
export function setApiAccessTokenProvider(provider: ApiAccessTokenProvider | null): void {
  if (provider !== null && typeof provider !== "function") {
    throw new TypeError("API access-token provider must be a function or null.");
  }
  accessTokenProvider = provider;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getCsrfToken(): string {
  if (typeof document === "undefined") {
    throw new ApiError(
      "Administrative session protection is unavailable. Refresh your authenticated session.",
      403,
    );
  }
  const csrfCookies = (typeof document.cookie === "string" ? document.cookie : "")
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("__Host-odei_admin_csrf="));
  if (csrfCookies.length > 1) {
    throw new ApiError(
      "Administrative session protection is ambiguous. Refresh your authenticated session.",
      403,
    );
  }
  const cookieToken =
    csrfCookies.length === 1 ? csrfCookies[0].slice("__Host-odei_admin_csrf=".length) : null;
  const metaToken = document.querySelector<HTMLMetaElement>('meta[name="odei-csrf-token"]')?.content ?? null;
  const token = cookieToken ?? metaToken;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
    throw new ApiError(
      "Administrative session protection is unavailable. Refresh your authenticated session.",
      403,
    );
  }
  const decoded = atob(token.replace(/-/g, "+").replace(/_/g, "/"));
  if (decoded.length !== 32) {
    throw new ApiError(
      "Administrative session protection is invalid. Refresh your authenticated session.",
      403,
    );
  }
  return token;
}

const IDENTITY_TOKEN_TIMEOUT_MS = 15_000;

/**
 * Identity SDK token acquisition is part of an administrative request, not an
 * unbounded preflight step. Bound it independently and preserve caller cancellation.
 */
async function getAccessToken(
  provider: ApiAccessTokenProvider,
  signal?: AbortSignal,
): Promise<string | null> {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
  }

  let timeoutId: ReturnType<typeof globalThis.setTimeout> | undefined;
  let abortListener: (() => void) | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timeoutId = globalThis.setTimeout(() => {
      reject(
        new ApiError(
          "Administrative identity token lookup timed out. Retry when the service is available.",
          504,
        ),
      );
    }, IDENTITY_TOKEN_TIMEOUT_MS);
  });
  const aborted = signal
    ? new Promise<never>((_resolve, reject) => {
        abortListener = () =>
          reject(signal.reason ?? new DOMException("The operation was aborted.", "AbortError"));
        if (signal.aborted) abortListener();
        else signal.addEventListener("abort", abortListener, { once: true });
      })
    : new Promise<never>(() => undefined);

  try {
    return await Promise.race([Promise.resolve().then(provider), timeout, aborted]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 504) throw error;
    if (signal?.aborted) throw error;
    throw new ApiError("Administrative identity token is unavailable.", 401);
  } finally {
    if (timeoutId !== undefined) globalThis.clearTimeout(timeoutId);
    if (abortListener) signal?.removeEventListener("abort", abortListener);
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (init.signal?.aborted) {
    throw init.signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
  }

  const origin = SAME_ORIGIN ? (typeof window === "undefined" ? "" : window.location.origin) : API_BASE_URL;
  if (!origin) {
    throw new ApiError(
      "API is not configured. Set VITE_API_BASE_URL to the trusted ODEI Quant service, or to same-origin when the Vite dev server proxies /v1.",
      503,
    );
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(origin);
    const localDevelopmentHost = ["localhost", "127.0.0.1", "[::1]"].includes(baseUrl.hostname);
    // A same-origin base cannot cross a trust boundary, so its scheme only has to be web-safe;
    // a configured cross-origin base still has to be HTTPS unless it is loopback development.
    const trustedScheme = SAME_ORIGIN
      ? baseUrl.protocol === "https:" || baseUrl.protocol === "http:"
      : baseUrl.protocol === "https:" || (localDevelopmentHost && baseUrl.protocol === "http:");
    if (!trustedScheme || baseUrl.username || baseUrl.password || baseUrl.search || baseUrl.hash) {
      throw new Error("Untrusted API base URL");
    }
  } catch {
    throw new ApiError("ODEI Quant API base URL must be a trusted HTTPS origin.", 503);
  }

  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\u0000-\u001f]/.test(path)) {
    throw new ApiError("ODEI Quant API request path is invalid.", 400);
  }

  const apiBase = SAME_ORIGIN ? baseUrl.origin : API_BASE_URL;
  const requestUrl = `${apiBase}${path}`;
  try {
    if (new URL(requestUrl).origin !== baseUrl.origin) {
      throw new Error("Cross-origin API path");
    }
  } catch {
    throw new ApiError("ODEI Quant API request path is invalid.", 400);
  }

  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  headers.delete("Authorization");

  if (accessTokenProvider) {
    const accessToken = await getAccessToken(accessTokenProvider, init.signal ?? undefined);
    if (accessToken !== null) {
      if (
        typeof accessToken !== "string" ||
        accessToken.length > 8_192 ||
        !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(accessToken)
      ) {
        throw new ApiError("Administrative identity token is invalid.", 401);
      }
      headers.set("Authorization", `Bearer ${accessToken}`);
    }
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    headers.set("X-ODEI-CSRF-Token", getCsrfToken());
  }

  // Administrative requests must not leave a page in a permanent loading state when
  // the API gateway or an upstream dependency stops responding. Preserve caller cancellation
  // while adding a bounded default deadline for every request, including response-body parsing.
  const requestController = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => requestController.abort(init.signal?.reason);
  if (init.signal?.aborted) {
    abortFromCaller();
  } else {
    init.signal?.addEventListener("abort", abortFromCaller, { once: true });
  }
  const timeoutId = globalThis.setTimeout(() => {
    timedOut = true;
    requestController.abort();
  }, 15_000);

  try {
    const response = await fetch(requestUrl, {
      ...init,
      method,
      headers,
      credentials: "include",
      signal: requestController.signal,
    });

    if (!response.ok) {
      throw new ApiError(`ODEI Quant API request failed (${response.status}).`, response.status);
    }

    if (response.status === 204) return undefined as T;

    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      throw new ApiError("ODEI Quant API returned an unexpected response format.", 502);
    }

    try {
      return (await response.json()) as T;
    } catch (error) {
      if (timedOut) throw error;
      throw new ApiError("ODEI Quant API returned invalid JSON.", 502);
    }
  } catch (error) {
    if (timedOut && !init.signal?.aborted) {
      throw new ApiError("ODEI Quant API request timed out. Retry when the service is available.", 504);
    }
    throw error;
  } finally {
    globalThis.clearTimeout(timeoutId);
    init.signal?.removeEventListener("abort", abortFromCaller);
  }
}

export interface AdminWorkspaceSelection {
  tenantId: string;
  workspaceId: string;
  membershipId: string;
  role: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Select a workspace through the authenticated server-side session; tenant and role are never client inputs. */
export async function selectAdminWorkspace(workspaceId: string): Promise<AdminWorkspaceSelection> {
  if (typeof workspaceId !== "string" || !UUID.test(workspaceId)) {
    throw new ApiError("A valid workspace identifier is required.", 400);
  }
  return apiRequest<AdminWorkspaceSelection>("/v1/auth/workspace-selection", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId }),
  });
}
