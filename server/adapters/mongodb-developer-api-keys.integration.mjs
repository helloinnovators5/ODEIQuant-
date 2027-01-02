import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { MongoClient } from "mongodb";
import { createMongoAuditWriter } from "./mongodb-audit.mjs";
import { createMongoDeveloperApiKeyRepository } from "./mongodb-developer-api-keys.mjs";
import { createMongoDeveloperQuotaStore } from "./mongodb-developer-quota.mjs";
import { createDeveloperApiKeyService } from "../modules/developer-api-keys.mjs";

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = `odei_developer_keys_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
let client;
let database;

after(async () => {
  if (database) {
    try {
      await database.dropDatabase();
    } catch {
      // Preserve the original test result.
    }
  }
  if (client) await client.close();
});

test("replica-set Developer API keys persist only digests, audit lifecycle changes and enforce shared quota", {
  skip: !uri,
}, async () => {
  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    maxPoolSize: 20,
    retryWrites: true,
  });
  await client.connect();
  database = client.db(databaseName);
  await database.command({ ping: 1 });

  const apiKeys = database.collection("developer_api_keys");
  const admins = database.collection("admin_users");
  const quotaCounters = database.collection("developer_api_quota_counters");
  const auditEvents = database.collection("audit_events");
  const audit = createMongoAuditWriter({ collection: auditEvents });
  const quotaStore = createMongoDeveloperQuotaStore({ collection: quotaCounters });
  const repository = createMongoDeveloperApiKeyRepository({
    client,
    apiKeys,
    adminUsers: admins,
    quotaCounters,
    quotaStore,
    auditWriter: audit,
  });
  await Promise.all([audit.ensureIndexes(), repository.ensureIndexes()]);

  const actorId = randomUUID();
  await admins.insertOne({ id: actorId, active: true });
  const service = createDeveloperApiKeyService({
    repository,
    allowedScopes: ["read:portfolio", "read:orders"],
    clock: () => new Date("2027-01-02T12:00:00.000Z"),
    resolveQuota: async ({ environment }) => ({
      limit: environment === "sandbox" ? 5 : 2,
      windowDurationMs: 60_000,
    }),
  });

  const issued = await service.issue({
    environment: "sandbox",
    tenantId: "tenant-integration",
    workspaceId: "workspace-integration",
    scopes: ["read:portfolio"],
    actorId,
  });
  assert.equal(typeof issued.secret, "string");
  assert.equal(issued.key.environment, "sandbox");
  assert.equal(Object.hasOwn(issued.key, "tokenHash"), false);
  assert.equal(Object.hasOwn(issued.key, "secret"), false);

  const stored = await apiKeys.findOne({ id: issued.key.id });
  assert.ok(stored.tokenHash);
  assert.equal(Object.hasOwn(stored, "token"), false);
  assert.equal(Object.hasOwn(stored, "secret"), false);
  assert.equal(await apiKeys.countDocuments({ prefix: issued.key.prefix }), 1);

  const first = await service.authorizeAndConsume({
    token: issued.secret,
    requiredScope: "read:portfolio",
    environment: "sandbox",
    tenantId: "tenant-integration",
    workspaceId: "workspace-integration",
    nowMs: 1_000_000,
  });
  assert.equal(first.allowed, true);
  assert.equal(first.quota.used, 1);

  const concurrent = await Promise.all(
    Array.from({ length: 11 }, () =>
      service.authorizeAndConsume({
        token: issued.secret,
        requiredScope: "read:portfolio",
        environment: "sandbox",
        tenantId: "tenant-integration",
        workspaceId: "workspace-integration",
        nowMs: 1_000_001,
      }),
    ),
  );
  assert.equal(concurrent.filter((result) => result.allowed).length, 4);
  assert.equal(concurrent.filter((result) => !result.allowed).length, 7);

  const listed = await service.list({ tenantId: "tenant-integration", workspaceId: "workspace-integration" });
  assert.equal(listed.length, 1);
  assert.equal(listed[0].quotaUsage.used, 5);
  assert.equal(listed[0].quotaUsage.limit, 5);
  assert.equal(listed[0].quotaUsage.remaining, 0);

  const rotated = await service.rotate({ keyId: issued.key.id, actorId });
  assert.notEqual(rotated.key.id, issued.key.id);
  assert.equal(
    (
      await service.authorize({
        token: issued.secret,
        requiredScope: "read:portfolio",
        environment: "sandbox",
        tenantId: "tenant-integration",
        workspaceId: "workspace-integration",
      })
    ).allowed,
    false,
  );
  assert.equal(
    (
      await service.authorize({
        token: rotated.secret,
        requiredScope: "read:portfolio",
        environment: "sandbox",
        tenantId: "tenant-integration",
        workspaceId: "workspace-integration",
      })
    ).allowed,
    true,
  );

  const revoked = await service.revoke({ keyId: rotated.key.id, actorId });
  assert.equal(revoked.revoked, true);
  assert.equal(
    (
      await service.authorize({
        token: rotated.secret,
        requiredScope: "read:portfolio",
        environment: "sandbox",
        tenantId: "tenant-integration",
        workspaceId: "workspace-integration",
      })
    ).allowed,
    false,
  );

  assert.equal(
    await auditEvents.countDocuments({
      action: {
        $in: ["developer_api_key.created", "developer_api_key.rotated", "developer_api_key.revoked"],
      },
    }),
    3,
  );
});
