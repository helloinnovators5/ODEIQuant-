import { describe, expect, it, vi } from "vitest";
import { createVercelApiHandler } from "./vercel-api-handler.mjs";

function responseDouble() {
  return {
    writeHead: vi.fn(),
    end: vi.fn(),
  };
}

describe("Vercel Node API adapter", () => {
  it("forwards rewritten API requests to the existing /v1 application path", () => {
    const server = { emit: vi.fn() };
    const handler = createVercelApiHandler({ server });
    const request = {
      method: "POST",
      url: "/api/v1/auth/logout?source=browser",
      headers: { origin: "https://admin.example.test" },
    };
    const response = responseDouble();

    handler(request, response);

    expect(request.url).toBe("/v1/auth/logout?source=browser");
    expect(server.emit).toHaveBeenCalledWith("request", request, response);
    expect(response.writeHead).not.toHaveBeenCalled();
  });

  it("preserves the canonical health path", () => {
    const server = { emit: vi.fn() };
    const handler = createVercelApiHandler({ server });
    const request = { method: "GET", url: "/api/v1/health" };
    const response = responseDouble();

    handler(request, response);

    expect(request.url).toBe("/v1/health");
    expect(server.emit).toHaveBeenCalledWith("request", request, response);
  });

  it("accepts a platform-preserved canonical source URL", () => {
    const server = { emit: vi.fn() };
    const handler = createVercelApiHandler({ server });
    const request = { method: "GET", url: "/v1/ready?probe=1" };
    const response = responseDouble();

    handler(request, response);

    expect(request.url).toBe("/v1/ready?probe=1");
    expect(server.emit).toHaveBeenCalledWith("request", request, response);
  });

  it.each([
    "https://attacker.example/v1/health",
    "//attacker.example/v1/health",
    "/v1/health#fragment",
    "/v1/health\\nX-Injected: yes",
  ])("rejects non-origin-form or ambiguous request targets: %s", (url) => {
    const server = { emit: vi.fn() };
    const handler = createVercelApiHandler({ server });
    const response = responseDouble();

    handler({ url }, response);

    expect(server.emit).not.toHaveBeenCalled();
    expect(response.writeHead).toHaveBeenCalledWith(400, { "Cache-Control": "no-store" });
    expect(response.end).toHaveBeenCalledOnce();
  });

  it("rejects paths outside the API namespace", () => {
    const server = { emit: vi.fn() };
    const handler = createVercelApiHandler({ server });
    const response = responseDouble();

    handler({ url: "/api/other" }, response);

    expect(server.emit).not.toHaveBeenCalled();
    expect(response.writeHead).toHaveBeenCalledWith(404, { "Cache-Control": "no-store" });
    expect(response.end).toHaveBeenCalledOnce();
  });

  it("rejects an invalid URL without dispatching it", () => {
    const server = { emit: vi.fn() };
    const handler = createVercelApiHandler({ server });
    const response = responseDouble();

    handler({ url: "http://[invalid" }, response);

    expect(server.emit).not.toHaveBeenCalled();
    expect(response.writeHead).toHaveBeenCalledWith(400, { "Cache-Control": "no-store" });
    expect(response.end).toHaveBeenCalledOnce();
  });

  it("requires a Node HTTP server", () => {
    expect(() => createVercelApiHandler()).toThrow(/Node HTTP server/);
  });
});
