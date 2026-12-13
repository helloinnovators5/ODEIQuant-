const DATASET_STATES = new Set(["ready", "hidden", "disabled", "seeding", "resetting", "removing", "failed"]);
import { randomUUID } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MUTABLE_ACTIONS = new Set(["enable", "disable", "show", "hide", "remove"]);
const FIXTURE_ACTIONS = new Set(["seed", "reset"]);

class DemoDataOperationError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function validateOperationInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "Demo-data operation request is invalid.");
  }
  if (!UUID.test(input.actorId || "") || !UUID.test(input.datasetId || "")) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid administrator and dataset are required.");
  }
  if (!MUTABLE_ACTIONS.has(input.action) && !FIXTURE_ACTIONS.has(input.action)) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "Demo-data operation action is invalid.");
  }
  if (typeof input.scopeId !== "string" || input.scopeId.trim().length < 1 || input.scopeId.length > 100) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid demo-data scope is required.");
  }
  if (
    typeof input.changeReason !== "string" ||
    input.changeReason.trim().length < 10 ||
    input.changeReason.length > 500 ||
    /[\x00-\x1f]/.test(input.changeReason)
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A change reason of 10 to 500 characters is required.");
  }
  if (
    typeof input.idempotencyKey !== "string" ||
    input.idempotencyKey.length < 16 ||
    input.idempotencyKey.length > 128 ||
    !/^[A-Za-z0-9._:-]+$/.test(input.idempotencyKey)
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid idempotency key is required.");
  }
  if (input.action === "remove" && input.confirmation !== "REMOVE " + input.datasetId) {
    throw new DemoDataOperationError(400, "CONFIRMATION_REQUIRED", "Dataset removal requires the exact confirmation phrase.");
  }
  if (FIXTURE_ACTIONS.has(input.action)) {
    throw new DemoDataOperationError(
      503,
      "DEMO_DATA_ENGINE_UNAVAILABLE",
      "The synthetic fixture engine is not configured; no dataset was changed.",
    );
  }
  return {
    actorId: input.actorId,
    action: input.action,
    scopeId: input.scopeId.trim(),
    datasetId: input.datasetId,
    changeReason: input.changeReason.trim(),
    idempotencyKey: input.idempotencyKey,
    requestId: input.requestId || null,
  };
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid operation timestamp.");
  return date.toISOString();
}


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
