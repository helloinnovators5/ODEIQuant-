import { describe, expect, it } from "vitest";
import { createPostgresChangeRequestService } from "./postgres-change-requests.mjs";

const requesterId = "00000000-0000-4000-8000-000000000071";
const approverId = "00000000-0000-4000-8000-000000000072";
const requestId = "00000000-0000-4000-8000-000000000073";
const fingerprint = "a".repeat(64);
const baseInput = {
  requesterId,
  idempotencyKey: "idempotency-change-0001",
  operation: "environment_variable.set",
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
    release() { released = true; },
  };
  return {
    pool: { connect: async () => client },
    calls,
    wasReleased: () => released,
  };
}

describe("PostgreSQL change request service", () => {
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
          rows: [{
            id: requestId,
            request_fingerprint: storedFingerprint,
            state: "awaiting-approval",
            created_at: new Date("2026-12-04T00:00:00.000Z"),
          }],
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

    await expect(service.createRequest({
      ...baseInput,
      payload: { environment: "production", variableName: "API_ENDPOINT" },
    })).rejects.toThrow("creation failed");
  });

  it("requires a safe idempotency key before database access", async () => {
    let connections = 0;
    const service = createPostgresChangeRequestService({
      connect: async () => { connections += 1; return { query: async () => ({ rows: [] }), release() {} }; },
    });
    await expect(service.createRequest({ ...baseInput, idempotencyKey: "short" }))
      .rejects.toThrow("idempotency key");
    await expect(service.createRequest({ ...baseInput, idempotencyKey: "contains spaces and punctuation" }))
      .rejects.toThrow("idempotency key");
    expect(connections).toBe(0);
  });

  it("rejects secret values, raw payloads and invalid request data before database access", async () => {
    let connections = 0;
    const service = createPostgresChangeRequestService({
      connect: async () => { connections += 1; return { query: async () => ({ rows: [] }), release() {} }; },
    });

    await expect(service.createRequest({
      ...baseInput,
      payload: { environment: "preview", value: "plaintext-secret" },
    })).rejects.toThrow("forbidden field");
    await expect(service.createRequest({
      ...baseInput,
      payload: { secretReference: "plaintext-secret" },
    })).rejects.toThrow("secret-manager reference");
    await expect(service.createRequest({
      ...baseInput,
      payload: { password: "plaintext-secret" },
    })).rejects.toThrow("forbidden field");
    expect(connections).toBe(0);
  });

  it("approves or rejects only through an independent active administrator and records the decision atomically", async () => {
    const fake = fakePool((sql, values) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [{
            id: requestId,
            requester_id: requesterId,
            operation: baseInput.operation,
            target_reference: baseInput.targetReference,
            request_fingerprint: fingerprint,
            state: "awaiting-approval",
          }],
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

  it("rejects self-approval and rolls back without inserting an approval", async () => {
    const fake = fakePool((sql) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [{
            id: requestId,
            requester_id: requesterId,
            operation: baseInput.operation,
            target_reference: baseInput.targetReference,
            request_fingerprint: fingerprint,
            state: "awaiting-approval",
          }],
        };
      }
      return { rows: [] };
    });
    const service = createPostgresChangeRequestService(fake.pool);
    await expect(service.decideRequest({
      changeRequestId: requestId,
      approverId: requesterId,
      decision: "approved",
      reason: "I approve my own request.",
    })).rejects.toThrow("decision failed");

    expect(fake.calls.some((call) => call.sql.includes("INSERT INTO control_plane.approvals"))).toBe(false);
    expect(fake.calls.at(-1).sql).toBe("ROLLBACK");
    expect(fake.wasReleased()).toBe(true);
  });

  it("cancels only the requester's cancellable request and audits the transition", async () => {
    const fake = fakePool((sql, values) => {
      if (sql.includes("FROM control_plane.change_requests") && sql.includes("FOR UPDATE")) {
        return {
          rows: [{
            id: requestId,
            requester_id: requesterId,
            operation: baseInput.operation,
            target_reference: baseInput.targetReference,
            state: "awaiting-approval",
          }],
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
      if (sql.includes("INSERT INTO control_plane.audit_events")) throw new Error("sensitive database failure");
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
