import { describe, expect, it } from "vitest";
import { createPostgresAuditWriter, insertPostgresAuditEvent } from "./postgres-audit.mjs";

const validEvent = {
  actorId: "00000000-0000-4000-8000-000000000051",
  action: "admin.configuration.sync_requested",
  targetReference: "vercel:project:development",
  outcome: "accepted",
  requestId: "req-123456",
  metadata: { environment: "development", variableCount: 2 },
};

describe("PostgreSQL append-only audit writer", () => {
  it("persists allowlisted metadata with sensitive keys redacted", async () => {
    let captured;
    let released = false;
    const writer = createPostgresAuditWriter({
      connect: async () => ({
        query: async (sql, values) => {
          captured = { sql, values };
          return {
            rows: [
              {
                id: values[0],
                occurred_at: new Date("2026-12-04T00:00:00.000Z"),
              },
            ],
          };
        },
        release() {
          released = true;
        },
      }),
    });

    const result = await writer.write({
      ...validEvent,
      metadata: {
        environment: "preview",
        accessToken: "top-secret-token",
        nested: { password: "do-not-store", count: 4 },
        array: [{ api_key: "never-store" }],
      },
    });

    expect(captured.sql).toContain("INSERT INTO control_plane.audit_events");
    expect(captured.sql).toContain("RETURNING id, occurred_at");
    expect(captured.values[1]).toBe(validEvent.actorId);
    expect(captured.values[2]).toBe(validEvent.action);
    expect(captured.values[5]).toBe(validEvent.requestId);
    const stored = JSON.parse(captured.values[6]);
    expect(stored.environment).toBe("preview");
    expect(stored.accessToken).toBe("[REDACTED]");
    expect(stored.nested.password).toBe("[REDACTED]");
    expect(stored.nested.count).toBe(4);
    expect(stored.array[0].api_key).toBe("[REDACTED]");
    expect(JSON.stringify(stored)).not.toContain("top-secret-token");
    expect(JSON.stringify(stored)).not.toContain("do-not-store");
    expect(result.auditEventId).toBe(captured.values[0]);
    expect(result.occurredAt).toBe("2026-12-04T00:00:00.000Z");
    expect(released).toBe(true);
  });

  it("inserts through a caller-owned transaction without releasing its client", async () => {
    let captured;
    let released = false;
    const client = {
      query: async (sql, values) => {
        captured = { sql, values };
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T00:00:00.000Z") }] };
      },
      release() {
        released = true;
      },
    };

    const result = await insertPostgresAuditEvent(client, validEvent);
    expect(captured.sql).toContain("INSERT INTO control_plane.audit_events");
    expect(captured.values[2]).toBe(validEvent.action);
    expect(result.auditEventId).toBe(captured.values[0]);
    expect(released).toBe(false);
  });

  it("rejects malformed event fields before opening a database connection", async () => {
    let connections = 0;
    const writer = createPostgresAuditWriter({
      connect: async () => {
        connections += 1;
        return { query: async () => ({ rows: [] }), release() {} };
      },
    });

    await expect(writer.write({ ...validEvent, actorId: "not-a-uuid" })).rejects.toThrow("UUID");
    await expect(writer.write({ ...validEvent, action: "INVALID ACTION" })).rejects.toThrow("action");
    await expect(writer.write({ ...validEvent, outcome: "unknown" })).rejects.toThrow("outcome");
    await expect(writer.write({ ...validEvent, requestId: "bad request id" })).rejects.toThrow("request ID");
    expect(connections).toBe(0);
  });

  it("bounds metadata size and handles circular or unsupported values safely", async () => {
    let stored;
    const writer = createPostgresAuditWriter({
      connect: async () => ({
        query: async (_sql, values) => {
          stored = JSON.parse(values[6]);
          return { rows: [{ id: values[0], occurred_at: new Date() }] };
        },
        release() {},
      }),
    });

    const circular = {};
    circular.self = circular;
    await writer.write({
      ...validEvent,
      metadata: { circular, date: new Date(), detail: "x".repeat(9_000) },
    });
    expect(stored.circular.self).toBe("[CIRCULAR]");
    expect(stored.date).toBe("[UNSUPPORTED]");
    expect(stored.detail).toHaveLength(500);

    const oversizedMetadata = Object.fromEntries(
      Array.from({ length: 25 }, (_, index) => [`field-${index}`, "x".repeat(500)]),
    );
    await expect(
      writer.write({
        ...validEvent,
        metadata: oversizedMetadata,
      }),
    ).rejects.toThrow("size");
  });

  it("sanitizes database errors and releases the client", async () => {
    let released = false;
    const writer = createPostgresAuditWriter({
      connect: async () => ({
        query: async () => {
          throw new Error("sensitive SQL or credential details");
        },
        release() {
          released = true;
        },
      }),
    });
    await expect(writer.write(validEvent)).rejects.toThrow("Audit event persistence failed.");
    expect(released).toBe(true);
  });

  it("requires a pool-like connection interface", () => {
    expect(() => createPostgresAuditWriter(null)).toThrow("connect()");
  });
});
