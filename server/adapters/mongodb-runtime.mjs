import { createMongoExecutionIdempotencyStore } from "./mongodb-execution-idempotency.mjs";
import { createMongoAuthorizer } from "./mongodb-authorization.mjs";
import { createMongoTenantWorkspaceResolver } from "./mongodb-tenant-workspaces.mjs";
import { createMongoNoticeBoardStore } from "./mongodb-notice-board.mjs";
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
import { createMongoMarketIntelligenceStore } from "./mongodb-market-intelligence.mjs";
import { createMongoPaperPortfolioStore } from "./mongodb-paper-portfolios.mjs";
import { createMongoWorkspaceMemberStore } from "./mongodb-workspace-members.mjs";
import { createMongoWorkspaceInvitationStore } from "./mongodb-workspace-invitations.mjs";
import { createMongoAdminSessionService } from "./mongodb-admin-sessions.mjs";
import { createMongoAdminSessionWorkspaceService } from "./mongodb-admin-session-workspaces.mjs";
import { createMongoKnowledgeBaseStore } from "./mongodb-knowledge-base.mjs";
import { createMongoMacControlPlane } from "./mongodb-mac-control-plane.mjs";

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
  let initializationStage = "client-connect";
  try {
    client = new MongoClientClass(uri, {
      connectTimeoutMS: 5_000,
      serverSelectionTimeoutMS: 5_000,
      maxPoolSize: 20,
      retryWrites: true,
    });
    await client.connect();
    initializationStage = "database-handle";
    const database = client.db(databaseName);
    if (!database || typeof database.collection !== "function" || typeof database.command !== "function") {
      throw new Error("MongoDB database handle is invalid.");
    }

    initializationStage = "ping";
    await database.command({ ping: 1 });
    initializationStage = "topology-check";
    const topology = await database.command({ hello: 1 });
    const transactionCapableTopology =
      (typeof topology?.setName === "string" && topology.setName.length > 0) || topology?.msg === "isdbgrid";
    if (
      !transactionCapableTopology ||
      !Number.isSafeInteger(topology?.logicalSessionTimeoutMinutes) ||
      topology.logicalSessionTimeoutMinutes < 1
    ) {
      throw new Error("MongoDB must be a replica set or sharded cluster with logical sessions enabled.");
    }
    initializationStage = "adapter-construction";
    const audit = createMongoAuditWriter({
      collection: database.collection("audit_events"),
    });
    const adminUsers = database.collection("admin_users");
    const memberships = database.collection("tenant_workspace_memberships");
    const invitations = database.collection("workspace_invitations");
    const sessions = database.collection("admin_sessions");
    const oidcTransactions = database.collection("admin_oidc_login_transactions");
    const tenants = database.collection("tenants");
    const workspaces = database.collection("workspaces");
    const authorizer = createMongoAuthorizer({
      adminUsers,
      roleAssignments: database.collection("role_assignments"),
      rolePermissions: database.collection("role_permissions"),
      permissions: database.collection("permissions"),
    });
    const tenantWorkspaceResolver = createMongoTenantWorkspaceResolver({
      adminUsers,
      memberships,
      tenants,
      workspaces,
    });
    const workspaceMembers = createMongoWorkspaceMemberStore({
      client,
      adminUsers,
      memberships,
      tenants,
      workspaces,
    });
    const workspaceInvitations = createMongoWorkspaceInvitationStore({
      client,
      invitations,
      adminUsers,
      memberships,
      tenants,
      workspaces,
      auditWriter: audit,
    });
    const adminSessions = createMongoAdminSessionService({
      client,
      sessions,
      adminUsers,
      auditWriter: audit,
    });
    const adminSessionWorkspaces = createMongoAdminSessionWorkspaceService({
      client,
      sessions,
      adminUsers,
      memberships,
      tenants,
      workspaces,
      auditWriter: audit,
    });
    const noticeBoard = createMongoNoticeBoardStore({
      client,
      notices: database.collection("notices"),
      acknowledgements: database.collection("notice_acknowledgements"),
      notifications: database.collection("notice_user_notifications"),
      auditWriter: audit,
      authorizeAdmin: async ({ actorId, tenantId, workspaceId, session }) => {
        const admin = await adminUsers.findOne(
          { id: actorId, active: true },
          session ? { session } : undefined,
        );
        if (
          !admin ||
          typeof admin !== "object" ||
          Array.isArray(admin) ||
          Object.getPrototypeOf(admin) !== Object.prototype
        )
          return false;
        const adminDescriptors = Object.getOwnPropertyDescriptors(admin);
        const subjectDescriptor = adminDescriptors.externalSubject;
        const idDescriptor = adminDescriptors.id;
        const activeDescriptor = adminDescriptors.active;
        if (
          !subjectDescriptor ||
          !Object.hasOwn(subjectDescriptor, "value") ||
          typeof subjectDescriptor.value !== "string" ||
          !idDescriptor ||
          !Object.hasOwn(idDescriptor, "value") ||
          idDescriptor.value !== actorId ||
          !activeDescriptor ||
          !Object.hasOwn(activeDescriptor, "value") ||
          activeDescriptor.value !== true
        )
          return false;
        const principal = { subject: subjectDescriptor.value };
        const membership = await tenantWorkspaceResolver(principal, workspaceId, { session });
        if (
          !membership ||
          membership.adminUserId !== actorId ||
          membership.tenantId !== tenantId ||
          membership.workspaceId !== workspaceId
        )
          return false;
        return authorizer(principal, "admin:notice:manage", { session });
      },
      resolveAudienceRecipients: async ({ tenantId, workspaceId, audience, session }) => {
        const audienceFilter = { tenantId, workspaceId, state: "active" };
        if (audience.type === "roles") audienceFilter.roleKey = { $in: audience.ids };
        else if (audience.type === "users") audienceFilter.adminUserId = { $in: audience.ids };
        else if (audience.type === "workspaces") audienceFilter.workspaceId = { $in: audience.ids };
        else if (audience.type !== "all") throw new Error("Notice audience type is invalid.");
        const membershipRows = await memberships
          .find(audienceFilter, session ? { session } : undefined)
          .project({ adminUserId: 1, _id: 0 })
          .toArray();
        if (!Array.isArray(membershipRows))
          throw new Error("Notice audience membership snapshot is invalid.");
        const memberIds = [
          ...new Set(
            membershipRows.map((row) => {
              if (!row || typeof row !== "object" || Array.isArray(row))
                throw new Error("Notice audience member is invalid.");
              const descriptor = Object.getOwnPropertyDescriptor(row, "adminUserId");
              if (
                !descriptor ||
                !Object.hasOwn(descriptor, "value") ||
                typeof descriptor.value !== "string"
              ) {
                throw new Error("Notice audience member is invalid.");
              }
              return descriptor.value;
            }),
          ),
        ];
        if (memberIds.length === 0) return [];
        const activeRows = await adminUsers
          .find({ id: { $in: memberIds }, active: true }, session ? { session } : undefined)
          .project({ id: 1, _id: 0 })
          .toArray();
        if (!Array.isArray(activeRows)) throw new Error("Notice active audience snapshot is invalid.");
        return activeRows.map((row) => {
          const descriptor = row && Object.getOwnPropertyDescriptor(row, "id");
          if (!descriptor || !Object.hasOwn(descriptor, "value") || typeof descriptor.value !== "string") {
            throw new Error("Notice active audience member is invalid.");
          }
          return descriptor.value;
        });
      },
      countActiveAudienceMembers: async ({ tenantId, workspaceId, audience, session }) => {
        const audienceFilter = { tenantId, workspaceId, state: "active" };
        if (audience.type === "roles") audienceFilter.roleKey = { $in: audience.ids };
        else if (audience.type === "users") audienceFilter.adminUserId = { $in: audience.ids };
        else if (audience.type === "workspaces") audienceFilter.workspaceId = { $in: audience.ids };
        else if (audience.type !== "all") throw new Error("Notice audience type is invalid.");
        const rows = await memberships
          .aggregate(
            [
              { $match: audienceFilter },
              {
                $lookup: {
                  from: "admin_users",
                  localField: "adminUserId",
                  foreignField: "id",
                  as: "memberAdmin",
                },
              },
              { $unwind: "$memberAdmin" },
              { $match: { "memberAdmin.active": true } },
              { $group: { _id: "$adminUserId" } },
              { $count: "audienceCount" },
            ],
            session ? { session } : undefined,
          )
          .toArray();
        const count = Number(rows[0]?.audienceCount ?? 0);
        if (!Number.isSafeInteger(count) || count < 0) {
          throw new Error("Notice audience count is invalid.");
        }
        return count;
      },
      resolveViewer: async ({ userId, tenantId, workspaceId, session }) => {
        const admin = await adminUsers.findOne(
          { id: userId, active: true },
          session ? { session } : undefined,
        );
        if (
          !admin ||
          typeof admin !== "object" ||
          Array.isArray(admin) ||
          Object.getPrototypeOf(admin) !== Object.prototype
        ) {
          return null;
        }
        const descriptors = Object.getOwnPropertyDescriptors(admin);
        const subject = descriptors.externalSubject;
        const id = descriptors.id;
        const active = descriptors.active;
        if (
          !subject ||
          !Object.hasOwn(subject, "value") ||
          typeof subject.value !== "string" ||
          !id ||
          !Object.hasOwn(id, "value") ||
          id.value !== userId ||
          !active ||
          !Object.hasOwn(active, "value") ||
          active.value !== true
        ) {
          return null;
        }
        const membership = await tenantWorkspaceResolver({ subject: subject.value }, workspaceId, {
          session,
        });
        if (
          !membership ||
          membership.adminUserId !== userId ||
          membership.tenantId !== tenantId ||
          membership.workspaceId !== workspaceId
        ) {
          return null;
        }
        return Object.freeze({ roles: Object.freeze([membership.role]) });
      },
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
    const marketIntelligence = createMongoMarketIntelligenceStore({
      collection: database.collection("market_intelligence_items"),
    });
    const paperPortfolios = createMongoPaperPortfolioStore({
      client,
      portfoliosCollection: database.collection("paper_portfolios"),
      fillsCollection: database.collection("paper_portfolio_fills"),
    });
    const knowledgeBase = createMongoKnowledgeBaseStore({
      client,
      documents: database.collection("knowledge_documents"),
      documentVersions: database.collection("knowledge_document_versions"),
      ingestionRuns: database.collection("knowledge_ingestion_runs"),
      graphNodes: database.collection("knowledge_graph_nodes"),
      graphEdges: database.collection("knowledge_graph_edges"),
      maintenanceFindings: database.collection("knowledge_maintenance_findings"),
      auditWriter: audit,
      vectorIndexName: "knowledge_embedding_v1",
    });
    const macControlPlane = createMongoMacControlPlane({
      client,
      variables: database.collection("mac_environment_variables"),
      providerBindings: database.collection("mac_provider_bindings"),
      jobs: database.collection("mac_operation_jobs"),
      deployments: database.collection("mac_deployment_history"),
      auditWriter: audit,
    });
    initializationStage = "index-preparation";
    await Promise.all([
      audit.ensureIndexes(),
      authorizer.ensureIndexes(),
      tenantWorkspaceResolver.ensureIndexes(),
      workspaceMembers.ensureIndexes(),
      workspaceInvitations.ensureIndexes(),
      adminSessions.ensureIndexes(),
      oidcTransactions.createIndex({ stateHash: 1 }, { unique: true, name: "uq_admin_oidc_state_hash" }),
      oidcTransactions.createIndex({ expiresAt: 1, consumedAt: 1 }, { name: "ix_admin_oidc_state_expiry" }),
      noticeBoard.ensureIndexes(),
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
      marketIntelligence.ensureIndexes(),
      paperPortfolios.ensureIndexes(),
      knowledgeBase.ensureIndexes(),
      macControlPlane.ensureIndexes(),
    ]);

    return Object.freeze({
      database,
      audit,
      authorizer,
      tenantWorkspaceResolver,
      workspaceMembers,
      workspaceInvitations,
      adminSessions,
      adminSessionWorkspaces,
      oidcTransactions,
      noticeBoard,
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
      marketIntelligence,
      paperPortfolios,
      knowledgeBase,
      macControlPlane,
      async ping() {
        await database.command({ ping: 1 });
      },
      async close() {
        await client.close();
      },
    });
  } catch (error) {
    const diagnostic = {
      event: "mongodb_runtime_initialization_failed",
      stage: initializationStage,
      errorName:
        typeof error?.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name)
          ? error.name
          : "Error",
      errorCode:
        (typeof error?.code === "string" && /^[A-Z0-9_]{1,64}$/.test(error.code)) ||
        (Number.isSafeInteger(error?.code) && error.code >= 0)
          ? error.code
          : undefined,
      errorCodeName:
        typeof error?.codeName === "string" && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.codeName)
          ? error.codeName
          : undefined,
    };
    process.stderr.write(`[mongodb-runtime] ${JSON.stringify(diagnostic)}\n`);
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
