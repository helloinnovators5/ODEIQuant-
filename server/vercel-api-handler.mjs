/**
 * Adapt the existing Node HTTP application to Vercel's Node.js Function
 * request/response contract. Vercel rewrites /v1/* to /api/v1/*; the
 * application itself continues to receive its canonical /v1/* path.
 */
export function createVercelApiHandler({ server } = {}) {
  if (!server || typeof server.emit !== "function") {
    throw new TypeError("A Node HTTP server instance is required.");
  }

  return function handleVercelApiRequest(request, response) {
    let parsed;
    try {
      parsed = new URL(request?.url ?? "/", "http://odei.internal");
    } catch {
      response.writeHead(400, { "Cache-Control": "no-store" });
      response.end();
      return;
    }

    if (parsed.pathname !== "/api/v1" && !parsed.pathname.startsWith("/api/v1/")) {
      response.writeHead(404, { "Cache-Control": "no-store" });
      response.end();
      return;
    }

    request.url = \`\${parsed.pathname.slice(4)}\${parsed.search}\`;
    server.emit("request", request, response);
  };
}
