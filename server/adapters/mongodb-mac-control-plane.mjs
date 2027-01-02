import { createHash, randomUUID } from "node:crypto";

const PROVIDERS = new Set(["vercel", "namecheap", "bluehost", "hostinger"]);
const ENVIRONMENTS = new Set(["development", "preview", "staging", "production"]);
const NAME = /^[A-Z][A-Z0-9_]{1,127}$/;
const REF = /^(secret|kms|vault):\/\/[A-Za-z0-9][A-Za-z0-9._:/-]{0,449}$/;

function record(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (
      typeof key !== "string" ||
      !descriptor ||
      !descriptor.enumerable ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError(`${label} cannot contain symbols or accessors.`);
    }
  }
  return value;
}

function arrayValues(value, label, maximum = 200) {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) {
    throw new TypeError(`${label} must be a bounded plain array.`);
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

function required(value, label, max = 160) {
  if (typeof value !== "string" || value.length < 1 || value.length > max || value.trim() !== value) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value;
}

function assertMetadataOnly(value, depth = 0) {
  if (depth > 8) throw new RangeError("MAC job metadata nesting is too deep.");
  if (value === null || ["string", "boolean", "number"].includes(typeof value)) {
    if (typeof value === "number" && !Number.isFinite(value))
      throw new TypeError("MAC job metadata contains a non-finite number.");
    return;
  }
  if (Array.isArray(value)) {
    for (const item of arrayValues(value, "MAC job metadata array")) {
      assertMetadataOnly(item, depth + 1);
    }
    return;
  }
  record(value, "MAC job metadata");
  for (const [key, nested] of Object.entries(value)) {
    if (
      /(pass(word)?|secret|token|credential|authorization|private.?key|api.?key|cookie|connection.?string|dsn)/i.test(
        key,
      )
    ) {
      throw new TypeError("MAC job payload cannot contain secret material; use an opaque secret reference.");
    }
    assertMetadataOnly(nested, depth + 1);
  }
}

function resultDocument(result) {
  if (result && typeof result === "object" && Object.hasOwn(result, "value")) return result.value;
  return result ?? null;
}

function safeErrorCode(value) {
  return typeof value === "string" && /^[A-Z0-9_]{1,64}$/.test(value) ? value : "WORKER_FAILURE";
}

/**
 * MongoDB-backed MAC persistence primitives.
 *
 * Secret values are deliberately outside this adapter: only opaque secret
 * references are stored. Provider credentials and API calls belong in
 * server-side secret resolvers and capability-specific adapters.
 */
export function createMongoMacControlPlane({
  client,
  variables,
  providerBindings,
  jobs,
  deployments,
  auditWriter,
  leaseMs = 120_000,
  clock = () => Date.now(),
} = {}) {
  for (const [collection, name] of [
    [variables, "variables"],
    [providerBindings, "providerBindings"],
    [jobs, "jobs"],
    [deployments, "deployments"],
  ]) {
    if (!collection || typeof collection.createIndex !== "function") {
      throw new TypeError(`MongoDB ${name} collection is required.`);
    }
  }
  if (!client || typeof client.startSession !== "function") {
    throw new TypeError("A MongoDB client supporting transactions is required.");
  }
  if (!Number.isSafeInteger(leaseMs) || leaseMs < 10_000 || leaseMs > 600_000) {
    throw new RangeError("MAC job lease must be between 10 seconds and 10 minutes.");
  }
  if (auditWriter !== undefined && typeof auditWriter.appendInTransaction !== "function") {
    throw new TypeError("auditWriter must implement appendInTransaction().");
  }

  async function audit(event, session) {
    if (auditWriter) await auditWriter.appendInTransaction({ event, session });
  }

  async function ensureIndexes() {
    await Promise.all([
      variables.createIndex(
        { projectId: 1, provider: 1, environment: 1, variableName: 1 },
        { unique: true, name: "uq_mac_variable_scope_name" },
      ),
      providerBindings.createIndex(
        { provider: 1, accountReference: 1, targetReference: 1 },
        { unique: true, name: "uq_mac_provider_binding" },
      ),
      jobs.createIndex({ idempotencyKey: 1 }, { unique: true, name: "uq_mac_job_idempotency" }),
      jobs.createIndex({ state: 1, availableAt: 1, createdAt: 1 }, { name: "ix_mac_job_queue" }),
      jobs.createIndex({ state: 1, leaseExpiresAt: 1 }, { name: "ix_mac_job_lease" }),
      deployments.createIndex(
        { provider: 1, targetReference: 1, createdAt: -1 },
        { name: "ix_mac_deployment_history" },
      ),
    ]);
  }

  async function putVariableMetadata(input, { actorId } = {}) {
    record(input, "MAC variable metadata");
    const provider = required(input.provider, "provider");
    const projectId = required(input.projectId, "projectId");
    const environment = required(input.environment, "environment");
    const variableName = required(input.variableName, "variableName", 128);
    const secretReference = required(input.secretReference, "secretReference", 500);
    const classification = required(input.classification, "classification", 32);
    if (
      !PROVIDERS.has(provider) ||
      !ENVIRONMENTS.has(environment) ||
      !NAME.test(variableName) ||
      !REF.test(secretReference) ||
      !["public", "internal", "confidential", "secret"].includes(classification)
    ) {
      throw new TypeError("MAC variable metadata is invalid.");
    }
    if (["confidential", "secret"].includes(classification) && variableName.startsWith("VITE_")) {
      throw new Error("Confidential and secret variables cannot be exposed through Vite client prefixes.");
    }
    const now = new Date(clock());
    const document = {
      projectId,
      provider,
      environment,
      variableName,
      classification,
      secretReference,
      version: Number.isSafeInteger(input.version) && input.version > 0 ? input.version : 1,
      updatedAt: now,
      schemaVersion: 1,
    };
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        await variables.updateOne(
          { projectId, provider, environment, variableName },
          { $set: document, $setOnInsert: { createdAt: now } },
          { upsert: true, session },
        );
        await audit(
          {
            actorId: actorId ?? null,
            action: "mac.variable.metadata.upsert",
            targetReference: [provider, projectId, environment, variableName].join("/"),
            outcome: "success",
            metadata: { classification, version: document.version, secretReferenceStored: true },
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return Object.freeze({ ...document });
  }

  async function listVariableMetadata(scope = {}) {
    record(scope, "MAC variable scope");
    const filter = {};
    for (const key of ["projectId", "provider", "environment"]) {
      if (scope[key] !== undefined) filter[key] = required(scope[key], key);
    }
    const rows = await variables
      .find(filter, {
        projection: {
          _id: 0,
          projectId: 1,
          provider: 1,
          environment: 1,
          variableName: 1,
          classification: 1,
          secretReference: 1,
          version: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      })
      .sort({ provider: 1, projectId: 1, environment: 1, variableName: 1 })
      .toArray();
    return Object.freeze(rows.map((row) => Object.freeze(row)));
  }

  async function bindProvider(input, { actorId } = {}) {
    record(input, "MAC provider binding");
    const provider = required(input.provider, "provider");
    const accountReference = required(input.accountReference, "accountReference");
    const targetReference = required(input.targetReference, "targetReference");
    const credentialReference = required(input.credentialReference, "credentialReference", 500);
    if (!PROVIDERS.has(provider) || !REF.test(credentialReference)) {
      throw new TypeError("Provider binding must use a supported provider and opaque credential reference.");
    }
    const capabilities =
      input.capabilities === undefined
        ? []
        : arrayValues(input.capabilities, "MAC provider capabilities", 100);
    if (capabilities.some((item) => typeof item !== "string" || !/^[a-z][a-z0-9._:-]{1,63}$/.test(item))) {
      throw new TypeError("MAC provider capabilities contain an invalid entry.");
    }
    if (new Set(capabilities).size !== capabilities.length) {
      throw new TypeError("MAC provider capabilities cannot contain duplicates.");
    }
    const now = new Date(clock());
    const document = {
      provider,
      accountReference,
      targetReference,
      credentialReference,
      capabilities,
      updatedAt: now,
      schemaVersion: 1,
    };
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        await providerBindings.updateOne(
          { provider, accountReference, targetReference },
          { $set: document, $setOnInsert: { createdAt: now } },
          { upsert: true, session },
        );
        await audit(
          {
            actorId: actorId ?? null,
            action: "mac.provider.binding.upsert",
            targetReference: [provider, accountReference, targetReference].join("/"),
            outcome: "success",
            metadata: { capabilities: document.capabilities },
          },
          session,
        );
      });
    } finally {
      await session.endSession();
    }
    return Object.freeze({ ...document });
  }

  async function enqueueJob(input) {
    record(input, "MAC job");
    const provider = required(input.provider, "job provider");
    const operation = required(input.operation, "job operation", 128);
    const targetReference = required(input.targetReference, "job target", 500);
    const idempotencyKey = required(input.idempotencyKey, "job idempotency key", 200);
    if (!PROVIDERS.has(provider) || !/^[a-z][a-z0-9._:-]{1,127}$/.test(operation)) {
      throw new TypeError("MAC job provider or operation is unsupported.");
    }
    const now = new Date(clock());
    const payload = record(input.payload ?? {}, "MAC job payload");
    assertMetadataOnly(payload);
    const payloadJson = JSON.stringify(payload);
    if (Buffer.byteLength(payloadJson, "utf8") > 32_768)
      throw new RangeError("MAC job payload is too large.");
    const job = {
      id: randomUUID(),
      idempotencyKey,
      provider,
      operation,
      targetReference,
      payload,
      payloadDigest: createHash("sha256").update(payloadJson).digest("hex"),
      state: "queued",
      attemptCount: 0,
      availableAt: now,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
    };
    try {
      await jobs.insertOne(job);
      return Object.freeze({ ...job, replay: false });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      const existing = await jobs.findOne({ idempotencyKey });
      if (
        !existing ||
        existing.payloadDigest !== job.payloadDigest ||
        existing.provider !== provider ||
        existing.operation !== operation ||
        existing.targetReference !== targetReference
      ) {
        throw new Error("MAC job idempotency key conflicts with a different operation.");
      }
      return Object.freeze({ ...existing, replay: true });
    }
  }

  async function claimNextJob({ workerId, providers = [], nowMs = clock() } = {}) {
    required(workerId, "workerId", 128);
    providers = arrayValues(providers, "worker providers", PROVIDERS.size);
    if (
      providers.length < 1 ||
      providers.some((provider) => !PROVIDERS.has(provider)) ||
      new Set(providers).size !== providers.length
    ) {
      throw new TypeError("Worker must declare unique supported providers.");
    }
    if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new TypeError("Worker timestamp is invalid.");
    const now = new Date(nowMs);
    const claimUntil = new Date(nowMs + leaseMs);
    const leaseToken = randomUUID();
    const claimed = resultDocument(
      await jobs.findOneAndUpdate(
        {
          provider: { $in: providers },
          availableAt: { $lte: now },
          $or: [{ state: "queued" }, { state: "running", leaseExpiresAt: { $lte: now } }],
        },
        {
          $set: {
            state: "running",
            workerId,
            leaseToken,
            leaseExpiresAt: claimUntil,
            updatedAt: now,
          },
          $inc: { attemptCount: 1 },
        },
        { sort: { availableAt: 1, createdAt: 1 }, returnDocument: "after" },
      ),
    );
    return claimed ? Object.freeze(claimed) : null;
  }

  async function renewJobLease({ jobId, workerId, leaseToken, nowMs = clock() } = {}) {
    required(jobId, "jobId", 64);
    required(workerId, "workerId", 128);
    required(leaseToken, "leaseToken", 64);
    if (!Number.isSafeInteger(nowMs) || nowMs < 0) {
      throw new TypeError("MAC job lease timestamp is invalid.");
    }
    const now = new Date(nowMs);
    const updated = await jobs.updateOne(
      { id: jobId, state: "running", workerId, leaseToken, leaseExpiresAt: { $gt: now } },
      { $set: { leaseExpiresAt: new Date(nowMs + leaseMs), updatedAt: now } },
    );
    return Object.freeze({ status: updated?.matchedCount === 1 ? "renewed" : "lease_lost" });
  }

  async function finishJob({ jobId, workerId, leaseToken, success, errorCode } = {}) {
    required(jobId, "jobId", 64);
    required(workerId, "workerId", 128);
    required(leaseToken, "leaseToken", 64);
    if (typeof success !== "boolean") throw new TypeError("success must be boolean.");
    const now = new Date(clock());
    const state = success ? "succeeded" : "failed";
    const update = await jobs.updateOne(
      { id: jobId, state: "running", workerId, leaseToken, leaseExpiresAt: { $gt: now } },
      {
        $set: {
          state,
          updatedAt: now,
          completedAt: now,
          ...(success ? {} : { errorCode: safeErrorCode(errorCode) }),
        },
        $unset: { workerId: "", leaseToken: "", leaseExpiresAt: "" },
      },
    );
    if (update?.matchedCount !== 1)
      throw new Error("MAC job lease is missing, expired or owned by another worker.");
    return Object.freeze({ jobId, state, completedAt: now });
  }

  async function recordDeployment(input) {
    record(input, "MAC deployment record");
    const provider = required(input.provider, "deployment provider");
    const targetReference = required(input.targetReference, "deployment target", 500);
    const deploymentReference = required(input.deploymentReference, "deployment reference", 500);
    const environment = required(input.environment, "deployment environment");
    const status = required(input.status, "deployment status", 32);
    if (
      !PROVIDERS.has(provider) ||
      !ENVIRONMENTS.has(environment) ||
      !["queued", "building", "ready", "failed", "rolled_back"].includes(status)
    ) {
      throw new TypeError("MAC deployment record contains unsupported values.");
    }
    const document = {
      id: randomUUID(),
      provider,
      targetReference,
      deploymentReference,
      environment,
      status,
      commitReference: typeof input.commitReference === "string" ? input.commitReference.slice(0, 200) : null,
      createdAt: new Date(clock()),
      schemaVersion: 1,
    };
    await deployments.insertOne(document);
    return Object.freeze(document);
  }

  async function listDeployments({ provider, targetReference, limit = 50 } = {}) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
      throw new RangeError("Deployment history limit must be between 1 and 200.");
    }
    const filter = {};
    if (provider !== undefined) {
      if (!PROVIDERS.has(provider)) throw new TypeError("Deployment provider is unsupported.");
      filter.provider = provider;
    }
    if (targetReference !== undefined)
      filter.targetReference = required(targetReference, "targetReference", 500);
    const rows = await deployments
      .find(filter, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(limit)
      .toArray();
    return Object.freeze(rows.map((row) => Object.freeze(row)));
  }

  return Object.freeze({
    ensureIndexes,
    putVariableMetadata,
    listVariableMetadata,
    bindProvider,
    enqueueJob,
    claimNextJob,
    renewJobLease,
    finishJob,
    recordDeployment,
    listDeployments,
  });
}
