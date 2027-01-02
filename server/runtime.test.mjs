import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createServerRuntime,
  parseAllowedVercelTargets,
  parseAllowedWooCommerceStoreHosts,
  parseDeveloperApiQuotaPolicy,
} from "./runtime.mjs";

let runtime;
let baseUrl;
let lastPool;

class FakePool {
  constructor(options) {
    this.options = options;
    this.events = [];
    lastPool = this;
    this.ended = false;
  }

  async query(sql) {
    if (sql === "SELECT 1 AS healthy") return { rows: [{ healthy: 1 }] };
    if (sql.includes("UPDATE control_plane.admin_sessions AS session")) {
      const now = new Date();
      return {
        rows: [
          {
            id: "00000000-0000-4000-8000-000000000071",
            admin_user_id: "00000000-0000-4000-8000-000000000061",
            issuer: "https://identity.example.test",
            external_subject: "runtime-session-subject",
            auth_time: new Date(now.getTime() - 60_000),
            mfa_context: "urn:odei:mfa",
            selected_workspace_id: "00000000-0000-4000-8000-000000000072",
            created_at: now,
            last_seen_at: now,
            idle_expires_at: new Date(now.getTime() + 900_000),
            expires_at: new Date(now.getTime() + 28_800_000),
          },
        ],
      };
    }
    if (sql.includes("UPDATE control_plane.admin_sessions")) return { rows: [] };
    if (sql.includes("FROM control_plane.environment_config")) return { rows: [] };
    if (sql.includes("FROM demo_data.datasets")) return { rows: [] };
    if (sql.includes("FROM control_plane.change_requests")) return { rows: [] };
    if (sql.includes("FROM control_plane.woocommerce_stores")) {
      const now = new Date("2026-12-29T00:00:00.000Z");
      return {
        rows: [
          {
            id: "00000000-0000-4000-8000-000000000074",
            tenant_id: "tenant-a",
            workspace_id: "workspace-a",
            store_url: "https://shop.example.com",
            consumer_key_reference: "vault://odei/shop/key",
            consumer_secret_reference: "vault://odei/shop/secret",
            webhook_secret_reference: "vault://odei/shop/webhook",
            status: "active",
            created_by: "00000000-0000-4000-8000-000000000061",
            created_at: now,
            updated_at: now,
          },
        ],
      };
    }
    throw new Error("Unexpected pool query");
  }

  async connect() {
    return {
      query: async (sql, values) => {
        this.events.push({ sql, values });
        if (sql.includes("SELECT EXISTS")) return { rows: [{ permitted: true }] };
        return { rows: [{ id: values[0], occurred_at: new Date("2026-12-04T00:00:00.000Z") }] };
      },
      release() {},
    };
  }

  async end() {
    this.ended = true;
  }
}

async function listen(options = {}) {
  runtime = createServerRuntime(options);
  await new Promise((resolve) => runtime.server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${runtime.server.address().port}`;
}

afterEach(async () => {
  if (runtime?.server.listening) {
    await new Promise((resolve, reject) =>
      runtime.server.close((error) => (error ? reject(error) : resolve())),
    );
  }
  await runtime?.close();
  lastPool = undefined;
});

describe("server runtime wiring", () => {
  it("keeps admin routes unavailable when DATABASE_URL is not configured", async () => {
    await listen({ env: {} });
    const health = await fetch(`${baseUrl}/v1/health`);
    expect(health.status).toBe(200);

    const ready = await fetch(`${baseUrl}/v1/ready`);
    expect(ready.status).toBe(503);

    const admin = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(admin.status).toBe(503);
    expect((await admin.json()).error.code).toBe("AUDIT_UNAVAILABLE");
  });

  it("wires PostgreSQL registry, RBAC and audit adapters without inventing identity", async () => {
    await listen({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
      },
      PoolClass: FakePool,
    });

    expect(runtime.webhookProviderIds).toEqual([]);
    expect(runtime.sessionBootstrap).toBeDefined();
    expect(runtime.vercelEnvironmentSyncStore).toBeDefined();
    expect(runtime.billingStore).toBeDefined();
    expect(runtime.noticeBoardStore).toBeDefined();
    expect(runtime.processNoticeBoardLifecycleOnce).toBeTypeOf("function");
    expect(runtime.evaluateWalkForwardBacktest).toBeTypeOf("function");
    expect(runtime.processVercelEnvironmentSyncRequest).toBeNull();
    expect(runtime.postSettledSettlementToLedger).toBeNull();
    expect(runtime.reconcileSettledLedgerPostings).toBeNull();
    expect(runtime.createSettlementLedgerReconciliationWorker).toBeNull();
    expect(runtime.createAccountReservationExpiryWorker).toBeNull();
    // Cookie sessions require an explicit trusted-origin policy. The database
    // adapter may be present without enabling browser-cookie authentication.
    expect(runtime.sessionSecurity).toBeUndefined();
    expect(runtime.workspaceSelectionService).toBeDefined();

    const cookieRequest = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      headers: {
        cookie: "__Host-odei_admin_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        authorization: "Bearer not.a.valid.token",
      },
    });
    expect(cookieRequest.status).toBe(503);
    expect((await cookieRequest.json()).error.code).toBe("AUTHENTICATION_UNAVAILABLE");

    const ready = await fetch(`${baseUrl}/v1/ready`);
    expect(ready.status).toBe(503);
    expect(await ready.json()).toEqual({
      status: "not_ready",
      checks: { application: true, authentication: false, mongodb: null, postgres: true },
    });

    const admin = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(admin.status).toBe(503);
    expect((await admin.json()).error.code).toBe("AUTHENTICATION_UNAVAILABLE");

    expect(lastPool.options.connectionString).toBe("postgres://odei:server-only-secret@127.0.0.1:5432/odei");
    const authenticationFailureEvents = lastPool.events.filter(
      (event) =>
        event.sql.includes("INSERT INTO control_plane.audit_events") &&
        event.values[2] === "admin.authentication.failed",
    );
    // Both the cookie-bearing request and the subsequent cookie-free request
    // fail closed and produce their own audit record.
    expect(authenticationFailureEvents).toHaveLength(2);
    expect(authenticationFailureEvents.every((event) => event.values[4] === "failure")).toBe(true);
  });

  it("keeps an invalid browser cookie authoritative over an otherwise valid bearer principal", async () => {
    await listen({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
      },
      PoolClass: FakePool,
      authenticate: async () => ({
        subject: "runtime-test-subject",
        adminUserId: "00000000-0000-4000-8000-000000000061",
      }),
    });

    expect(runtime.sessionSecurity).toBeDefined();

    const bearerOnly = await fetch(`${baseUrl}/v1/admin/configuration/variables`, {
      headers: { authorization: "Bearer trusted-test-principal" },
    });
    expect(bearerOnly.status).toBe(200);

    const cookieAndBearer = await fetch(`${baseUrl}/v1/admin/configuration/variables`, {
      headers: {
        cookie: "__Host-odei_admin_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        authorization: "Bearer trusted-test-principal",
      },
    });
    expect(cookieAndBearer.status).toBe(401);
    expect((await cookieAndBearer.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("rejects an authenticated browser session when its selected workspace has no active membership", async () => {
    await listen({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
      },
      PoolClass: FakePool,
      authenticate: async () => ({
        subject: "runtime-test-subject",
        adminUserId: "00000000-0000-4000-8000-000000000061",
      }),
    });

    const response = await fetch(`${baseUrl}/v1/admin/configuration/variables`, {
      headers: {
        cookie: "__Host-odei_admin_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
        authorization: "Bearer trusted-test-principal",
      },
    });
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("wires audited configuration and synthetic demo-data read APIs from PostgreSQL", async () => {
    await listen({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
      },
      PoolClass: FakePool,
      authenticate: async () => ({
        subject: "runtime-test-subject",
        adminUserId: "00000000-0000-4000-8000-000000000061",
      }),
    });

    const configuration = await fetch(`${baseUrl}/v1/admin/configuration/variables`);
    expect(configuration.status).toBe(200);
    expect(await configuration.json()).toEqual({ items: [] });

    const demo = await fetch(`${baseUrl}/v1/admin/demo-data`);
    expect(demo.status).toBe(200);
    expect(await demo.json()).toEqual({ enabled: false, visible: false, datasets: [] });

    const requests = await fetch(`${baseUrl}/v1/admin/change-requests`);
    expect(requests.status).toBe(200);
    expect(await requests.json()).toEqual({ items: [] });

    expect(lastPool.events.filter((event) => event.sql.includes("SELECT EXISTS"))).toHaveLength(3);
    expect(
      lastPool.events.filter((event) => event.sql.includes("INSERT INTO control_plane.audit_events")),
    ).toHaveLength(3);
  });

  it("composes an injected OIDC login factory only after PostgreSQL and browser session security exist", async () => {
    const oidcLogin = {
      beginLogin: vi.fn(async () => ({})),
      callback: { handle: vi.fn(async () => ({ status: 401 })) },
      authorizationOrigins: ["https://identity.example.test"],
      redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
    };
    const factory = vi.fn((dependencies) => {
      expect(dependencies.pool).toBe(lastPool);
      expect(dependencies.sessionBootstrap).toBeDefined();
      expect(dependencies.sessionSecurity).toBeDefined();
      expect(dependencies.allowedOrigins).toEqual(["https://admin.odeiquant.example"]);
      return oidcLogin;
    });
    runtime = createServerRuntime({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
      },
      PoolClass: FakePool,
      oidcLoginFactory: factory,
    });
    expect(factory).toHaveBeenCalledOnce();
    expect(runtime.oidcLogin).toBe(oidcLogin);
  });

  it("rejects simultaneous OIDC login instance and factory injection", () => {
    expect(() =>
      createServerRuntime({
        env: {},
        oidcLogin: {},
        oidcLoginFactory: () => ({}),
      }),
    ).toThrow(/either an OIDC login adapter or an OIDC login factory/);
  });

  it("requires a complete database-backed OIDC configuration and explicit MFA policy", () => {
    expect(() =>
      createServerRuntime({
        env: { OIDC_ISSUER: "https://identity.odeiquant.example/issuer" },
      }),
    ).toThrow("complete, non-conflicting OIDC configuration");

    expect(() =>
      createServerRuntime({
        env: {
          DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
          OIDC_ISSUER: "https://identity.odeiquant.example/issuer",
          OIDC_AUDIENCE: "odei-quant-admin-api",
          OIDC_JWKS_URL: "https://identity.odeiquant.example/issuer/jwks",
        },
        PoolClass: FakePool,
      }),
    ).toThrow("MFA policy");
  });

  it("wires configured OIDC bearer authentication and audits invalid tokens", async () => {
    await listen({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        OIDC_ISSUER: "https://identity.odeiquant.example/issuer",
        OIDC_AUDIENCE: "odei-quant-admin-api",
        OIDC_JWKS_URL: "https://identity.odeiquant.example/issuer/jwks",
        OIDC_REQUIRED_ACR: "urn:odei:mfa",
      },
      PoolClass: FakePool,
    });

    const response = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      headers: { Authorization: "Bearer not.a.valid.token" },
    });
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
    expect(lastPool.events).toHaveLength(1);
    expect(lastPool.events[0].values[2]).toBe("admin.read.denied");
    expect(lastPool.events[0].values[4]).toBe("denied");
  });

  it("keeps production readiness closed until the browser OIDC lifecycle is composed", async () => {
    await listen({
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        OIDC_ISSUER: "https://identity.odeiquant.example/issuer",
        OIDC_AUDIENCE: "odei-quant-admin-api",
        OIDC_JWKS_URL: "https://identity.odeiquant.example/issuer/jwks",
        OIDC_REQUIRED_ACR: "urn:odei:mfa",
      },
      PoolClass: FakePool,
    });

    // A healthy database and bearer authenticator are insufficient for the live
    // browser deployment: trusted cookie/CSRF security and OIDC login callback
    // composition must also be installed.
    const ready = await fetch(`${baseUrl}/v1/ready`);
    expect(ready.status).toBe(503);
    expect(await ready.json()).toEqual({
      status: "not_ready",
      checks: { application: true, authentication: false, mongodb: false, postgres: true },
    });
  });

  it("keeps production readiness closed when MongoDB is absent even with PostgreSQL and browser OIDC", async () => {
    const oidcLogin = {
      beginLogin: vi.fn(async () => ({})),
      callback: { handle: vi.fn(async () => ({ status: 401 })) },
      authorizationOrigins: ["https://identity.example.test"],
      redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
    };
    await listen({
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
      },
      PoolClass: FakePool,
      oidcLoginFactory: () => oidcLogin,
    });

    const ready = await fetch(`${baseUrl}/v1/ready`);
    expect(ready.status).toBe(503);
    expect(await ready.json()).toEqual({
      status: "not_ready",
      checks: { application: true, authentication: true, mongodb: false, postgres: true },
    });
  });

  it("marks production ready only when PostgreSQL, MongoDB and browser OIDC are composed", async () => {
    class ReadyMongoClient {
      async connect() {}
      db(name) {
        expect(name).toBe("odei_runtime_test");
        return {
          command: async (command) =>
            command.hello === 1
              ? { setName: "odei-ready-test-rs", logicalSessionTimeoutMinutes: 30 }
              : { ok: 1 },
          collection: () => ({
            createIndex: async () => "index-created",
            updateMany: async () => ({ modifiedCount: 0 }),
            updateOne: async () => ({}),
            findOne: async () => null,
            countDocuments: async () => 0,
            findOneAndUpdate: async () => ({ value: null }),
            insertOne: async () => ({}),
            deleteOne: async () => ({}),
            find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) }),
          }),
        };
      }
      startSession() {
        return { withTransaction: async (work) => work(), endSession: async () => {} };
      }
      async close() {}
    }
    const oidcLogin = {
      beginLogin: vi.fn(async () => ({})),
      callback: { handle: vi.fn(async () => ({ status: 401 })) },
      authorizationOrigins: ["https://identity.example.test"],
      redirectUri: "https://admin.odeiquant.example/v1/auth/oidc/callback",
    };
    await listen({
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DATABASE: "odei_runtime_test",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
      },
      PoolClass: FakePool,
      MongoClientClass: ReadyMongoClient,
      oidcLoginFactory: () => oidcLogin,
    });

    // Browser OIDC is the production identity path; no bearer-token OIDC
    // issuer/JWKS configuration is required for this browser-only deployment.
    const ready = await fetch(`${baseUrl}/v1/ready`);
    expect(ready.status).toBe(200);
    expect(await ready.json()).toEqual({
      status: "ready",
      checks: { application: true, authentication: true, mongodb: true, postgres: true },
    });
  });

  it("does not allow caller configuration to replace the built-in synthetic market fixture provider", () => {
    expect(() =>
      createServerRuntime({
        env: {},
        demoDataFixtureProviders: {
          "quant-market-data": { seed: async () => undefined },
        },
      }),
    ).toThrow(/built-in demo-data fixture provider cannot be replaced/);

    let getterCalled = false;
    const unsafe = {};
    Object.defineProperty(unsafe, "external-fixtures", {
      enumerable: true,
      get() {
        getterCalled = true;
        return {};
      },
    });
    expect(() => createServerRuntime({ env: {}, demoDataFixtureProviders: unsafe })).toThrow(
      /valid own provider records/,
    );
    expect(getterCalled).toBe(false);
  });

  it("requires an explicitly injected OIDC login adapter to have database-backed browser session security", () => {
    expect(() =>
      createServerRuntime({
        env: {},
        oidcLogin: {
          beginLogin: async () => ({}),
          callback: { handle: async () => ({ status: 401 }) },
          authorizationOrigins: ["https://identity.example.test"],
        },
      }),
    ).toThrow(/requires a configured native datastore, session security/);
  });

  it("connects configured MongoDB collections and includes MongoDB ping in readiness", async () => {
    const collections = new Map();
    class FakeMongoClient {
      constructor(uri, options) {
        this.uri = uri;
        this.options = options;
        this.closed = false;
      }
      async connect() {}
      db(name) {
        expect(name).toBe("odei_runtime_test");
        return {
          command: async (command) =>
            command.hello === 1
              ? { setName: "odei-runtime-test-rs", logicalSessionTimeoutMinutes: 30 }
              : { ok: 1 },
          collection: (collectionName) => {
            if (!collections.has(collectionName)) {
              collections.set(collectionName, {
                createIndex: async () => "index-created",
                updateMany: async () => ({ modifiedCount: 0 }),
                updateOne: async () => ({}),
                findOne: async () => null,
                countDocuments: async () => 0,
                findOneAndUpdate: async () => ({ value: null }),
                insertOne: async () => ({}),
                deleteOne: async () => ({}),
                find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) }),
              });
            }
            return collections.get(collectionName);
          },
        };
      }
      startSession() {
        return {
          withTransaction: async (work) => work(),
          endSession: async () => {},
        };
      }
      async close() {
        this.closed = true;
      }
    }

    await listen({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DATABASE: "odei_runtime_test",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
        WOOCOMMERCE_ALLOWED_STORE_HOSTS: "shop.example.com",
      },
      PoolClass: FakePool,
      MongoClientClass: FakeMongoClient,
      woocommerceWebhookSecretResolver: {
        resolve: async (reference) => {
          expect(reference).toBe("vault://odei/shop/webhook");
          return "runtime-woocommerce-webhook-secret-with-sufficient-length";
        },
      },
      woocommerceWebhookDispatch: vi.fn(async () => undefined),
      authenticate: async () => ({
        subject: "runtime-test-subject",
        adminUserId: "00000000-0000-4000-8000-000000000061",
      }),
    });

    const mongo = await runtime.mongoRuntime;
    expect(runtime.sessionBootstrap).toBeDefined();
    expect(runtime.sessionSecurity).toBeDefined();
    expect(runtime.workspaceSelectionService).toEqual(
      expect.objectContaining({
        listWorkspaces: expect.any(Function),
        selectWorkspace: expect.any(Function),
      }),
    );
    expect(runtime.workspaceInvitations).toEqual(
      expect.objectContaining({
        create: expect.any(Function),
        list: expect.any(Function),
        revoke: expect.any(Function),
      }),
    );
    expect(mongo.workspaceInvitations).toBeDefined();
    expect(runtime.tenantWorkspaceResolver).toEqual(expect.any(Function));
    expect(mongo.adminSessions).toBeDefined();
    expect(mongo.adminSessionWorkspaces).toBeDefined();
    expect(mongo.executionIdempotency).toBeDefined();
    expect(mongo.researchExperiments).toBeDefined();
    expect(mongo.coreDomainEvents).toBeDefined();
    expect(mongo.webhookReplay).toBeDefined();
    expect(mongo.webhookInbox).toBeDefined();
    expect(mongo.workerLeases).toBeDefined();
    expect(mongo.marketData).toBeDefined();
    expect(mongo.paperPortfolios).toBeDefined();
    expect(await runtime.webhookInbox).toBe(mongo.webhookInbox);
    expect(await runtime.marketDataStore).toBe(mongo.marketData);
    expect(await runtime.paperPortfolioStore).toBe(mongo.paperPortfolios);
    expect(runtime.demoMarketDataFixtures.getSeries).toEqual(expect.any(Function));
    expect(runtime.demoDataFixtureProviderKeys).toContain("quant-market-data");
    expect(runtime.processWebhookInboxOnce).toEqual(expect.any(Function));
    expect(runtime.webhookProviderIds).toEqual(["woocommerce"]);
    const rawBody = Buffer.from('{"id":42,"status":"processing"}');
    const signature = createHmac("sha256", "runtime-woocommerce-webhook-secret-with-sufficient-length")
      .update(rawBody)
      .digest("base64");
    const webhookResponse = await fetch(`${baseUrl}/v1/webhooks/woocommerce`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-wc-webhook-signature": signature,
        "x-wc-webhook-delivery-id": "f6a5c4d3-1234-4abc-8def-1234567890ab",
        "x-wc-webhook-topic": "order.updated",
        "x-wc-webhook-resource": "order",
        "x-wc-webhook-event": "updated",
        "x-wc-webhook-source": "https://shop.example.com",
      },
      body: rawBody,
    });
    expect(webhookResponse.status).toBe(202);
    expect(await webhookResponse.json()).toMatchObject({ accepted: true });
    await expect(
      runtime.processWebhookInboxOnce({ workerId: "runtime-worker", leaseId: "runtime-lease" }),
    ).resolves.toEqual({ status: "idle" });
    expect(await runtime.coreDomainEvents).toBe(mongo.coreDomainEvents);
    expect(await runtime.webhookReplay).toBe(mongo.webhookReplay);
    expect(await runtime.executionIdempotency).toBe(mongo.executionIdempotency);
    expect(await runtime.emergencyStop).toBe(mongo.emergencyStop);
    expect(await runtime.simulatedOrders).toBe(mongo.simulatedOrders);
    expect(await runtime.accountReservations).toBe(mongo.accountReservations);
    expect(runtime.expireDueAccountReservations).toEqual(expect.any(Function));
    expect(runtime.createAccountReservationExpiryWorker).toEqual(expect.any(Function));
    const reservationExpiryWorker = runtime.createAccountReservationExpiryWorker();
    await expect(reservationExpiryWorker.runOnce()).resolves.toEqual({
      status: "completed",
      processedCount: 0,
      counts: {},
    });
    await expect(
      runtime.expireDueAccountReservations({
        now: new Date("2026-12-26T12:00:00.000Z"),
        limit: 25,
      }),
    ).resolves.toEqual([]);
    expect(runtime.executePaperWorkflow).toEqual(expect.any(Function));
    expect(await runtime.portfolioSnapshots).toBe(mongo.portfolioSnapshots);
    expect(await runtime.ledger).toBe(mongo.ledger);
    expect(await runtime.settlements).toBe(mongo.settlements);
    expect(runtime.postSettledSettlementToLedger).toEqual(expect.any(Function));
    expect(runtime.createSettlementLedgerReconciliationWorker).toEqual(expect.any(Function));
    const settlementWorker = runtime.createSettlementLedgerReconciliationWorker({
      resolveAccounts: async () => ({
        debitAccount: "ASSET.CLEARING.USD",
        creditAccount: "ASSET.CASH.USD",
      }),
      limit: 20,
    });
    await expect(
      settlementWorker.runOnce({
        tenantId: "00000000-0000-4000-8000-000000000201",
        workspaceId: "00000000-0000-4000-8000-000000000202",
      }),
    ).resolves.toEqual({ status: "completed", processedCount: 0, counts: {} });
    expect(collections.has("execution_idempotency_v2")).toBe(true);
    expect(collections.has("research_experiments")).toBe(true);
    expect(collections.has("webhook_replay")).toBe(true);
    expect(collections.has("webhook_inbox")).toBe(true);
    expect(collections.has("simulated_orders")).toBe(true);
    expect(collections.has("execution_account_state")).toBe(true);
    expect(collections.has("account_reservations")).toBe(true);
    expect(collections.has("worker_leases")).toBe(true);
    expect(collections.has("ledger_entries")).toBe(true);
    const ready = await fetch(`${baseUrl}/v1/ready`);
    expect(ready.status).toBe(200);
  });

  it("probes MongoDB even when PostgreSQL and OIDC are not configured", async () => {
    const commands = [];
    const collections = new Map();
    class FakeMongoClient {
      constructor() {}
      async connect() {}
      db(name) {
        expect(name).toBe("odei_runtime_test");
        return {
          command: async (command) => {
            commands.push(command);
            return command.hello === 1
              ? { setName: "odei-runtime-test-rs", logicalSessionTimeoutMinutes: 30 }
              : { ok: 1 };
          },
          collection: (collectionName) => {
            if (!collections.has(collectionName)) {
              collections.set(collectionName, {
                createIndex: async () => "index-created",
                updateMany: async () => ({ modifiedCount: 0 }),
                updateOne: async () => ({}),
                findOne: async () => null,
                countDocuments: async () => 0,
                findOneAndUpdate: async () => ({ value: null }),
                insertOne: async () => ({}),
                deleteOne: async () => ({}),
                find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) }),
              });
            }
            return collections.get(collectionName);
          },
        };
      }
      startSession() {
        return { withTransaction: async (work) => work(), endSession: async () => {} };
      }
      async close() {}
    }

    const runtime = createServerRuntime({
      env: {
        NODE_ENV: "production",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DATABASE: "odei_runtime_test",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
      },
      MongoClientClass: FakeMongoClient,
    });
    await expect(runtime.readinessReport()).resolves.toEqual({
      ready: false,
      checks: { authentication: false, postgres: false, mongodb: true },
    });
    expect(commands).toContainEqual({ ping: 1 });
  });

  it("requires durable MongoDB replay protection before configuring webhook providers", () => {
    expect(() =>
      createServerRuntime({
        env: {},
        webhookProviders: [{ providerId: "provider-a", verifyRequest: vi.fn(), dispatch: vi.fn() }],
      }),
    ).toThrow(/durable MongoDB replay-protection runtime/);
  });

  it("composes the MAC Vercel sync worker only with complete server-side dependencies", async () => {
    const secretResolver = { resolve: vi.fn(async () => "server-only-value") };
    const vercelClient = { upsertEnvironmentVariable: vi.fn(async () => ({ id: "vercel-variable-01" })) };
    const audit = vi.fn(async () => {});
    runtime = createServerRuntime({
      env: {
        DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei",
        VERCEL_ALLOWED_PROJECT_IDS: "odei-preview",
      },
      PoolClass: FakePool,
      vercelSecretResolver: secretResolver,
      vercelClient,
      vercelSyncAudit: audit,
    });
    expect(runtime.vercelEnvironmentSyncStore).toBeDefined();
    expect(runtime.processVercelEnvironmentSyncRequest).toEqual(expect.any(Function));
    expect(runtime.listApprovedVercelEnvironmentSyncRequestIds).toEqual(expect.any(Function));
    expect(runtime.auditWriter).toBeDefined();
    await expect(
      runtime.processVercelEnvironmentSyncRequest({ requestId: "invalid", workerId: "odei-worker-01" }),
    ).rejects.toThrow(/requestId/);
    expect(secretResolver.resolve).not.toHaveBeenCalled();
    expect(vercelClient.upsertEnvironmentVariable).not.toHaveBeenCalled();
    expect(audit).not.toHaveBeenCalled();
  });

  it("rejects partially configured MAC Vercel sync execution dependencies", () => {
    expect(() =>
      createServerRuntime({
        env: { DATABASE_URL: "postgres://odei:server-only-secret@127.0.0.1:5432/odei" },
        PoolClass: FakePool,
        vercelSecretResolver: { resolve: vi.fn() },
      }),
    ).toThrow(/requires PostgreSQL, a server-side secret resolver, a Vercel client and an audit writer/);
  });

  it("parses the Vercel project allowlist strictly and deduplicates approved IDs", () => {
    expect(parseAllowedVercelTargets(" project_preview_01,project_preview_01,project_dev_02 ")).toEqual([
      "project_preview_01",
      "project_dev_02",
    ]);
    expect(parseAllowedVercelTargets("")).toEqual([]);
    expect(parseAllowedVercelTargets("   ")).toEqual([]);
    expect(() => parseAllowedVercelTargets("project_preview_01,invalid/project")).toThrow(
      "VERCEL_ALLOWED_PROJECT_IDS contains an invalid project ID.",
    );
    expect(() => parseAllowedVercelTargets("project_preview_01,,project_dev_02")).toThrow(
      "VERCEL_ALLOWED_PROJECT_IDS contains an invalid project ID.",
    );
  });

  it("parses an exact WooCommerce store host allowlist and rejects local or IP hosts", () => {
    expect(parseAllowedWooCommerceStoreHosts("shop.example.com,store.example.org")).toEqual([
      "shop.example.com",
      "store.example.org",
    ]);
    expect(parseAllowedWooCommerceStoreHosts("")).toEqual([]);
    expect(() => parseAllowedWooCommerceStoreHosts("*.example.com")).toThrow(/invalid or duplicate/);
    expect(() => parseAllowedWooCommerceStoreHosts("127.0.0.1")).toThrow(/invalid or duplicate/);
    expect(() => parseAllowedWooCommerceStoreHosts("shop.example.com,shop.example.com")).toThrow(
      /invalid or duplicate/,
    );
  });

  it("validates exact browser origins and rejects wildcard or insecure remote origins", () => {
    expect(() =>
      createServerRuntime({
        env: { ADMIN_ALLOWED_ORIGINS: "*" },
      }),
    ).toThrow("invalid origin");

    expect(() =>
      createServerRuntime({
        env: { ADMIN_ALLOWED_ORIGINS: "http://admin.example.test" },
      }),
    ).toThrow("exact HTTPS origins");

    expect(() =>
      createServerRuntime({
        env: { ADMIN_ALLOWED_ORIGINS: "https://admin.example.test/path" },
      }),
    ).toThrow("exact HTTPS origins");
  });
  it("parses explicit sandbox and production Developer API quota policies", async () => {
    expect(parseDeveloperApiQuotaPolicy({})).toBeUndefined();
    const resolveQuota = parseDeveloperApiQuotaPolicy({
      DEVELOPER_API_SANDBOX_QUOTA_LIMIT: "120",
      DEVELOPER_API_PRODUCTION_QUOTA_LIMIT: "2400",
      DEVELOPER_API_QUOTA_WINDOW_MS: "60000",
    });
    await expect(resolveQuota({ environment: "sandbox" })).resolves.toEqual({
      limit: 120,
      windowDurationMs: 60_000,
    });
    await expect(resolveQuota({ environment: "production" })).resolves.toEqual({
      limit: 2400,
      windowDurationMs: 60_000,
    });
    await expect(resolveQuota({ environment: "other" })).rejects.toThrow(/environment is invalid/);
  });

  it("rejects incomplete or unsafe Developer API quota configuration", () => {
    expect(() => parseDeveloperApiQuotaPolicy({ DEVELOPER_API_SANDBOX_QUOTA_LIMIT: "120" })).toThrow(
      /requires sandbox limit/,
    );
    expect(() =>
      parseDeveloperApiQuotaPolicy({
        DEVELOPER_API_SANDBOX_QUOTA_LIMIT: "0",
        DEVELOPER_API_PRODUCTION_QUOTA_LIMIT: "2400",
        DEVELOPER_API_QUOTA_WINDOW_MS: "60000",
      }),
    ).toThrow(/positive integer/);
    expect(() =>
      parseDeveloperApiQuotaPolicy({
        DEVELOPER_API_SANDBOX_QUOTA_LIMIT: "120",
        DEVELOPER_API_PRODUCTION_QUOTA_LIMIT: "2400",
        DEVELOPER_API_QUOTA_WINDOW_MS: "999",
      }),
    ).toThrow(/at least 1000/);
  });
  it("composes MongoDB-native browser and bearer OIDC without a PostgreSQL pool", async () => {
    class FakeMongoClient {
      constructor() {
        this.collections = new Map();
      }
      async connect() {}
      db() {
        return {
          command: async (command) =>
            command.hello === 1
              ? { setName: "odei-oidc-test-rs", logicalSessionTimeoutMinutes: 30 }
              : { ok: 1 },
          collection: (name) => {
            if (!this.collections.has(name)) {
              this.collections.set(name, {
                createIndex: async () => "index-created",
                updateMany: async () => ({ modifiedCount: 0 }),
                updateOne: async () => ({ acknowledged: true, modifiedCount: 1 }),
                findOne: async () => null,
                countDocuments: async () => 0,
                findOneAndUpdate: async () => ({ value: null }),
                insertOne: async () => ({ acknowledged: true, insertedId: "oidc-test-event" }),
                deleteOne: async () => ({ deletedCount: 0 }),
                find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => [] }) }) }),
              });
            }
            return this.collections.get(name);
          },
        };
      }
      startSession() {
        return { withTransaction: async (work) => work(), endSession: async () => {} };
      }
      async close() {}
    }

    runtime = createServerRuntime({
      env: {
        NODE_ENV: "test",
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DATABASE: "odei_mongodb_oidc_runtime_test",
        ADMIN_ALLOWED_ORIGINS: "https://admin.odeiquant.example",
        OIDC_ISSUER: "https://identity.example.test",
        OIDC_CLIENT_ID: "odei-admin",
        OIDC_AUDIENCE: "odei-admin-api",
        OIDC_JWKS_URL: "https://identity.example.test/jwks",
        OIDC_CLIENT_SECRET: "server-only-test-secret",
        OIDC_AUTHORIZATION_ENDPOINT: "https://identity.example.test/authorize",
        OIDC_TOKEN_ENDPOINT: "https://identity.example.test/token",
        OIDC_JWKS_URI: "https://identity.example.test/jwks",
        OIDC_REDIRECT_URI: "https://admin.odeiquant.example/v1/auth/oidc/callback",
        OIDC_STATE_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
        OIDC_STATE_ENCRYPTION_KEY_ID: "oidc-test-key-v1",
        OIDC_REQUIRED_ACR: "urn:odei:mfa",
      },
      MongoClientClass: FakeMongoClient,
    });

    const mongo = await runtime.mongoRuntime;
    expect(runtime.sessionBootstrap).toBeDefined();
    expect(runtime.sessionSecurity).toBeDefined();
    expect(runtime.oidcLogin).toEqual(
      expect.objectContaining({
        beginLogin: expect.any(Function),
        callback: expect.objectContaining({ handle: expect.any(Function) }),
      }),
    );
    expect(runtime.workspaceInvitations).toEqual(
      expect.objectContaining({
        create: expect.any(Function),
        list: expect.any(Function),
        revoke: expect.any(Function),
      }),
    );
    expect(mongo.workspaceInvitations).toBeDefined();
    expect(runtime.server.listening).toBe(false);
  });
});
