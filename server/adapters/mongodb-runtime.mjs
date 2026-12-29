import { createMongoExecutionIdempotencyStore } from "./mongodb-execution-idempotency.mjs";
import { createMongoAuditWriter } from "./mongodb-audit.mjs";
import { createMongoResearchExperimentStore } from "./mongodb-research-experiments.mjs";
import { createMongoCoreDomainEventStore } from "./mongodb-core-domain-events.mjs";
import { createMongoWebhookReplayGuard } from "./mongodb-webhook-replay.mjs";
import { createMongoWebhookInbox } from "./mongodb-webhook-inbox.mjs";
import { createMongoEmergencyStopStore } from "./mongodb-emergency-stop.mjs";
import { createMongoSimulatedOrderStore } from "./mongodb-simulated-orders.mjs";
import { createMongoPortfolioSnapshotStore } from "./mongodb-portfolio-snapshots.mjs";
import { createMongoLedgerStore } from "./mongodb-ledger.mjs";
import { createMongoSettlementStore } from "./mongodb-settlements.mjs";
import { createMongoAccountReservationStore } from "./mongodb-account-reservations.mjs";
import { createMongoWorkerLeaseStore } from "./mongodb-worker-leases.mjs";
import { createMongoMarketDataStore } from "./mongodb-market-data.mjs";
import { createMongoPaperPortfolioStore } from "./mongodb-paper-portfolios.mjs";

const DATABASE_NAME = /^[A-Za-z0-9_-]{1,63}$/;

/**
 * Establishes the MongoDB client lifecycle and prepares durable research,
 * execution and webhook collections. The driver class is injected for tests.
 * Control-plane repositories remain on their owning stores until migration
 * preserves authorization, approval and immutable-audit invariants.
 */
export async function createMongoRuntime({ uri, databaseName, MongoClientClass } = {}) {
  if (typeof uri !== "string" || !/^mongodb(?:\+srv)?:\/\//.test(uri)) {
    throw new TypeError("MONGODB_URI must be a MongoDB connection URI.");
  }
  if (typeof databaseName !== "string" || !DATABASE_NAME.test(databaseName)) {
    throw new TypeError("MONGODB_DATABASE must be a valid database name.");
  }
  if (typeof MongoClientClass !== "function") {
    throw new TypeError("A MongoDB driver MongoClient class must be injected.");
  }

  let client;
  try {
    client = new MongoClientClass(uri, {
      connectTimeoutMS: 5_000,
      serverSelectionTimeoutMS: 5_000,
      maxPoolSize: 20,
      retryWrites: true,
    });
    await client.connect();
    const database = client.db(databaseName);
    if (!database || typeof database.collection !== "function" || typeof database.command !== "function") {
      throw new Error("MongoDB database handle is invalid.");
    }

    await database.command({ ping: 1 });
    const audit = createMongoAuditWriter({
      collection: database.collection("audit_events"),
    });
    const executionIdempotency = createMongoExecutionIdempotencyStore({
      collection: database.collection("execution_idempotency_v2"),
    });
    const researchExperiments = createMongoResearchExperimentStore({
      collection: database.collection("research_experiments"),
    });
    const coreDomainEvents = createMongoCoreDomainEventStore({
      collection: database.collection("core_domain_events"),
    });
    const webhookReplay = createMongoWebhookReplayGuard({
      collection: database.collection("webhook_replay"),
    });
    const webhookInbox = createMongoWebhookInbox({
      collection: database.collection("webhook_inbox"),
    });
    const emergencyStop = createMongoEmergencyStopStore({
      collection: database.collection("emergency_stop_state"),
    });
    const simulatedOrders = createMongoSimulatedOrderStore({
      collection: database.collection("simulated_orders"),
    });
    const portfolioSnapshots = createMongoPortfolioSnapshotStore({
      collection: database.collection("portfolio_snapshots"),
    });
    const ledger = createMongoLedgerStore({
      collection: database.collection("ledger_entries"),
    });
    const settlements = createMongoSettlementStore({
      collection: database.collection("settlements"),
    });
    const accountReservations = createMongoAccountReservationStore({
      client,
      accountsCollection: database.collection("execution_account_state"),
      reservationsCollection: database.collection("account_reservations"),
    });
    const workerLeases = createMongoWorkerLeaseStore({
      collection: database.collection("worker_leases"),
    });
    const marketData = createMongoMarketDataStore({
      collection: database.collection("market_data_observations"),
    });
    const paperPortfolios = createMongoPaperPortfolioStore({
      client,
      portfoliosCollection: database.collection("paper_portfolios"),
      fillsCollection: database.collection("paper_portfolio_fills"),
    });
    await Promise.all([
      audit.ensureIndexes(),
      executionIdempotency.ensureIndexes(),
      researchExperiments.ensureIndexes(),
      coreDomainEvents.ensureIndexes(),
      webhookReplay.ensureIndexes(),
      webhookInbox.ensureIndexes(),
      emergencyStop.ensureIndexes(),
      simulatedOrders.ensureIndexes(),
      portfolioSnapshots.ensureIndexes(),
      ledger.ensureIndexes(),
      settlements.ensureIndexes(),
      accountReservations.ensureIndexes(),
      workerLeases.ensureIndexes(),
      marketData.ensureIndexes(),
      paperPortfolios.ensureIndexes(),
    ]);

    return Object.freeze({
      database,
      audit,
      executionIdempotency,
      researchExperiments,
      coreDomainEvents,
      webhookReplay,
      webhookInbox,
      emergencyStop,
      simulatedOrders,
      portfolioSnapshots,
      ledger,
      settlements,
      accountReservations,
      workerLeases,
      marketData,
      paperPortfolios,
      async ping() {
        await database.command({ ping: 1 });
      },
      async close() {
        await client.close();
      },
    });
  } catch {
    if (client && typeof client.close === "function") {
      try {
        await client.close();
      } catch {
        // Preserve the sanitized initialization error.
      }
    }
    throw new Error("MongoDB runtime initialization failed; readiness remains closed.");
  }
}
