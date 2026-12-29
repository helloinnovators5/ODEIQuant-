import { randomUUID } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const DATASET_STATES = new Set(["ready", "hidden", "disabled", "seeding", "resetting", "removing", "failed"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MUTABLE_ACTIONS = new Set(["enable", "disable", "show", "hide", "seed", "reset", "remove"]);

class DemoDataOperationError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", `${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const record = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new DemoDataOperationError(
        400,
        "BAD_REQUEST",
        `${label} must contain only supported own data properties.`,
      );
    }
    record[key] = descriptor.value;
  }
  return record;
}

function validateOperationInput(input) {
  const request = readOwnDataRecord(
    input,
    "Demo-data operation request",
    new Set([
      "actorId",
      "action",
      "scopeId",
      "datasetId",
      "changeReason",
      "idempotencyKey",
      "requestId",
      "confirmation",
    ]),
  );
  if (
    typeof request.actorId !== "string" ||
    !UUID.test(request.actorId) ||
    typeof request.datasetId !== "string" ||
    !UUID.test(request.datasetId)
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid administrator and dataset are required.");
  }
  if (!MUTABLE_ACTIONS.has(request.action)) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "Demo-data operation action is invalid.");
  }
  if (
    typeof request.scopeId !== "string" ||
    request.scopeId.trim().length < 1 ||
    request.scopeId.length > 100
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid demo-data scope is required.");
  }
  if (
    typeof request.changeReason !== "string" ||
    request.changeReason.trim().length < 10 ||
    request.changeReason.length > 500 ||
    /[\x00-\x1f]/.test(request.changeReason)
  ) {
    throw new DemoDataOperationError(
      400,
      "BAD_REQUEST",
      "A change reason of 10 to 500 characters is required.",
    );
  }
  if (
    typeof request.idempotencyKey !== "string" ||
    request.idempotencyKey.length < 16 ||
    request.idempotencyKey.length > 128 ||
    !/^[A-Za-z0-9._:-]+$/.test(request.idempotencyKey)
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid idempotency key is required.");
  }
  if (
    request.requestId !== undefined &&
    request.requestId !== null &&
    (typeof request.requestId !== "string" || !UUID.test(request.requestId))
  ) {
    throw new DemoDataOperationError(400, "BAD_REQUEST", "A valid request ID is required.");
  }
  if (request.action === "remove" && request.confirmation !== `REMOVE ${request.datasetId}`) {
    throw new DemoDataOperationError(
      400,
      "CONFIRMATION_REQUIRED",
      "Dataset removal requires the exact confirmation phrase.",
    );
  }
  return {
    actorId: request.actorId,
    action: request.action,
    scopeId: request.scopeId.trim(),
    datasetId: request.datasetId,
    changeReason: request.changeReason.trim(),
    idempotencyKey: request.idempotencyKey,
    requestId: request.requestId ?? null,
  };
}

function toIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error("Invalid operation timestamp.");
  return date.toISOString();
}

function normalizeFixtureProviders(value) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError("fixtureProviders must be a plain provider registry.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const providers = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      !/^[a-z][a-z0-9._-]{1,63}$/.test(key) ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError("fixtureProviders must contain valid own provider records.");
    }
    const provider = readOwnDataRecord(
      descriptor.value,
      "Demo-data fixture provider",
      new Set(["seed", "reset", "remove"]),
    );
    if (Object.keys(provider).some((action) => typeof provider[action] !== "function")) {
      throw new TypeError("Fixture provider lifecycle methods must be functions.");
    }
    providers[key] = Object.freeze(provider);
  }
  return Object.freeze(providers);
}

export function createPostgresDemoDataRegistry(pool, options = {}) {
  if (!pool || typeof pool.query !== "function") {
    throw new Error("A PostgreSQL pool with query() is required.");
  }
  const { fixtureProviders = {} } = readOwnDataRecord(
    options,
    "Demo-data registry options",
    new Set(["fixtureProviders"]),
  );
  const providers = normalizeFixtureProviders(fixtureProviders);

  return {
    async requestOperation(input) {
      const request = validateOperationInput(input);
      if (typeof pool.connect !== "function") {
        throw new DemoDataOperationError(
          503,
          "DEMO_DATA_UNAVAILABLE",
          "Synthetic demo-data operations are unavailable.",
        );
      }

      let client;
      let transactionOpen = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        transactionOpen = true;

        const admin = await client.query(
          "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR UPDATE",
          [request.actorId],
        );
        if (!admin.rows[0]) {
          throw new DemoDataOperationError(403, "FORBIDDEN", "An active administrator is required.");
        }

        const replay = await client.query(
          "SELECT operation.id::text AS id, operation.dataset_id::text AS dataset_id, " +
            "operation.action, operation.state, operation.created_at, dataset.scope_id " +
            "FROM demo_data.operations AS operation " +
            "INNER JOIN demo_data.datasets AS dataset ON dataset.id = operation.dataset_id " +
            "WHERE operation.actor_id = $1 AND operation.idempotency_key = $2 FOR UPDATE OF operation",
          [request.actorId, request.idempotencyKey],
        );
        if (replay.rows[0]) {
          const prior = replay.rows[0];
          if (
            prior.dataset_id !== request.datasetId ||
            prior.scope_id !== request.scopeId ||
            prior.action !== request.action
          ) {
            throw new DemoDataOperationError(
              409,
              "IDEMPOTENCY_CONFLICT",
              "The idempotency key was already used for a different demo-data operation.",
            );
          }
          await client.query("COMMIT");
          transactionOpen = false;
          return Object.freeze({
            operationId: prior.id,
            state: prior.state,
            acceptedAt: toIso(prior.created_at),
            replayed: true,
          });
        }

        const datasetResult = await client.query(
          "SELECT id::text AS id, scope_id, synthetic, state, provider_key FROM demo_data.datasets " +
            "WHERE id = $1 AND scope_id = $2 AND synthetic IS TRUE AND removed_at IS NULL FOR UPDATE",
          [request.datasetId, request.scopeId],
        );
        const dataset = datasetResult.rows[0];
        if (!dataset) {
          throw new DemoDataOperationError(
            404,
            "DEMO_DATASET_NOT_FOUND",
            "The synthetic dataset was not found in this scope.",
          );
        }
        if (
          !DATASET_STATES.has(dataset.state) ||
          ["seeding", "resetting", "removing"].includes(dataset.state)
        ) {
          throw new DemoDataOperationError(
            409,
            "DEMO_DATASET_BUSY",
            "The synthetic dataset is in a transitional state.",
          );
        }

        let nextState = dataset.state;
        let remove = false;
        let fixtureOperation = null;
        if (["seed", "reset", "remove"].includes(request.action)) {
          const provider = providers[dataset.provider_key];
          const method = provider?.[request.action];
          if (typeof method !== "function") {
            throw new DemoDataOperationError(
              409,
              "FIXTURE_PROVIDER_UNAVAILABLE",
              "The dataset's trusted fixture provider does not implement this lifecycle action.",
            );
          }
          fixtureOperation = method;
        }
        if (request.action === "enable") {
          if (dataset.state === "disabled" || dataset.state === "failed") nextState = "ready";
        } else if (request.action === "disable") {
          nextState = "disabled";
        } else if (request.action === "show") {
          if (dataset.state === "disabled") {
            throw new DemoDataOperationError(
              409,
              "DEMO_DATASET_DISABLED",
              "Enable the dataset before showing it.",
            );
          }
          nextState = "ready";
        } else if (request.action === "hide") {
          if (dataset.state === "disabled") {
            throw new DemoDataOperationError(
              409,
              "DEMO_DATASET_DISABLED",
              "A disabled dataset cannot be hidden.",
            );
          }
          nextState = "hidden";
        } else if (request.action === "seed" || request.action === "reset") {
          nextState = "ready";
        } else if (request.action === "remove") {
          nextState = "removing";
          remove = true;
        }

        if (fixtureOperation) {
          try {
            await fixtureOperation(
              client,
              Object.freeze({
                datasetId: request.datasetId,
                scopeId: request.scopeId,
                providerKey: dataset.provider_key,
                actorId: request.actorId,
                action: request.action,
                changeReason: request.changeReason,
              }),
            );
          } catch {
            throw new DemoDataOperationError(
              503,
              "FIXTURE_OPERATION_FAILED",
              "The synthetic fixture lifecycle operation failed and was rolled back.",
            );
          }
        }

        await client.query(
          "UPDATE demo_data.datasets SET state = $2, " +
            "removed_at = CASE WHEN $3 THEN clock_timestamp() ELSE removed_at END WHERE id = $1",
          [request.datasetId, nextState, remove],
        );

        const inserted = await client.query(
          "INSERT INTO demo_data.operations " +
            "(id, dataset_id, actor_id, action, idempotency_key, state) " +
            "VALUES ($1, $2, $3, $4, $5, 'succeeded') " +
            "RETURNING id::text AS id, state, created_at",
          [randomUUID(), request.datasetId, request.actorId, request.action, request.idempotencyKey],
        );
        const operation = inserted.rows[0];
        if (!operation) throw new Error("Demo-data operation was not persisted.");

        await insertPostgresAuditEvent(client, {
          actorId: request.actorId,
          action: `admin.demo_data.operation.${request.action}`,
          targetReference: `demo-dataset:${request.datasetId}`,
          outcome: "success",
          requestId: request.requestId,
          metadata: {
            operationId: operation.id,
            scopeId: request.scopeId,
            changeReason: request.changeReason,
            state: operation.state,
          },
        });
        await client.query("COMMIT");
        transactionOpen = false;
        return Object.freeze({
          operationId: operation.id,
          state: operation.state,
          acceptedAt: toIso(operation.created_at),
          replayed: false,
        });
      } catch (error) {
        if (transactionOpen) {
          try {
            await client.query("ROLLBACK");
          } catch {
            /* preserve the safe operation error */
          }
        }
        if (error instanceof DemoDataOperationError) throw error;
        throw new DemoDataOperationError(
          503,
          "DEMO_DATA_UNAVAILABLE",
          "Synthetic demo-data operation could not be completed.",
        );
      } finally {
        client?.release();
      }
    },
    async getSnapshot() {
      try {
        const result = await pool.query(
          `SELECT id::text AS id,
                  scope_id,
                  synthetic,
                  state,
                  provider_key,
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
            typeof row.provider_key !== "string" ||
            !/^[a-z][a-z0-9._-]{1,63}$/.test(row.provider_key) ||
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
            providerKey: row.provider_key,
            supportedActions: Object.freeze(Object.keys(providers[row.provider_key] ?? {})),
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
