import { Readable } from "node:stream";

const MAX_BRIDGED_REQUEST_BYTES = 1_048_576;

function normalizeHeaders(headers) {
  const result = {};
  for (const [name, value] of headers.entries()) result[name.toLowerCase()] = value;
  return result;
}

function applyHeaders(target, source = {}) {
  for (const [name, value] of Object.entries(source)) {
    if (Array.isArray(value)) {
      for (const item of value) target.append(name, String(item));
    } else if (value !== undefined && value !== null) {
      target.set(name, String(value));
    }
  }
}

/**
 * Adapts the existing hardened Node HTTP application handler to Nitro's Web Request API.
 * The application remains the single source of routing, authentication, CSRF, audit and
 * authorization behavior; this bridge does not add a second, weaker API implementation.
 */
async function readBoundedRequestBody(request) {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (!Number.isSafeInteger(length) || length < 0 || String(length) !== declaredLength) {
      throw new TypeError("Request content length is invalid.");
    }
    if (length > MAX_BRIDGED_REQUEST_BYTES) return null;
  }
  if (!request.body) return Buffer.alloc(0);
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (total + value.byteLength > MAX_BRIDGED_REQUEST_BYTES) {
        await reader.cancel();
        return null;
      }
      const chunk = Buffer.from(value);
      chunks.push(chunk);
      total += chunk.byteLength;
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

export async function dispatchNodeHttpRequest(handler, request, transport = {}) {
  if (typeof handler !== "function" || !(request instanceof Request)) {
    throw new TypeError("A Node HTTP handler and Fetch Request are required.");
  }

  const url = new URL(request.url);
  const body = await readBoundedRequestBody(request);
  if (body === null) {
    return new Response(
      JSON.stringify({
        error: {
          code: "REQUEST_BODY_TOO_LARGE",
          message: "Request body exceeds the permitted size.",
        },
      }),
      {
        status: 413,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }
  const nodeRequest = Readable.from(body.byteLength > 0 ? [body] : []);
  Object.assign(nodeRequest, {
    method: request.method,
    url: `${url.pathname}${url.search}`,
    headers: normalizeHeaders(request.headers),
    httpVersion: "1.1",
    httpVersionMajor: 1,
    httpVersionMinor: 1,
    complete: true,
    aborted: false,
    socket: {
      encrypted: transport.encrypted ?? url.protocol === "https:",
      remoteAddress: typeof transport.remoteAddress === "string" ? transport.remoteAddress : undefined,
    },
  });

  let statusCode = 200;
  let responseHeaders = new Headers();
  const responseChunks = [];
  let ended = false;
  let finish;
  let fail;
  const completed = new Promise((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });

  const nodeResponse = {
    statusCode,
    headersSent: false,
    writeHead(status, headers = {}) {
      if (this.headersSent) throw new Error("Response headers have already been sent.");
      if (!Number.isInteger(status) || status < 100 || status > 599) {
        throw new RangeError("HTTP response status is invalid.");
      }
      statusCode = status;
      responseHeaders = new Headers();
      applyHeaders(responseHeaders, headers);
      this.statusCode = status;
      this.headersSent = true;
      return this;
    },
    end(chunk = undefined) {
      if (ended) return this;
      ended = true;
      if (chunk !== undefined && chunk !== null) {
        responseChunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      finish();
      return this;
    },
  };

  try {
    await handler(nodeRequest, nodeResponse);
    if (!ended) fail(new Error("The API handler completed without ending its response."));
    await completed;
    const payload = responseChunks.length ? Buffer.concat(responseChunks) : null;
    return new Response(payload, {
      status: statusCode,
      headers: responseHeaders,
    });
  } catch {
    throw new Error("The existing ODEI API request handler failed.");
  }
}
