import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WORKER_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/;
const PROJECT_ID = /^[A-Za-z0-9_-]{1,160}$/;
const VARIABLE_NAME = /^[A-Z][A-Z0-9_]{1,127}$/;
const SECRET_REFERENCE = /^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/;
const CLASSIFICATIONS = new Set(["public", "internal", "confidential", "secret"]);
const ENVIRONMENTS = new Set(["development", "preview"]);
const APPROVAL_SCOPE = "admin:configuration:sync";

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function readDenseDataArray(value, label, maximum, minimum = 0) {
  if (!Array.isArray(value) || value.length < minimum || value.length > maximum) {
    throw new TypeError(`${label} is invalid.`);
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" && (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length)),
    )
  ) {
    throw new TypeError(`${label} must be a dense array without custom properties.`);
  }
  const entries = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain accessors or sparse entries.`);
    }
    entries.push(descriptor.value);
  }
  return entries;
}

function safeResults(value) {
  const entries = readDenseDataArray(value, "Sync results", 50);
  const names = new Set();
  return entries.map((item) => {
    const record = readOwnDataRecord(
      item,
      "Sync result metadata",
      new Set(["classification", "variableName", "vercelVariableId"]),
    );
    if (
      typeof record.variableName !== "string" ||
      !VARIABLE_NAME.test(record.variableName) ||
      names.has(record.variableName) ||
      !CLASSIFICATIONS.has(record.classification) ||
      typeof record.vercelVariableId !== "string" ||
      record.vercelVariableId.length < 1 ||
      record.vercelVariableId.length > 200
    ) {
      throw new TypeError("Sync result metadata is invalid.");
    }
    names.add(record.variableName);
    return {
      variableName: record.variableName,
      vercelVariableId: record.vercelVariableId,
      classification: record.classification,
    };
  });
}

async function rollbackQuietly(client, open) {
  if (!open || !client) return;
  try {
    await client.query("ROLLBACK");
  } catch {
    // Preserve the original safe error.
  }
}

export function createPostgresVercelEnvironmentSyncStore(pool, { leaseMs = 120_000 } = {}) {
  if (!pool || typeof pool.connect !== "function") {
    throw new TypeError("A PostgreSQL pool with connect() is required.");
  }
  if (!Number.isSafeInteger(leaseMs) || leaseMs < 10_000 || leaseMs > 600_000) {
    throw new TypeError("Vercel sync worker lease must be between 10 seconds and 10 minutes.");
  }

  return Object.freeze({
    async listApprovedSyncRequestIds({ limit = 25, nowMs = Date.now(), allowedProjectIds = [] } = {}) {
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("Vercel sync poll limit must be between 1 and 100.");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
        throw new TypeError("Vercel sync poll timestamp is invalid.");
      }
      const projectIds = readDenseDataArray(allowedProjectIds, "Vercel project allowlist", 500);
      if (projectIds.some((projectId) => typeof projectId !== "string" || !PROJECT_ID.test(projectId))) {
        throw new TypeError("Vercel project allowlist contains an invalid project ID.");
      }
      if (projectIds.length === 0) return Object.freeze([]);
      try {
        const result = await pool.query(
          "SELECT request.id::text AS id " +
            "FROM control_plane.change_requests request " +
            "JOIN LATERAL ( " +
            "SELECT approver_id, scope, expires_at, decision FROM control_plane.approvals " +
            "WHERE change_request_id = request.id " +
            "ORDER BY decided_at DESC LIMIT 1 " +
            ") approval ON TRUE " +
            "LEFT JOIN control_plane.vercel_environment_sync_executions execution " +
            "ON execution.request_id = request.id " +
            "WHERE request.operation = 'environment_variable.sync' " +
            "AND request.requester_id <> approval.approver_id " +
            "AND approval.decision = 'approved' " +
            "AND approval.scope = $1 " +
            "AND approval.expires_at > to_timestamp($2 / 1000.0) " +
            "AND request.payload->'target'->>'projectId' = ANY($4::text[]) " +
            "AND request.payload->'target'->>'environment' IN ('development', 'preview') " +
            "AND COALESCE(execution.reconciliation_required, false) = false " +
            "AND (request.state = 'approved' OR " +
            "(request.state = 'failed' AND execution.attempt_count < 8 " +
            "AND execution.updated_at <= to_timestamp($2 / 1000.0) - interval '30 seconds') OR " +
            "(request.state = 'executing' AND execution.state = 'running' " +
            "AND execution.attempt_count < 8 " +
            "AND execution.lease_expires_at <= to_timestamp($2 / 1000.0))) " +
            "ORDER BY request.created_at ASC, request.id ASC LIMIT $3",
          [APPROVAL_SCOPE, nowMs, limit, projectIds],
        );
        const ids = result.rows.map((row) => {
          if (typeof row.id !== "string" || !UUID.test(row.id)) {
            throw new Error("Vercel sync poll returned an invalid request ID.");
          }
          return row.id.toLowerCase();
        });
        return Object.freeze(ids);
      } catch {
        throw new Error("Approved Vercel sync request poll failed.");
      }
    },

    async claimApprovedSyncRequest({ requestId, workerId, nowMs }) {
      const id = uuid(requestId, "requestId");
      if (typeof workerId !== "string" || !WORKER_ID.test(workerId)) {
        throw new TypeError("Worker identity is invalid.");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new TypeError("Worker timestamp is invalid.");

      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const selected = await client.query(
          `SELECT request.id::text AS id,
                  request.requester_id::text AS requester_id,
                  request.operation,
                  request.target_reference,
                  request.payload,
                  request.state,
                  approval.approver_id::text AS approver_id,
                  approval.scope,
                  approval.decided_at,
                  approval.expires_at,
                  approval.decision,
                  execution.state AS execution_state,
                  execution.lease_expires_at,
                  execution.attempt_count AS execution_attempt_count,
                  execution.updated_at AS execution_updated_at,
                  execution.reconciliation_required
             FROM control_plane.change_requests request
             JOIN LATERAL (
               SELECT approver_id, scope, decided_at, expires_at, decision
                 FROM control_plane.approvals
                WHERE change_request_id = request.id
                ORDER BY decided_at DESC
                LIMIT 1
             ) approval ON TRUE
             LEFT JOIN control_plane.vercel_environment_sync_executions execution
               ON execution.request_id = request.id
            WHERE request.id = $1
            FOR UPDATE OF request`,
          [id],
        );
        const request = selected.rows[0];
        const currentMs = nowMs;
        const expiresAtMs = request?.expires_at ? new Date(request.expires_at).getTime() : NaN;
        const approvedAtMs = request?.decided_at ? new Date(request.decided_at).getTime() : NaN;
        const retryEligible =
          Number.isSafeInteger(request?.execution_attempt_count) &&
          request.execution_attempt_count < 8 &&
          request.execution_updated_at &&
          new Date(request.execution_updated_at).getTime() + 30_000 <= currentMs;
        const stateClaimable =
          request?.state === "approved" ||
          (request?.state === "failed" && request.reconciliation_required !== true && retryEligible) ||
          (request?.state === "executing" &&
            request.execution_state === "running" &&
            request.reconciliation_required !== true &&
            request.execution_attempt_count < 8 &&
            request.lease_expires_at &&
            new Date(request.lease_expires_at).getTime() <= currentMs);
        if (
          !request ||
          request.operation !== "environment_variable.sync" ||
          request.decision !== "approved" ||
          request.scope !== APPROVAL_SCOPE ||
          request.requester_id === request.approver_id ||
          !Number.isSafeInteger(approvedAtMs) ||
          approvedAtMs > currentMs ||
          !Number.isSafeInteger(expiresAtMs) ||
          expiresAtMs <= currentMs ||
          !stateClaimable
        ) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ status: "not_claimed" });
        }

        let payload;
        let target;
        let variables;
        try {
          payload = readOwnDataRecord(
            request.payload,
            "Approved sync payload",
            new Set(["scope", "target", "variables"]),
          );
          target = readOwnDataRecord(
            payload.target,
            "Approved sync target",
            new Set(["environment", "projectId"]),
          );
          variables = readDenseDataArray(payload.variables, "Approved sync variables", 50, 1).map(
            (variable) =>
              readOwnDataRecord(
                variable,
                "Approved sync variable",
                new Set(["classification", "secretReference", "variableName"]),
              ),
          );
        } catch {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ status: "not_claimed" });
        }
        const names = new Set();
        if (
          typeof payload.scope !== "string" ||
          payload.scope.length < 1 ||
          payload.scope.length > 200 ||
          typeof target.projectId !== "string" ||
          !PROJECT_ID.test(target.projectId) ||
          !ENVIRONMENTS.has(target.environment) ||
          request.target_reference !==
            ["vercel", "project", target.environment, target.projectId].join(":") ||
          variables.some((variable) => {
            if (
              typeof variable.variableName !== "string" ||
              !VARIABLE_NAME.test(variable.variableName) ||
              names.has(variable.variableName) ||
              !CLASSIFICATIONS.has(variable.classification) ||
              ((variable.classification === "secret" || variable.classification === "confidential") &&
                variable.variableName.startsWith("VITE_")) ||
              typeof variable.secretReference !== "string" ||
              !SECRET_REFERENCE.test(variable.secretReference)
            ) {
              return true;
            }
            names.add(variable.variableName);
            return false;
          })
        ) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ status: "not_claimed" });
        }

        const configured = await client.query(
          `SELECT variable_name, classification, secret_reference
             FROM control_plane.environment_config
            WHERE scope = $1
              AND environment = $2::control_plane.environment_scope
              AND variable_name = ANY($3::text[])`,
          [payload.scope, target.environment, [...names]],
        );
        const configuredByName = new Map(configured.rows.map((row) => [row.variable_name, row]));
        if (
          configured.rows.length !== variables.length ||
          variables.some((variable) => {
            const stored = configuredByName.get(variable.variableName);
            return (
              !stored ||
              stored.classification !== variable.classification ||
              stored.secret_reference !== variable.secretReference
            );
          })
        ) {
          await client.query("COMMIT");
          open = false;
          return Object.freeze({ status: "not_claimed" });
        }

        const executionId = randomUUID();
        await client.query(
          `UPDATE control_plane.change_requests
              SET state = 'executing', updated_at = clock_timestamp()
            WHERE id = $1 AND state IN ('approved', 'failed', 'executing')`,
          [id],
        );
        await client.query(
          `INSERT INTO control_plane.vercel_environment_sync_executions
             (request_id, execution_id, worker_id, state, attempt_count, lease_expires_at)
           VALUES ($1, $2, $3, 'running', 1, to_timestamp($4 / 1000.0) + ($5::bigint * interval '1 millisecond'))
           ON CONFLICT (request_id) DO UPDATE SET
             execution_id = EXCLUDED.execution_id,
             worker_id = EXCLUDED.worker_id,
             state = 'running',
             attempt_count = control_plane.vercel_environment_sync_executions.attempt_count + 1,
             lease_expires_at = EXCLUDED.lease_expires_at,
             error_code = NULL,
             completed_at = NULL,
             updated_at = clock_timestamp()`,
          [id, executionId, workerId, currentMs, leaseMs],
        );
        await client.query("COMMIT");
        open = false;

        return Object.freeze({
          status: "claimed",
          executionId,
          request: Object.freeze({
            id,
            state: "executing",
            operation: request.operation,
            requesterId: request.requester_id,
            approverId: request.approver_id,
            approval: Object.freeze({
              scope: request.scope,
              approvedAtMs,
              expiresAtMs,
            }),
            target: Object.freeze({ projectId: target.projectId, environment: target.environment }),
            variables: Object.freeze(variables.map((variable) => Object.freeze({ ...variable }))),
          }),
        });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Vercel sync request claim failed.");
      } finally {
        client?.release();
      }
    },

    async renewSyncRequestLease({ requestId, executionId, nowMs = Date.now() }) {
      const id = uuid(requestId, "requestId");
      const execution = uuid(executionId, "executionId");
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
        throw new TypeError("Vercel sync lease timestamp is invalid.");
      }
      try {
        const updated = await pool.query(
          "UPDATE control_plane.vercel_environment_sync_executions " +
            "SET lease_expires_at = to_timestamp($3 / 1000.0) + ($4::bigint * interval '1 millisecond'), " +
            "updated_at = clock_timestamp() " +
            "WHERE request_id = $1 AND execution_id = $2 AND state = 'running' " +
            "AND lease_expires_at > to_timestamp($3 / 1000.0) " +
            "RETURNING request_id",
          [id, execution, nowMs, leaseMs],
        );
        return Object.freeze({ status: updated.rows[0] ? "renewed" : "lease_lost" });
      } catch {
        throw new Error("Vercel sync execution lease renewal failed.");
      }
    },

    async completeSyncRequest({ requestId, executionId, completedAtMs, results }) {
      const id = uuid(requestId, "requestId");
      const execution = uuid(executionId, "executionId");
      if (!Number.isSafeInteger(completedAtMs) || completedAtMs < 0) {
        throw new TypeError("Completion timestamp is invalid.");
      }
      const applied = safeResults(results);
      if (applied.length < 1) throw new TypeError("A completed sync must include applied variable metadata.");
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const updated = await client.query(
          `UPDATE control_plane.vercel_environment_sync_executions
              SET state = 'completed', applied_results = $3::jsonb,
                  lease_expires_at = NULL, completed_at = to_timestamp($4 / 1000.0),
                  error_code = NULL, reconciliation_required = false, updated_at = clock_timestamp()
            WHERE request_id = $1 AND execution_id = $2 AND state = 'running'
              AND lease_expires_at > to_timestamp($4 / 1000.0)
            RETURNING request_id`,
          [id, execution, JSON.stringify(applied), completedAtMs],
        );
        if (!updated.rows[0]) throw new Error("Sync execution lease is no longer owned.");
        const request = await client.query(
          `UPDATE control_plane.change_requests
              SET state = 'completed', updated_at = clock_timestamp()
            WHERE id = $1 AND state = 'executing'
            RETURNING payload`,
          [id],
        );
        if (!request.rows[0]) throw new Error("Sync request state transition failed.");
        const payload = request.rows[0].payload;
        await client.query(
          `UPDATE control_plane.environment_config
              SET sync_state = 'synced', last_synced_at = to_timestamp($4 / 1000.0),
                  updated_at = clock_timestamp()
            WHERE scope = $1
              AND environment = $2::control_plane.environment_scope
              AND variable_name = ANY($3::text[])`,
          [
            payload.scope,
            payload.target.environment,
            applied.map((item) => item.variableName),
            completedAtMs,
          ],
        );
        await client.query("COMMIT");
        open = false;
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Vercel sync completion could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async failSyncRequest({
      requestId,
      executionId,
      failedAtMs,
      errorCode,
      appliedResults = [],
      reconciliationRequired = false,
    }) {
      const id = uuid(requestId, "requestId");
      const execution = uuid(executionId, "executionId");
      if (
        !Number.isSafeInteger(failedAtMs) ||
        failedAtMs < 0 ||
        errorCode !== "vercel_environment_sync_failed"
      ) {
        throw new TypeError("Vercel sync failure metadata is invalid.");
      }
      const applied = safeResults(appliedResults);
      if (reconciliationRequired !== applied.length > 0) {
        throw new TypeError("Vercel sync reconciliation metadata is inconsistent.");
      }
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const updated = await client.query(
          `UPDATE control_plane.vercel_environment_sync_executions
              SET state = CASE
                    WHEN reconciliation_required OR $5::boolean THEN 'partial'
                    ELSE 'failed'
                  END,
                  applied_results = applied_results || $3::jsonb,
                  error_code = $4,
                  reconciliation_required = reconciliation_required OR $5::boolean,
                  lease_expires_at = NULL, completed_at = to_timestamp($6 / 1000.0),
                  updated_at = clock_timestamp()
            WHERE request_id = $1 AND execution_id = $2 AND state = 'running'
              AND lease_expires_at > to_timestamp($6 / 1000.0)
            RETURNING reconciliation_required`,
          [id, execution, JSON.stringify(applied), errorCode, reconciliationRequired, failedAtMs],
        );
        if (!updated.rows[0]) throw new Error("Sync execution lease is no longer owned.");
        const needsReconciliation = updated.rows[0].reconciliation_required === true;
        const request = await client.query(
          `UPDATE control_plane.change_requests
              SET state = 'failed', updated_at = clock_timestamp()
            WHERE id = $1 AND state = 'executing'
            RETURNING payload`,
          [id],
        );
        if (!request.rows[0]) throw new Error("Sync request failure transition failed.");
        const payload = request.rows[0].payload;
        await client.query(
          `UPDATE control_plane.environment_config
              SET sync_state = CASE WHEN $4::boolean THEN 'drifted' ELSE 'failed' END,
                  updated_at = clock_timestamp()
            WHERE scope = $1
              AND environment = $2::control_plane.environment_scope
              AND variable_name = ANY($3::text[])`,
          [
            payload.scope,
            payload.target.environment,
            [
              ...new Set([
                ...applied.map((item) => item.variableName),
                ...(payload.variables ?? []).map((item) => item.variableName),
              ]),
            ],
            needsReconciliation,
          ],
        );
        await client.query("COMMIT");
        open = false;
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Vercel sync failure state could not be persisted.");
      } finally {
        client?.release();
      }
    },
  });
}
