import { describe, expect, it, vi } from "vitest";
import { createMongoRuntime } from "./mongodb-runtime.mjs";

function makeCollection() {
  return {
    createIndex: vi.fn(async () => "index-created"),
    updateMany: vi.fn(async () => ({ modifiedCount: 0 })),
    updateOne: vi.fn(),
    findOne: vi.fn(),
    countDocuments: vi.fn(async () => 0),
    insertOne: vi.fn(),
    deleteOne: vi.fn(),
    find: vi.fn(),
    findOneAndUpdate: vi.fn(),
  };
}

function makeClient({
  failPing = false,
  failIndex = false,
  topology = { setName: "odei-rs", logicalSessionTimeoutMinutes: 30 },
} = {}) {
  const collections = new Map([
    ["audit_events", makeCollection()],
    ["admin_users", makeCollection()],
    ["role_assignments", makeCollection()],
    ["role_permissions", makeCollection()],
    ["permissions", makeCollection()],
    ["tenant_workspace_memberships", makeCollection()],
    ["workspace_invitations", makeCollection()],
    ["admin_sessions", makeCollection()],
    ["admin_oidc_login_transactions", makeCollection()],
    ["tenants", makeCollection()],
    ["workspaces", makeCollection()],
    ["notices", makeCollection()],
    ["notice_acknowledgements", makeCollection()],
    ["notice_user_notifications", makeCollection()],
    ["execution_idempotency_v2", makeCollection()],
    ["research_experiments", makeCollection()],
    ["core_domain_events", makeCollection()],
    ["webhook_replay", makeCollection()],
    ["webhook_inbox", makeCollection()],
    ["emergency_stop_state", makeCollection()],
    ["simulated_orders", makeCollection()],
    ["portfolio_snapshots", makeCollection()],
    ["ledger_entries", makeCollection()],
    ["settlements", makeCollection()],
    ["execution_account_state", makeCollection()],
    ["account_reservations", makeCollection()],
    ["developer_api_quota_counters", makeCollection()],
    ["developer_api_keys", makeCollection()],
    ["worker_leases", makeCollection()],
    ["market_data_observations", makeCollection()],
    ["market_intelligence_items", makeCollection()],
    ["paper_portfolios", makeCollection()],
    ["paper_portfolio_fills", makeCollection()],
    ["knowledge_documents", makeCollection()],
    ["knowledge_document_versions", makeCollection()],
    ["knowledge_ingestion_runs", makeCollection()],
    ["knowledge_graph_nodes", makeCollection()],
    ["knowledge_graph_edges", makeCollection()],
    ["knowledge_maintenance_findings", makeCollection()],
    ["mac_environment_variables", makeCollection()],
    ["mac_provider_bindings", makeCollection()],
    ["mac_operation_jobs", makeCollection()],
    ["mac_deployment_history", makeCollection()],
  ]);
  const database = {
    collection: (name) => collections.get(name),
    command: vi.fn(async (command) => {
      if (failPing) throw new Error("private connection detail");
      if (command.hello === 1) return topology;
      return { ok: 1 };
    }),
  };
  const client = {
    connect: vi.fn(async () => {}),
    db: vi.fn(() => database),
    close: vi.fn(async () => {}),
    startSession: vi.fn(() => ({
      withTransaction: vi.fn(async (work) => work()),
      endSession: vi.fn(async () => {}),
    })),
  };
  class MongoClient {
    constructor(uri, options) {
      Object.assign(this, client);
      this.uri = uri;
      this.options = options;
      if (failIndex)
        collections
          .get("research_experiments")
          .createIndex.mockRejectedValue(new Error("private index detail"));
    }
  }
  return { MongoClient, client, database, collections };
}

describe("MongoDB runtime lifecycle", () => {
  it("connects, pings and prepares unique indexes for durable adapter collections", async () => {
    const fake = makeClient();
    const runtime = await createMongoRuntime({
      uri: "mongodb://localhost:27017",
      databaseName: "odei_quant",
      MongoClientClass: fake.MongoClient,
    });

    expect(fake.client.connect).toHaveBeenCalledOnce();
    expect(fake.database.command).toHaveBeenCalledWith({ ping: 1 });
    expect(fake.collections.get("audit_events").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("audit_events").createIndex).toHaveBeenCalledWith(
      { actorId: 1, occurredAt: -1 },
      { name: "ix_audit_actor_time" },
    );
    expect(runtime.audit).toBeDefined();
    expect(runtime.audit.update).toBeUndefined();
    expect(runtime.audit.delete).toBeUndefined();
    expect(runtime.authorizer).toBeTypeOf("function");
    expect(runtime.workspaceInvitations).toBeDefined();
    expect(runtime.adminSessions).toBeDefined();
    expect(runtime.adminSessionWorkspaces).toBeDefined();
    expect(runtime.oidcTransactions).toBeDefined();
    expect(fake.collections.get("admin_oidc_login_transactions").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("admin_sessions").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("workspace_invitations").createIndex).toHaveBeenCalledTimes(3);
    expect(runtime.tenantWorkspaceResolver).toBeTypeOf("function");
    expect(runtime.noticeBoard).toBeDefined();
    expect(runtime.developerApiKeys).toBeDefined();
    expect(fake.collections.get("developer_api_keys").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("developer_api_quota_counters").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("notices").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("notice_acknowledgements").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("notice_user_notifications").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("admin_users").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("tenant_workspace_memberships").createIndex).toHaveBeenCalledTimes(4);
    expect(fake.collections.get("execution_idempotency_v2").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("research_experiments").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("core_domain_events").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("webhook_replay").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("webhook_inbox").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("emergency_stop_state").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("simulated_orders").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("portfolio_snapshots").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("ledger_entries").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("settlements").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("execution_account_state").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("account_reservations").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("worker_leases").createIndex).toHaveBeenCalledTimes(2);
    expect(fake.collections.get("market_data_observations").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("market_intelligence_items").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("paper_portfolios").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("paper_portfolio_fills").createIndex).toHaveBeenCalledTimes(2);
    expect(runtime.executionIdempotency).toBeDefined();
    expect(runtime.researchExperiments).toBeDefined();
    expect(runtime.coreDomainEvents).toBeDefined();
    expect(runtime.webhookReplay).toBeDefined();
    expect(runtime.webhookInbox).toBeDefined();
    expect(runtime.emergencyStop).toBeDefined();
    expect(runtime.simulatedOrders).toBeDefined();
    expect(runtime.portfolioSnapshots).toBeDefined();
    expect(runtime.ledger).toBeDefined();
    expect(runtime.settlements).toBeDefined();
    expect(runtime.accountReservations).toBeDefined();
    expect(runtime.developerQuota).toBeDefined();
    expect(fake.collections.get("developer_api_quota_counters").createIndex).not.toHaveBeenCalled();
    expect(runtime.workerLeases).toBeDefined();
    expect(runtime.marketData).toBeDefined();
    expect(runtime.marketIntelligence).toBeDefined();
    expect(runtime.paperPortfolios).toBeDefined();
    expect(runtime.macControlPlane).toBeDefined();
    expect(fake.collections.get("mac_environment_variables").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("mac_provider_bindings").createIndex).toHaveBeenCalledOnce();
    expect(fake.collections.get("mac_operation_jobs").createIndex).toHaveBeenCalledTimes(3);
    expect(fake.collections.get("mac_deployment_history").createIndex).toHaveBeenCalledOnce();
    await runtime.ping();
    await runtime.close();
    expect(fake.client.close).toHaveBeenCalledOnce();
  });

  it("rejects standalone MongoDB because transaction-backed stores require a replica set or sharded cluster", async () => {
    const fake = makeClient({
      topology: { isWritablePrimary: true, logicalSessionTimeoutMinutes: 30 },
    });
    await expect(
      createMongoRuntime({
        uri: "mongodb://localhost:27017",
        databaseName: "odei",
        MongoClientClass: fake.MongoClient,
      }),
    ).rejects.toThrow("MongoDB runtime initialization failed");
    expect(fake.client.close).toHaveBeenCalledOnce();
  });

  it("accepts a sharded MongoDB cluster when logical sessions are enabled", async () => {
    const fake = makeClient({
      topology: { msg: "isdbgrid", logicalSessionTimeoutMinutes: 30 },
    });
    const runtime = await createMongoRuntime({
      uri: "mongodb://mongos.example.test:27017",
      databaseName: "odei",
      MongoClientClass: fake.MongoClient,
    });
    await runtime.close();
  });

  it("supports MongoDB SRV URIs", async () => {
    const fake = makeClient();
    const runtime = await createMongoRuntime({
      uri: "mongodb+srv://cluster.example.test",
      databaseName: "odei",
      MongoClientClass: fake.MongoClient,
    });
    await runtime.close();
  });

  it("rejects missing or malformed configuration before connecting", async () => {
    const fake = makeClient();
    await expect(
      createMongoRuntime({
        uri: "postgres://localhost",
        databaseName: "odei",
        MongoClientClass: fake.MongoClient,
      }),
    ).rejects.toThrow("MongoDB connection URI");
    await expect(
      createMongoRuntime({
        uri: "mongodb://localhost",
        databaseName: "../unsafe",
        MongoClientClass: fake.MongoClient,
      }),
    ).rejects.toThrow("valid database name");
    await expect(createMongoRuntime({ uri: "mongodb://localhost", databaseName: "odei" })).rejects.toThrow(
      "MongoClient class",
    );
    expect(fake.client.connect).not.toHaveBeenCalled();
  });

  it("closes the client and emits stage-only sanitized diagnostics when ping fails", async () => {
    const fake = makeClient({ failPing: true });
    const diagnostic = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    await expect(
      createMongoRuntime({
        uri: "mongodb://localhost:27017",
        databaseName: "odei",
        MongoClientClass: fake.MongoClient,
      }),
    ).rejects.toThrow("MongoDB runtime initialization failed");
    expect(fake.client.close).toHaveBeenCalledOnce();
    expect(JSON.parse(diagnostic.mock.calls[0][0].slice("[mongodb-runtime] ".length))).toMatchObject({
      stage: "ping",
    });
    expect(diagnostic.mock.calls[0][0]).not.toContain("private connection detail");
    diagnostic.mockRestore();
  });

  it("closes the client and emits index-stage diagnostics when index preparation fails", async () => {
    const fake = makeClient({ failIndex: true });
    const diagnostic = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    await expect(
      createMongoRuntime({
        uri: "mongodb://localhost:27017",
        databaseName: "odei",
        MongoClientClass: fake.MongoClient,
      }),
    ).rejects.toThrow("MongoDB runtime initialization failed");
    expect(fake.client.close).toHaveBeenCalledOnce();
    expect(JSON.parse(diagnostic.mock.calls[0][0].slice("[mongodb-runtime] ".length))).toMatchObject({
      stage: "index-preparation",
    });
    expect(diagnostic.mock.calls[0][0]).not.toContain("private index detail");
    diagnostic.mockRestore();
  });
});
