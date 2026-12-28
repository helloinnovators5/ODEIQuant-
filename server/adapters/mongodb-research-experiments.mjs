import { createHash } from "node:crypto";

const SHA256 = /^[a-f0-9]{64}$/;
const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

function requiredString(value, label, pattern = IDENTIFIER) {
  if (typeof value !== "string" || !pattern.test(value)) {
    throw new TypeError(
      `${label} must be ${pattern === SHA256 ? "a SHA-256 fingerprint" : "a valid bounded identifier"}.`,
    );
  }
  return value;
}

function canonicalize(value, depth = 0) {
  if (depth > 32) throw new RangeError("Experiment payload nesting exceeds 32 levels.");
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new TypeError("Experiment payload numbers must be finite.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw new TypeError("Experiment payload arrays must use the standard array prototype.");
    }
    const ownKeys = Reflect.ownKeys(value);
    if (ownKeys.some((key) => typeof key !== "string")) {
      throw new TypeError("Experiment payload arrays cannot contain symbol properties.");
    }
    if (
      ownKeys.some(
        (key) =>
          key !== "length" &&
          (!/^(0|[1-9][0-9]*)$/.test(key) || Number(key) >= value.length || String(Number(key)) !== key),
      )
    ) {
      throw new TypeError("Experiment payload arrays cannot contain extra properties.");
    }
    const entries = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, "value")) {
        throw new TypeError("Experiment payload arrays must be dense data arrays without accessors.");
      }
      entries.push(canonicalize(descriptor.value, depth + 1));
    }
    return `[${entries.join(",")}]`;
  }
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) {
    throw new TypeError("Experiment payload must contain only plain JSON values.");
  }
  const ownKeys = Reflect.ownKeys(value);
  if (ownKeys.some((key) => typeof key !== "string")) {
    throw new TypeError("Experiment payload cannot contain symbol keys.");
  }
  if (ownKeys.some((key) => ["__proto__", "prototype", "constructor"].includes(key))) {
    throw new TypeError("Experiment payload contains a forbidden object key.");
  }
  const keys = ownKeys.sort();
  const entries = keys.map((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError("Experiment payload objects must contain enumerable data properties only.");
    }
    return `${JSON.stringify(key)}:${canonicalize(descriptor.value, depth + 1)}`;
  });
  return `{${entries.join(",")}}`;
}

function digest(value) {
  return createHash("sha256").update(canonicalize(value)).digest("hex");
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

const EXPERIMENT_FIELDS = [
  "tenantId",
  "workspaceId",
  "experimentId",
  "strategyId",
  "strategyVersion",
  "datasetId",
  "datasetFingerprint",
  "codeFingerprint",
  "configurationFingerprint",
  "datasetFrozen",
  "seed",
  "sourceReferences",
  "metrics",
  "metadata",
];

function readStoredExperiment(input, scope) {
  const stored = readPlainDataRecord(
    input,
    [...EXPERIMENT_FIELDS, "recordDigest", "createdAt", "_id"],
    "Stored research experiment",
  );
  const { recordDigest, createdAt, _id, ...payload } = stored;
  const normalized = validateExperiment(payload);
  let createdAtMs;
  try {
    createdAtMs = Date.prototype.getTime.call(createdAt);
  } catch {
    throw new TypeError("Stored research experiment createdAt must be a valid Date.");
  }
  if (
    !Number.isFinite(createdAtMs) ||
    normalized.tenantId !== scope.tenantId ||
    normalized.workspaceId !== scope.workspaceId ||
    normalized.experimentId !== scope.experimentId ||
    typeof recordDigest !== "string" ||
    !SHA256.test(recordDigest) ||
    recordDigest !== normalized.recordDigest
  ) {
    throw new Error("Stored research experiment scope or digest is invalid.");
  }
  return Object.freeze({ ...normalized, createdAt: new Date(createdAtMs) });
}

function readDenseRows(value, label, maximum) {
  if (!Array.isArray(value) || value.length > maximum) {
    throw new Error(`${label} returned an invalid or oversized result set.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9]\\d*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError(`${label} must be a dense own-data array.`);
  }
  const rows = [];
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} cannot contain sparse entries.`);
    }
    rows.push(descriptor.value);
  }
  return rows;
}

function validateExperiment(input) {
  input = readPlainDataRecord(
    input,
    [
      "tenantId",
      "workspaceId",
      "experimentId",
      "strategyId",
      "strategyVersion",
      "datasetId",
      "datasetFingerprint",
      "codeFingerprint",
      "configurationFingerprint",
      "datasetFrozen",
      "seed",
      "sourceReferences",
      "metrics",
      "metadata",
    ],
    "Research experiment record",
  );
  const tenantId = requiredString(input.tenantId, "tenantId");
  const workspaceId = requiredString(input.workspaceId, "workspaceId");
  const experimentId = requiredString(input.experimentId, "experimentId");
  const strategyId = requiredString(input.strategyId, "strategyId");
  const strategyVersion = requiredString(input.strategyVersion, "strategyVersion");
  const datasetId = requiredString(input.datasetId, "datasetId");
  const datasetFingerprint = requiredString(input.datasetFingerprint, "datasetFingerprint", SHA256);
  const codeFingerprint = requiredString(input.codeFingerprint, "codeFingerprint", SHA256);
  const configurationFingerprint = requiredString(
    input.configurationFingerprint,
    "configurationFingerprint",
    SHA256,
  );
  if (input.datasetFrozen !== true) {
    throw new Error("Only experiments evaluated against a frozen dataset can be recorded.");
  }
  if (!Number.isSafeInteger(input.seed) || input.seed < 0 || input.seed > 2 ** 32 - 1) {
    throw new RangeError("Experiment seed must be an unsigned 32-bit integer.");
  }
  if (
    !Array.isArray(input.sourceReferences) ||
    input.sourceReferences.length < 1 ||
    input.sourceReferences.length > 100
  ) {
    throw new TypeError("One to 100 immutable source references are required.");
  }
  const sourceReferences = JSON.parse(canonicalize(input.sourceReferences));
  if (
    sourceReferences.some(
      (reference) =>
        typeof reference !== "string" ||
        reference.length < 1 ||
        reference.length > 2_048 ||
        /[\u0000-\u001f\u007f]/.test(reference),
    )
  ) {
    throw new TypeError("Source references must be bounded non-empty strings.");
  }
  if (!input.metrics || typeof input.metrics !== "object" || Array.isArray(input.metrics)) {
    throw new TypeError("Experiment metrics must be a structured object.");
  }
  const metricsJson = canonicalize(input.metrics);
  const metrics = JSON.parse(metricsJson);
  const metadataJson = canonicalize(input.metadata ?? {});
  const metadata = JSON.parse(metadataJson);
  const payload = {
    tenantId,
    workspaceId,
    experimentId,
    strategyId,
    strategyVersion,
    datasetId,
    datasetFingerprint,
    codeFingerprint,
    configurationFingerprint,
    datasetFrozen: true,
    seed: input.seed,
    sourceReferences,
    metrics,
    metadata,
  };
  return Object.freeze({ ...payload, recordDigest: digest(payload) });
}

/**
 * Immutable MongoDB experiment ledger for OQ-09/OQ-10/OQ-13.
 *
 * This adapter records reproducible experiment lineage only. It does not run
 * strategies, establish point-in-time correctness, or authorize promotion.
 * Call ensureIndexes before accepting writes.
 */
export function createMongoResearchExperimentStore({ collection, now = () => new Date() } = {}) {
  if (
    !collection ||
    typeof collection.createIndex !== "function" ||
    typeof collection.insertOne !== "function" ||
    typeof collection.findOne !== "function" ||
    typeof collection.find !== "function"
  ) {
    throw new TypeError("A MongoDB collection with createIndex, insertOne, findOne and find is required.");
  }
  if (typeof now !== "function") throw new TypeError("now must be a function.");

  async function ensureIndexes() {
    return collection.createIndex(
      { tenantId: 1, workspaceId: 1, experimentId: 1 },
      { unique: true, name: "uq_research_experiment_scope_id" },
    );
  }

  async function recordExperiment(input) {
    const record = validateExperiment(input);
    const createdAt = now();
    if (!(createdAt instanceof Date) || !Number.isFinite(createdAt.getTime())) {
      throw new TypeError("Experiment ledger clock must return a valid Date.");
    }
    const document = { ...record, createdAt };
    try {
      await collection.insertOne(document);
      return Object.freeze({ status: "created", experimentId: record.experimentId });
    } catch (error) {
      if (error?.code !== 11000) throw new Error("Research experiment persistence failed.");
      const existing = await collection.findOne({
        tenantId: record.tenantId,
        workspaceId: record.workspaceId,
        experimentId: record.experimentId,
      });
      if (!existing) throw new Error("Duplicate experiment winner could not be read.");
      const stored = readStoredExperiment(existing, {
        tenantId: record.tenantId,
        workspaceId: record.workspaceId,
        experimentId: record.experimentId,
      });
      return Object.freeze({
        status: stored.recordDigest === record.recordDigest ? "replay" : "conflict",
        experimentId: record.experimentId,
      });
    }
  }

  async function getExperiment({ tenantId, workspaceId, experimentId } = {}) {
    const scope = {
      tenantId: requiredString(tenantId, "tenantId"),
      workspaceId: requiredString(workspaceId, "workspaceId"),
      experimentId: requiredString(experimentId, "experimentId"),
    };
    const record = await collection.findOne(scope);
    return record ? readStoredExperiment(record, scope) : null;
  }

  async function listExperiments({ tenantId, workspaceId, limit = 50 } = {}) {
    const scope = {
      tenantId: requiredString(tenantId, "tenantId"),
      workspaceId: requiredString(workspaceId, "workspaceId"),
    };
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
      throw new RangeError("Experiment history limit must be between one and 100.");
    }
    const rows = await collection.find(scope).sort({ createdAt: -1, experimentId: 1 }).limit(limit).toArray();
    return Object.freeze(
      readDenseRows(rows, "Research experiment history", limit).map((row) =>
        readStoredExperiment(row, {
          tenantId: scope.tenantId,
          workspaceId: scope.workspaceId,
          experimentId: requiredString(row.experimentId, "stored experimentId"),
        }),
      ),
    );
  }

  return Object.freeze({ ensureIndexes, recordExperiment, getExperiment, listExperiments });
}
