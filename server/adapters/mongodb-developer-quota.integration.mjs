import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { MongoClient } from "mongodb";
import { createMongoDeveloperQuotaStore } from "./mongodb-developer-quota.mjs";

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = `odei_quota_test_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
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

test("replica-set developer quotas enforce shared limits across concurrent requests and reset at the boundary", {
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

  const counters = database.collection("developer_api_quota_counters");
  const store = createMongoDeveloperQuotaStore({ collection: counters });
  const quota = {
    tenantId: "integration-tenant",
    keyId: "integration-key",
    limit: 20,
    windowDurationMs: 60_000,
    nowMs: 1_000_000,
  };

  const concurrent = await Promise.all(Array.from({ length: 60 }, () => store.consume(quota)));
  assert.equal(concurrent.filter((result) => result.allowed).length, 20);
  assert.equal(concurrent.filter((result) => !result.allowed).length, 40);
  assert.equal(Math.max(...concurrent.map((result) => result.used)), 20);

  const stored = await counters.findOne({
    _id: JSON.stringify(["integration-tenant", "integration-key", 60_000]),
  });
  assert.equal(stored.used, 20);
  assert.equal(stored.windowStartMs, quota.nowMs);

  const upgraded = await store.consume({
    ...quota,
    limit: 30,
    nowMs: quota.nowMs + 1,
  });
  assert.deepEqual(upgraded, {
    allowed: true,
    used: 21,
    limit: 30,
    remaining: 9,
    windowStartMs: quota.nowMs,
    resetAtMs: quota.nowMs + quota.windowDurationMs,
    retryAfterMs: 0,
  });

  const downgraded = await store.consume({
    ...quota,
    limit: 10,
    nowMs: quota.nowMs + 2,
  });
  assert.deepEqual(downgraded, {
    allowed: false,
    used: 21,
    limit: 10,
    remaining: 0,
    windowStartMs: quota.nowMs,
    resetAtMs: quota.nowMs + quota.windowDurationMs,
    retryAfterMs: quota.windowDurationMs - 2,
  });

  const reset = await store.consume({
    ...quota,
    nowMs: quota.nowMs + quota.windowDurationMs,
  });
  assert.deepEqual(reset, {
    allowed: true,
    used: 1,
    limit: 20,
    remaining: 19,
    windowStartMs: quota.nowMs + quota.windowDurationMs,
    resetAtMs: quota.nowMs + quota.windowDurationMs * 2,
    retryAfterMs: 0,
  });

  const isolated = await store.consume({
    ...quota,
    keyId: "different-key",
    nowMs: quota.nowMs + 1,
  });
  assert.equal(isolated.used, 1);
  assert.equal(isolated.allowed, true);
});
