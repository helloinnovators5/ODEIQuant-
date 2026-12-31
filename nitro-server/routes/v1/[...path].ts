import { defineHandler } from "nitro";
import pg from "pg";
import { MongoClient } from "mongodb";
import { createServerRuntime } from "../../../server/runtime.mjs";
import { dispatchNodeHttpRequest } from "../../../server/nitro/node-http-bridge.mjs";

const { Pool } = pg;
let runtimePromise: Promise<ReturnType<typeof createServerRuntime>> | undefined;

function getRuntime() {
  if (!runtimePromise) {
    runtimePromise = Promise.resolve().then(() =>
      createServerRuntime({
        PoolClass: Pool,
        MongoClientClass: MongoClient,
      }),
    );
  }
  return runtimePromise;
}

export default defineHandler(async (event) => {
  try {
    const runtime = await getRuntime();
    const handler = runtime.server.listeners("request")[0];
    if (typeof handler !== "function") {
      throw new Error("The ODEI HTTP request handler is unavailable.");
    }
    return await dispatchNodeHttpRequest(handler, event.req, {
      remoteAddress: event.node?.req?.socket?.remoteAddress,
      encrypted: event.node?.req?.socket?.encrypted,
    });
  } catch (error) {
    // biome-ignore lint/suspicious/noConsole: only a sanitized error class is logged; request data and secrets are never included.
    console.error("[odei-api] runtime unavailable", error instanceof Error ? error.name : "UnknownError");
    return new Response(
      JSON.stringify({
        error: {
          code: "API_RUNTIME_UNAVAILABLE",
          message: "The ODEI API runtime is unavailable.",
        },
      }),
      {
        status: 503,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }
});
