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

  it("defaults production builds to the same-origin API when no separate API base is configured", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "");
    vi.stubEnv("PROD", true);
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(request("/v1/health")).resolves.toEqual({ status: "ok" });
    expect(fetchMock.mock.calls[0][0]).toBe(`${window.location.origin}/v1/health`);
  });

  it("sends same-origin mode to the origin that served the SPA so a LAN device needs no second API host", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "same-origin");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ totalModules: 24 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(request("/v1/admin/dashboard")).resolves.toEqual({ totalModules: 24 });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${window.location.origin}/v1/admin/dashboard`);
    expect(init.credentials).toBe("include");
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

  it("bounds stalled API requests and reports a retryable timeout", async () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    try {
      const pending = request("/v1/admin/dashboard");
      const timedOut = expect(pending).rejects.toMatchObject({
        name: "ApiError",
        status: 504,
        message: "ODEI Quant API request timed out. Retry when the service is available.",
      });
      await vi.advanceTimersByTimeAsync(15_000);
      await timedOut;
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it("preserves caller cancellation instead of misreporting it as a timeout", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const caller = new AbortController();
    const fetchMock = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new Error("caller cancelled")), { once: true });
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const pending = request("/v1/admin/dashboard", { signal: caller.signal });
    caller.abort();
    await expect(pending).rejects.toThrow("caller cancelled");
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
    await expect(request("/v1/auth/logout", { method: "POST" })).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("selects a workspace using only a workspace selector and the session CSRF contract", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { selectAdminWorkspace } = await import("./api");
    const workspaceId = "00000000-0000-4000-8000-000000000021";
    const selected = {
      tenantId: "00000000-0000-4000-8000-000000000022",
      workspaceId,
      membershipId: "00000000-0000-4000-8000-000000000023",
      role: "workspace_admin",
    };
    vi.stubGlobal("document", {
      cookie: "",
      querySelector: vi.fn(() => ({ content: "A".repeat(43) })),
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(selected), {
        status: 200,
        headers: { "content-type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(selectAdminWorkspace(workspaceId)).resolves.toEqual(selected);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.example.test/v1/auth/workspace-selection");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(String(init.body))).toEqual({ workspaceId });
    const headers = new Headers(init.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-ODEI-CSRF-Token")).toBe("A".repeat(43));
  });

  it("rejects invalid workspace identifiers before making an API request", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { selectAdminWorkspace } = await import("./api");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(selectAdminWorkspace("workspace-from-request")).rejects.toMatchObject({
      name: "ApiError",
      status: 400,
    });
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

  it("bounds a stalled identity token lookup before making a network request", async () => {
    vi.useFakeTimers();
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request, setApiAccessTokenProvider } = await import("./api");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setApiAccessTokenProvider(() => new Promise<string>(() => undefined));

    try {
      const pending = request("/v1/admin/dashboard");
      const timedOut = expect(pending).rejects.toMatchObject({
        name: "ApiError",
        status: 504,
        message: "Administrative identity token lookup timed out. Retry when the service is available.",
      });
      await vi.advanceTimersByTimeAsync(15_000);
      await timedOut;
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      setApiAccessTokenProvider(null);
      vi.useRealTimers();
    }
  });

  it("preserves caller cancellation while the identity token provider is pending", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request, setApiAccessTokenProvider } = await import("./api");
    const caller = new AbortController();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setApiAccessTokenProvider(() => new Promise<string>(() => undefined));

    try {
      const pending = request("/v1/admin/dashboard", { signal: caller.signal });
      caller.abort("caller cancelled");
      await expect(pending).rejects.toBe("caller cancelled");
      expect(fetchMock).not.toHaveBeenCalled();
    } finally {
      setApiAccessTokenProvider(null);
    }
  });

  it("does not call fetch for a pre-aborted request when no token provider is configured", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request } = await import("./api");
    const caller = new AbortController();
    caller.abort("caller cancelled before request");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(request("/v1/admin/dashboard", { signal: caller.signal })).rejects.toBe(
      "caller cancelled before request",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not start identity token lookup when the caller has already aborted", async () => {
    vi.stubEnv("VITE_API_BASE_URL", "https://api.example.test");
    vi.resetModules();
    const { apiRequest: request, setApiAccessTokenProvider } = await import("./api");
    const caller = new AbortController();
    caller.abort("caller cancelled before request");
    const provider = vi.fn(() => "header.payload.signature");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    setApiAccessTokenProvider(provider);

    try {
      await expect(request("/v1/admin/dashboard", { signal: caller.signal })).rejects.toBe(
        "caller cancelled before request",
      );
      expect(provider).not.toHaveBeenCalled();
      expect(fetchMock).not.toHaveBeenCalled();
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
