import pg from "pg";

const { Pool } = pg;
const LOCAL_DATABASE_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function createPostgresPool({ env = process.env, PoolClass = Pool } = {}) {
  const connectionString = env.DATABASE_URL;
  if (typeof connectionString !== "string" || connectionString.length === 0) {
    throw new Error("DATABASE_URL is required by the server-side PostgreSQL adapter.");
  }

  let parsed;
  try {
    parsed = new URL(connectionString);
  } catch {
    throw new Error("DATABASE_URL must be a valid PostgreSQL connection URL.");
  }

  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error("DATABASE_URL must use a PostgreSQL protocol and hostname.");
  }

  const isLocal = LOCAL_DATABASE_HOSTS.has(parsed.hostname.toLowerCase());
  const urlSslMode = parsed.searchParams.get("sslmode");
  if (
    !isLocal &&
    (env.DATABASE_SSL_MODE !== "verify-full" || (urlSslMode !== null && urlSslMode !== "verify-full"))
  ) {
    throw new Error("Remote PostgreSQL connections require verified TLS (DATABASE_SSL_MODE=verify-full).");
  }

  const options = {
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    application_name: "odei-quant-admin-api",
  };
  if (!isLocal) options.ssl = { rejectUnauthorized: true };

  return new PoolClass(options);
}

/**
 * Read-only adapter for the current module registry and current-version evidence.
 * The caller owns the pool lifecycle. All reads share one repeatable-read snapshot.
 */
export function createPostgresRegistry(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new Error("A PostgreSQL pool with connect() is required.");
  }

  return {
    async getModules() {
      let client;
      let transactionOpen = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
        transactionOpen = true;

        const moduleResult = await client.query(
          `SELECT module_id, name, status::text AS status, version
             FROM control_plane.module_registry
            ORDER BY module_id ASC`,
        );
        const evidenceResult = await client.query(
          `SELECT evidence.module_id,
                  evidence.evidence_kind,
                  evidence.outcome,
                  evidence.reference,
                  evidence.recorded_at
             FROM control_plane.module_evidence AS evidence
             INNER JOIN control_plane.module_registry AS module
               ON module.module_id = evidence.module_id
              AND module.version = evidence.module_version
            ORDER BY evidence.module_id ASC, evidence.evidence_kind ASC, evidence.recorded_at DESC`,
        );

        await client.query("COMMIT");
        transactionOpen = false;

        const evidenceByModule = new Map();
        for (const row of evidenceResult.rows) {
          const evidence = evidenceByModule.get(row.module_id) ?? [];
          evidence.push({
            kind: row.evidence_kind,
            outcome: row.outcome,
            reference: row.reference,
            recordedAt: new Date(row.recorded_at).toISOString(),
          });
          evidenceByModule.set(row.module_id, evidence);
        }

        return moduleResult.rows.map((row) => ({
          id: row.module_id,
          name: row.name,
          status: row.status,
          evidence: evidenceByModule.get(row.module_id) ?? [],
        }));
      } catch {
        if (transactionOpen && client) {
          try {
            await client.query("ROLLBACK");
          } catch {
            // Preserve the sanitized repository error; release the client below.
          }
        }
        throw new Error("Authoritative PostgreSQL module registry read failed.");
      } finally {
        client?.release();
      }
    },
  };
}
