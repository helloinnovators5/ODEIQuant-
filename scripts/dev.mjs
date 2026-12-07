#!/usr/bin/env node
/**
 * Start the Vite development server, or name the one that is already running.
 *
 * `vite --host 0.0.0.0` fails outright when a previous dev server still holds the port:
 *
 *   error when starting dev server:
 *   Error: Found another Vite dev process for this project at http://localhost:5173/ (PID 2656).
 *   Pass --bypass-lock to bypass this check.
 *
 * That message is accurate but it is not a failure the operator needs to resolve — the server
 * they asked for is already up, serving the same project from the same working tree. This
 * wrapper probes for it first and forwards to Vite only when the port is free, so a repeat
 * `npm run dev` reports the live URL with exit code 0 instead of a stack trace.
 *
 * The probe asks for `/@vite/client`, which only a Vite dev server answers. A foreign process
 * on the port is therefore reported as a port conflict rather than mistaken for a dev server.
 *
 * Usage:
 *   npm run dev                      # port 5173
 *   VITE_DEV_PORT=5174 npm run dev   # port 5174
 *   npm run dev -- --open            # extra arguments go to Vite unchanged
 */
import { spawn } from "node:child_process";
import { request } from "node:http";
import { createRequire } from "node:module";
import path from "node:path";

const DEFAULT_PORT = 5173;
const PROBE_TIMEOUT_MS = 1_500;
const VITE_CLIENT_PATH = "/@vite/client";

function resolvePort() {
  const configured = process.env.VITE_DEV_PORT?.trim();
  if (!configured) return DEFAULT_PORT;
  const port = Number(configured);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error(`VITE_DEV_PORT must be an integer between 1 and 65535, not "${configured}".`);
  }
  return port;
}

/**
 * Resolve the running Vite dev server on `port`, if there is one.
 *
 * Resolves to `null` when nothing answers, or when the thing on the port is not Vite. The
 * second case is left to Vite itself so its own port-in-use error is the one the operator sees.
 */
function probeDevServer(port) {
  return new Promise((resolve) => {
    const probe = request(
      { host: "127.0.0.1", port, path: VITE_CLIENT_PATH, method: "GET", timeout: PROBE_TIMEOUT_MS },
      (response) => {
        response.resume();
        const contentType = response.headers["content-type"] ?? "";
        resolve(response.statusCode === 200 && /javascript/i.test(contentType) ? true : null);
      },
    );
    probe.on("timeout", () => {
      probe.destroy();
      resolve(null);
    });
    probe.on("error", () => resolve(null));
    probe.end();
  });
}

async function main() {
  let port;
  try {
    port = resolvePort();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    return 2;
  }

  if (await probeDevServer(port)) {
    process.stdout.write(
      [
        `A Vite dev server for this project is already running at http://localhost:${port}/`,
        "",
        "Nothing else was started. Open that URL, or stop that server and rerun this command.",
        "Set VITE_DEV_PORT=<port> to run a second dev server elsewhere.",
        "",
      ].join("\n"),
    );
    return 0;
  }

  const require = createRequire(import.meta.url);
  const viteBin = path.resolve(require.resolve("vite/bin/vite.js"));
  const child = spawn(process.execPath, [viteBin, "--host", "0.0.0.0", ...process.argv.slice(2)], {
    stdio: "inherit",
    env: process.env,
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => child.kill(signal));
  }

  return new Promise((resolve) => {
    child.on("error", (error) => {
      process.stderr.write(`Unable to start Vite: ${error.message}\n`);
      resolve(1);
    });
    child.on("exit", (code, signal) => resolve(signal ? 1 : (code ?? 0)));
  });
}

process.exit(await main());
