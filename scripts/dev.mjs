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
 * That message is accurate but it is not a failure the operator needs to resolve -- the server
 * they asked for is already up, serving the same project from the same working tree. This
 * wrapper looks for it first and forwards to Vite only when there is none, so a repeat
 * `npm run dev` reports the live URL with exit code 0 instead of a stack trace.
 *
 * Two sources are consulted, because either one alone leaves a gap. Vite's own command lock
 * (`<cacheDir>/lock/*.json`) is authoritative: it names the PID and the published URL, and it
 * answers during the window before the server accepts connections. The HTTP probe on
 * `/@vite/client` catches a server started with `--bypass-lock`, which takes no lock; only a
 * Vite dev server answers that path, so a foreign process is never mistaken for one.
 *
 * The lock is per project and per mode, not per port, so another `VITE_DEV_PORT` does not
 * avoid it. A genuine second server needs `--bypass-lock` and a free port.
 *
 * Usage:
 *   npm run dev                      # port 5173
 *   VITE_DEV_PORT=5174 npm run dev   # start on another port
 *   npm run dev -- --bypass-lock     # start a second server while one is running
 *   npm run dev -- --open            # extra arguments go to Vite unchanged
 *
 * The wrapper also prints the URLs a phone can use, with a scannable QR code for the LAN
 * one. `localhost` means the computer itself, so it is useless from a handset; the LAN
 * address is the only URL that works across the room.
 */
import { execFileSync, spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";

const DEFAULT_PORT = 5173;
const PROBE_TIMEOUT_MS = 1_500;
const VITE_CLIENT_PATH = "/@vite/client";
const LOCK_DIR_SEGMENTS = ["node_modules", ".vite", "lock"];
const STARTUP_TIMEOUT_MS = 20_000;
const STARTUP_POLL_MS = 250;
/** Container, hypervisor and VPN adapters answer on a LAN-shaped address a phone cannot route to. */
const VIRTUAL_INTERFACE =
  /loopback|vethernet|vmware|virtualbox|hyper-v|docker|wsl|bluetooth|tailscale|zerotier|tap|tun/i;
const PHYSICAL_INTERFACE = /wi-?fi|wlan|wireless|ethernet|eth\d|en\d/i;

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

/**
 * Best-effort PID of whatever is listening on `port`, so the message can be acted on.
 *
 * Deliberately forgiving: a missing netstat/lsof, a timeout, or unfamiliar output yields
 * `null`, and the caller simply omits the PID. Reporting must never become a crash.
 */
function findListenerPid(port) {
  try {
    if (process.platform === "win32") {
      const output = execFileSync("netstat", ["-ano", "-p", "tcp"], {
        encoding: "utf8",
        timeout: 2_000,
        windowsHide: true,
      });
      for (const line of output.split(/\r?\n/)) {
        if (!/LISTENING/i.test(line)) continue;
        const columns = line.trim().split(/\s+/);
        if (columns.length < 5) continue;
        if (columns[1].endsWith(`:${port}`)) return columns[columns.length - 1];
      }
      return null;
    }
    const output = execFileSync("lsof", ["-ti", `tcp:${port}`, "-sTCP:LISTEN"], {
      encoding: "utf8",
      timeout: 2_000,
    });
    const pid = output
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => /^\d+$/.test(line));
    return pid ?? null;
  } catch {
    return null;
  }
}

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code !== "ESRCH";
  }
}

/**
 * Vite's own record of a dev server already running for this project, or `null`.
 *
 * Vite writes one JSON record per command into `<cacheDir>/lock`, carrying the PID, the
 * project root and the URLs it published. Records belonging to dead processes are skipped.
 */
function findDevLock(root) {
  const lockDir = path.join(root, ...LOCK_DIR_SEGMENTS);
  let files;
  try {
    files = readdirSync(lockDir);
  } catch {
    return null;
  }
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    let record;
    try {
      record = JSON.parse(readFileSync(path.join(lockDir, file), "utf8"));
    } catch {
      continue;
    }
    if (record?.command !== "dev" || typeof record.root !== "string") continue;
    if (path.resolve(record.root) !== path.resolve(root)) continue;
    if (typeof record.pid !== "number" || !isProcessAlive(record.pid)) continue;
    return record;
  }
  return null;
}

/**
 * The LAN IPv4 address a phone on the same network can reach, or `null`.
 *
 * Virtual adapters are skipped first because a developer machine is full of them and their
 * addresses route nowhere from a handset; a Wi-Fi or Ethernet adapter wins over any remaining
 * candidate.
 */
function findLanAddress() {
  const candidates = [];
  for (const [name, addresses] of Object.entries(os.networkInterfaces())) {
    for (const address of addresses ?? []) {
      const ipv4 = address.family === "IPv4" || address.family === 4;
      if (!ipv4 || address.internal || address.address.startsWith("169.254.")) continue;
      if (VIRTUAL_INTERFACE.test(name)) continue;
      candidates.push({ name, address: address.address });
    }
  }
  return candidates.find((entry) => PHYSICAL_INTERFACE.test(entry.name)) ?? candidates[0] ?? null;
}

/** Port Vite actually bound, read from its lock, so an explicit `--port` is reported honestly. */
function resolveRunningPort(fallbackPort) {
  const url = findDevLock(process.cwd())?.urls?.local?.[0];
  if (typeof url !== "string") return fallbackPort;
  try {
    return Number(new URL(url).port) || fallbackPort;
  } catch {
    return fallbackPort;
  }
}

/**
 * Wait until a dev server for this project answers, then return the port it listens on.
 *
 * `null` means it never came up, which keeps a failed start from advertising a dead URL.
 */
async function waitForDevServer(port, timeoutMs = STARTUP_TIMEOUT_MS) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    for (const candidate of new Set([resolveRunningPort(port), port])) {
      if (await probeDevServer(candidate)) return candidate;
    }
    await new Promise((resolve) => setTimeout(resolve, STARTUP_POLL_MS));
  }
  return null;
}

/** Print the local and LAN URLs, plus a QR code for the LAN one. Never fatal: it is a convenience. */
async function printAccessBlock(port) {
  const lan = findLanAddress();
  const lines = ["", "ODEI Quant development URLs", `  This computer:   http://localhost:${port}/`];
  if (lan) {
    lines.push(`  Your network:    http://${lan.address}:${port}/   (${lan.name})`);
    lines.push("", "Scan with a phone on the same Wi-Fi:");
  } else {
    lines.push("  No LAN IPv4 address found, so no phone on this network can reach this server.");
  }
  process.stdout.write(`${lines.join("\n")}\n`);
  if (!lan) return;
  try {
    const { default: QRCode } = await import("qrcode");
    const rendered = await QRCode.toString(`http://${lan.address}:${port}/`, {
      type: "terminal",
      small: true,
    });
    process.stdout.write(`${rendered}\n`);
  } catch {
    // A QR code is a convenience; an unavailable optional dependency must not fail the server.
  }
  process.stdout.write(
    [
      "Open the network URL, not localhost: localhost is this computer, not the phone.",
      "The API follows that origin when VITE_API_BASE_URL=same-origin (Vite proxies /v1).",
      "",
    ].join("\n"),
  );
}

async function main() {
  let port;
  try {
    port = resolvePort();
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    return 2;
  }

  // A running dev server is a normal state, not an error, so report it and exit 0.
  const bypassLock = process.argv.includes("--bypass-lock");
  const lock = bypassLock ? null : findDevLock(process.cwd());
  if (lock || (await probeDevServer(port))) {
    const pid = lock?.pid ?? findListenerPid(port);
    const url = lock?.urls?.local?.[0] ?? `http://localhost:${port}/`;
    const stopCommand = pid
      ? process.platform === "win32"
        ? `Stop-Process -Id ${pid}`
        : `kill ${pid}`
      : null;
    process.stdout.write(
      [
        `A Vite dev server for this project is already running at ${url}${pid ? ` (PID ${pid})` : ""}.`,
        "",
        "Nothing else was started. Open that URL, or stop that server to start a fresh one:",
        `  ${stopCommand ?? "Stop that server, then rerun this command."}`,
        "",
        "Vite allows one dev server per project, so another port does not avoid this. To run a second one anyway, add --bypass-lock:  npm run dev -- --bypass-lock",
        "",
      ].join("\n"),
    );
    await printAccessBlock(resolveRunningPort(port));
    return 0;
  }

  // Vite's `exports` map does not publish `./bin/vite.js`, so the CLI cannot be resolved by
  // subpath (`require.resolve("vite/bin/vite.js")` throws ERR_PACKAGE_PATH_NOT_EXPORTED on
  // Vite 8). The package manifest is exported, and it still declares the binary, so resolve
  // the binary relative to the manifest instead of hard-coding a path that may move.
  const require = createRequire(import.meta.url);
  const manifestPath = require.resolve("vite/package.json");
  const manifest = require(manifestPath);
  const binEntry = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.vite;
  if (typeof binEntry !== "string" || binEntry.length === 0) {
    process.stderr.write("Unable to locate the Vite CLI: its manifest declares no `vite` binary.\n");
    return 1;
  }
  const viteBin = path.resolve(path.dirname(manifestPath), binEntry);
  // vite.config.ts pins the port with strictPort, so VITE_DEV_PORT has to be forwarded or the
  // wrapper would probe one port while Vite served another. Extra arguments come last, so an
  // explicit --port from the operator still wins.
  const cliArgs = ["--host", "0.0.0.0"];
  if (process.env.VITE_DEV_PORT?.trim()) cliArgs.push("--port", String(port));
  cliArgs.push(...process.argv.slice(2));
  const child = spawn(process.execPath, [viteBin, ...cliArgs], {
    stdio: "inherit",
    env: process.env,
  });

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => child.kill(signal));
  }

  // Subscribe before waiting for readiness: a server that dies immediately still has to
  // resolve this promise, and the access block is printed from a separate task so that a
  // slow start never delays reporting a genuine failure.
  const exit = new Promise((resolve) => {
    child.on("error", (error) => {
      process.stderr.write(`Unable to start Vite: ${error.message}\n`);
      resolve(1);
    });
    child.on("exit", (code, signal) => resolve(signal ? 1 : (code ?? 0)));
  });

  void waitForDevServer(port).then((startedPort) => {
    if (startedPort !== null) return printAccessBlock(startedPort);
  });

  return exit;
}

process.exit(await main());
