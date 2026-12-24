import { createHash, randomUUID } from "node:crypto";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPERATION = /^[a-z][a-z0-9._:-]{1,127}$/;
const SENSITIVE_KEY =
  /(password|token|authorization|credential|private.?key|api.?key|cookie|session|dsn|connection.?string|secret(?!ref(erence)?))/i;
const SECRET_REFERENCE = /^(secret|kms|vault):\/\/[a-zA-Z0-9._:/-]{1,450}$/;
const CONFIGURATION_CLASSIFICATIONS = new Set(["public", "internal", "confidential", "secret"]);
const CONFIGURATION_ENVIRONMENTS = new Set(["development", "preview", "production"]);
const CONFIGURATION_VARIABLE_NAME = /^[A-Z][A-Z0-9_]{1,127}$/;

function canonicalize(value, depth = 0, seen = new WeakSet()) {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > 500 || /[\u0000-\u001f]/.test(value)) {
      throw new Error("Change request payload contains an invalid string.");
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Change request payload contains a non-finite number.");
    return value;
  }
  if (typeof value !== "object" || depth >= 5 || seen.has(value)) {
    throw new Error("Change request payload contains an unsupported value.");
  }

  if (Array.isArray(value)) {
    if (value.length > 25) throw new Error("Change request payload contains too many array items.");
    seen.add(value);
    const result = value.map((item) => canonicalize(item, depth + 1, seen));
    seen.delete(value);
    return result;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Change request payload must contain plain JSON objects.");
  }
  const entries = Object.entries(value);
  if (entries.length > 25) throw new Error("Change request payload contains too many fields.");

  seen.add(value);
  const result = {};
  for (const [key, nested] of entries.sort(([a], [b]) => a.localeCompare(b))) {
    if (
      !/^[a-zA-Z][a-zA-Z0-9_.:-]{0,79}$/.test(key) ||
      SENSITIVE_KEY.test(key) ||
      /^(value|raw|plaintext|content|data)$/i.test(key)
    ) {
      throw new Error("Change request payload contains a forbidden field.");
    }
    if (
      /^secret(ref|reference)$/i.test(key) &&
      (typeof nested !== "string" || !SECRET_REFERENCE.test(nested))
    ) {
      throw new Error("Secret values are prohibited; provide a secret-manager reference only.");
    }
    result[key] = canonicalize(nested, depth + 1, seen);
  }
  seen.delete(value);
  return result;
}

function validateTargetReference(value) {
  if (typeof value !== "string" || value.length < 1 || value.length > 500 || /[\u0000-\u001f]/.test(value)) {
    throw new Error("Change request target reference is invalid.");
  }
  return value;
}

function validateUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) {
    throw new Error(`Change request ${label} must be a UUID.`);
  }
  return value;
}

function validateRequestInput(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Change request input must be an object.");
  }
  const requesterId = validateUuid(input.requesterId, "requester ID");
  if (
    typeof input.idempotencyKey !== "string" ||
    input.idempotencyKey.length < 16 ||
    input.idempotencyKey.length > 128 ||
    !/^[a-zA-Z0-9._:-]+$/.test(input.idempotencyKey)
  ) {
    throw new Error("Change request idempotency key must contain 16 to 128 safe characters.");
  }
  if (typeof input.operation !== "string" || !OPERATION.test(input.operation)) {
    throw new Error("Change request operation is invalid.");
  }
  const targetReference = validateTargetReference(input.targetReference);
  if (
    typeof input.changeReason !== "string" ||
    input.changeReason.trim().length < 10 ||
    input.changeReason.length > 500 ||
    /[\u0000-\u001f]/.test(input.changeReason)
  ) {
    throw new Error("Change request reason must contain 10 to 500 safe characters.");
  }
  if (!input.payload || typeof input.payload !== "object" || Array.isArray(input.payload)) {
    throw new Error("Change request payload must be a JSON object.");
  }
  const payload = canonicalize(input.payload);
  const canonicalPayload = JSON.stringify(payload);
  if (Buffer.byteLength(canonicalPayload, "utf8") > 16_384) {
    throw new Error("Change request payload exceeds the permitted size.");
  }
  return {
    requesterId,
    idempotencyKey: input.idempotencyKey,
    operation: input.operation,
    targetReference,
    changeReason: input.changeReason.trim(),
    payload,
    canonicalPayload,
  };
}

function validateCorrelationId(requestId) {
  if (requestId === undefined || requestId === null) return null;
  if (
    typeof requestId !== "string" ||
    requestId.length < 1 ||
    requestId.length > 128 ||
    !/^[a-zA-Z0-9._:-]+$/.test(requestId)
  ) {
    throw new Error("Change request correlation ID is invalid.");
  }
  return requestId;
}

async function requireActiveAdmin(client, adminId, label) {
  const result = await client.query(
    "SELECT id FROM control_plane.admin_users WHERE id = $1 AND active = TRUE FOR SHARE",
    [adminId],
  );
  if (!result.rows[0]) throw new Error(`${label} is not an active administrator.`);
}

async function rollbackQuietly(client, open) {
  if (!open || !client) return;
  try {
    await client.query("ROLLBACK");
  } catch {
    // Preserve the original safe error.
  }
}

export function createPostgresChangeRequestService(pool) {
  if (!pool || typeof pool.connect !== "function") {
    throw new Error("A PostgreSQL pool with connect() is required.");
  }

  return {
    async listRequests({ state, limit = 100 } = {}) {
      const allowedStates = new Set([
        "awaiting-approval",
        "approved",
        "rejected",
        "cancelled",
        "completed",
        "failed",
      ]);
      if (state !== undefined && !allowedStates.has(state)) {
        throw new Error("Change request state filter is invalid.");
      }
      if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new Error("Change request page size must be between 1 and 100.");
      }

      try {
        const result = await pool.query(
          `SELECT request.id::text AS id,
                  request.requester_id::text AS requester_id,
                  request.operation,
                  request.target_reference,
                  request.request_fingerprint,
                  request.change_reason,
                  request.state,
                  request.created_at,
                  request.updated_at,
                  (SELECT count(*)::int
                     FROM control_plane.approvals approval
                    WHERE approval.change_request_id = request.id) AS approval_count,
                  (SELECT approval.decision
                     FROM control_plane.approvals approval
                    WHERE approval.change_request_id = request.id
                    ORDER BY approval.decided_at DESC
                    LIMIT 1) AS latest_decision
             FROM control_plane.change_requests request
            WHERE ($1::text IS NULL OR request.state = $1)
            ORDER BY request.created_at DESC, request.id DESC
            LIMIT $2`,
          [state ?? null, limit],
        );

        return result.rows.map((row) => ({
          id: row.id,
          requesterId: row.requester_id,
          operation: row.operation,
          targetReference: row.target_reference,
          requestFingerprint: row.request_fingerprint,
          changeReason: row.change_reason,
          state: row.state,
          createdAt: new Date(row.created_at).toISOString(),
          updatedAt: new Date(row.updated_at).toISOString(),
          approvalCount: row.approval_count,
          ...(row.latest_decision ? { latestDecision: row.latest_decision } : {}),
        }));
      } catch {
        throw new Error("Change request listing failed.");
      }
    },

    async createRequest(input) {
      const request = validateRequestInput(input);
      const correlationId = validateCorrelationId(input.requestId);
      const id = randomUUID();
      const fingerprint = createHash("sha256")
        .update(
          JSON.stringify({
            requesterId: request.requesterId,
            operation: request.operation,
            targetReference: request.targetReference,
            changeReason: request.changeReason,
            payload: request.payload,
          }),
        )
        .digest("hex");

      let client;
      let transactionOpen = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        transactionOpen = true;
        await requireActiveAdmin(client, request.requesterId, "Requester");

        const inserted = await client.query(
          `INSERT INTO control_plane.change_requests
             (id, requester_id, operation, target_reference, request_fingerprint, change_reason, payload, idempotency_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
           ON CONFLICT (requester_id, idempotency_key)
             WHERE idempotency_key IS NOT NULL
           DO NOTHING
           RETURNING state, created_at`,
          [
            id,
            request.requesterId,
            request.operation,
            request.targetReference,
            fingerprint,
            request.changeReason,
            request.canonicalPayload,
            request.idempotencyKey,
          ],
        );

        let persistedId = id;
        let persistedState;
        let persistedCreatedAt;
        let replayed = false;

        if (inserted.rows.length === 0) {
          const existingResult = await client.query(
            `SELECT id, request_fingerprint, state, created_at
               FROM control_plane.change_requests
              WHERE requester_id = $1 AND idempotency_key = $2
              FOR UPDATE`,
            [request.requesterId, request.idempotencyKey],
          );
          const existing = existingResult.rows[0];
          if (!existing || existing.request_fingerprint !== fingerprint) {
            throw new Error("Idempotency key conflicts with a different request.");
          }
          persistedId = existing.id;
          persistedState = existing.state;
          persistedCreatedAt = existing.created_at;
          replayed = true;
        } else {
          persistedState = inserted.rows[0].state;
          persistedCreatedAt = inserted.rows[0].created_at;
        }

        await insertPostgresAuditEvent(client, {
          actorId: request.requesterId,
          action: replayed ? "admin.change_request.replayed" : "admin.change_request.created",
          targetReference: request.targetReference,
          outcome: replayed ? "success" : "accepted",
          requestId: correlationId,
          metadata: {
            changeRequestId: persistedId,
            operation: request.operation,
            requestFingerprint: fingerprint,
            idempotentReplay: replayed,
          },
        });
        await client.query("COMMIT");
        transactionOpen = false;

        return {
          id: persistedId,
          requesterId: request.requesterId,
          operation: request.operation,
          targetReference: request.targetReference,
          requestFingerprint: fingerprint,
          state: persistedState,
          createdAt: new Date(persistedCreatedAt).toISOString(),
          replayed,
        };
      } catch {
        await rollbackQuietly(client, transactionOpen);
        throw new Error("Change request creation failed.");
      } finally {
        client?.release();
      }
    },

    async decideRequest(input) {
      if (!input || typeof input !== "object") throw new Error("Approval decision input is invalid.");
      const changeRequestId = validateUuid(input.changeRequestId, "request ID");
      const approverId = validateUuid(input.approverId, "approver ID");
      if (!["approved", "rejected"].includes(input.decision)) {
        throw new Error("Approval decision must be approved or rejected.");
      }
      if (
        typeof input.reason !== "string" ||
        input.reason.trim().length < 3 ||
        input.reason.length > 500 ||
        /[\u0000-\u001f]/.test(input.reason)
      ) {
        throw new Error("Approval reason must contain 3 to 500 safe characters.");
      }
      const correlationId = validateCorrelationId(input.requestId);

      let client;
      let transactionOpen = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        transactionOpen = true;

        const requestResult = await client.query(
          `SELECT id, requester_id, operation, target_reference, request_fingerprint, state, payload
             FROM control_plane.change_requests
            WHERE id = $1
            FOR UPDATE`,
          [changeRequestId],
        );
        const request = requestResult.rows[0];
        if (request?.state !== "awaiting-approval") {
          throw new Error("Change request is not awaiting approval.");
        }
        if (request.requester_id === approverId) {
          throw new Error("Requester cannot approve their own change request.");
        }
        await requireActiveAdmin(client, approverId, "Approver");

        let approvalScope = null;
        let approvalExpiresAt = null;
        if (input.decision === "approved" && request.operation === "environment_variable.sync") {
          const payload =
            request.payload && typeof request.payload === "object" && !Array.isArray(request.payload)
              ? request.payload
              : null;
          const target = payload?.target;
          const variables = payload?.variables;
          const variableNames = new Set();
          if (
            !payload ||
            Object.keys(payload).sort().join(",") !== "scope,target,variables" ||
            typeof payload.scope !== "string" ||
            payload.scope.trim().length < 1 ||
            payload.scope.length > 200 ||
            !target ||
            typeof target !== "object" ||
            Array.isArray(target) ||
            Object.keys(target).sort().join(",") !== "environment,projectId" ||
            typeof target.projectId !== "string" ||
            !/^[A-Za-z0-9_-]{1,160}$/.test(target.projectId) ||
            !["development", "preview"].includes(target.environment) ||
            request.target_reference !==
              ["vercel", "project", target.environment, target.projectId].join(":") ||
            !Array.isArray(variables) ||
            variables.length < 1 ||
            variables.length > 50 ||
            variables.some((variable) => {
              if (!variable || typeof variable !== "object" || Array.isArray(variable)) return true;
              if (Object.keys(variable).sort().join(",") !== "classification,secretReference,variableName") {
                return true;
              }
              if (
                typeof variable.variableName !== "string" ||
                !/^[A-Z][A-Z0-9_]{1,127}$/.test(variable.variableName) ||
                variableNames.has(variable.variableName) ||
                !["public", "internal", "confidential", "secret"].includes(variable.classification) ||
                ((variable.classification === "secret" || variable.classification === "confidential") &&
                  variable.variableName.startsWith("VITE_")) ||
                typeof variable.secretReference !== "string" ||
                !/^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/.test(
                  variable.secretReference,
                )
              ) return true;
              variableNames.add(variable.variableName);
              return false;
            })
          ) {
            throw new Error("Approved Vercel sync payload is invalid.");
          }
          approvalScope = "admin:configuration:sync";
          approvalExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
        }

        const approvalId = randomUUID();
        const approvalResult = await client.query(
          `INSERT INTO control_plane.approvals
             (id, change_request_id, approver_id, request_fingerprint, decision, reason, scope, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING decided_at`,
          [
            approvalId,
            changeRequestId,
            approverId,
            request.request_fingerprint,
            input.decision,
            input.reason.trim(),
            approvalScope,
            approvalExpiresAt,
          ],
        );

        const stateResult = await client.query(
          "SELECT state FROM control_plane.change_requests WHERE id = $1",
          [changeRequestId],
        );
        const state = stateResult.rows[0]?.state;
        if (state !== input.decision) throw new Error("Approval decision did not transition the request.");

        let finalState = state;
        if (input.decision === "approved" && request.operation === "environment_variable.set") {
          const payload =
            request.payload && typeof request.payload === "object" && !Array.isArray(request.payload)
              ? request.payload
              : null;
          const allowedPayloadKeys = new Set([
            "variableName",
            "classification",
            "scope",
            "environment",
            "secretReference",
          ]);
          if (
            !payload ||
            Object.keys(payload).some((key) => !allowedPayloadKeys.has(key)) ||
            Object.keys(payload).length !== allowedPayloadKeys.size ||
            typeof payload.variableName !== "string" ||
            !CONFIGURATION_VARIABLE_NAME.test(payload.variableName) ||
            !CONFIGURATION_CLASSIFICATIONS.has(payload.classification) ||
            typeof payload.scope !== "string" ||
            payload.scope.trim().length < 1 ||
            payload.scope.length > 200 ||
            !CONFIGURATION_ENVIRONMENTS.has(payload.environment) ||
            typeof payload.secretReference !== "string" ||
            !SECRET_REFERENCE.test(payload.secretReference) ||
            request.target_reference !==
              ["configuration", "variable", payload.variableName, payload.scope, payload.environment].join(
                ":",
              )
          ) {
            throw new Error("Approved configuration variable payload is invalid.");
          }

          const executing = await client.query(
            "UPDATE control_plane.change_requests " +
              "SET state = 'executing', updated_at = clock_timestamp() " +
              "WHERE id = $1 AND state = 'approved' RETURNING state",
            [changeRequestId],
          );
          if (executing.rows[0]?.state !== "executing") {
            throw new Error("Approved configuration variable request did not enter execution.");
          }

          const upserted = await client.query(
            "INSERT INTO control_plane.environment_config " +
              "(id, variable_name, classification, scope, environment, secret_reference) " +
              "VALUES ($1, $2, $3, $4, $5::control_plane.environment_scope, $6) " +
              "ON CONFLICT (variable_name, scope, environment) DO UPDATE SET " +
              "classification = EXCLUDED.classification, " +
              "secret_reference = EXCLUDED.secret_reference, " +
              "version = control_plane.environment_config.version + 1, " +
              "sync_state = 'not-synced', last_synced_at = NULL, updated_at = clock_timestamp() " +
              "RETURNING version",
            [
              randomUUID(),
              payload.variableName,
              payload.classification,
              payload.scope,
              payload.environment,
              payload.secretReference,
            ],
          );
          if (!upserted.rows[0]) throw new Error("Approved configuration variable was not persisted.");

          const completed = await client.query(
            "UPDATE control_plane.change_requests " +
              "SET state = 'completed', updated_at = clock_timestamp() " +
              "WHERE id = $1 AND state = 'executing' RETURNING state",
            [changeRequestId],
          );
          if (completed.rows[0]?.state !== "completed") {
            throw new Error("Approved configuration variable request did not complete.");
          }
          finalState = "completed";

          await insertPostgresAuditEvent(client, {
            actorId: approverId,
            action: "admin.environment_config.upserted",
            targetReference: request.target_reference,
            outcome: "success",
            requestId: correlationId,
            metadata: {
              changeRequestId,
              variableName: payload.variableName,
              classification: payload.classification,
              scope: payload.scope,
              environment: payload.environment,
              version: upserted.rows[0].version,
            },
          });
        }

        await insertPostgresAuditEvent(client, {
          actorId: approverId,
          action:
            input.decision === "approved" ? "admin.change_request.approved" : "admin.change_request.rejected",
          targetReference: request.target_reference,
          outcome: "success",
          requestId: correlationId,
          metadata: {
            changeRequestId,
            operation: request.operation,
            decision: input.decision,
            state: finalState,
          },
        });
        await client.query("COMMIT");
        transactionOpen = false;

        return {
          approvalId,
          changeRequestId,
          approverId,
          decision: input.decision,
          state: finalState,
          decidedAt: new Date(approvalResult.rows[0].decided_at).toISOString(),
        };
      } catch {
        await rollbackQuietly(client, transactionOpen);
        throw new Error("Change request decision failed.");
      } finally {
        client?.release();
      }
    },

    async cancelRequest(input) {
      if (!input || typeof input !== "object")
        throw new Error("Change request cancellation input is invalid.");
      const changeRequestId = validateUuid(input.changeRequestId, "request ID");
      const requesterId = validateUuid(input.requesterId, "requester ID");
      if (
        typeof input.reason !== "string" ||
        input.reason.trim().length < 3 ||
        input.reason.length > 500 ||
        /[\u0000-\u001f]/.test(input.reason)
      ) {
        throw new Error("Cancellation reason must contain 3 to 500 safe characters.");
      }
      const correlationId = validateCorrelationId(input.requestId);

      let client;
      let transactionOpen = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        transactionOpen = true;

        const requestResult = await client.query(
          `SELECT id, requester_id, operation, target_reference, state
             FROM control_plane.change_requests
            WHERE id = $1
            FOR UPDATE`,
          [changeRequestId],
        );
        const request = requestResult.rows[0];
        if (
          !request ||
          request.requester_id !== requesterId ||
          !["awaiting-approval", "approved", "failed"].includes(request.state)
        ) {
          throw new Error("Change request cannot be cancelled by this requester.");
        }
        await requireActiveAdmin(client, requesterId, "Requester");

        const result = await client.query(
          `UPDATE control_plane.change_requests
              SET state = 'cancelled', updated_at = clock_timestamp()
            WHERE id = $1
            RETURNING state, updated_at`,
          [changeRequestId],
        );
        await insertPostgresAuditEvent(client, {
          actorId: requesterId,
          action: "admin.change_request.cancelled",
          targetReference: request.target_reference,
          outcome: "success",
          requestId: correlationId,
          metadata: { changeRequestId, operation: request.operation, reason: input.reason.trim() },
        });
        await client.query("COMMIT");
        transactionOpen = false;

        return {
          changeRequestId,
          state: result.rows[0].state,
          updatedAt: new Date(result.rows[0].updated_at).toISOString(),
        };
      } catch {
        await rollbackQuietly(client, transactionOpen);
        throw new Error("Change request cancellation failed.");
      } finally {
        client?.release();
      }
    },
  };
}
