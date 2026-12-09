import { describe, expect, it } from "vitest";
import { createMongoAuditWriter } from "./mongodb-audit.mjs";

function collection() {
  const inserted = [];
  const indexes = [];
  return {
    inserted,
    indexes,
    async createIndex(keys, options) {
      indexes.push({ keys, options });
      return options.name;
    },
    async insertOne(document, options) {
      inserted.push({ document, options });
      return { acknowledged: true, insertedId: document._id };
    },
  };
}
const event = {
  actorId: "11111111-1111-4111-8111-111111111111",
  action: "configuration.secret.updated",
  targetReference: "workspace/configuration",
  outcome: "success",
  requestId: "req-123",
  metadata: { key: "PUBLIC_FLAG", password: "must-not-persist", nested: { token: "redact-me" } },
};

describe("MongoDB append-only audit adapter", () => {
  it("creates query indexes and persists sanitized audit events", async () => {
    const store = collection();
    const writer = createMongoAuditWriter({ collection: store });
    await writer.ensureIndexes();
    const result = await writer.write(event);
    expect(store.indexes).toHaveLength(1);
    expect(result.auditEventId).toBeTruthy();
    expect(store.inserted[0].document.metadata).toEqual({
      key: "PUBLIC_FLAG",
      password: "[REDACTED]",
      nested: { token: "[REDACTED]" },
    });
    expect(store.inserted[0].document).not.toHaveProperty("secret");
  });
  it("uses the caller-owned transaction session for atomic audit writes", async () => {
    const store = collection();
    const writer = createMongoAuditWriter({ collection: store });
    const session = { transaction: true };
    await writer.appendInTransaction({ event, session });
    expect(store.inserted[0].options).toEqual({ session });
  });
  it("rejects missing transaction sessions and malformed audit events", async () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    await expect(writer.appendInTransaction({ event })).rejects.toThrow(/session/);
    await expect(writer.write({ ...event, outcome: "unknown" })).rejects.toThrow(/outcome/);
    await expect(writer.write({ ...event, actorId: "not-a-uuid" })).rejects.toThrow(/actor/);
  });
  it("does not expose mutation or deletion methods", () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    expect(writer.update).toBeUndefined();
    expect(writer.delete).toBeUndefined();
  });
});
