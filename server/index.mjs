import { MongoClient } from "mongodb";
import { createServerRuntime } from "./runtime.mjs";

function readPort(value) {
  if (value === undefined || value === "") return 8080;
  if (!/^\d{1,5}$/.test(value)) throw new Error("PORT must be an integer between 1 and 65535.");
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  return port;
}

const port = readPort(process.env.PORT);
const host = process.env.HOST || "127.0.0.1";
const runtime = createServerRuntime({ MongoClientClass: MongoClient });
const { server } = runtime;

server.requestTimeout = 10_000;
server.headersTimeout = 12_000;
server.keepAliveTimeout = 5_000;

server.listen(port, host, () => {
  process.stdout.write(`ODEI Quant API foundation listening on ${host}:${port}.\n`);
  process.stdout.write(
    "Production readiness requires PostgreSQL, native MongoDB, trusted-origin/session security and a configured OIDC login adapter; /v1/ready remains fail-closed until all mandatory dependencies are healthy.\n",
  );
});

function shutdown(signal) {
  process.stdout.write(`Received ${signal}; closing HTTP listener.\n`);
  server.close(async (error) => {
    try {
      await runtime.close();
    } catch {
      process.stderr.write("Database pool shutdown failed.\n");
      process.exitCode = 1;
    }
    if (error) {
      process.stderr.write("HTTP listener shutdown failed.\n");
      process.exitCode = 1;
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
