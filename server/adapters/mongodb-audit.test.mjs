import { describe, expect, it, vi } from "vitest";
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

  it("rejects accessor-backed top-level event fields without invoking getters", async () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    const getter = vi.fn(() => "attacker-controlled");
    const unsafe = { ...event };
    Object.defineProperty(unsafe, "action", { enumerable: true, get: getter });
    await expect(writer.write(unsafe)).rejects.toThrow(/own data properties/);
    expect(getter).not.toHaveBeenCalled();
  });

  it("rejects inherited and unsupported top-level event fields", async () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    const inherited = Object.assign(Object.create({ outcome: "success" }), {
      actorId: event.actorId,
      action: event.action,
      targetReference: event.targetReference,
      metadata: {},
    });
    await expect(writer.write(inherited)).rejects.toThrow(/plain data object/);
    await expect(writer.write({ ...event, adminOverride: true })).rejects.toThrow(/own data properties/);
  });

  it("rejects nested metadata accessors and sparse/accessor-backed arrays without invoking getters", async () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    const getter = vi.fn(() => "must-not-run");
    const nested = {};
    Object.defineProperty(nested, "token", { enumerable: true, get: getter });
    await expect(writer.write({ ...event, metadata: { nested } })).rejects.toThrow(/own data properties/);
    expect(getter).not.toHaveBeenCalled();

    const sparse = [];
    sparse.length = 1;
    await expect(writer.write({ ...event, metadata: { values: sparse } })).rejects.toThrow(/dense/);

    const unsafeArray = [];
    Object.defineProperty(unsafeArray, "0", { enumerable: true, get: getter });
    unsafeArray.length = 1;
    await expect(writer.write({ ...event, metadata: { values: unsafeArray } })).rejects.toThrow(/dense/);
    expect(getter).not.toHaveBeenCalled();
  });

  it("preserves __proto__ metadata as an own data field without changing the sanitizer prototype", async () => {
    const store = collection();
    const writer = createMongoAuditWriter({ collection: store });
    const metadata = JSON.parse('{"__proto__":{"polluted":true}}');
    await writer.write({ ...event, metadata });
    const safe = store.inserted[0].document.metadata;
    expect(Object.getPrototypeOf(safe)).toBe(Object.prototype);
    expect(Object.hasOwn(safe, "__proto__")).toBe(true);
    expect(Object.getOwnPropertyDescriptor(safe, "__proto__").value).toEqual({ polluted: true });
  });

  it("bounds nested metadata containers before sanitization", async () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    const oversized = Object.fromEntries(Array.from({ length: 101 }, (_, index) => [`key${index}`, index]));
    await expect(writer.write({ ...event, metadata: oversized })).rejects.toThrow(/too many properties/);
  });

  it("does not expose mutation or deletion methods", () => {
    const writer = createMongoAuditWriter({ collection: collection() });
    expect(writer.update).toBeUndefined();
    expect(writer.delete).toBeUndefined();
  });
});
