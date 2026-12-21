import { describe, expect, it, vi } from "vitest";
import { createVercelEnvironmentVariableClient } from "./vercel-environment-client.mjs";

function response(payload, ok = true) {
  return { ok, json: vi.fn(async () => payload) };
}

describe("Vercel environment-variable API client", () => {
  it("upserts only the requested development or preview variable and returns its opaque ID", async () => {
    const fetchImpl = vi.fn(async () => response({ created: { id: "icfg_123" }, failed: [] }));
    const client = createVercelEnvironmentVariableClient({
      token: "vercel-access-token",
      teamId: "team_123",
      fetchImpl,
    });

    await expect(
      client.upsertEnvironmentVariable({
        projectId: "prj_123",
        environment: "preview",
        key: "MARKET_DATA_KEY",
        value: "secret-value",
        type: "encrypted",
      }),
    ).resolves.toEqual({ id: "icfg_123" });

    const [url, options] = fetchImpl.mock.calls[0];
    expect(String(url)).toBe(
      "https://api.vercel.com/v10/projects/prj_123/env?upsert=true&teamId=team_123",
    );
    expect(options.method).toBe("POST");
    expect(options.redirect).toBe("error");
    expect(options.cache).toBe("no-store");
    expect(options.headers.Authorization).toBe("Bearer vercel-access-token");
    expect(JSON.parse(options.body)).toEqual({
      key: "MARKET_DATA_KEY",
      value: "secret-value",
      type: "encrypted",
      target: ["preview"],
    });
  });

  it("supports the development target and team slug", async () => {
    const fetchImpl = vi.fn(async () => response({ created: { id: "icfg_456" }, failed: [] }));
    const client = createVercelEnvironmentVariableClient({
      token: "vercel-access-token",
      slug: "odei-team",
      fetchImpl,
    });

    await client.upsertEnvironmentVariable({
      projectId: "prj_123",
      environment: "development",
      key: "API_ORIGIN",
      value: "https://api.example.test",
      type: "plain",
    });

    expect(String(fetchImpl.mock.calls[0][0])).toContain("slug=odei-team");
    expect(JSON.parse(fetchImpl.mock.calls[0][1].body).target).toEqual(["development"]);
  });

  it("rejects production and malformed inputs before making a network request", async () => {
    const fetchImpl = vi.fn();
    const client = createVercelEnvironmentVariableClient({
      token: "vercel-access-token",
      fetchImpl,
    });

    await expect(
      client.upsertEnvironmentVariable({
        projectId: "prj_123",
        environment: "production",
        key: "SECRET_KEY",
        value: "secret",
        type: "encrypted",
      }),
    ).rejects.toThrow(/development or preview/);
    await expect(
      client.upsertEnvironmentVariable({
        projectId: "prj_123",
        environment: "preview",
        key: "VITE_SECRET_KEY",
        value: "secret",
        type: "encrypted",
      }),
    ).rejects.toThrow(/Vite public prefix/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rejects ambiguous team scope and missing credentials at construction", () => {
    expect(
      () =>
        createVercelEnvironmentVariableClient({
          token: "token",
          teamId: "team_1",
          slug: "team",
          fetchImpl: vi.fn(),
        }),
    ).toThrow(/either a Vercel team ID or team slug/);
    expect(
      () => createVercelEnvironmentVariableClient({ token: "", fetchImpl: vi.fn() }),
    ).toThrow(/access token/);
  });

  it("does not expose provider response bodies or transport errors", async () => {
    const client = createVercelEnvironmentVariableClient({
      token: "vercel-access-token",
      fetchImpl: vi.fn(async () => {
        throw new Error("sensitive upstream response with secret");
      }),
    });

    await expect(
      client.upsertEnvironmentVariable({
        projectId: "prj_123",
        environment: "preview",
        key: "SECRET_KEY",
        value: "secret",
        type: "encrypted",
      }),
    ).rejects.toThrow("Vercel environment-variable request failed.");
  });

  it("rejects partial API failures even when HTTP status is successful", async () => {
    const client = createVercelEnvironmentVariableClient({
      token: "vercel-access-token",
      fetchImpl: vi.fn(async () =>
        response({ created: { id: "icfg_123" }, failed: [{ error: { message: "failed" } }] }),
      ),
    });

    await expect(
      client.upsertEnvironmentVariable({
        projectId: "prj_123",
        environment: "preview",
        key: "SECRET_KEY",
        value: "secret",
        type: "encrypted",
      }),
    ).rejects.toThrow(/did not confirm/);
  });
});
