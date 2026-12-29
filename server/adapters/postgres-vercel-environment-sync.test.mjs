import { describe, expect, it } from "vitest";
import { createPostgresVercelEnvironmentSyncStore } from "./postgres-vercel-environment-sync.mjs";

const requestId = "00000000-0000-4000-8000-000000000101";
const executionId = "00000000-0000-4000-8000-000000000102";
const requesterId = "00000000-0000-4000-8000-000000000103";
const approverId = "00000000-0000-4000-8000-000000000104";
const nowMs = Date.parse("2026-12-24T18:00:00.000Z");
const payload = {
  scope: "odei-preview",
  target: { projectId: "prj_odei_preview", environment: "preview" },
  variables: [
    {
      variableName: "MARKET_DATA_KEY",
      classification: "secret",
      secretReference: "vault://odei/preview/MARKET_DATA_KEY",
    },
  ],
};
const approvalRow = {
  id: requestId,
  requester_id: requesterId,
  approver_id: approverId,
  operation: "environment_variable.sync",
  target_reference: "vercel:project:preview:prj_odei_preview",
  payload,
  state: "approved",
  scope: "admin:configuration:sync",
  decision: "approved",
  decided_at: new Date(nowMs - 60_000),
  expires_at: new Date(nowMs + 15 * 60_000),
  execution_state: null,
  lease_expires_at: null,
  execution_attempt_count: 1,
  execution_updated_at: new Date(nowMs - 31_000),
  reconciliation_required: false,
};

function fakePool(handler) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      return handler(sql, values);
    },
    release() {
      released = true;
    },
  };
  return {
    pool: {
      connect: async () => client,
      query: async (sql, values = []) => {
        calls.push({ sql, values });
        return handler(sql, values);
      },
    },
    calls,
    released: () => released,
  };
}

describe("PostgreSQL Vercel environment sync store", () => {
  it("polls only bounded candidate IDs for approved sync requests", async () => {
    const fake = fakePool(() => ({ rows: [{ id: requestId }] }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(
      store.listApprovedSyncRequestIds({ limit: 10, nowMs, allowedProjectIds: ["prj_odei_preview"] }),
    ).resolves.toEqual([requestId]);
    expect(fake.calls[0].values).toEqual(["admin:configuration:sync", nowMs, 10, ["prj_odei_preview"]]);
    expect(fake.calls[0].sql).toContain("request.requester_id <> approval.approver_id");
    expect(fake.calls[0].sql).toContain("approval.expires_at >");
    expect(fake.calls[0].sql).toContain("reconciliation_required");
    expect(fake.calls[0].sql).toContain("approval.decision = 'approved'");
    expect(fake.calls[0].sql).toContain("execution.attempt_count < 8");
    expect(fake.calls[0].sql).toContain("interval '30 seconds'");
  });

  it("does not poll any project when the explicit allowlist is empty", async () => {
    const fake = fakePool(() => ({ rows: [] }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(store.listApprovedSyncRequestIds({ nowMs })).resolves.toEqual([]);
    expect(fake.calls).toHaveLength(0);
  });

  it("rejects malformed project allowlists before querying", async () => {
    const fake = fakePool(() => ({ rows: [] }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(
      store.listApprovedSyncRequestIds({ nowMs, allowedProjectIds: ["https://evil.example"] }),
    ).rejects.toThrow(/allowlist/);
    expect(fake.calls).toHaveLength(0);
  });

  it("rejects unsafe poll limits before querying", async () => {
    const fake = fakePool(() => ({ rows: [] }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(store.listApprovedSyncRequestIds({ limit: 101, nowMs })).rejects.toThrow(/poll limit/);
    expect(fake.calls).toHaveLength(0);
  });

  it("atomically claims a currently approved, scoped, non-expired sync request", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("SELECT request.id")) return { rows: [approvalRow] };
      if (sql.includes("SELECT variable_name, classification, secret_reference")) {
        return {
          rows: [
            {
              variable_name: "MARKET_DATA_KEY",
              classification: "secret",
              secret_reference: "vault://odei/preview/MARKET_DATA_KEY",
            },
          ],
        };
      }
      return { rows: [{ id: requestId, payload }] };
    });
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool, { leaseMs: 30_000 });
    const claim = await store.claimApprovedSyncRequest({
      requestId,
      workerId: "odei-worker-01",
      nowMs,
    });

    expect(claim.status).toBe("claimed");
    expect(claim.executionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(claim.request).toMatchObject({
      id: requestId,
      state: "executing",
      operation: "environment_variable.sync",
      requesterId,
      approverId,
      approval: {
        scope: "admin:configuration:sync",
        approvedAtMs: nowMs - 60_000,
        expiresAtMs: nowMs + 15 * 60_000,
      },
      target: { projectId: "prj_odei_preview", environment: "preview" },
    });
    expect(claim.request.variables).toEqual(payload.variables);
    expect(fake.calls[0].sql).toBe("BEGIN");
    expect(fake.calls.some((call) => call.sql.includes("FOR UPDATE OF request"))).toBe(true);
    expect(fake.calls.some((call) => call.sql.includes("vercel_environment_sync_executions"))).toBe(true);
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
    expect(fake.released()).toBe(true);
  });

  it("renews only the currently owned, unexpired execution lease", async () => {
    const fake = fakePool(() => ({ rows: [{ request_id: requestId }] }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool, { leaseMs: 30_000 });
    await expect(store.renewSyncRequestLease({ requestId, executionId, nowMs })).resolves.toEqual({
      status: "renewed",
    });
    expect(fake.calls[0].values).toEqual([requestId, executionId, nowMs, 30_000]);
    expect(fake.calls[0].sql).toContain("lease_expires_at >");
    expect(fake.calls[0].sql).toContain("execution_id = $2");
  });

  it("reports a lost execution lease without changing another worker's claim", async () => {
    const fake = fakePool(() => ({ rows: [] }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(store.renewSyncRequestLease({ requestId, executionId, nowMs })).resolves.toEqual({
      status: "lease_lost",
    });
  });

  it("does not automatically retry a partial execution that requires reconciliation", async () => {
    const fake = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id")
        ? [
            {
              ...approvalRow,
              state: "failed",
              execution_state: "partial",
              reconciliation_required: true,
            },
          ]
        : [],
    }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    const claim = await store.claimApprovedSyncRequest({
      requestId,
      workerId: "odei-worker-01",
      nowMs,
    });
    expect(claim).toEqual({ status: "not_claimed" });
    expect(fake.calls.some((call) => call.sql.includes("UPDATE control_plane.change_requests"))).toBe(false);
  });

  it("does not claim a request whose latest approval decision is rejected", async () => {
    const fake = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id") ? [{ ...approvalRow, decision: "rejected" }] : [],
    }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    const claim = await store.claimApprovedSyncRequest({
      requestId,
      workerId: "odei-worker-01",
      nowMs,
    });
    expect(claim).toEqual({ status: "not_claimed" });
    expect(fake.calls.some((call) => call.sql.includes("UPDATE control_plane.change_requests"))).toBe(false);
  });

  it("backs off failed sync requests and stops automatic retries after eight attempts", async () => {
    const tooSoon = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id")
        ? [
            {
              ...approvalRow,
              state: "failed",
              execution_attempt_count: 1,
              execution_updated_at: new Date(nowMs - 10_000),
            },
          ]
        : [],
    }));
    const store = createPostgresVercelEnvironmentSyncStore(tooSoon.pool);
    await expect(
      store.claimApprovedSyncRequest({ requestId, workerId: "odei-worker-01", nowMs }),
    ).resolves.toEqual({ status: "not_claimed" });

    const exhausted = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id")
        ? [
            {
              ...approvalRow,
              state: "failed",
              execution_attempt_count: 8,
              execution_updated_at: new Date(nowMs - 60_000),
            },
          ]
        : [],
    }));
    const exhaustedStore = createPostgresVercelEnvironmentSyncStore(exhausted.pool);
    await expect(
      exhaustedStore.claimApprovedSyncRequest({ requestId, workerId: "odei-worker-01", nowMs }),
    ).resolves.toEqual({ status: "not_claimed" });
  });

  it("does not claim an expired approval", async () => {
    const fake = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id") ? [{ ...approvalRow, expires_at: new Date(nowMs - 1) }] : [],
    }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    const claim = await store.claimApprovedSyncRequest({
      requestId,
      workerId: "odei-worker-01",
      nowMs,
    });
    expect(claim).toEqual({ status: "not_claimed" });
    expect(fake.calls.some((call) => call.sql.includes("UPDATE control_plane.change_requests"))).toBe(false);
  });

  it("rejects malformed payloads without claiming them", async () => {
    const fake = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id")
        ? [
            {
              ...approvalRow,
              payload: { ...payload, target: { ...payload.target, environment: "production" } },
            },
          ]
        : [],
    }));
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    const claim = await store.claimApprovedSyncRequest({
      requestId,
      workerId: "odei-worker-01",
      nowMs,
    });
    expect(claim).toEqual({ status: "not_claimed" });
  });

  it("fails closed on accessor-backed approved payloads and variable records without invoking getters", async () => {
    let getterCalled = false;
    const unsafePayload = { ...payload };
    Object.defineProperty(unsafePayload, "scope", {
      enumerable: true,
      get() {
        getterCalled = true;
        return payload.scope;
      },
    });
    const unsafePayloadPool = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id") ? [{ ...approvalRow, payload: unsafePayload }] : [],
    }));
    const store = createPostgresVercelEnvironmentSyncStore(unsafePayloadPool.pool);
    await expect(
      store.claimApprovedSyncRequest({ requestId, workerId: "odei-worker-01", nowMs }),
    ).resolves.toEqual({ status: "not_claimed" });
    expect(getterCalled).toBe(false);

    const unsafeVariable = { ...payload.variables[0] };
    Object.defineProperty(unsafeVariable, "secretReference", {
      enumerable: true,
      get() {
        getterCalled = true;
        return payload.variables[0].secretReference;
      },
    });
    const unsafeVariablePool = fakePool((sql) => ({
      rows: sql.includes("SELECT request.id")
        ? [{ ...approvalRow, payload: { ...payload, variables: [unsafeVariable] } }]
        : [],
    }));
    const variableStore = createPostgresVercelEnvironmentSyncStore(unsafeVariablePool.pool);
    await expect(
      variableStore.claimApprovedSyncRequest({ requestId, workerId: "odei-worker-01", nowMs }),
    ).resolves.toEqual({ status: "not_claimed" });
    expect(getterCalled).toBe(false);
  });

  it("rejects accessor-backed sync result metadata before opening a database connection", async () => {
    let getterCalled = false;
    const unsafeResult = {
      classification: "secret",
      vercelVariableId: "vercel-var-123",
    };
    Object.defineProperty(unsafeResult, "variableName", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "MARKET_DATA_KEY";
      },
    });
    const store = createPostgresVercelEnvironmentSyncStore({
      connect: async () => {
        throw new Error("database should not be touched");
      },
    });
    await expect(
      store.completeSyncRequest({
        requestId,
        executionId,
        completedAtMs: nowMs,
        results: [unsafeResult],
      }),
    ).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
  });

  it("persists completion only while the execution lease is owned", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("RETURNING request_id")) return { rows: [{ request_id: requestId }] };
      if (sql.includes("RETURNING payload")) return { rows: [{ payload }] };
      return { rows: [] };
    });
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await store.completeSyncRequest({
      requestId,
      executionId,
      completedAtMs: nowMs,
      results: [
        {
          variableName: "MARKET_DATA_KEY",
          vercelVariableId: "vercel-var-123",
          classification: "secret",
        },
      ],
    });
    expect(fake.calls.some((call) => call.sql.includes("state = 'completed'"))).toBe(true);
    expect(fake.calls.some((call) => call.sql.includes("SET state = 'completed'"))).toBe(true);
    const completionUpdate = fake.calls.find((call) => call.sql.includes("SET state = 'completed'"));
    expect(completionUpdate.sql).toContain("lease_expires_at > to_timestamp($4 / 1000.0)");
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
  });

  it("refuses completion after the execution lease has expired", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("SET state = 'completed'")) return { rows: [] };
      return { rows: [] };
    });
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(
      store.completeSyncRequest({
        requestId,
        executionId,
        completedAtMs: nowMs,
        results: [
          {
            variableName: "MARKET_DATA_KEY",
            vercelVariableId: "vercel-var-123",
            classification: "secret",
          },
        ],
      }),
    ).rejects.toThrow("Vercel sync completion could not be persisted.");
    const completion = fake.calls.find((call) => call.sql.includes("SET state = 'completed'"));
    expect(completion.sql).toContain("lease_expires_at > to_timestamp($4 / 1000.0)");
    expect(fake.calls.some((call) => call.sql.includes("UPDATE control_plane.change_requests"))).toBe(false);
    expect(fake.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("persists partial mutation evidence and requires reconciliation after provider failure", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("RETURNING reconciliation_required")) {
        return { rows: [{ reconciliation_required: true }] };
      }
      if (sql.includes("RETURNING payload")) return { rows: [{ payload }] };
      return { rows: [] };
    });
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await store.failSyncRequest({
      requestId,
      executionId,
      failedAtMs: nowMs,
      errorCode: "vercel_environment_sync_failed",
      appliedResults: [
        {
          variableName: "MARKET_DATA_KEY",
          vercelVariableId: "vercel-var-123",
          classification: "secret",
        },
      ],
      reconciliationRequired: true,
    });
    const update = fake.calls.find((call) => call.sql.includes("SET state = CASE"));
    expect(update.sql).toContain("lease_expires_at > to_timestamp($6 / 1000.0)");
    expect(update.values[3]).toBe("vercel_environment_sync_failed");
    expect(update.values[4]).toBe(true);
    expect(JSON.stringify(fake.calls)).not.toContain("market-secret-value");
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
  });

  it("refuses to persist failure after the execution lease has expired", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("SET state = CASE")) return { rows: [] };
      return { rows: [] };
    });
    const store = createPostgresVercelEnvironmentSyncStore(fake.pool);
    await expect(
      store.failSyncRequest({
        requestId,
        executionId,
        failedAtMs: nowMs,
        errorCode: "vercel_environment_sync_failed",
        appliedResults: [],
        reconciliationRequired: false,
      }),
    ).rejects.toThrow("Vercel sync failure state could not be persisted.");
    const failure = fake.calls.find((call) => call.sql.includes("SET state = CASE"));
    expect(failure.sql).toContain("lease_expires_at > to_timestamp($6 / 1000.0)");
    expect(fake.calls.some((call) => call.sql.includes("UPDATE control_plane.change_requests"))).toBe(false);
    expect(fake.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("rejects inconsistent reconciliation metadata", async () => {
    const store = createPostgresVercelEnvironmentSyncStore({
      connect: async () => {
        throw new Error("database should not be touched");
      },
    });
    await expect(
      store.failSyncRequest({
        requestId,
        executionId,
        failedAtMs: nowMs,
        errorCode: "vercel_environment_sync_failed",
        appliedResults: [],
        reconciliationRequired: true,
      }),
    ).rejects.toThrow("reconciliation metadata");
  });
});
