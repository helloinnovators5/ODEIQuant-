import { createAdminServer } from "./app.mjs";
import { createPostgresAuditWriter } from "./adapters/postgres-audit.mjs";
import { createPostgresAuthorizer } from "./adapters/postgres-authorization.mjs";
import { createPostgresPool } from "./adapters/postgres-registry.mjs";
import { createPostgresRegistry } from "./adapters/postgres-registry.mjs";

function parseAllowedOrigins(value = "") {
  if (typeof value !== "string") throw new Error("ADMIN_ALLOWED_ORIGINS must be a comma-separated origin list.");
  if (value.trim() === "") return [];

  return [...new Set(value.split(",").map((entry) => {
    const origin = entry.trim();
    let parsed;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error("ADMIN_ALLOWED_ORIGINS contains an invalid origin.");
    }
    const localHttp = parsed.protocol === "http:"
      && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
    if ((parsed.protocol !== "https:" && !localHttp)
      || parsed.origin !== origin
      || parsed.username || parsed.password
      || parsed.pathname !== "/" || parsed.search || parsed.hash) {
      throw new Error("ADMIN_ALLOWED_ORIGINS must contain exact HTTPS origins (or loopback HTTP origins).");
    }
    return origin;
  }))];
}

/**
 * Build the HTTP runtime from server-only environment configuration.
 * Authentication is intentionally injected separately; this repository does
 * not yet contain an ODEI ID / OIDC session implementation.
 */
export function createServerRuntime({ env = process.env, authenticate, PoolClass } = {}) {
  const allowedOrigins = parseAllowedOrigins(env.ADMIN_ALLOWED_ORIGINS ?? "");
  const pool = env.DATABASE_URL
    ? createPostgresPool({ env, PoolClass })
    : null;

  const registry = pool ? createPostgresRegistry(pool) : undefined;
  const authorize = pool ? createPostgresAuthorizer(pool) : undefined;
  const auditWriter = pool ? createPostgresAuditWriter(pool) : undefined;
  const readiness = async () => {
    if (!pool) return false;
    try {
      await pool.query("SELECT 1 AS healthy");
      return true;
    } catch {
      return false;
    }
  };

  const server = createAdminServer({
    authenticate,
    authorize,
    registry,
    auditWriter,
    readiness,
    allowedOrigins,
  });

  return {
    server,
    async close() {
      if (pool) await pool.end();
    },
  };
}
