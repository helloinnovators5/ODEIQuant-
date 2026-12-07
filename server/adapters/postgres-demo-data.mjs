const DATASET_STATES = new Set(["ready", "hidden", "disabled", "seeding", "resetting", "removing", "failed"]);

export function createPostgresDemoDataRegistry(pool) {
  if (!pool || typeof pool.query !== "function") {
    throw new Error("A PostgreSQL pool with query() is required.");
  }

  return {
    async getSnapshot() {
      try {
        const result = await pool.query(
          `SELECT id::text AS id,
                  scope_id,
                  synthetic,
                  state,
                  created_at
             FROM demo_data.datasets
            WHERE removed_at IS NULL
            ORDER BY created_at DESC, id ASC
            LIMIT 1001`,
        );
        if (result.rows.length > 1_000)
          throw new Error("Demo-data inventory exceeds the supported dataset limit.");

        const datasets = result.rows.map((row) => {
          if (
            typeof row.id !== "string" ||
            typeof row.scope_id !== "string" ||
            row.scope_id.length < 1 ||
            row.scope_id.length > 200 ||
            row.synthetic !== true ||
            !DATASET_STATES.has(row.state) ||
            !row.created_at ||
            Number.isNaN(Date.parse(row.created_at))
          ) {
            throw new Error("Invalid synthetic demo dataset record.");
          }

          return {
            id: row.id,
            scopeId: row.scope_id,
            synthetic: true,
            state: row.state,
            createdAt: new Date(row.created_at).toISOString(),
          };
        });

        // The current schema stores state per dataset, not as a separate global switch.
        // Derive global visibility/enablement without inventing a control-plane row.
        const enabledStates = new Set(["ready", "hidden", "seeding", "resetting", "removing"]);
        return {
          enabled: datasets.some((dataset) => enabledStates.has(dataset.state)),
          visible: datasets.some((dataset) => dataset.state === "ready"),
          datasets,
        };
      } catch {
        throw new Error("Authoritative synthetic demo-data read failed.");
      }
    },
  };
}
