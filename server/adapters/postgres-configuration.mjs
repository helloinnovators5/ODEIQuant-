const CLASSIFICATIONS = new Set(["public", "internal", "confidential", "secret"]);
const ENVIRONMENTS = new Set(["development", "preview", "production"]);
const SYNC_STATES = new Set(["not-synced", "queued", "synced", "drifted", "failed"]);
const VARIABLE_NAME = /^[A-Z][A-Z0-9_]{1,127}$/;
const OPAQUE_SECRET_REFERENCE = /^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/;

export function createPostgresConfigurationRegistry(pool) {
  if (!pool || typeof pool.query !== "function") {
    throw new Error("A PostgreSQL pool with query() is required.");
  }

  return {
    async getVariables() {
      try {
        const result = await pool.query(
          `SELECT variable_name,
                  classification,
                  scope,
                  environment::text AS environment,
                  secret_reference,
                  sync_state,
                  last_synced_at
             FROM control_plane.environment_config
            ORDER BY variable_name ASC, scope ASC, environment ASC
            LIMIT 10001`,
        );
        if (result.rows.length > 10_000)
          throw new Error("Environment metadata exceeds the supported inventory limit.");

        return result.rows.map((row) => {
          if (
            typeof row.variable_name !== "string" ||
            !VARIABLE_NAME.test(row.variable_name) ||
            !CLASSIFICATIONS.has(row.classification) ||
            typeof row.scope !== "string" ||
            row.scope.length < 1 ||
            row.scope.length > 200 ||
            !ENVIRONMENTS.has(row.environment) ||
            typeof row.secret_reference !== "string" ||
            !OPAQUE_SECRET_REFERENCE.test(row.secret_reference) ||
            !SYNC_STATES.has(row.sync_state)
          ) {
            throw new Error("Invalid environment metadata record.");
          }

          return {
            name: row.variable_name,
            classification: row.classification,
            scope: row.scope,
            environment: row.environment,
            // Opaque secret-manager locator only; never a secret value.
            secretReference: row.secret_reference,
            targets: [],
            syncState: row.sync_state,
            ...(row.last_synced_at ? { lastSyncedAt: new Date(row.last_synced_at).toISOString() } : {}),
          };
        });
      } catch {
        throw new Error("Authoritative environment metadata read failed.");
      }
    },
  };
}
