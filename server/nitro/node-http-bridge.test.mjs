import { describe, expect, it, vi } from "vitest";
import { dispatchNodeHttpRequest } from "./node-http-bridge.mjs";

describe("dispatchNodeHttpRequest", () => {
  it("preserves method, URL, normalized headers and request body", async () => {
    const handler = vi.fn(async (request, response) => {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      response.writeHead(201, { "content-type": "application/json" });
      response.end(JSON.stringify({
        method: request.method,
        url: request.url,
        origin: request.headers.origin,
        body: Buffer.concat(chunks).toString("utf8"),
      }));
    });
    const request = new Request("https://odeiquant.example/v1/orders?limit=5", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://odeiquant.example",
      },
      body: JSON.stringify({ quantity: 2 }),
    });
    const response = await dispatchNodeHttpRequest(handler, request);
    expect(response.status).toBe(201);
    expect(response.headers.get("content-type")).toBe("application/json");
    await expect(response.json()).resolves.toEqual({
      method: "POST",
      url: "/v1/orders?limit=5",
      origin: "https://odeiquant.example",
      body: JSON.stringify({ quantity: 2 }),
    });
    expect(handler).toHaveBeenCalledOnce();
  });

  it("returns empty successful responses without inventing a body", async () => {
    const response = await dispatchNodeHttpRequest(
      async (_request, nodeResponse) => {
        nodeResponse.writeHead(204);
        nodeResponse.end();
      },
      new Request("https://odeiquant.example/v1/health"),
    );
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
  });

  it("fails closed when the handler never completes its response", async () => {
    await expect(
      dispatchNodeHttpRequest(
        async () => {},
        new Request("https://odeiquant.example/v1/health"),
      ),
    ).rejects.toThrow("existing ODEI API request handler failed");
  });
});
