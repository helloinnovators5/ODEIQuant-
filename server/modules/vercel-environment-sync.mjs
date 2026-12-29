const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PROJECT_ID = /^[A-Za-z0-9_-]{1,160}$/;
const WORKER_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/;
const VARIABLE_NAME = /^[A-Z][A-Z0-9_]{1,127}$/;
const SECRET_REFERENCE = /^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/;
const CLASSIFICATIONS = new Set(["public", "internal", "confidential", "secret"]);
const ENVIRONMENTS = new Set(["development", "preview"]);
const MAX_VARIABLES = 50;

function plainRecord(value, label) {
  try {
    if (
      !value ||
      typeof value !== "object" ||
      Array.isArray(value) ||
      Object.getPrototypeOf(value) !== Object.prototype
    ) {
      throw new TypeError(`${label} must be a plain data object.`);
    }
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (typeof key !== "string" || !descriptor || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError(`${label} cannot contain symbols or accessors.`);
      }
    }
  } catch (error) {
    if (error instanceof TypeError && /plain data object|symbols or accessors/.test(error.message)) {
      throw error;
    }
    throw new TypeError(`${label} must be a safe plain data object.`);
  }
  return value;
}

function uuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function normalizeVariables(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_VARIABLES) {
    throw new TypeError(`An approved sync must contain between 1 and ${MAX_VARIABLES} variables.`);
  }
  const keys = Reflect.ownKeys(value);
  if (keys.length !== value.length + 1 || keys.some((key) => typeof key !== "string" && key !== "length")) {
    throw new TypeError("Sync variables must be a dense array without custom properties.");
  }
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Sync variables cannot contain sparse entries or accessors.");
    }
  }
  const names = new Set();
  return Object.freeze(
    value.map((item, index) => {
      plainRecord(item, `Sync variable ${index}`);
      if (
        typeof item.variableName !== "string" ||
        !VARIABLE_NAME.test(item.variableName) ||
        names.has(item.variableName) ||
        !CLASSIFICATIONS.has(item.classification) ||
        ((item.classification === "secret" || item.classification === "confidential") &&
          item.variableName.startsWith("VITE_")) ||
        typeof item.secretReference !== "string" ||
        !SECRET_REFERENCE.test(item.secretReference)
      ) {
        throw new TypeError("Approved sync variable metadata is invalid or duplicated.");
      }
      names.add(item.variableName);
      return Object.freeze({
        variableName: item.variableName,
        classification: item.classification,
        secretReference: item.secretReference,
      });
    }),
  );
}

function normalizeProjectAllowlist(value) {
  if (!Array.isArray(value) || value.length > 100) {
    throw new TypeError("A bounded Vercel project allowlist is required.");
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some((key) => typeof key !== "string" || (key !== "length" && !/^(0|[1-9][0-9]*)$/.test(key)))
  ) {
    throw new TypeError("Vercel project allowlist must be a dense array without custom properties.");
  }
  const projectIds = new Set();
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Vercel project allowlist cannot contain sparse entries or accessors.");
    }
    const projectId = descriptor.value;
    if (typeof projectId !== "string" || !PROJECT_ID.test(projectId) || projectIds.has(projectId)) {
      throw new TypeError("Vercel project allowlist contains an invalid or duplicate project ID.");
    }
    projectIds.add(projectId);
  }
  return projectIds;
}

function validateClaim(claim, { allowedProjectIds, nowMs }) {
  plainRecord(claim, "Approved sync claim");
  if (claim.status !== "claimed") throw new Error("Sync request was not atomically claimed.");
  const executionId = uuid(claim.executionId, "executionId");
  const request = plainRecord(claim.request, "Approved sync request");
  if (
    request.state !== "executing" ||
    request.operation !== "environment_variable.sync" ||
    typeof request.requesterId !== "string" ||
    request.requesterId.trim() === "" ||
    typeof request.approverId !== "string" ||
    request.approverId.trim() === "" ||
    request.approverId === request.requesterId
  ) {
    throw new Error("Sync request is not independently approved for execution.");
  }
  const approval = plainRecord(request.approval, "Sync approval");
  if (
    approval.scope !== "admin:configuration:sync" ||
    !Number.isSafeInteger(approval.approvedAtMs) ||
    approval.approvedAtMs > nowMs ||
    !Number.isSafeInteger(approval.expiresAtMs) ||
    approval.expiresAtMs <= nowMs
  ) {
    throw new Error("Sync approval is missing, expired or outside its authorized scope.");
  }
  const target = plainRecord(request.target, "Vercel sync target");
  if (
    typeof target.projectId !== "string" ||
    !PROJECT_ID.test(target.projectId) ||
    !allowedProjectIds.has(target.projectId) ||
    !ENVIRONMENTS.has(target.environment)
  ) {
    throw new Error("Vercel sync target is not allowlisted for this worker.");
  }
  const variables = normalizeVariables(request.variables);
  return Object.freeze({
    executionId,
    requestId: uuid(request.id, "request ID"),
    approvalExpiresAtMs: approval.expiresAtMs,
    projectId: target.projectId,
    environment: target.environment,
    variables,
  });
}

/**
 * Server-only MAC Vercel sync executor.
 *
 * All persistence, secret resolution and Vercel API operations are injected.
 * The worker accepts only atomically claimed, independently approved,
 * non-expired development/preview requests for explicitly allowlisted projects.
 * Secret values are passed directly from the resolver to the Vercel adapter and
 * are never returned, audited or persisted by this module.
 */
export function createVercelEnvironmentSyncWorker({
  requestStore,
  secretResolver,
  vercelClient,
  allowedProjectIds,
  audit = async () => {},
  clock = () => Date.now(),
} = {}) {
  if (
    !requestStore ||
    typeof requestStore.listApprovedSyncRequestIds !== "function" ||
    typeof requestStore.claimApprovedSyncRequest !== "function" ||
    typeof requestStore.renewSyncRequestLease !== "function" ||
    typeof requestStore.completeSyncRequest !== "function" ||
    typeof requestStore.failSyncRequest !== "function"
  ) {
    throw new TypeError("A durable approved-sync request store is required.");
  }
  if (!secretResolver || typeof secretResolver.resolve !== "function") {
    throw new TypeError("A server-side secret reference resolver is required.");
  }
  if (!vercelClient || typeof vercelClient.upsertEnvironmentVariable !== "function") {
    throw new TypeError("A Vercel environment-variable client is required.");
  }
  const allowlist = normalizeProjectAllowlist(allowedProjectIds);
  if (typeof audit !== "function" || typeof clock !== "function") {
    throw new TypeError("Audit and clock adapters must be functions.");
  }

  return Object.freeze({
    async runBatch({ workerId, limit = 25, nowMs = clock() } = {}) {
      if (typeof workerId !== "string" || !WORKER_ID.test(workerId)) {
        throw new TypeError("A bounded sync worker identity is required.");
      }
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("Vercel sync batch limit must be between 1 and 100.");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
        throw new TypeError("Vercel sync batch timestamp is invalid.");
      }
      const requestIds = await requestStore.listApprovedSyncRequestIds({
        limit,
        nowMs,
        allowedProjectIds: [...allowlist],
      });
      if (
        !Array.isArray(requestIds) ||
        requestIds.length > limit ||
        Reflect.ownKeys(requestIds).length !== requestIds.length + 1
      ) {
        throw new TypeError("Vercel sync poll returned an invalid request ID batch.");
      }
      const results = [];
      for (let index = 0; index < requestIds.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(requestIds, String(index));
        if (!descriptor || !Object.hasOwn(descriptor, "value")) {
          throw new TypeError("Vercel sync poll returned an unsafe request ID batch.");
        }
        const requestId = uuid(descriptor.value, "polled request ID");
        try {
          const result = await this.execute({ requestId, workerId });
          results.push(Object.freeze({ requestId, status: result.status }));
        } catch {
          results.push(Object.freeze({ requestId, status: "error", errorCode: "worker_execution_error" }));
        }
      }
      return Object.freeze({
        status: results.some((result) => result.status === "error") ? "partial" : "completed",
        polled: requestIds.length,
        results: Object.freeze(results),
      });
    },
    async execute({ requestId, workerId } = {}) {
      const id = uuid(requestId, "requestId");
      if (typeof workerId !== "string" || !WORKER_ID.test(workerId)) {
        throw new TypeError("A bounded sync worker identity is required.");
      }
      const nowMs = clock();
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new TypeError("Worker clock is invalid.");
      const claim = await requestStore.claimApprovedSyncRequest({
        requestId: id,
        workerId,
        nowMs,
      });
      if (claim?.status !== "claimed") {
        return Object.freeze({ status: "not_claimed", requestId: id });
      }

      let normalized;
      const appliedResults = [];
      try {
        normalized = validateClaim(claim, { allowedProjectIds: allowlist, nowMs });
        await audit({
          action: "admin.vercel_environment_sync.started",
          requestId: normalized.requestId,
          executionId: normalized.executionId,
          projectId: normalized.projectId,
          environment: normalized.environment,
          variableCount: normalized.variables.length,
          variableNames: normalized.variables.map((item) => item.variableName),
        });

        // Resolve and validate the complete secret set before the first provider
        // mutation. A resolver failure must not leave an avoidable partially
        // applied environment update.
        const renewLease = async () => {
          const renewalTimeMs = clock();
          if (!Number.isSafeInteger(renewalTimeMs) || renewalTimeMs < 0) {
            throw new TypeError("Worker clock is invalid.");
          }
          if (renewalTimeMs >= normalized.approvalExpiresAtMs) {
            throw new Error("Vercel sync approval expired before execution completed.");
          }
          const renewal = await requestStore.renewSyncRequestLease({
            requestId: normalized.requestId,
            executionId: normalized.executionId,
            nowMs: renewalTimeMs,
          });
          if (renewal?.status !== "renewed") {
            throw new Error("Vercel sync execution lease was lost.");
          }
        };
        const resolvedVariables = [];
        for (const variable of normalized.variables) {
          await renewLease();
          const value = await secretResolver.resolve(variable.secretReference);
          if (typeof value !== "string" || value.length === 0 || value.length > 65_536) {
            throw new Error("Resolved environment secret is invalid.");
          }
          resolvedVariables.push({ variable, value });
        }

        for (const { variable, value } of resolvedVariables) {
          await renewLease();
          const result = await vercelClient.upsertEnvironmentVariable({
            projectId: normalized.projectId,
            environment: normalized.environment,
            key: variable.variableName,
            value,
            type:
              variable.classification === "public" || variable.classification === "internal"
                ? "plain"
                : "encrypted",
          });
          plainRecord(result, "Vercel mutation result");
          if (typeof result.id !== "string" || result.id.trim() === "") {
            throw new Error("Vercel did not confirm the environment-variable mutation.");
          }
          appliedResults.push(
            Object.freeze({
              variableName: variable.variableName,
              vercelVariableId: result.id,
              classification: variable.classification,
            }),
          );
        }

        await requestStore.completeSyncRequest({
          requestId: normalized.requestId,
          executionId: normalized.executionId,
          completedAtMs: clock(),
          results: appliedResults,
        });
        try {
          await audit({
            action: "admin.vercel_environment_sync.completed",
            requestId: normalized.requestId,
            executionId: normalized.executionId,
            projectId: normalized.projectId,
            environment: normalized.environment,
            variableCount: appliedResults.length,
            variableNames: appliedResults.map((item) => item.variableName),
          });
        } catch {
          // Provider mutation and durable completion are authoritative. A
          // secondary completion-audit outage must not reverse a completed sync.
        }
        return Object.freeze({
          status: "completed",
          requestId: normalized.requestId,
          executionId: normalized.executionId,
          projectId: normalized.projectId,
          environment: normalized.environment,
          results: Object.freeze([...appliedResults]),
        });
      } catch {
        const requestIdForFailure = normalized?.requestId ?? id;
        const executionIdForFailure = normalized?.executionId ?? claim.executionId;
        try {
          await requestStore.failSyncRequest({
            requestId: requestIdForFailure,
            executionId: executionIdForFailure,
            failedAtMs: clock(),
            errorCode: "vercel_environment_sync_failed",
            appliedResults: Object.freeze([...appliedResults]),
            reconciliationRequired: appliedResults.length > 0,
          });
        } catch {
          throw new Error("Vercel sync failed and durable failure state could not be recorded.");
        }
        try {
          await audit({
            action: "admin.vercel_environment_sync.failed",
            requestId: requestIdForFailure,
            executionId: executionIdForFailure,
            errorCode: "vercel_environment_sync_failed",
            appliedVariableNames: appliedResults.map((item) => item.variableName),
            reconciliationRequired: appliedResults.length > 0,
          });
        } catch {
          // The durable request failure state remains authoritative.
        }
        return Object.freeze({
          status: appliedResults.length > 0 ? "partial" : "failed",
          requestId: requestIdForFailure,
          executionId: executionIdForFailure,
          errorCode: "vercel_environment_sync_failed",
          appliedVariableNames: Object.freeze(appliedResults.map((item) => item.variableName)),
          reconciliationRequired: appliedResults.length > 0,
        });
      }
    },
  });
}
