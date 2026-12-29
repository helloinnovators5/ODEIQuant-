import { randomUUID } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTION = /^[a-z][a-z0-9._:-]{1,127}$/;
const OUTCOMES = new Set(["success", "denied", "failure", "accepted"]);
const SENSITIVE_KEY =
  /(pass(word)?|secret|token|authorization|credential|private.?key|api.?key|cookie|session|dsn|connection.?string)/i;
const MAX_METADATA_BYTES = 8_192;
const MAX_CONTAINER_ENTRIES = 100;

function ownDataProperties(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data object.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (keys.length > MAX_CONTAINER_ENTRIES) {
    throw new RangeError(`${label} contains too many properties.`);
  }
  const result = Object.create(null);
  for (const key of keys) {
    const descriptor = descriptors[key];
    if (
      typeof key !== "string" ||
      !descriptor.enumerable ||
      !Object.hasOwn(descriptor, "value") ||
      (allowedKeys && !allowedKeys.has(key))
    ) {
      throw new TypeError(`${label} must contain supported enumerable own data properties only.`);
    }
    result[key] = descriptor.value;
  }
  return result;
}

function ownArrayValues(value, label) {
  if (!Array.isArray(value) || value.length > MAX_CONTAINER_ENTRIES) {
    throw new TypeError(`${label} must be a bounded array.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    !Object.hasOwn(descriptors, "length") ||
    descriptors.length.enumerable ||
    !Object.hasOwn(descriptors.length, "value") ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !descriptors[key].enumerable ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be dense and contain own data entries only.`);
  }
  return Array.from({ length: value.length }, (_, index) => descriptors[String(index)].value);
}

function sanitizeValue(value, depth, seen) {
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") return value.slice(0, 500);
  if (typeof value === "number") return Number.isFinite(value) ? value : "[NON_FINITE]";
  if (typeof value !== "object") return "[UNSUPPORTED]";
  if (depth >= 4) return "[TRUNCATED]";
  if (seen.has(value)) return "[CIRCULAR]";

  if (Array.isArray(value)) {
    const values = ownArrayValues(value, "Audit metadata array");
    seen.add(value);
    const result = values.slice(0, 25).map((item) => sanitizeValue(item, depth + 1, seen));
    seen.delete(value);
    return result;
  }

  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) return "[UNSUPPORTED]";

  const properties = ownDataProperties(value, "Audit metadata object");
  seen.add(value);
  const result = {};
  for (const [key, nested] of Object.entries(properties).slice(0, 25)) {
    if (!/^[a-zA-Z0-9_.:-]{1,80}$/.test(key)) continue;
    Object.defineProperty(result, key, {
      value: SENSITIVE_KEY.test(key) ? "[REDACTED]" : sanitizeValue(nested, depth + 1, seen),
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  seen.delete(value);
  return result;
}

function validateEvent(event) {
  const input = ownDataProperties(
    event,
    "Audit event",
    new Set(["actorId", "action", "targetReference", "outcome", "requestId", "metadata"]),
  );
  const { actorId = null, action, targetReference, outcome, requestId = null, metadata = {} } = input;
  if (actorId !== null && (typeof actorId !== "string" || !UUID.test(actorId))) {
    throw new TypeError("Audit actor ID must be a UUID or null.");
  }
  if (typeof action !== "string" || !ACTION.test(action)) throw new TypeError("Audit action is invalid.");
  if (
    typeof targetReference !== "string" ||
    targetReference.length < 1 ||
    targetReference.length > 500 ||
    /[\u0000-\u001f]/.test(targetReference)
  ) {
    throw new TypeError("Audit target reference is invalid.");
  }
  if (!OUTCOMES.has(outcome)) throw new TypeError("Audit outcome is invalid.");
  if (
    requestId !== null &&
    (typeof requestId !== "string" ||
      requestId.length < 1 ||
      requestId.length > 128 ||
      !/^[a-zA-Z0-9._:-]+$/.test(requestId))
  ) {
    throw new TypeError("Audit request ID is invalid.");
  }
  if (
    !metadata ||
    typeof metadata !== "object" ||
    Array.isArray(metadata) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(metadata))
  ) {
    throw new TypeError("Audit metadata must be a plain object.");
  }
  const safeMetadata = sanitizeValue(metadata, 0, new WeakSet());
  if (Buffer.byteLength(JSON.stringify(safeMetadata), "utf8") > MAX_METADATA_BYTES) {
    throw new RangeError("Audit metadata exceeds the permitted size.");
  }
  return { actorId, action, targetReference, outcome, requestId, metadata: safeMetadata };
}

function buildDocument(event) {
  const input = validateEvent(event);
  return Object.freeze({
    _id: randomUUID(),
    actorId: input.actorId,
    action: input.action,
    targetReference: input.targetReference,
    outcome: input.outcome,
    requestId: input.requestId,
    metadata: input.metadata,
    occurredAt: new Date(),
    schemaVersion: 1,
  });
}

/**
 * Append-only MongoDB audit adapter. It deliberately exposes insert operations
 * only; it does not expose update/delete methods. For atomicity with a business
 * mutation, pass the caller's MongoDB transaction session to appendInTransaction.
 * Database credentials must separately deny update/delete on the audit collection.
 */
export function createMongoAuditWriter({ collection } = {}) {
  if (
    !collection ||
    typeof collection.insertOne !== "function" ||
    typeof collection.createIndex !== "function"
  ) {
    throw new TypeError("A MongoDB audit collection implementing insertOne() and createIndex() is required.");
  }

  async function ensureIndexes() {
    // MongoDB creates the unique _id index automatically.
    return collection.createIndex({ actorId: 1, occurredAt: -1 }, { name: "ix_audit_actor_time" });
  }

  async function append(document, session) {
    try {
      const options = session ? { session } : {};
      const result = await collection.insertOne(document, options);
      if (result?.acknowledged !== true || !result.insertedId) {
        throw new Error("MongoDB did not acknowledge the audit event.");
      }
      return Object.freeze({
        auditEventId: String(result.insertedId),
        occurredAt: document.occurredAt.toISOString(),
      });
    } catch {
      throw new Error("Audit event persistence failed.");
    }
  }

  return Object.freeze({
    ensureIndexes,
    async write(event) {
      return append(buildDocument(event));
    },
    async appendInTransaction({ event, session } = {}) {
      if (!session || typeof session !== "object") {
        throw new TypeError("A caller-owned MongoDB transaction session is required.");
      }
      return append(buildDocument(event), session);
    },
  });
}
