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
    const requestTarget = request?.url;
    // Vercel supplies an origin-form request target. Reject absolute-form and
    // network-path references rather than silently routing by their path.
    if (
      typeof requestTarget !== "string" ||
      !requestTarget.startsWith("/") ||
      requestTarget.startsWith("//") ||
      /[\\u0000-\\u0020\\u007f#]/.test(requestTarget)
    ) {
      response.writeHead(400, { "Cache-Control": "no-store" });
      response.end();
      return;
    }

    let parsed;
    try {
      parsed = new URL(requestTarget, "http://odei.internal");
    } catch {
      response.writeHead(400, { "Cache-Control": "no-store" });
      response.end();
      return;
    }

    const apiPath =
      parsed.pathname === "/api/v1" || parsed.pathname.startsWith("/api/v1/")
        ? parsed.pathname.slice(4)
        : parsed.pathname === "/v1" || parsed.pathname.startsWith("/v1/")
          ? parsed.pathname
          : null;
    if (!apiPath) {
      response.writeHead(404, { "Cache-Control": "no-store" });
      response.end();
      return;
    }

    // Some platform adapters preserve the source URL through a rewrite; accept
    // both the canonical source and the rewritten function path.
    request.url = apiPath + parsed.search;
    server.emit("request", request, response);
  };
}
