import { describe, expect, it } from "vitest";
import { createPostgresChangeRequestService } from "./postgres-change-requests.mjs";

const requesterId = "00000000-0000-4000-8000-000000000071";
const approverId = "00000000-0000-4000-8000-000000000072";
const requestId = "00000000-0000-4000-8000-000000000073";
const fingerprint = "a".repeat(64);
const baseInput = {
  requesterId,
  idempotencyKey: "idempotency-change-0001",
  operation: "environment_variable.sync",
  targetReference: "vercel:project:preview:API_ENDPOINT",
  changeReason: "Update the preview API endpoint after independent review.",
  payload: {
    environment: "preview",
    variableName: "API_ENDPOINT",
    secretReference: "secret://vercel/preview/API_ENDPOINT",
  },
  requestId: "req-change-123",
};

function fakePool(handler) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      return handler(sql, values, calls);
    },
    release() {
      released = true;
    },
  };
  return {
    pool: { connect: async () => client },
    calls,
    wasReleased: () => released,
  };
}

describe("PostgreSQL change request service", () => {
  it("lists a bounded approval queue without exposing payloads or idempotency keys", async () => {
    let query;
    const service = createPostgresChangeRequestService({
      connect: async () => {
        throw new Error("list must not acquire a transaction client");
      },
      query: async (sql, values) => {
        query = { sql, values };
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: "environment_variable.sync",
              target_reference: "vercel:preview:odei",
              request_fingerprint: fingerprint,
              change_reason: "Reviewed preview configuration update.",
              state: "awaiting-approval",
              created_at: new Date("2026-12-04T00:00:00.000Z"),
              updated_at: new Date("2026-12-04T00:01:00.000Z"),
              approval_count: 0,
              latest_decision: null,
              payload: { secretReference: "secret://must-not-be-returned" },
              idempotency_key: "must-not-be-returned",
            },
          ],
        };
      },
    });

    const items = await service.listRequests({ state: "awaiting-approval", limit: 25 });
    expect(items).toEqual([
      {
        id: requestId,
        requesterId,
        operation: "environment_variable.sync",
        targetReference: "vercel:preview:odei",
        requestFingerprint: fingerprint,
        changeReason: "Reviewed preview configuration update.",
        state: "awaiting-approval",
        createdAt: "2026-12-04T00:00:00.000Z",
        updatedAt: "2026-12-04T00:01:00.000Z",
        approvalCount: 0,
      },
    ]);
    expect(query.values).toEqual(["awaiting-approval", 25]);
    expect(query.sql).not.toContain("idempotency_key");
    expect(query.sql).not.toContain("payload");
    expect(JSON.stringify(items)).not.toContain("secret://");
  });

  it("validates change-request queue filters and page size", async () => {
    let queries = 0;
    const service = createPostgresChangeRequestService({
      connect: async () => {
        throw new Error("not used");
      },
      query: async () => {
        queries += 1;
        return { rows: [] };
      },
    });
    await expect(service.listRequests({ state: "unknown" })).rejects.toThrow("state filter");
    await expect(service.listRequests({ limit: 101 })).rejects.toThrow("page size");
    expect(queries).toBe(0);
  });

  it("creates immutable, fingerprinted requests and audit events in one transaction", async () => {
    const fake = fakePool((sql, values) => {
      if (sql.includes("INSERT INTO control_plane.change_requests")) {
        return { rows: [{ state: "awaiting-approval", created_at: new Date("2026-12-04T00:00:00.000Z") }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T00:00:00.000Z") }] };
      }
      return { rows: [{ id: requesterId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    const result = await service.createRequest(baseInput);

    expect(result.state).toBe("awaiting-approval");
    expect(result.replayed).toBe(false);
    expect(result.requesterId).toBe(requesterId);
    expect(result.requestFingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(fake.calls[0].sql).toBe("BEGIN");
    const insert = fake.calls.find((call) => call.sql.includes("INSERT INTO control_plane.change_requests"));
    expect(insert.values[4]).toBe(result.requestFingerprint);
    expect(JSON.parse(insert.values[6])).toEqual(baseInput.payload);
    expect(insert.values[7]).toBe(baseInput.idempotencyKey);
    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
    expect(fake.wasReleased()).toBe(true);
  });

  it("replays the same request for a repeated key and rejects key reuse with a different fingerprint", async () => {
    let insertCount = 0;
    let storedFingerprint;
    let auditCount = 0;
    const fake = fakePool((sql, values) => {
      if (sql.includes("INSERT INTO control_plane.change_requests")) {
        insertCount += 1;
        if (insertCount === 1) {
          storedFingerprint = values[4];
          return { rows: [{ state: "awaiting-approval", created_at: new Date("2026-12-04T00:00:00.000Z") }] };
        }
        return { rows: [] };
      }
      if (sql.includes("SELECT id, request_fingerprint, state, created_at")) {
        return {
          rows: [
            {
              id: requestId,
              request_fingerprint: storedFingerprint,
              state: "awaiting-approval",
              created_at: new Date("2026-12-04T00:00:00.000Z"),
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        auditCount += 1;
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T00:00:00.000Z") }] };
      }
      return { rows: [{ id: requesterId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    const first = await service.createRequest(baseInput);
    const replay = await service.createRequest(baseInput);

    expect(first.id).not.toBe(requestId);
    expect(replay.id).toBe(requestId);
    expect(replay.replayed).toBe(true);
    expect(insertCount).toBe(2);
    expect(auditCount).toBe(2);

    await expect(
      service.createRequest({
        ...baseInput,
        payload: { environment: "production", variableName: "API_ENDPOINT" },
      }),
    ).rejects.toThrow("creation failed");
  });

  it("requires a safe idempotency key before database access", async () => {
    let connections = 0;
    const service = createPostgresChangeRequestService({
      connect: async () => {
        connections += 1;
        return { query: async () => ({ rows: [] }), release() {} };
      },
    });
    await expect(service.createRequest({ ...baseInput, idempotencyKey: "short" })).rejects.toThrow(
      "idempotency key",
    );
    await expect(
      service.createRequest({ ...baseInput, idempotencyKey: "contains spaces and punctuation" }),
    ).rejects.toThrow("idempotency key");
    expect(connections).toBe(0);
  });

  it("rejects secret values, raw payloads and invalid request data before database access", async () => {
    let connections = 0;
    const service = createPostgresChangeRequestService({
      connect: async () => {
        connections += 1;
        return { query: async () => ({ rows: [] }), release() {} };
      },
    });

    await expect(
      service.createRequest({
        ...baseInput,
        payload: { environment: "preview", value: "plaintext-secret" },
      }),
    ).rejects.toThrow("forbidden field");
    await expect(
      service.createRequest({
        ...baseInput,
        payload: { secretReference: "plaintext-secret" },
      }),
    ).rejects.toThrow("secret-manager reference");
    await expect(
      service.createRequest({
        ...baseInput,
        payload: { password: "plaintext-secret" },
      }),
    ).rejects.toThrow("forbidden field");
    expect(connections).toBe(0);
  });

  it("approves or rejects only through an independent active administrator and records the decision atomically", async () => {
    const fake = fakePool((sql, values) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: "admin.settings.review",
              target_reference: "admin:settings:review",
              request_fingerprint: fingerprint,
              state: "awaiting-approval",
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO control_plane.approvals")) {
        return { rows: [{ decided_at: new Date("2026-12-04T01:00:00.000Z") }] };
      }
      if (sql.startsWith("SELECT state FROM control_plane.change_requests")) {
        return { rows: [{ state: "approved" }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T01:00:00.000Z") }] };
      }
      return { rows: [{ id: approverId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    const result = await service.decideRequest({
      changeRequestId: requestId,
      approverId,
      decision: "approved",
      reason: "Reviewed the request and approved the change.",
      requestId: "req-approval-123",
    });

    expect(result.state).toBe("approved");
    expect(result.approverId).toBe(approverId);
    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.approvals"))).toBe(true);
    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
    expect(fake.wasReleased()).toBe(true);
  });

  it("stores a short-lived, scoped approval for a validated Vercel sync request", async () => {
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
    const fake = fakePool((sql, values) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: "environment_variable.sync",
              target_reference: "vercel:project:preview:prj_odei_preview",
              request_fingerprint: fingerprint,
              state: "awaiting-approval",
              payload,
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO control_plane.approvals")) {
        expect(sql).toContain("scope, expires_at");
        expect(values[6]).toBe("admin:configuration:sync");
        expect(values[7]).toBeInstanceOf(Date);
        expect(values[7].getTime()).toBeGreaterThan(Date.now());
        return { rows: [{ decided_at: new Date() }] };
      }
      if (sql.startsWith("SELECT state FROM control_plane.change_requests")) {
        return { rows: [{ state: "approved" }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: values[0], occurred_at: new Date() }] };
      }
      return { rows: [{ id: approverId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    const result = await service.decideRequest({
      changeRequestId: requestId,
      approverId,
      decision: "approved",
      reason: "Approved the scoped preview environment sync.",
    });
    expect(result.state).toBe("approved");
    const insert = fake.calls.find((call) => call.sql.includes("INSERT INTO control_plane.approvals"));
    expect(insert.values[6]).toBe("admin:configuration:sync");
    expect(insert.values[7]).toBeInstanceOf(Date);
  });

  it("rejects production or malformed Vercel sync requests before recording approval", async () => {
    const payload = {
      scope: "odei-production",
      target: { projectId: "prj_odei_production", environment: "production" },
      variables: [
        {
          variableName: "MARKET_DATA_KEY",
          classification: "secret",
          secretReference: "vault://odei/production/MARKET_DATA_KEY",
        },
      ],
    };
    const fake = fakePool((sql) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: "environment_variable.sync",
              target_reference: "vercel:project:production:prj_odei_production",
              request_fingerprint: fingerprint,
              state: "awaiting-approval",
              payload,
            },
          ],
        };
      }
      return { rows: [{ id: approverId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    await expect(
      service.decideRequest({
        changeRequestId: requestId,
        approverId,
        decision: "approved",
        reason: "Attempted to approve a production sync request.",
      }),
    ).rejects.toThrow("decision failed");
    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.approvals"))).toBe(false);
    expect(fake.calls.at(-1).sql).toBe("ROLLBACK");
  });

  it("applies an approved environment-variable metadata change in the same transaction", async () => {
    const payload = {
      variableName: "API_ENDPOINT",
      classification: "confidential",
      scope: "admin-api",
      environment: "preview",
      secretReference: "secret://odei/preview/api-endpoint",
    };
    const fake = fakePool((sql, values) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: "environment_variable.set",
              target_reference: "configuration:variable:API_ENDPOINT:admin-api:preview",
              request_fingerprint: fingerprint,
              state: "awaiting-approval",
              payload,
            },
          ],
        };
      }
      if (sql.includes("INSERT INTO control_plane.approvals")) {
        return { rows: [{ decided_at: new Date("2026-12-04T01:00:00.000Z") }] };
      }
      if (sql.startsWith("SELECT state FROM control_plane.change_requests")) {
        return { rows: [{ state: "approved" }] };
      }
      if (sql.includes("INSERT INTO control_plane.environment_config")) {
        return { rows: [{ version: 1 }] };
      }
      if (sql.startsWith("UPDATE control_plane.change_requests") && sql.includes("SET state = 'executing'")) {
        return { rows: [{ state: "executing" }] };
      }
      if (sql.startsWith("UPDATE control_plane.change_requests")) {
        return { rows: [{ state: "completed" }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T01:00:00.000Z") }] };
      }
      return { rows: [{ id: approverId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    const result = await service.decideRequest({
      changeRequestId: requestId,
      approverId,
      decision: "approved",
      reason: "Reviewed the variable metadata and approved the change.",
      requestId: "req-config-approval-123",
    });

    expect(result.state).toBe("completed");
    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.environment_config"))).toBe(
      true,
    );
    expect(fake.calls.some((call) => call.sql.includes("secret://"))).toBe(false);
    expect(
      fake.calls.filter((call) => call.sql.includes("INSERT INTO control_plane.audit_events")),
    ).toHaveLength(2);
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
  });

  it("rejects self-approval and rolls back without inserting an approval", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: baseInput.operation,
              target_reference: baseInput.targetReference,
              request_fingerprint: fingerprint,
              state: "awaiting-approval",
            },
          ],
        };
      }
      return { rows: [] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    await expect(
      service.decideRequest({
        changeRequestId: requestId,
        approverId: requesterId,
        decision: "approved",
        reason: "I approve my own request.",
      }),
    ).rejects.toThrow("decision failed");

    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.approvals"))).toBe(false);
    expect(fake.calls.at(-1).sql).toBe("ROLLBACK");
    expect(fake.wasReleased()).toBe(true);
  });

  it("cancels only the requester's cancellable request and audits the transition", async () => {
    const fake = fakePool((sql, values) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [
            {
              id: requestId,
              requester_id: requesterId,
              operation: baseInput.operation,
              target_reference: baseInput.targetReference,
              state: "awaiting-approval",
            },
          ],
        };
      }
      if (sql.startsWith("UPDATE control_plane.change_requests")) {
        return { rows: [{ state: "cancelled", updated_at: new Date("2026-12-04T02:00:00.000Z") }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T02:00:00.000Z") }] };
      }
      return { rows: [{ id: requesterId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    const result = await service.cancelRequest({
      changeRequestId: requestId,
      requesterId,
      reason: "The request is no longer needed.",
    });

    expect(result.state).toBe("cancelled");
    expect(fake.calls.some((call) => call.sql.includes("UPDATE control_plane.change_requests"))).toBe(true);
    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(fake.calls.at(-1).sql).toBe("COMMIT");
  });

  it("rolls back a request if its audit event cannot be persisted", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("INSERT INTO control_plane.change_requests")) {
        return { rows: [{ state: "awaiting-approval", created_at: new Date() }] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events"))
        throw new Error("sensitive database failure");
      return { rows: [{ id: requesterId }] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    await expect(service.createRequest(baseInput)).rejects.toThrow("creation failed");
    expect(fake.calls.at(-1).sql).toBe("ROLLBACK");
    expect(fake.wasReleased()).toBe(true);
  });

  it("requires a PostgreSQL pool", () => {
    expect(() => createPostgresChangeRequestService(null)).toThrow("connect()");
  });
});
