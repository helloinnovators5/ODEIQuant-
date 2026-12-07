import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, apiRequest } from "./api";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("administrative API client fail-closed behavior", () => {
  it("does not make a network request when the trusted API base URL is absent", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiRequest("/v1/admin/dashboard")).rejects.toMatchObject({
      name: "ApiError",
      status: 503,
    } satisfies Partial<ApiError>);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects insecure non-local API origins before sending credentials", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "http://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(request("/v1/admin/dashboard")).rejects.toMatchObject({ name: "ApiError", status: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects out-of-contract CSRF token lengths before mutation requests", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    vi.stubGlobal("document", { querySelector: vi.fn(() => ({ content: "short" })) });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(request("/v1/admin/demo-data/operations", { method: "POST" })).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects absolute, protocol-relative, and backslash API paths before network access", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    for (const path of [
      "https://attacker.example/collect",
      "//attacker.example/collect",
      "/\\\\attacker.example/collect",
    ]) {
      await expect(request(path)).rejects.toMatchObject({ name: "ApiError", status: 400 });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns undefined for successful no-content responses", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    vi.stubGlobal("document", { querySelector: vi.fn(() => ({ content: "A".repeat(43) })) });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));

    await expect(request("/v1/admin/demo-data/operations", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("rejects successful responses that are not JSON", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<html>login</html>", {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
      ),
    );

    await expect(request("/v1/admin/dashboard")).rejects.toMatchObject({ name: "ApiError", status: 502 });
  });

  it("rejects malformed JSON from a successful API response", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("{broken", {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      ),
    );

    await expect(request("/v1/admin/dashboard")).rejects.toMatchObject({ name: "ApiError", status: 502 });
  });

  it("does not disclose response or credential details in API errors", () => {
    const error = new ApiError("ODEI Quant API request failed (403).", 403);
    expect(error.message).not.toContain("token");
    expect(error.status).toBe(403);
  });

  it("sends the server-issued CSRF token with authenticated mutations", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const csrf = { content: "A".repeat(43) };
    vi.stubGlobal("document", { querySelector: vi.fn(() => csrf) });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ accepted: true }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      request("/v1/admin/demo-data/operations", {
        method: "POST",
        headers: { "Idempotency-Key": "test-idempotency-key-123456" },
        body: JSON.stringify({ action: "hide", scopeId: "test-scope" }),
      }),
    ).resolves.toEqual({ accepted: true });

    expect(fetchMock).toHaveBeenCalledOnce();
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("X-ODEI-CSRF-Token")).toBe(csrf.content);
    expect(init.credentials).toBe("include");
  });

  it("reads the browser-bound CSRF cookie and prefers it over stale metadata", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const cookieToken = "B".repeat(43);
    vi.stubGlobal("document", {
      cookie: `__Host-odei_admin_csrf=${cookieToken}`,
      querySelector: vi.fn(() => ({ content: "A".repeat(43) })),
    });
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    await request("/v1/auth/logout", { method: "POST" });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new Headers(init.headers).get("X-ODEI-CSRF-Token")).toBe(cookieToken);
  });

  it("rejects duplicate browser-bound CSRF cookies before mutation requests", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    vi.stubGlobal("document", {
      cookie: `__Host-odei_admin_csrf=${"A".repeat(43)}; __Host-odei_admin_csrf=${"B".repeat(43)}`,
      querySelector: vi.fn(() => null),
    });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(request("/v1/auth/logout", { method: "POST" }))
      .rejects.toMatchObject({ name: "ApiError", status: 403 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends an in-memory OIDC bearer token without persisting it", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request, setApiAccessTokenProvider } = await import("./api");
    const token = "header.payload.signature";
    setApiAccessTokenProvider(async () => token);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ totalModules: 24 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      await expect(request("/v1/admin/dashboard")).resolves.toEqual({ totalModules: 24 });
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(new Headers(init.headers).get("Authorization")).toBe(`Bearer ${token}`);
      expect(init.credentials).toBe("include");
    } finally {
      setApiAccessTokenProvider(null);
    }
  });

  it("rejects invalid or unavailable identity tokens before network access", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request, setApiAccessTokenProvider } = await import("./api");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    try {
      setApiAccessTokenProvider(() => "not-a-jwt");
      await expect(request("/v1/admin/dashboard")).rejects.toMatchObject({ name: "ApiError", status: 401 });

      setApiAccessTokenProvider(() => {
        throw new Error("sensitive SDK details");
      });
      await expect(request("/v1/admin/dashboard")).rejects.toMatchObject({ name: "ApiError", status: 401 });
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      setApiAccessTokenProvider(null);
    }
  });

  it("blocks mutations before network access when the CSRF token is absent", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    vi.stubGlobal("document", { querySelector: vi.fn(() => null) });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(request("/v1/admin/demo-data/operations", { method: "POST" })).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
