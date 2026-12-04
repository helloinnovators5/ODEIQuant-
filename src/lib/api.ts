const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

function getCsrfToken(): string {
  const token = typeof document === "undefined"
    ? null
    : document.querySelector<HTMLMetaElement>('meta[name="odei-csrf-token"]')?.content;

  if (!token) {
    throw new ApiError("Administrative session protection is unavailable. Refresh your authenticated session.", 403);
  }
  return token;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError("API is not configured. Set VITE_API_BASE_URL to the trusted ODEI Quant service.", 503);
  }

  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || /[\u0000-\u001f]/.test(path)) {
    throw new ApiError("ODEI Quant API request path is invalid.", 400);
  }

  const requestUrl = `${API_BASE_URL}${path}`;
  try {
    if (new URL(requestUrl).origin !== new URL(API_BASE_URL).origin) {
      throw new Error("Cross-origin API path");
    }
  } catch {
    throw new ApiError("ODEI Quant API request path is invalid.", 400);
  }

  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    headers.set("X-CSRF-Token", getCsrfToken());
  }

  const response = await fetch(requestUrl, {
    ...init,
    method,
    headers,
    credentials: "include",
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
    return await response.json() as T;
  } catch {
    throw new ApiError("ODEI Quant API returned invalid JSON.", 502);
  }
}
