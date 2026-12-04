const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError("API is not configured. Set VITE_API_BASE_URL to the trusted ODEI Quant service.", 503);
  }

  const response = await fetch(`${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, {
    ...init,
    headers: { Accept: "application/json", ...init?.headers },
    credentials: "include",
  });

  if (!response.ok) {
    throw new ApiError(`ODEI Quant API request failed (${response.status}).`, response.status);
  }
  return response.json() as Promise<T>;
}
