import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { MongoClient } from "mongodb";
import { createMongoAuditWriter } from "./mongodb-audit.mjs";
import { createMongoMacControlPlane } from "./mongodb-mac-control-plane.mjs";

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = `odei_mac_test_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
let client;
let database;

after(async () => {
  if (database) {
    try {
      await database.dropDatabase();
    } catch {
      /* preserve test result */
    }
  }
  if (client) await client.close();
});

test("MongoDB MAC control plane stores metadata, deduplicates jobs and fences worker completion", {
  skip: !uri,
}, async () => {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 5_000, retryWrites: true });
  await client.connect();
  database = client.db(databaseName);
  await database.command({ ping: 1 });
  let nowMs = 1_800_000_000_000;
  const auditWriter = createMongoAuditWriter({ collection: database.collection("audit_events") });
  await auditWriter.ensureIndexes();
  const store = createMongoMacControlPlane({
    client,
    variables: database.collection("mac_environment_variables"),
    providerBindings: database.collection("mac_provider_bindings"),
    jobs: database.collection("mac_operation_jobs"),
    deployments: database.collection("mac_deployment_history"),
    auditWriter,
    clock: () => nowMs,
    leaseMs: 10_000,
  });
  await store.ensureIndexes();

  await assert.rejects(
    () => store.claimNextJob({ workerId: "mac-worker-invalid", providers: new Array(1) }),
    /dense and contain own data entries only/,
  );
  let providerGetterCalled = false;
  const unsafeProviders = [];
  Object.defineProperty(unsafeProviders, "0", {
    enumerable: true,
    get() {
      providerGetterCalled = true;
      return "vercel";
    },
  });
  unsafeProviders.length = 1;
  await assert.rejects(
    () => store.claimNextJob({ workerId: "mac-worker-invalid", providers: unsafeProviders }),
    /dense and contain own data entries only/,
  );
  assert.equal(providerGetterCalled, false);
  await assert.rejects(
    () => store.claimNextJob({ workerId: "mac-worker-invalid", providers: ["vercel", "vercel"] }),
    /unique supported providers/,
  );

  const variable = await store.putVariableMetadata({
    provider: "vercel",
    projectId: "odeiquant",
    environment: "preview",
    variableName: "API_ORIGIN",
    classification: "internal",
    secretReference: "vault://odeiquant/preview/API_ORIGIN",
  });
  assert.equal(variable.variableName, "API_ORIGIN");
  assert.equal((await store.listVariableMetadata({ projectId: "odeiquant" })).length, 1);
  assert.equal(await database.collection("audit_events").countDocuments(), 1);
  await assert.rejects(
    () =>
      store.putVariableMetadata({
        provider: "vercel",
        projectId: "odeiquant",
        environment: "preview",
        variableName: "VITE_PRIVATE_KEY",
        classification: "secret",
        secretReference: "vault://odeiquant/preview/PRIVATE_KEY",
      }),
    /cannot be exposed/,
  );

  await assert.rejects(
    () =>
      store.enqueueJob({
        provider: "vercel",
        operation: "environment_variable.sync",
        targetReference: "project/odeiquant",
        idempotencyKey: "bad-payload",
        payload: { accessToken: "must-not-be-persisted" },
      }),
    /cannot contain secret material/,
  );
  function requestFor(idempotencyKey) {
    return {
      provider: "vercel",
      operation: "environment_variable.sync",
      targetReference: "project/odeiquant",
      idempotencyKey,
    };
  }

  let getterCalled = false;
  const accessorArray = [];
  Object.defineProperty(accessorArray, "0", {
    enumerable: true,
    get() {
      getterCalled = true;
      return "unsafe";
    },
  });
  accessorArray.length = 1;
  await assert.rejects(
    () => store.enqueueJob({ ...requestFor("accessor-array"), payload: { values: accessorArray } }),
    /dense and contain own data entries only/,
  );
  assert.equal(getterCalled, false);

  const sparseArray = new Array(1);
  await assert.rejects(
    () => store.enqueueJob({ ...requestFor("sparse-array"), payload: { values: sparseArray } }),
    /dense and contain own data entries only/,
  );

  const hiddenSecret = {};
  Object.defineProperty(hiddenSecret, "accessToken", { value: "hidden", enumerable: false });
  await assert.rejects(
    () => store.enqueueJob({ ...requestFor("hidden-secret"), payload: hiddenSecret }),
    /cannot contain symbols or accessors/,
  );

  const request = {
    provider: "vercel",
    operation: "environment_variable.sync",
    targetReference: "project/odeiquant",
    idempotencyKey: "sync-preview-001",
    payload: { environment: "preview", variableNames: ["API_ORIGIN"] },
  };
  const created = await store.enqueueJob(request);
  const replay = await store.enqueueJob(request);
  assert.equal(created.replay, false);
  assert.equal(replay.replay, true);
  assert.equal(replay.id, created.id);

  const claim = await store.claimNextJob({ workerId: "mac-worker-a", providers: ["vercel"] });
  assert.equal(claim.id, created.id);
  assert.match(claim.leaseToken, /^[0-9a-f-]{36}$/i);
  await assert.rejects(
    () =>
      store.finishJob({
        jobId: created.id,
        workerId: "mac-worker-b",
        leaseToken: claim.leaseToken,
        success: true,
      }),
    /lease is missing/,
  );

  nowMs += 10_001;
  const reclaimed = await store.claimNextJob({ workerId: "mac-worker-b", providers: ["vercel"] });
  assert.equal(reclaimed.id, created.id);
  assert.notEqual(reclaimed.leaseToken, claim.leaseToken);
  await assert.rejects(
    () =>
      store.finishJob({
        jobId: created.id,
        workerId: "mac-worker-a",
        leaseToken: claim.leaseToken,
        success: true,
      }),
    /lease is missing/,
  );
  assert.deepEqual(
    await store.renewJobLease({
      jobId: created.id,
      workerId: "mac-worker-a",
      leaseToken: claim.leaseToken,
      nowMs,
    }),
    { status: "lease_lost" },
  );
  assert.deepEqual(
    await store.renewJobLease({
      jobId: created.id,
      workerId: "mac-worker-b",
      leaseToken: reclaimed.leaseToken,
      nowMs,
    }),
    { status: "renewed" },
  );
  const finished = await store.finishJob({
    jobId: created.id,
    workerId: "mac-worker-b",
    leaseToken: reclaimed.leaseToken,
    success: true,
  });
  assert.equal(finished.state, "succeeded");

  await assert.rejects(
    () =>
      store.bindProvider({
        provider: "namecheap",
        accountReference: "account/main",
        targetReference: "domain/odeiquant.example",
        credentialReference: "kms://mac/namecheap/account-main",
        capabilities: ["dns.records.read", "invalid capability"],
      }),
    /invalid entry/,
  );
  let capabilityGetterCalled = false;
  const unsafeCapabilities = [];
  Object.defineProperty(unsafeCapabilities, "0", {
    enumerable: true,
    get() {
      capabilityGetterCalled = true;
      return "dns.records.write";
    },
  });
  unsafeCapabilities.length = 1;
  await assert.rejects(
    () =>
      store.bindProvider({
        provider: "namecheap",
        accountReference: "account/main",
        targetReference: "domain/odeiquant.example",
        credentialReference: "kms://mac/namecheap/account-main",
        capabilities: unsafeCapabilities,
      }),
    /dense and contain own data entries only/,
  );
  assert.equal(capabilityGetterCalled, false);
  await assert.rejects(
    () =>
      store.bindProvider({
        provider: "namecheap",
        accountReference: "account/main",
        targetReference: "domain/odeiquant.example",
        credentialReference: "kms://mac/namecheap/account-main",
        capabilities: ["dns.records.read", "dns.records.read"],
      }),
    /duplicates/,
  );

  await store.bindProvider({
    provider: "namecheap",
    accountReference: "account/main",
    targetReference: "domain/odeiquant.example",
    credentialReference: "kms://mac/namecheap/account-main",
    capabilities: ["dns.records.read", "dns.records.write"],
  });
  const deployment = await store.recordDeployment({
    provider: "vercel",
    targetReference: "project/odeiquant",
    deploymentReference: "deployment/preview-001",
    environment: "preview",
    status: "ready",
    commitReference: "0123456789abcdef",
  });
  assert.equal(deployment.status, "ready");
  assert.equal((await store.listDeployments({ provider: "vercel" })).length, 1);
  assert.equal(await database.collection("audit_events").countDocuments(), 2);
});
