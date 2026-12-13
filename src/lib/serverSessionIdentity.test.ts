import { describe, expect, it, vi } from "vitest";
import { ApiError } from "./api";
import { createServerSessionIdentityClient, type ServerSessionStatus } from "./identity";

function sessionRequest(status: ServerSessionStatus) {
  const calls: Array<{ path: string; init?: RequestInit }> = [];
  const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
    calls.push({ path, init });
    return (path === "/v1/auth/session" ? status : { ok: true }) as T;
  };
  return { request, calls };
}

describe("server-managed identity client", () => {
  it("restores the authenticated HttpOnly session and selected workspace", async () => {
    const { request, calls } = sessionRequest({
      authenticated: true,
      loginAvailable: true,
      selectedWorkspaceId: "workspace-42",
    });
    const client = createServerSessionIdentityClient({ request });

    const user = await client.initialize();

    expect(user?.profile.name).toBe("Administrator");
    expect(user?.selectedWorkspaceId).toBe("workspace-42");
    expect(client.loginAvailable).toBe(true);
    expect(calls).toEqual([{ path: "/v1/auth/session", init: undefined }]);
  });

  it("returns signed-out state while retaining server login availability", async () => {
    const { request } = sessionRequest({
      authenticated: false,
      loginAvailable: true,
      selectedWorkspaceId: null,
    });
    const client = createServerSessionIdentityClient({ request });

    await expect(client.initialize()).resolves.toBeNull();
    expect(client.loginAvailable).toBe(true);
  });

  it("refreshes the cached session and returns signed-out after session expiry", async () => {
    let currentStatus: ServerSessionStatus = {
      authenticated: true,
      loginAvailable: true,
      selectedWorkspaceId: "workspace-42",
    };
    const request = async <T>(path: string): Promise<T> => {
      return (path === "/v1/auth/session" ? currentStatus : { ok: true }) as T;
    };
    const client = createServerSessionIdentityClient({ request });

    await expect(client.initialize()).resolves.toMatchObject({
      selectedWorkspaceId: "workspace-42",
    });

    currentStatus = {
      authenticated: false,
      loginAvailable: true,
      selectedWorkspaceId: null,
    };

    await expect(client.refresh()).resolves.toBeNull();
    expect(client.loginAvailable).toBe(true);
  });

  it("redirects to the server OIDC authorization-code flow only when it is configured", async () => {
    const { request } = sessionRequest({
      authenticated: false,
      loginAvailable: true,
      selectedWorkspaceId: null,
    });
    const redirect = vi.fn();
    const client = createServerSessionIdentityClient({ request, redirect });

    await client.signIn();

    expect(redirect).toHaveBeenCalledWith("/v1/auth/oidc/start");
  });

  it("refuses sign-in when server-side OIDC or session storage is unavailable", async () => {
    const { request } = sessionRequest({
      authenticated: false,
      loginAvailable: false,
      selectedWorkspaceId: null,
    });
    const redirect = vi.fn();
    const client = createServerSessionIdentityClient({ request, redirect });

    await expect(client.signIn()).rejects.toThrow("Server-managed OIDC sign-in is not configured.");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("revokes the server session with CSRF protection before redirecting", async () => {
    const { request, calls } = sessionRequest({
      authenticated: true,
      loginAvailable: true,
      selectedWorkspaceId: null,
    });
    const redirect = vi.fn();
    const client = createServerSessionIdentityClient({ request, redirect });

    await client.signOut();

    expect(calls).toEqual([{ path: "/v1/auth/logout", init: { method: "POST" } }]);
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("clears the local session and redirects when the server session already expired", async () => {
    const request = async <T>(): Promise<T> => {
      throw new ApiError("Session expired.", 401);
    };
    const redirect = vi.fn();
    const client = createServerSessionIdentityClient({ request, redirect });

    await expect(client.signOut()).resolves.toBeUndefined();
    expect(redirect).toHaveBeenCalledWith("/");
  });

  it("does not hide a CSRF failure during sign-out", async () => {
    const request = async <T>(): Promise<T> => {
      throw new ApiError("CSRF validation failed.", 403);
    };
    const redirect = vi.fn();
    const client = createServerSessionIdentityClient({ request, redirect });

    await expect(client.signOut()).rejects.toThrow("CSRF validation failed.");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("never exposes an access token to the browser application", async () => {
    const { request } = sessionRequest({
      authenticated: true,
      loginAvailable: true,
      selectedWorkspaceId: null,
    });
    const client = createServerSessionIdentityClient({ request });

    await expect(client.getAccessToken()).resolves.toBeNull();
  });
});
