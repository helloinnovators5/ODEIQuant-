import { describe, expect, it, vi } from "vitest";
import { dispatchNodeHttpRequest } from "./node-http-bridge.mjs";

describe("dispatchNodeHttpRequest", () => {
  it("preserves method, URL, normalized headers and request body", async () => {
    const handler = vi.fn(async (request, response) => {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      response.writeHead(201, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          method: request.method,
          url: request.url,
          origin: request.headers.origin,
          remoteAddress: request.socket.remoteAddress,
          body: Buffer.concat(chunks).toString("utf8"),
        }),
      );
    });
    const request = new Request("https://odeiquant.example/v1/orders?limit=5", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://odeiquant.example",
      },
      body: JSON.stringify({ quantity: 2 }),
    });
    const response = await dispatchNodeHttpRequest(handler, request, {
      remoteAddress: "203.0.113.8",
      encrypted: true,
    });
    expect(response.status).toBe(201);
    expect(response.headers.get("content-type")).toBe("application/json");
    await expect(response.json()).resolves.toEqual({
      method: "POST",
      url: "/v1/orders?limit=5",
      origin: "https://odeiquant.example",
      remoteAddress: "203.0.113.8",
      body: JSON.stringify({ quantity: 2 }),
    });
    expect(handler).toHaveBeenCalledOnce();
  });

  it("returns empty successful responses without inventing a body", async () => {
    const response = await dispatchNodeHttpRequest(async (_request, nodeResponse) => {
      nodeResponse.writeHead(204);
      nodeResponse.end();
    }, new Request("https://odeiquant.example/v1/health"));
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("rejects request bodies above the existing webhook body limit", async () => {
    const handler = vi.fn();
    const response = await dispatchNodeHttpRequest(
      handler,
      new Request("https://odeiquant.example/v1/webhooks/provider", {
        method: "POST",
        body: "x".repeat(1_048_577),
      }),
    );
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "REQUEST_BODY_TOO_LARGE" },
    });
    expect(handler).not.toHaveBeenCalled();
  });

  it("fails closed when the handler never completes its response", async () => {
    await expect(
      dispatchNodeHttpRequest(async () => {}, new Request("https://odeiquant.example/v1/health")),
    ).rejects.toThrow("existing ODEI API request handler failed");
  });
});
