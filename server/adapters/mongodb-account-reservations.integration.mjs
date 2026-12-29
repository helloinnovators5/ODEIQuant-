import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { MongoClient } from "mongodb";
import { createMongoAccountReservationStore } from "./mongodb-account-reservations.mjs";
import { createMongoExecutionIdempotencyStore } from "./mongodb-execution-idempotency.mjs";
import { createMongoPaperPortfolioStore } from "./mongodb-paper-portfolios.mjs";
import { createMongoSimulatedOrderStore } from "./mongodb-simulated-orders.mjs";
import { createMongoWorkerLeaseStore } from "./mongodb-worker-leases.mjs";
import { createMongoWebhookInbox } from "./mongodb-webhook-inbox.mjs";
import { executePaperWorkflow } from "../modules/execution-workflow.mjs";
import { createVirtualPortfolio } from "../modules/paper-trading.mjs";

const uri = process.env.MONGODB_REPLICA_SET_TEST_URI;
const databaseName = `odei_replica_test_${randomUUID().replaceAll("-", "").slice(0, 20)}`;
let client;
let database;

after(async () => {
  if (database) {
    try {
      await database.dropDatabase();
    } catch {
      // Preserve the test assertion or connection failure.
    }
  }
  if (client) await client.close();
});

test("replica-set account reservations serialize concurrent capacity claims and recover expired reservations", {
  skip: !uri,
}, async () => {
  client = new MongoClient(uri, {
    serverSelectionTimeoutMS: 5_000,
    connectTimeoutMS: 5_000,
    maxPoolSize: 10,
    retryWrites: true,
  });
  await client.connect();
  database = client.db(databaseName);
  await database.command({ ping: 1 });

  const accounts = database.collection("execution_account_state");
  const reservations = database.collection("account_reservations");
  const store = createMongoAccountReservationStore({
    client,
    accountsCollection: accounts,
    reservationsCollection: reservations,
  });
  await store.ensureIndexes();

  const scope = {
    tenantId: "integration-tenant",
    workspaceId: "integration-workspace",
    accountId: "integration-account",
  };
  await accounts.insertOne({
    ...scope,
    status: "active",
    version: 0,
    availableCashMinor: 10_000,
    reservedCashMinor: 0,
    exposureMinor: 0,
    reservedExposureMinor: 0,
    openPositions: 0,
    reservedOpenPositions: 0,
    maxExposureMinor: 10_000,
    maxOpenPositions: 1,
    emergencyStopLatched: false,
    dailyLossFraction: 0,
    drawdown: 0,
    updatedAt: new Date(),
  });

  const now = new Date();
  const expiresAt = new Date(now.getTime() + 60_000);
  const reserve = (suffix) =>
    store.reserveEntry({
      ...scope,
      reservationId: `reservation-${suffix}`,
      idempotencyKey: `intent-${suffix}`,
      instrument: "TEST",
      side: "buy",
      quantity: 1,
      notionalMinor: 7_000,
      feeMinor: 0,
      opensPosition: true,
      expectedAccountVersion: 0,
      now,
      expiresAt,
    });

  const outcomes = await Promise.all([reserve("a"), reserve("b")]);
  assert.equal(outcomes.filter((result) => result.status === "created").length, 1);
  assert.equal(outcomes.filter((result) => result.status === "account_version_conflict").length, 1);

  const accountAfterRace = await store.getAccount(scope);
  assert.equal(accountAfterRace.version, 1);
  assert.equal(accountAfterRace.reservedCashMinor, 7_000);
  assert.equal(accountAfterRace.reservedExposureMinor, 7_000);
  assert.equal(accountAfterRace.reservedOpenPositions, 1);
  assert.equal(await reservations.countDocuments({ ...scope, status: "reserved" }), 1);

  const winner = outcomes.find((result) => result.status === "created").reservation;
  const replay = await store.reserveEntry({
    ...scope,
    reservationId: winner.reservationId,
    idempotencyKey: winner.idempotencyKey,
    instrument: "TEST",
    side: "buy",
    quantity: 1,
    notionalMinor: 7_000,
    feeMinor: 0,
    opensPosition: true,
    expectedAccountVersion: 1,
    now,
    expiresAt,
  });
  assert.equal(replay.status, "replay");

  const expiry = new Date(now.getTime() + 120_000);
  const recovered = await store.expireDue({ now: expiry, limit: 10 });
  assert.equal(recovered.length, 1);
  assert.equal(recovered[0].status, "expired");
  const accountAfterRecovery = await store.getAccount(scope);
  assert.equal(accountAfterRecovery.reservedCashMinor, 0);
  assert.equal(accountAfterRecovery.reservedExposureMinor, 0);
  assert.equal(accountAfterRecovery.reservedOpenPositions, 0);
  assert.equal(accountAfterRecovery.version, 2);
  assert.equal(await reservations.countDocuments({ ...scope, status: "expired" }), 1);
});

test("replica-set worker leases serialize owners, renew and reject stale fencing tokens", {
  skip: !uri,
}, async () => {
  if (!client) {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      maxPoolSize: 10,
      retryWrites: true,
    });
    await client.connect();
    database = client.db(databaseName);
    await database.command({ ping: 1 });
  }
  const store = createMongoWorkerLeaseStore({
    collection: database.collection("worker_leases"),
    defaultLeaseMs: 1_000,
  });
  await store.ensureIndexes();
  const leaseKey = "settlement-ledger:integration-tenant:integration-workspace";
  const [first, competing] = await Promise.all([
    store.acquire({ leaseKey, ownerId: "worker-a", nowMs: 10_000 }),
    store.acquire({ leaseKey, ownerId: "worker-b", nowMs: 10_000 }),
  ]);
  assert.equal([first, competing].filter((result) => result.status === "acquired").length, 1);
  assert.equal([first, competing].filter((result) => result.status === "busy").length, 1);
  const winner = first.status === "acquired" ? first : competing;
  const winnerOwner = winner.lease.ownerId;
  const renewal = await store.renew({ lease: winner.lease, nowMs: 10_100 });
  assert.equal(renewal.status, "renewed");
  assert.equal(renewal.lease.fence, winner.lease.fence);
  assert.equal((await store.release({ lease: renewal.lease, nowMs: 10_200 })).status, "released");

  const nextOwner = winnerOwner === "worker-a" ? "worker-b" : "worker-a";
  const successor = await store.acquire({ leaseKey, ownerId: nextOwner, nowMs: 10_201 });
  assert.equal(successor.status, "acquired");
  assert.equal(successor.lease.fence, winner.lease.fence + 1);
  assert.equal((await store.renew({ lease: winner.lease, nowMs: 10_202 })).status, "lease_lost");
  assert.equal((await store.release({ lease: winner.lease, nowMs: 10_203 })).status, "lease_lost");

  const expiryKey = `${leaseKey}:expiry`;
  const expiring = await store.acquire({ leaseKey: expiryKey, ownerId: "worker-expired", nowMs: 20_000 });
  const takeover = await store.acquire({ leaseKey: expiryKey, ownerId: "worker-successor", nowMs: 21_001 });
  assert.equal(takeover.status, "acquired");
  assert.equal(takeover.lease.fence, expiring.lease.fence + 1);
});

test("replica-set webhook inbox renews active leases and rejects expired or stale owners", {
  skip: !uri,
}, async () => {
  if (!client) {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      maxPoolSize: 10,
      retryWrites: true,
    });
    await client.connect();
    database = client.db(databaseName);
    await database.command({ ping: 1 });
  }
  const inbox = createMongoWebhookInbox({
    collection: database.collection("webhook_inbox"),
    leaseMs: 1_000,
  });
  await inbox.ensureIndexes();
  const event = {
    providerId: "integration-provider",
    eventId: "lease-renewal-event",
    payload: { sequence: 1 },
  };
  assert.deepEqual(await inbox.enqueue({ ...event, nowMs: 50_000 }), { status: "queued" });
  const first = await inbox.claim({ workerId: "worker-a", leaseId: "lease-a", nowMs: 50_001 });
  assert.equal(first.leaseOwner, "worker-a");
  assert.equal(
    (
      await inbox.renewLease({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 50_500,
      })
    ).status,
    "renewed",
  );
  assert.equal(
    (
      await inbox.renewLease({
        ...event,
        workerId: "worker-b",
        leaseId: "lease-a",
        nowMs: 50_600,
      })
    ).status,
    "lease_lost",
  );
  assert.equal(
    (
      await inbox.renewLease({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 51_501,
      })
    ).status,
    "lease_lost",
  );
  assert.equal(
    (
      await inbox.acknowledge({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 51_501,
      })
    ).status,
    "lease_lost",
  );
  assert.equal(
    (
      await inbox.retry({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 51_501,
      })
    ).status,
    "lease_lost",
  );

  const successor = await inbox.claim({ workerId: "worker-b", leaseId: "lease-b", nowMs: 51_502 });
  assert.equal(successor.leaseOwner, "worker-b");
  assert.equal(successor.attempts, 2);
  assert.equal(
    (
      await inbox.renewLease({
        ...event,
        workerId: "worker-a",
        leaseId: "lease-a",
        nowMs: 51_503,
      })
    ).status,
    "lease_lost",
  );
  assert.equal(
    (
      await inbox.acknowledge({
        ...event,
        workerId: "worker-b",
        leaseId: "lease-b",
        nowMs: 51_504,
      })
    ).status,
    "delivered",
  );
});

test("replica-set simulated orders serialize concurrent fills and replay duplicate fill events", {
  skip: !uri,
}, async () => {
  if (!client) {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      maxPoolSize: 10,
      retryWrites: true,
    });
    await client.connect();
    database = client.db(databaseName);
    await database.command({ ping: 1 });
  }

  const store = createMongoSimulatedOrderStore({
    collection: database.collection("simulated_orders"),
  });
  await store.ensureIndexes();
  const scope = {
    tenantId: randomUUID(),
    workspaceId: randomUUID(),
    orderId: randomUUID(),
  };
  const order = {
    ...scope,
    synthetic: true,
    executionMode: "simulation",
    side: "buy",
    instrumentId: "BTC-USD",
    orderType: "limit",
    quantity: "2",
    status: "submitted",
    version: 3,
    fillEvents: [],
  };
  assert.equal((await store.create(order)).status, "created");

  const fillEventId = randomUUID();
  const fillRequest = {
    ...scope,
    expectedVersion: 3,
    eventId: fillEventId,
    fill: { quantity: 1, priceMinor: 125, feeMinor: 2 },
  };
  const concurrent = await Promise.all([store.recordFill(fillRequest), store.recordFill(fillRequest)]);
  assert.equal(concurrent.filter((result) => result.status === "recorded").length, 1);
  assert.equal(concurrent.filter((result) => result.status === "replay").length, 1);
  const afterFirstFill = await store.get(scope);
  assert.equal(afterFirstFill.status, "partially_filled");
  assert.equal(afterFirstFill.version, 4);
  assert.equal(afterFirstFill.fillEvents.length, 1);

  const completed = await store.recordFill({
    ...scope,
    expectedVersion: 4,
    eventId: randomUUID(),
    fill: { quantity: 1, priceMinor: 130, feeMinor: 2 },
  });
  assert.equal(completed.status, "recorded");
  assert.equal(completed.order.status, "filled");
  assert.equal(completed.order.version, 5);
  assert.equal(completed.order.fillEvents.length, 2);

  const stale = await store.recordFill({
    ...scope,
    expectedVersion: 4,
    eventId: randomUUID(),
    fill: { quantity: 1, priceMinor: 130 },
  });
  assert.equal(stale.status, "version_conflict");
  assert.equal(stale.order.status, "filled");
  assert.equal(await store.get({ ...scope, tenantId: randomUUID() }), null);
});

test("replica-set paper execution recovers a durable order fill before portfolio projection without double-applying", {
  skip: !uri,
}, async () => {
  if (!client) {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5_000,
      connectTimeoutMS: 5_000,
      maxPoolSize: 10,
      retryWrites: true,
    });
    await client.connect();
    database = client.db(databaseName);
    await database.command({ ping: 1 });
  }

  const scope = {
    tenantId: randomUUID(),
    workspaceId: randomUUID(),
    portfolioId: randomUUID(),
  };
  const orderId = randomUUID();
  const accountId = randomUUID();
  const orderStore = createMongoSimulatedOrderStore({
    collection: database.collection("simulated_orders"),
  });
  const paperPortfolioStore = createMongoPaperPortfolioStore({
    client,
    portfoliosCollection: database.collection("paper_portfolios"),
    fillsCollection: database.collection("paper_portfolio_fills"),
  });
  const idempotencyStore = createMongoExecutionIdempotencyStore({
    collection: database.collection("execution_idempotency_v2"),
  });
  await Promise.all([
    orderStore.ensureIndexes(),
    paperPortfolioStore.ensureIndexes(),
    idempotencyStore.ensureIndexes(),
  ]);

  const input = {
    ...scope,
    orderId,
    accountId,
    strategyVersion: "replica-set-recovery-v1",
    instrument: "BTC-USD",
    side: "buy",
    quantity: 2,
    limitPriceMinor: 125,
    feeMinor: 2,
    idempotencyKey: `replica-set-paper-${randomUUID()}`,
    riskPolicy: {
      policyVersion: "risk-replica-set-v1",
      accountEnabled: true,
      strategyEnabled: true,
      killSwitchActive: false,
      currentExposure: 0,
      maxAbsoluteExposure: 100_000,
      dailyLoss: 0,
      maxDailyLoss: 10_000,
      dailyLossFraction: 0,
      drawdown: 0,
      maxDrawdown: 0.15,
      openPositions: 0,
      maxOpenPositions: 3,
      stopAttached: true,
      emergencyStopLatched: false,
      marketDataAgeMs: 100,
      maxMarketDataAgeMs: 2_000,
    },
    portfolio: createVirtualPortfolio({
      portfolioId: scope.portfolioId,
      startingCashMinor: 100_000,
    }),
    nowMs: Date.now(),
    idempotencyStore,
    orderStore,
  };

  let failOnce = true;
  const interruptedPortfolioStore = {
    ...paperPortfolioStore,
    applyFill: async (request) => {
      if (failOnce) {
        failOnce = false;
        throw new Error("Injected interruption before portfolio projection.");
      }
      return paperPortfolioStore.applyFill(request);
    },
  };
  const interrupted = await executePaperWorkflow({
    ...input,
    paperPortfolioStore: interruptedPortfolioStore,
  });
  assert.equal(interrupted.outcome, "recovery_required");
  assert.equal(interrupted.recoveryReason, "durable_paper_portfolio_reconciliation_failed");
  assert.equal(interrupted.order.status, "filled");

  const beforeRecovery = await paperPortfolioStore.get(scope);
  assert.equal(beforeRecovery.version, 1);
  assert.equal(beforeRecovery.portfolio.fillCount, 0);

  const recovered = await executePaperWorkflow({
    ...input,
    paperPortfolioStore,
  });
  assert.equal(recovered.outcome, "paper_reconciled");
  assert.equal(recovered.order.status, "filled");
  assert.equal(recovered.portfolio.fillCount, 1);
  assert.equal(recovered.portfolio.cashMinor, 99_748);
  assert.deepEqual(recovered.portfolio.positions, [
    { instrument: "BTC-USD", quantity: 2, averageCostMinor: 125 },
  ]);

  const replay = await executePaperWorkflow({
    ...input,
    paperPortfolioStore,
  });
  assert.equal(replay.outcome, "paper_reconciled");
  assert.equal(replay.portfolio.fillCount, 1);
  assert.equal(await database.collection("paper_portfolio_fills").countDocuments(scope), 1);
  assert.equal(
    await database.collection("simulated_orders").countDocuments({
      tenantId: scope.tenantId,
      workspaceId: scope.workspaceId,
      orderId,
    }),
    1,
  );
});
