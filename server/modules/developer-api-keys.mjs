import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const ENVIRONMENTS = new Set(["sandbox", "production"]);
const KEY_PREFIX = "odq";
const MAX_SCOPES = 64;

function readOwnDataRecord(value, label, allowedKeys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
  }
  return Object.fromEntries(Object.entries(descriptors).map(([key, descriptor]) => [key, descriptor.value]));
}

function requiredString(value, name, maxLength = 128) {
  if (typeof value !== "string" || value.trim().length === 0 || value.length > maxLength) {
    throw new TypeError(`${name} must be a non-empty string of at most ${maxLength} characters.`);
  }
  return value.trim();
}

function validateEnvironment(environment) {
  if (!ENVIRONMENTS.has(environment)) {
    throw new RangeError("environment must be sandbox or production.");
  }
  return environment;
}

function readClockMilliseconds(clock, label) {
  const value = clock();
  let nowMs;
  try {
    if (!(value instanceof Date)) throw new TypeError();
    nowMs = Date.prototype.getTime.call(value);
  } catch {
    throw new TypeError(`${label} must return a valid Date.`);
  }
  if (!Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > 8_640_000_000_000_000) {
    throw new TypeError(`${label} must return a valid Date.`);
  }
  return nowMs;
}

function readDenseStringArray(value, name, maxEntries, allowEmpty = false) {
  if (!Array.isArray(value) || value.length > maxEntries || (!allowEmpty && value.length === 0)) {
    throw new TypeError(`${name} must be a bounded array of strings.`);
  }
  const keys = Reflect.ownKeys(value);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        typeof key !== "string" ||
        (key !== "length" &&
          (!Number.isSafeInteger(Number(key)) ||
            Number(key) < 0 ||
            Number(key) >= value.length ||
            String(Number(key)) !== key ||
            !Object.hasOwn(Object.getOwnPropertyDescriptor(value, key) ?? {}, "value"))),
    )
  ) {
    throw new TypeError(`${name} must be dense and contain only data properties.`);
  }
  const entries = [];
  for (let index = 0; index < value.length; index += 1) {
    const entry = Object.getOwnPropertyDescriptor(value, String(index))?.value;
    const normalized = requiredString(entry, name === "scopes" ? "scope" : "allowed scope", 96);
    if (!/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,95}$/.test(normalized)) {
      throw new TypeError(`${name} contains an invalid scope identifier.`);
    }
    entries.push(normalized);
  }
  return entries;
}

function normalizeScopes(scopes, allowedScopes) {
  const requested = readDenseStringArray(scopes, "scopes", MAX_SCOPES);
  const allowed = readDenseStringArray(allowedScopes, "allowedScopes", 256, true);
  const normalized = [...new Set(requested)];
  if (normalized.some((scope) => !allowed.includes(scope))) {
    throw new RangeError("One or more requested scopes are not permitted.");
  }
  return Object.freeze(normalized.sort());
}

function digest(token) {
  return createHash("sha256").update(token, "utf8").digest();
}

function safeDigestEqual(left, right) {
  if (!Buffer.isBuffer(left) || !Buffer.isBuffer(right) || left.length !== right.length) {
    return false;
  }
  return timingSafeEqual(left, right);
}

function createCredential(environment) {
  const prefix = `${KEY_PREFIX}_${environment}_${randomBytes(6).toString("hex")}`;
  const secret = randomBytes(32).toString("base64url");
  const token = `${prefix}.${secret}`;
  return Object.freeze({ prefix, token, tokenHash: digest(token) });
}

function readStoredApiKeyRecord(value, label = "Stored Developer API key") {
  const record = readOwnDataRecord(
    value,
    label,
    new Set([
      "id",
      "prefix",
      "tokenHash",
      "environment",
      "tenantId",
      "workspaceId",
      "scopes",
      "createdAt",
      "expiresAt",
      "revokedAt",
      "createdBy",
    ]),
  );
  if (typeof record.id !== "string" || record.id.trim().length === 0 || record.id.length > 128) {
    throw new TypeError(`${label} has an invalid id.`);
  }
  if (typeof record.prefix !== "string" || !/^odq_(sandbox|production)_[a-f0-9]{12}$/.test(record.prefix)) {
    throw new TypeError(`${label} has an invalid prefix.`);
  }
  if (!Buffer.isBuffer(record.tokenHash) || record.tokenHash.length !== 32) {
    throw new TypeError(`${label} has an invalid credential digest.`);
  }
  validateEnvironment(record.environment);
  requiredString(record.tenantId, `${label}.tenantId`);
  requiredString(record.workspaceId, `${label}.workspaceId`);
  readDenseStringArray(record.scopes, `${label}.scopes`, MAX_SCOPES);
  for (const field of ["createdAt", "createdBy"]) {
    if (typeof record[field] !== "string" || record[field].trim().length === 0) {
      throw new TypeError(`${label} has an invalid ${field}.`);
    }
  }
  if (!Number.isFinite(new Date(record.createdAt).getTime())) {
    throw new TypeError(`${label} has an invalid createdAt.`);
  }
  for (const field of ["expiresAt", "revokedAt"]) {
    if (
      record[field] != null &&
      (typeof record[field] !== "string" || !Number.isFinite(new Date(record[field]).getTime()))
    ) {
      throw new TypeError(`${label} has an invalid ${field}.`);
    }
  }
  return record;
}

function publicRecord(input) {
  const record = readStoredApiKeyRecord(input);
  return Object.freeze({
    id: record.id,
    prefix: record.prefix,
    environment: record.environment,
    tenantId: record.tenantId,
    workspaceId: record.workspaceId,
    scopes: Object.freeze([...record.scopes]),
    createdAt: record.createdAt,
    expiresAt: record.expiresAt ?? null,
    revokedAt: record.revokedAt ?? null,
    createdBy: record.createdBy,
  });
}

function publicQuotaUsage(input) {
  const record = readOwnDataRecord(
    input,
    "Developer API quota usage",
    new Set(["keyId", "used", "limit", "windowStartMs", "windowDurationMs", "lastRequestAllowed"]),
  );
  const keyId = requiredString(record.keyId, "quotaUsage.keyId");
  if (
    !Number.isSafeInteger(record.used) ||
    record.used < 0 ||
    record.used > 1_000_000_000 ||
    !Number.isSafeInteger(record.limit) ||
    record.limit < 1 ||
    record.limit > 1_000_000_000 ||
    !Number.isSafeInteger(record.windowStartMs) ||
    record.windowStartMs < 0 ||
    !Number.isSafeInteger(record.windowDurationMs) ||
    record.windowDurationMs < 1_000 ||
    record.windowDurationMs > 86_400_000 ||
    !Number.isSafeInteger(record.windowStartMs + record.windowDurationMs) ||
    record.windowStartMs + record.windowDurationMs > 8_640_000_000_000_000 ||
    typeof record.lastRequestAllowed !== "boolean"
  ) {
    throw new TypeError("Developer API quota usage metadata is invalid.");
  }
  return Object.freeze({
    keyId,
    used: record.used,
    limit: record.limit,
    remaining: Math.max(0, record.limit - record.used),
    windowStartMs: record.windowStartMs,
    resetAtMs: record.windowStartMs + record.windowDurationMs,
    lastRequestAllowed: record.lastRequestAllowed,
  });
}

function assertRepository(repository) {
  for (const method of ["create", "findByPrefix", "findById", "revoke", "rotate"]) {
    if (typeof repository?.[method] !== "function") {
      throw new TypeError(`repository.${method} must be implemented by a durable adapter.`);
    }
  }
}

/**
 * API key lifecycle service.
 *
 * Persistence is injected: adapters must store only tokenHash (never token),
 * enforce unique prefixes, and implement rotate() atomically. Secrets are
 * returned once from issue()/rotate() and are never recoverable.
 */
export function createDeveloperApiKeyService({
  repository,
  allowedScopes,
  clock = () => new Date(),
  resolveQuota,
} = {}) {
  assertRepository(repository);
  if (!Array.isArray(allowedScopes)) {
    throw new TypeError("allowedScopes policy is required.");
  }
  readDenseStringArray(allowedScopes, "allowedScopes", 256, true);
  if (typeof clock !== "function") {
    throw new TypeError("clock must be a function.");
  }
  if (resolveQuota !== undefined && typeof resolveQuota !== "function") {
    throw new TypeError("resolveQuota must be a trusted server-side policy function.");
  }

  async function buildRecord({ environment, tenantId, workspaceId, scopes, actorId, expiresAt }) {
    const safeEnvironment = validateEnvironment(environment);
    const safeTenantId = requiredString(tenantId, "tenantId");
    const safeWorkspaceId = requiredString(workspaceId, "workspaceId");
    const safeScopes = normalizeScopes(scopes, allowedScopes);
    const createdBy = requiredString(actorId, "actorId");
    const nowMs = readClockMilliseconds(clock, "clock");
    let expiry = null;
    if (expiresAt != null) {
      if (!(expiresAt instanceof Date) && typeof expiresAt !== "string" && typeof expiresAt !== "number") {
        throw new TypeError("expiresAt must be a Date, string or numeric timestamp.");
      }
      const parsed =
        expiresAt instanceof Date ? new Date(Date.prototype.getTime.call(expiresAt)) : new Date(expiresAt);
      if (!Number.isFinite(parsed.getTime()) || parsed.getTime() <= nowMs) {
        throw new RangeError("expiresAt must be a valid future date.");
      }
      expiry = parsed.toISOString();
    }
    const credential = createCredential(safeEnvironment);
    return {
      record: {
        prefix: credential.prefix,
        tokenHash: credential.tokenHash,
        environment: safeEnvironment,
        tenantId: safeTenantId,
        workspaceId: safeWorkspaceId,
        scopes: safeScopes,
        createdAt: new Date(nowMs).toISOString(),
        expiresAt: expiry,
        revokedAt: null,
        createdBy,
      },
      token: credential.token,
    };
  }

  const service = Object.freeze({
    async issue(input = {}) {
      const { record, token } = await buildRecord(input);
      const saved = await repository.create(record, {
        action: "developer_api_key.created",
        actorId: record.createdBy,
        environment: record.environment,
        scopes: record.scopes,
      });
      return Object.freeze({ key: publicRecord(saved), secret: token });
    },

    async rotate({ keyId, actorId, expiresAt } = {}) {
      const id = requiredString(keyId, "keyId");
      const actor = requiredString(actorId, "actorId");
      const existingResult = await repository.findById?.(id);
      if (!existingResult) {
        throw new Error("An active API key is required for rotation.");
      }
      const existing = readStoredApiKeyRecord(existingResult, "API-key rotation lookup");
      if (existing.revokedAt) {
        throw new Error("An active API key is required for rotation.");
      }
      const { record, token } = await buildRecord({
        environment: existing.environment,
        tenantId: existing.tenantId,
        workspaceId: existing.workspaceId,
        scopes: existing.scopes,
        actorId: actor,
        expiresAt: expiresAt ?? existing.expiresAt,
      });
      const saved = await repository.rotate({
        oldKeyId: id,
        replacement: record,
        auditEvent: {
          action: "developer_api_key.rotated",
          actorId: actor,
          keyId: id,
          environment: record.environment,
          scopes: record.scopes,
        },
      });
      return Object.freeze({ key: publicRecord(saved), secret: token });
    },

    async revoke({ keyId, actorId } = {}) {
      const id = requiredString(keyId, "keyId");
      const actor = requiredString(actorId, "actorId");
      const result = await repository.revoke({
        keyId: id,
        revokedAt: clock().toISOString(),
        auditEvent: { action: "developer_api_key.revoked", actorId: actor, keyId: id },
      });
      return Object.freeze({ revoked: result?.revoked === true });
    },

    async list({ tenantId, workspaceId, limit = 50 } = {}) {
      const tenant = requiredString(tenantId, "tenantId");
      const workspace = requiredString(workspaceId, "workspaceId");
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
        throw new RangeError("limit must be an integer from 1 to 100.");
      }
      if (typeof repository.listForWorkspace !== "function") {
        throw new Error("Workspace API-key listing is unavailable.");
      }
      const records = await repository.listForWorkspace({
        tenantId: tenant,
        workspaceId: workspace,
        limit,
      });
      if (!Array.isArray(records) || records.length > limit) {
        throw new Error("Workspace API-key listing returned an invalid result.");
      }
      const quotaRecords =
        typeof repository.listQuotaUsageForWorkspace === "function"
          ? await repository.listQuotaUsageForWorkspace({
              tenantId: tenant,
              workspaceId: workspace,
              limit,
            })
          : [];
      if (!Array.isArray(quotaRecords) || quotaRecords.length > limit) {
        throw new Error("Workspace API quota usage returned an invalid result.");
      }
      const quotaByKey = new Map();
      for (const rawUsage of quotaRecords) {
        const usage = publicQuotaUsage(rawUsage);
        if (quotaByKey.has(usage.keyId)) {
          throw new Error("Workspace API quota usage contains duplicate key identities.");
        }
        quotaByKey.set(usage.keyId, usage);
      }
      return Object.freeze(
        records.map((record) => {
          const key = publicRecord(record);
          return Object.freeze({ ...key, quotaUsage: quotaByKey.get(key.id) ?? null });
        }),
      );
    },

    async consumeQuota(input = {}) {
      if (typeof repository.consumeQuota !== "function") {
        throw new Error("Durable Developer API quota metering is unavailable.");
      }
      return repository.consumeQuota(input);
    },

    async authorizeAndConsume(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Developer API quota authorization",
        new Set(["token", "requiredScope", "environment", "tenantId", "workspaceId", "nowMs"]),
      );
      const authorizationOptions = { ...options };
      delete authorizationOptions.nowMs;
      const authorization = await service.authorize(authorizationOptions);
      if (!authorization.allowed) {
        return Object.freeze({ ...authorization, quota: null });
      }
      if (typeof resolveQuota !== "function" || typeof repository.consumeQuota !== "function") {
        return Object.freeze({
          allowed: false,
          reason: "quota_policy_unavailable",
          keyId: authorization.keyId,
          environment: authorization.environment,
          tenantId: authorization.tenantId,
          workspaceId: authorization.workspaceId,
          quota: null,
        });
      }
      const policy = readOwnDataRecord(
        await resolveQuota({
          keyId: authorization.keyId,
          environment: authorization.environment,
          tenantId: authorization.tenantId,
          workspaceId: authorization.workspaceId,
          requiredScope: options.requiredScope,
        }),
        "Resolved API quota policy",
        new Set(["limit", "windowDurationMs"]),
      );
      if (!Number.isSafeInteger(policy.limit) || policy.limit < 1 || policy.limit > 1_000_000_000) {
        throw new RangeError("Resolved quota limit must be between 1 and 1000000000.");
      }
      if (
        !Number.isSafeInteger(policy.windowDurationMs) ||
        policy.windowDurationMs < 1_000 ||
        policy.windowDurationMs > 86_400_000
      ) {
        throw new RangeError("Resolved quota window must be between 1000 and 86400000 milliseconds.");
      }
      let nowMs = options.nowMs;
      if (nowMs === undefined) {
        nowMs = readClockMilliseconds(clock, "clock for quota authorization");
      }
      if (!Number.isSafeInteger(nowMs) || nowMs < 0 || nowMs > 8_640_000_000_000_000) {
        throw new RangeError("nowMs must be a valid non-negative timestamp.");
      }
      const quota = readOwnDataRecord(
        await repository.consumeQuota({
          keyId: authorization.keyId,
          limit: policy.limit,
          windowDurationMs: policy.windowDurationMs,
          nowMs,
        }),
        "Durable quota decision",
        new Set([
          "allowed",
          "reason",
          "used",
          "limit",
          "remaining",
          "windowStartMs",
          "resetAtMs",
          "retryAfterMs",
        ]),
      );
      if (
        typeof quota.allowed !== "boolean" ||
        !Number.isSafeInteger(quota.used) ||
        quota.used < 0 ||
        quota.used > 1_000_000_000 ||
        (quota.allowed && quota.used > policy.limit) ||
        quota.limit !== policy.limit ||
        !Number.isSafeInteger(quota.remaining) ||
        quota.remaining !== Math.max(0, policy.limit - quota.used) ||
        !Number.isSafeInteger(quota.windowStartMs) ||
        quota.windowStartMs < 0 ||
        !Number.isSafeInteger(quota.resetAtMs) ||
        quota.resetAtMs <= quota.windowStartMs ||
        !Number.isSafeInteger(quota.retryAfterMs) ||
        quota.retryAfterMs < 0 ||
        quota.retryAfterMs !== (quota.allowed ? 0 : Math.max(0, quota.resetAtMs - nowMs)) ||
        (quota.reason !== undefined && quota.reason !== null && typeof quota.reason !== "string")
      ) {
        throw new Error("Durable quota repository returned an invalid decision.");
      }
      return Object.freeze({
        ...authorization,
        allowed: quota.allowed,
        reason: quota.allowed ? null : (quota.reason ?? "quota_exceeded"),
        quota: Object.freeze({
          used: quota.used,
          limit: quota.limit,
          remaining: quota.remaining,
          windowStartMs: quota.windowStartMs,
          resetAtMs: quota.resetAtMs,
          retryAfterMs: quota.retryAfterMs,
        }),
      });
    },

    async authorize(input = {}) {
      const options = readOwnDataRecord(
        input,
        "Developer API-key authorization",
        new Set(["token", "requiredScope", "environment", "tenantId", "workspaceId"]),
      );
      const { token, requiredScope, environment, tenantId, workspaceId } = options;
      if (typeof token !== "string" || token.length > 256) {
        return Object.freeze({ allowed: false, reason: "invalid_credential" });
      }
      const [prefix, secret, extra] = token.split(".");
      if (
        extra !== undefined ||
        !prefix ||
        !secret ||
        !new RegExp(`^${KEY_PREFIX}_(sandbox|production)_[a-f0-9]{12}$`).test(prefix)
      ) {
        return Object.freeze({ allowed: false, reason: "invalid_credential" });
      }
      if (environment !== undefined && !ENVIRONMENTS.has(environment)) {
        return Object.freeze({ allowed: false, reason: "invalid_environment" });
      }
      const storedRecord = await repository.findByPrefix(prefix);
      if (!storedRecord) return Object.freeze({ allowed: false, reason: "invalid_credential" });
      let record;
      try {
        record = readStoredApiKeyRecord(storedRecord, "API-key authorization lookup");
      } catch {
        const expiry = Object.getOwnPropertyDescriptor(storedRecord, "expiresAt");
        if (
          expiry &&
          Object.hasOwn(expiry, "value") &&
          typeof expiry.value === "string" &&
          !Number.isFinite(new Date(expiry.value).getTime())
        ) {
          return Object.freeze({ allowed: false, reason: "credential_expiry_invalid" });
        }
        return Object.freeze({ allowed: false, reason: "invalid_credential" });
      }
      if (record.revokedAt || !safeDigestEqual(digest(token), record.tokenHash)) {
        return Object.freeze({ allowed: false, reason: "invalid_credential" });
      }
      if (environment !== undefined && record.environment !== environment) {
        return Object.freeze({ allowed: false, reason: "environment_mismatch" });
      }
      const hasTenantContext = tenantId !== undefined || workspaceId !== undefined;
      if (hasTenantContext && (typeof tenantId !== "string" || typeof workspaceId !== "string")) {
        return Object.freeze({ allowed: false, reason: "scope_context_required" });
      }
      if (hasTenantContext && record.tenantId !== tenantId) {
        return Object.freeze({ allowed: false, reason: "tenant_mismatch" });
      }
      if (hasTenantContext && record.workspaceId !== workspaceId) {
        return Object.freeze({ allowed: false, reason: "workspace_mismatch" });
      }
      if (record.expiresAt) {
        const expiresAt = new Date(record.expiresAt);
        if (!Number.isFinite(expiresAt.getTime())) {
          return Object.freeze({ allowed: false, reason: "credential_expiry_invalid" });
        }
        let nowMs;
        try {
          nowMs = readClockMilliseconds(clock, "authorization clock");
        } catch {
          return Object.freeze({ allowed: false, reason: "authorization_clock_unavailable" });
        }
        if (expiresAt.getTime() <= nowMs) {
          return Object.freeze({ allowed: false, reason: "credential_expired" });
        }
      }
      if (typeof requiredScope !== "string" || !record.scopes.includes(requiredScope)) {
        return Object.freeze({ allowed: false, reason: "scope_missing" });
      }
      return Object.freeze({
        allowed: true,
        keyId: record.id,
        environment: record.environment,
        tenantId: record.tenantId,
        workspaceId: record.workspaceId,
        scopes: Object.freeze([...record.scopes]),
      });
    },
  });
  return service;
}
