import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createAdminServer } from "./app.mjs";

let server;
let baseUrl;
let records;

function moduleRecords() {
  return Array.from({ length: 24 }, (_, index) => ({
    id: `OQ-${String(index + 1).padStart(2, "0")}`,
    name: `Module ${index + 1}`,
    status: index === 0 ? "Verified built" : "Not started",
    owner: "Platform",
    health: "unknown",
    evidence: index === 0 ? [
      "implementation_deployed",
      "unit_tests",
      "integration_tests",
      "security_review",
      "acceptance_signoff",
      "runtime_health",
    ].map((kind) => ({
      kind,
      outcome: kind === "acceptance_signoff" ? "approved" : kind === "runtime_health" ? "healthy" : "pass",
      reference: `ci://evidence/${kind}`,
      recordedAt: "2026-12-04T00:00:00.000Z",
    })) : [],
    secretValue: "must never leave the adapter",
  }));
}

async function start(options = {}) {
  server = createAdminServer({
    auditWriter: { write: async () => ({ auditEventId: "test-audit-id", occurredAt: "2026-12-04T00:00:00.000Z" }) },
    ...options,
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

beforeEach(async () => {
  records = moduleRecords();
});

afterEach(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

describe("administrative HTTP foundation", () => {
  it("serves a minimal public liveness response with security headers and request correlation", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok" });
    expect(response.headers.get("x-request-id")).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
  });

  it("keeps readiness closed until an explicit dependency probe succeeds", async () => {
    await start({ readiness: async () => false });
    const response = await fetch(`${baseUrl}/v1/ready`);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "not_ready" });
  });

  it("does not expose administrative routes when identity adapters are absent", async () => {
    await start();
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("AUTHENTICATION_UNAVAILABLE");
  });

  it("fails closed when the audit writer is missing or unavailable", async () => {
    let authenticated = false;
    await start({
      auditWriter: null,
      authenticate: async () => { authenticated = true; return { subject: "admin-1" }; },
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("AUDIT_UNAVAILABLE");
    expect(authenticated).toBe(false);
  });

  it("records unauthenticated denials before returning 401", async () => {
    const events = [];
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async () => null,
      authorize: async () => true,
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(401);
    expect(events).toHaveLength(1);
    expect(events[0].action).toBe("admin.read.denied");
    expect(events[0].outcome).toBe("denied");
    expect(events[0].actorId).toBeNull();
    expect(events[0].targetReference).toBe("/v1/admin/dashboard");
    expect(events[0].requestId).toBe(response.headers.get("x-request-id"));
  });

  it("records successful administrative reads before returning data", async () => {
    const events = [];
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(200);
    expect(events).toHaveLength(1);
    expect(events[0].action).toBe("admin.read.succeeded");
    expect(events[0].outcome).toBe("success");
    expect(events[0].actorId).toBe("00000000-0000-4000-8000-000000000051");
    expect(events[0].metadata.totalModules).toBe(24);
  });

  it("rejects unauthenticated administrative reads", async () => {
    await start({ authenticate: async () => null, authorize: async () => true });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("rejects principals without the administrative read permission", async () => {
    await start({ authenticate: async () => ({ subject: "user-1" }), authorize: async () => false });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("computes MAD counts from the authoritative registry and projects only approved fields", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async (_principal, permission) => permission === "admin:read",
      registry: { getModules: async () => records },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.totalModules).toBe(24);
    expect(body.verifiedBuilt).toBe(1);
    expect(body.remaining).toBe(23);
    expect(body.completionPercent).toBe(4);
    expect(body.source).toBe("authoritative-registry");
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);

    const modulesResponse = await fetch(`${baseUrl}/v1/admin/modules?q=OQ-02`);
    const modulesBody = await modulesResponse.json();
    expect(modulesBody.total).toBe(1);
    expect(modulesBody.items[0].id).toBe("OQ-02");
    expect(JSON.stringify(modulesBody)).not.toContain("must never leave");
    expect(JSON.stringify(modulesBody)).not.toContain("secretValue");
  });

  it("validates module filters and refuses malformed authoritative registries", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    const invalidFilter = await fetch(`${baseUrl}/v1/admin/modules?status=unknown`);
    expect(invalidFilter.status).toBe(400);

    records.pop();
    const invalidRegistry = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(invalidRegistry.status).toBe(503);
    expect((await invalidRegistry.json()).error.code).toBe("REGISTRY_UNAVAILABLE");
  });

  it("refuses to count a Verified built module without all six evidence categories", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      registry: { getModules: async () => records },
    });
    records[0].evidence = records[0].evidence.filter((item) => item.kind !== "security_review");
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("REGISTRY_UNAVAILABLE");
  });

  it("does not report readiness when identity or registry adapters are missing", async () => {
    await start({ readiness: async () => true });
    const response = await fetch(`${baseUrl}/v1/ready`);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: "not_ready" });
  });

  it("does not disclose adapter exceptions in administrative responses", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      registry: { getModules: async () => { throw new Error("database password leaked"); } },
    });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`);
    expect(response.status).toBe(503);
    const body = await response.text();
    expect(body).not.toContain("database password");
    expect(body).toContain("Authoritative module data is unavailable.");
  });

  it("serves audited configuration metadata without exposing secret values", async () => {
    const events = [];
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:configuration:read",
      configurationRegistry: {
        getVariables: async () => [{
          name: "VERCEL_TOKEN",
          classification: "secret",
          scope: "odeiquant-admin",
          environment: "preview",
          secretReference: "secret://opaque/vercel-token",
          targets: ["vercel-preview"],
          syncState: "synced",
          lastSyncedAt: "2026-12-04T00:00:00.000Z",
          secretValue: "must-never-be-returned",
        }],
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/configuration/variables`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0].secretReference).toBe("secret://opaque/vercel-token");
    expect(JSON.stringify(body)).not.toContain("must-never-be-returned");
    expect(JSON.stringify(body)).not.toContain("secretValue");
    expect(events[0].action).toBe("admin.configuration.read.succeeded");
    expect(events[0].metadata.returnedCount).toBe(1);
  });

  it("requires the dedicated configuration read permission", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async (_principal, permission) => permission === "admin:read",
      configurationRegistry: { getVariables: async () => [] },
    });
    const response = await fetch(`${baseUrl}/v1/admin/configuration/variables`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("serves audited synthetic demo-data metadata with consistent global state", async () => {
    const events = [];
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:demo-data:read",
      demoDataRegistry: {
        getSnapshot: async () => ({
          enabled: true,
          visible: false,
          datasets: [{
            id: "00000000-0000-4000-8000-000000000091",
            scopeId: "integration-tests",
            synthetic: true,
            state: "hidden",
            createdAt: "2026-12-04T00:00:00.000Z",
          }],
        }),
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/demo-data`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.enabled).toBe(true);
    expect(body.visible).toBe(false);
    expect(body.datasets[0].synthetic).toBe(true);
    expect(events[0].action).toBe("admin.demo_data.read.succeeded");
  });

  it("rejects demo-data summaries that contradict the underlying dataset states", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      demoDataRegistry: {
        getSnapshot: async () => ({ enabled: false, visible: false, datasets: [{
          id: "00000000-0000-4000-8000-000000000092",
          scopeId: "integration-tests",
          synthetic: true,
          state: "ready",
        }] }),
      },
    });
    const response = await fetch(`${baseUrl}/v1/admin/demo-data`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("DEMO_DATA_UNAVAILABLE");
  });

  it("serves an audited, allowlisted change-request approval queue", async () => {
    const events = [];
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async () => ({ adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => permission === "admin:change_request:read",
      changeRequestService: {
        listRequests: async ({ state, limit }) => {
          expect(state).toBe("awaiting-approval");
          expect(limit).toBe(100);
          return [{
            id: "00000000-0000-4000-8000-000000000061",
            requesterId: "00000000-0000-4000-8000-000000000051",
            operation: "environment_variable.sync",
            targetReference: "vercel:preview:odei",
            requestFingerprint: "a".repeat(64),
            changeReason: "Update preview configuration after review.",
            state: "awaiting-approval",
            createdAt: "2026-12-04T00:00:00.000Z",
            updatedAt: "2026-12-04T00:00:00.000Z",
            approvalCount: 0,
            payload: { secretReference: "secret://must-not-be-returned" },
            idempotencyKey: "must-not-be-returned",
          }];
        },
      },
    });

    const response = await fetch(`${baseUrl}/v1/admin/change-requests?state=awaiting-approval`);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.items).toHaveLength(1);
    expect(body.items[0].operation).toBe("environment_variable.sync");
    expect(JSON.stringify(body)).not.toContain("secret://");
    expect(JSON.stringify(body)).not.toContain("idempotencyKey");
    expect(events[0].action).toBe("admin.change_request.list.succeeded");
    expect(events[0].metadata.returnedCount).toBe(1);
  });

  it("requires the dedicated change-request read permission", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async (_principal, permission) => permission === "admin:read",
      changeRequestService: { listRequests: async () => [] },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`);
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("FORBIDDEN");
  });

  it("fails closed on malformed change-request summaries", async () => {
    await start({
      authenticate: async () => ({ subject: "admin-1" }),
      authorize: async () => true,
      changeRequestService: {
        listRequests: async () => [{
          id: "not-a-uuid",
          requesterId: "00000000-0000-4000-8000-000000000051",
          operation: "environment_variable.sync",
          targetReference: "vercel:preview:odei",
          requestFingerprint: "invalid",
          changeReason: "Review the request.",
          state: "awaiting-approval",
          createdAt: "invalid",
          updatedAt: "invalid",
          approvalCount: 0,
        }],
      },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`);
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("CHANGE_REQUESTS_UNAVAILABLE");
  });

  it("keeps every documented change-request mutation route explicitly disabled and audited", async () => {
    const events = [];
    const checkedPermissions = [];
    let serviceCalls = 0;
    const mutation = async () => { serviceCalls += 1; };
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async () => ({ subject: "verified-admin-subject", adminUserId: "00000000-0000-4000-8000-000000000051" }),
      authorize: async (_principal, permission) => { checkedPermissions.push(permission); return true; },
      changeRequestService: {
        createRequest: mutation,
        decideRequest: mutation,
        cancelRequest: mutation,
      },
    });

    const paths = [
      "/v1/admin/change-requests",
      "/v1/admin/change-requests/00000000-0000-4000-8000-000000000061/decision",
      "/v1/admin/change-requests/00000000-0000-4000-8000-000000000061/cancel",
    ];
    for (const path of paths) {
      const response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requesterId: "attacker-controlled", decision: "approved" }),
      });
      expect(response.status).toBe(503);
      expect((await response.json()).error.code).toBe("MUTATION_SECURITY_NOT_CONFIGURED");
    }

    expect(serviceCalls).toBe(0);
    expect(checkedPermissions).toEqual([
      "admin:change_request:create",
      "admin:change_request:decide",
      "admin:change_request:cancel",
    ]);
    expect(events).toHaveLength(3);
    expect(events.every((event) => event.actorId === "00000000-0000-4000-8000-000000000051")).toBe(true);
    expect(events.every((event) => event.action === "admin.change_request.mutation.disabled")).toBe(true);
    expect(events.every((event) => event.metadata.reason === "session_bound_csrf_verifier_not_configured")).toBe(true);
  });

  it("denies unauthenticated and unprivileged mutation attempts before the disabled-route response", async () => {
    const events = [];
    let serviceCalls = 0;
    await start({
      auditWriter: { write: async (event) => { events.push(event); } },
      authenticate: async (request) => request.headers.authorization === "Bearer valid"
        ? { subject: "verified-admin-subject", adminUserId: "00000000-0000-4000-8000-000000000051" }
        : null,
      authorize: async (_principal, permission) => permission === "admin:change_request:create",
      changeRequestService: { createRequest: async () => { serviceCalls += 1; } },
    });

    const unauthenticated = await fetch(`${baseUrl}/v1/admin/change-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(unauthenticated.status).toBe(401);

    const forbidden = await fetch(`${baseUrl}/v1/admin/change-requests/00000000-0000-4000-8000-000000000061/decision`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer valid" },
      body: "{}",
    });
    expect(forbidden.status).toBe(403);
    expect(serviceCalls).toBe(0);
    expect(events.map((event) => event.outcome)).toEqual(["denied", "denied"]);
    expect(events[0].metadata.reason).toBe("unauthenticated");
    expect(events[1].metadata.permission).toBe("admin:change_request:decide");
  });

  it("does not acknowledge disabled mutations when the audit writer is unavailable", async () => {
    await start({
      auditWriter: { write: async () => { throw new Error("audit unavailable"); } },
      changeRequestService: { createRequest: async () => { throw new Error("must not run"); } },
    });
    const response = await fetch(`${baseUrl}/v1/admin/change-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("AUDIT_UNAVAILABLE");
  });

  it("answers allowlisted browser preflight requests for bearer-authenticated GETs", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://admin.odeiquant.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
      },
    });

    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");
    expect(response.headers.get("access-control-allow-origin")).toBe("https://admin.odeiquant.example");
    expect(response.headers.get("access-control-allow-credentials")).toBe("true");
    expect(response.headers.get("access-control-allow-methods")).toBe("GET, OPTIONS");
    expect(response.headers.get("access-control-allow-headers")).toContain("Authorization");
    expect(response.headers.get("access-control-max-age")).toBe("600");
    expect(response.headers.get("vary")).toContain("Access-Control-Request-Headers");
  });

  it("rejects preflight methods, headers and paths outside the read-only API surface", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const origin = "https://admin.odeiquant.example";
    const post = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "POST" },
    });
    expect(post.status).toBe(405);
    expect((await post.json()).error.code).toBe("CORS_METHOD_NOT_ALLOWED");

    const unknownHeader = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: {
        Origin: origin,
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization, x-untrusted-header",
      },
    });
    expect(unknownHeader.status).toBe(400);
    expect((await unknownHeader.json()).error.code).toBe("CORS_HEADER_NOT_ALLOWED");

    const unknownPath = await fetch(`${baseUrl}/v1/admin/write-secrets`, {
      method: "OPTIONS",
      headers: { Origin: origin, "Access-Control-Request-Method": "GET" },
    });
    expect(unknownPath.status).toBe(404);
  });

  it("rejects preflight requests from origins outside the allowlist", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const response = await fetch(`${baseUrl}/v1/admin/dashboard`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://attacker.example",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization",
      },
    });
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("ORIGIN_NOT_ALLOWED");
  });

  it("allows only explicitly configured browser origins", async () => {
    await start({ allowedOrigins: ["https://admin.odeiquant.example"] });
    const denied = await fetch(`${baseUrl}/v1/health`, { headers: { Origin: "https://attacker.example" } });
    expect(denied.status).toBe(403);
    const allowed = await fetch(`${baseUrl}/v1/health`, { headers: { Origin: "https://admin.odeiquant.example" } });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://admin.odeiquant.example");
    expect(allowed.headers.get("access-control-allow-credentials")).toBe("true");
  });
});
