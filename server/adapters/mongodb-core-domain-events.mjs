import { createHash } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDENTIFIER = /^[A-Za-z][A-Za-z0-9._-]{0,95}$/;

function canonicalize(value, depth = 0) {
  if (depth > 32) throw new RangeError("Domain event payload nesting exceeds 32 levels.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Domain event payload numbers must be finite.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new TypeError("Domain event payload arrays must use the standard array prototype.");
    }
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key !== "string")) {
      throw new TypeError("Domain event payload arrays cannot contain symbol properties.");
    }
    if (
      ownKeys.some(
        (key) =>
          key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length || String(Number(key)) !== key),
      )
    ) {
      throw new TypeError("Domain event payload arrays cannot contain extra properties.");
    }
    const entries = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Domain event payload arrays must be dense data arrays without accessors.");
      }
      entries.push(canonicalize(descriptor.value, depth + 1));
    }
    return `[${entries.join(",")}]`;
  }
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError("Domain event payload must contain only plain JSON values.");
  }
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.some((key) => typeof key !== "string")) {
    throw new TypeError("Domain event payload cannot contain symbol keys.");
  }
  if (ownKeys.some((key) => ["__proto__", "prototype", "constructor"].includes(key))) {
    throw new TypeError("Domain event payload contains a forbidden object key.");
  }
  const keys = ownKeys.sort();
  const entries = keys.map((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Domain event payload objects must contain enumerable data properties only.");
    }
    return `${JSON.stringify(key)}:${canonicalize(descriptor.value, depth + 1)}`;
  });
  return `{${entries.join(",")}}`;
}

function requiredUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function readPlainDataRecord(input, allowedKeys, label) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.getPrototypeOf(input) !== Object.prototype
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const keys = Reflect.ownKeys(input);
  if (keys.some((key) => typeof key !== "string")) {
    throw new TypeError(`${label} cannot contain symbol properties.`);
  }
  const output = {};
  for (const key of keys) {
    if (!allowedKeys.includes(key)) throw new TypeError(`${label} contains an unsupported property.`);
    const descriptor = Object.getOwnPropertyDescriptor(input, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain enumerable data properties only.`);
    }
    output[key] = descriptor.value;
  }
  return output;
}

function validateEvent(event) {
  event = readPlainDataRecord(
    event,
    [
      "eventId",
      "type",
      "version",
      "aggregateType",
      "aggregateId",
      "tenantId",
      "workspaceId",
      "actorId",
      "membershipId",
      "correlationId",
      "occurredAt",
      "payload",
    ],
    "Core domain event envelope",
  );
  const normalized = {
    eventId: requiredUuid(event.eventId, "eventId"),
    tenantId: requiredUuid(event.tenantId, "tenantId"),
    workspaceId: requiredUuid(event.workspaceId, "workspaceId"),
    actorId: requiredUuid(event.actorId, "actorId"),
    aggregateId: requiredUuid(event.aggregateId, "aggregateId"),
  };
  if (event.membershipId !== undefined)
    normalized.membershipId = requiredUuid(event.membershipId, "membershipId");
  if (typeof event.type !== "string" || !/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+){1,7}$/.test(event.type)) {
    throw new TypeError("Domain event type is invalid.");
  }
  if (typeof event.aggregateType !== "string" || !IDENTIFIER.test(event.aggregateType)) {
    throw new TypeError("Domain event aggregate type is invalid.");
  }
  if (!Number.isSafeInteger(event.version) || event.version < 1 || event.version > 1_000) {
    throw new RangeError("Domain event version is invalid.");
  }
  if (typeof event.correlationId !== "string" || !UUID.test(event.correlationId)) {
    throw new TypeError("Domain event correlationId must be a UUID.");
  }
  if (typeof event.occurredAt !== "string" || !Number.isFinite(Date.parse(event.occurredAt))) {
    throw new TypeError("Domain event occurredAt must be an ISO timestamp.");
  }
  if (!event.payload || typeof event.payload !== "object" || Array.isArray(event.payload)) {
    throw new TypeError("Domain event payload must be an object.");
  }
  const payload = JSON.parse(canonicalize(event.payload));
  return Object.freeze({
    ...normalized,
    type: event.type,
    version: event.version,
    aggregateType: event.aggregateType,
    correlationId: requiredUuid(event.correlationId, "correlationId"),
    occurredAt: new Date(event.occurredAt).toISOString(),
    payload,
  });
}

function eventDigest(event) {
  return createHash("sha256").update(canonicalize(event)).digest("hex");
}

function readStoredEventDocument(document, scope) {
  const stored = readPlainDataRecord(
    document,
    [
      "_id",
      "eventId",
      "type",
      "version",
      "aggregateType",
      "aggregateId",
      "tenantId",
      "workspaceId",
      "actorId",
      "membershipId",
      "correlationId",
      "occurredAt",
      "payload",
      "eventDigest",
      "schemaVersion",
      "storedAt",
    ],
    "Stored core domain event",
  );
  const envelopeInput = Object.fromEntries(
    [
      "eventId",
      "type",
      "version",
      "aggregateType",
      "aggregateId",
      "tenantId",
      "workspaceId",
      "actorId",
      "membershipId",
      "correlationId",
      "occurredAt",
      "payload",
    ]
      .filter((key) => Object.hasOwn(stored, key))
      .map((key) => [key, stored[key]]),
  );
  const envelope = validateEvent(envelopeInput);
  if (
    stored.schemaVersion !== 1 ||
    typeof stored.eventDigest !== "string" ||
    !/^[a-f0-9]{64}$/.test(stored.eventDigest) ||
    !(stored.storedAt instanceof Date) ||
    !Number.isFinite(stored.storedAt.getTime()) ||
    stored.eventId !== envelope.eventId ||
    stored.tenantId !== scope.tenantId ||
    stored.workspaceId !== scope.workspaceId ||
    (scope.eventId !== undefined && stored.eventId !== scope.eventId) ||
    (scope.aggregateType !== undefined && stored.aggregateType !== scope.aggregateType) ||
    (scope.aggregateId !== undefined && stored.aggregateId !== scope.aggregateId) ||
    eventDigest(envelope) !== stored.eventDigest
  ) {
    throw new Error("Stored core domain event scope, schema or digest is invalid.");
  }
  return Object.freeze({
    ...envelope,
    eventDigest: stored.eventDigest,
    schemaVersion: stored.schemaVersion,
    storedAt: new Date(stored.storedAt.getTime()),
  });
}

function readBoundedEventRows(rows, scope, limit) {
  if (!Array.isArray(rows) || rows.length > limit) {
    throw new TypeError("MongoDB domain event history result is invalid.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(rows);
  if (
    Reflect.ownKeys(descriptors).length !== rows.length + 1 ||
    Reflect.ownKeys(descriptors).some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= rows.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError("MongoDB domain event history result is sparse or accessor-backed.");
  }
  const normalized = [];
  for (let index = 0; index < rows.length; index += 1) {
    normalized.push(readStoredEventDocument(descriptors[String(index)].value, scope));
  }
  return Object.freeze(normalized);
}

/**
 * Append-only, tenant/workspace-scoped OQ-01 domain-event persistence.
 * Create indexes before accepting writes. The store intentionally exposes no
 * update/delete method; event corrections must be represented by new events.
 */
export function createMongoCoreDomainEventStore({ collection } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError("A MongoDB collection with createIndex, insertOne, findOne and find is required.");
  }

  async function ensureIndexes() {
    await Promise.all([
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, eventId: 1 },
        { unique: true, name: "uq_core_domain_event_scope_id" },
      ),
      collection.createIndex(
        { tenantId: 1, workspaceId: 1, aggregateType: 1, aggregateId: 1, occurredAt: 1, eventId: 1 },
        { name: "ix_core_domain_event_aggregate_history" },
      ),
    ]);
  }

  async function append(event) {
    const envelope = validateEvent(event);
    const digest = eventDigest(envelope);
    const document = { ...envelope, eventDigest: digest, schemaVersion: 1, storedAt: new Date() };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "created", eventId: envelope.eventId, eventDigest: digest });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Core domain event persistence failed.");
      const existing = await collection.findOne({
        tenantId: envelope.tenantId,
        workspaceId: envelope.workspaceId,
        eventId: envelope.eventId,
      });
      if (!existing) throw new Error("Duplicate domain event winner could not be read.");
      const stored = readStoredEventDocument(existing, {
        tenantId: envelope.tenantId,
        workspaceId: envelope.workspaceId,
        eventId: envelope.eventId,
      });
      return Object.freeze({
        status: stored.eventDigest === digest ? "replay" : "conflict",
        eventId: envelope.eventId,
        eventDigest: stored.eventDigest,
      });
    }
  }

  async function getEvent({ tenantId, workspaceId, eventId } = {}) {
    const scope = {
      tenantId: requiredUuid(tenantId, "tenantId"),
      workspaceId: requiredUuid(workspaceId, "workspaceId"),
      eventId: requiredUuid(eventId, "eventId"),
    };
    const event = await collection.findOne(scope);
    return event ? readStoredEventDocument(event, scope) : null;
  }

  async function listAggregateEvents({
    tenantId,
    workspaceId,
    aggregateType,
    aggregateId,
    limit = 100,
  } = {}) {
    const scope = {
      tenantId: requiredUuid(tenantId, "tenantId"),
      workspaceId: requiredUuid(workspaceId, "workspaceId"),
      aggregateType,
      aggregateId: requiredUuid(aggregateId, "aggregateId"),
    };
    if (typeof aggregateType !== "string" || !IDENTIFIER.test(aggregateType)) {
      throw new TypeError("aggregateType is invalid.");
    }
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 500) {
      throw new RangeError("Domain event history limit must be between one and 500.");
    }
    const rows = await collection.find(scope).sort({ occurredAt: 1, eventId: 1 }).limit(limit).toArray();
    return readBoundedEventRows(rows, scope, limit);
  }

  return Object.freeze({ ensureIndexes, append, getEvent, listAggregateEvents });
}
