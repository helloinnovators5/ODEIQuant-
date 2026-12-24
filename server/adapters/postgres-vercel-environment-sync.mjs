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

function safeResults(value) {
  if (!Array.isArray(value) || value.length > 50) throw new TypeError("Sync results are invalid.");
  const names = new Set();
  return value.map((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      Object.keys(item).sort().join(",") !== "classification,variableName,vercelVariableId" ||
      typeof item.variableName !== "string" ||
      !VARIABLE_NAME.test(item.variableName) ||
      names.has(item.variableName) ||
      !CLASSIFICATIONS.has(item.classification) ||
      typeof item.vercelVariableId !== "string" ||
      item.vercelVariableId.length < 1 ||
      item.vercelVariableId.length > 200
    ) {
      throw new TypeError("Sync result metadata is invalid.");
    }
    names.add(item.variableName);
    return {
      variableName: item.variableName,
      vercelVariableId: item.vercelVariableId,
      classification: item.classification,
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
                  execution.state AS execution_state,
                  execution.lease_expires_at
             FROM control_plane.change_requests request
             JOIN LATERAL (
               SELECT approver_id, scope, decided_at, expires_at
                 FROM control_plane.approvals
                WHERE change_request_id = request.id
                  AND decision = 'approved'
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
        const stateClaimable =
          request?.state === "approved" ||
          request?.state === "failed" ||
          (request?.state === "executing" &&
            request.execution_state === "running" &&
            request.lease_expires_at &&
            new Date(request.lease_expires_at).getTime() <= currentMs);
        if (
          !request ||
          request.operation !== "environment_variable.sync" ||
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

        const payload = request.payload;
        const target = payload?.target;
        const variables = payload?.variables;
        const names = new Set();
        if (
          !payload ||
          typeof payload !== "object" ||
          Array.isArray(payload) ||
          Object.keys(payload).sort().join(",") !== "scope,target,variables" ||
          typeof payload.scope !== "string" ||
          payload.scope.length < 1 ||
          payload.scope.length > 200 ||
          !target ||
          typeof target !== "object" ||
          Array.isArray(target) ||
          Object.keys(target).sort().join(",") !== "environment,projectId" ||
          typeof target.projectId !== "string" ||
          !PROJECT_ID.test(target.projectId) ||
          !ENVIRONMENTS.has(target.environment) ||
          request.target_reference !==
            ["vercel", "project", target.environment, target.projectId].join(":") ||
          !Array.isArray(variables) ||
          variables.length < 1 ||
          variables.length > 50 ||
          variables.some((variable) => {
            if (!variable || typeof variable !== "object" || Array.isArray(variable)) return true;
            if (Object.keys(variable).sort().join(",") !== "classification,secretReference,variableName")
              return true;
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
