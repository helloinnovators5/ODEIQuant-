import { describe, expect, it } from "vitest";
import { createPostgresWooCommerceStoreRegistry } from "./postgres-woocommerce-stores.mjs";

const actorId = "00000000-0000-4000-8000-000000000071";
const tenantId = "00000000-0000-4000-8000-000000000072";
const workspaceId = "00000000-0000-4000-8000-000000000073";
const storeId = "00000000-0000-4000-8000-000000000074";
const now = "2026-12-27T00:00:00.000Z";

function storeRow(overrides = {}) {
  return {
    id: storeId,
    tenant_id: tenantId,
    workspace_id: workspaceId,
    store_url: "https://shop.example.com/wp",
    consumer_key_reference: "vault://odei/shop/consumer-key",
    consumer_secret_reference: "vault://odei/shop/consumer-secret",
    webhook_secret_reference: "vault://odei/shop/webhook-secret",
    status: "active",
    created_by: actorId,
    created_at: now,
    updated_at: now,
    ...overrides,
  };
}

function mockPool({ rows = [storeRow()], adminRows = [{ id: actorId }], failAudit = false } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
      if (sql.includes("FROM control_plane.admin_users")) return { rows: adminRows };
      if (sql.includes("INSERT INTO control_plane.woocommerce_stores")) {
        return {
          rows: [
            storeRow({
              id: values[0],
              store_url: values[3],
              consumer_key_reference: values[4],
              consumer_secret_reference: values[5],
              webhook_secret_reference: values[6],
            }),
          ],
        };
      }
      if (sql.includes("UPDATE control_plane.woocommerce_stores")) {
        if (sql.includes("consumer_key_reference =")) {
          return {
            rows: [
              storeRow({
                consumer_key_reference: values[3],
                consumer_secret_reference: values[4],
                webhook_secret_reference: values[5],
              }),
            ],
          };
        }
        return { rows: [storeRow({ status: values[3] })] };
      }
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        if (failAudit) throw new Error("audit unavailable");
        return { rows: [{ id: "00000000-0000-4000-8000-000000000075", occurred_at: now }] };
      }
      throw new Error("Unexpected SQL in WooCommerce registry test.");
    },
    release() {},
  };
  return {
    calls,
    pool: {
      connect: async () => client,
      query: async (sql, values = []) => {
        calls.push({ sql, values });
        if (sql.includes("FROM control_plane.woocommerce_stores")) return { rows };
        throw new Error("Unexpected pool query in WooCommerce registry test.");
      },
    },
  };
}

describe("PostgreSQL WooCommerce store registry", () => {
  it("rejects accessor-backed registration fields without invoking getters or connecting", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    let getterCalled = false;
    const unsafe = {
      tenantId,
      workspaceId,
      storeUrl: "https://shop.example.com/wp",
      consumerKeyReference: "vault://odei/shop/consumer-key",
      consumerSecretReference: "vault://odei/shop/consumer-secret",
      webhookSecretReference: "vault://odei/shop/webhook-secret",
      actorId,
    };
    Object.defineProperty(unsafe, "storeUrl", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "https://shop.example.com/wp";
      },
    });
    await expect(registry.register(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.calls).toHaveLength(0);
  });

  it("rejects inherited lookup options and accessor-backed status options", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const inherited = Object.assign(Object.create({ tenantId }), { storeId, workspaceId });
    await expect(registry.getById(inherited)).rejects.toThrow(/plain data record/);
    expect(mock.calls).toHaveLength(0);

    let getterCalled = false;
    const unsafe = { storeId, tenantId, workspaceId, actorId, status: "suspended" };
    Object.defineProperty(unsafe, "status", {
      enumerable: true,
      get() {
        getterCalled = true;
        return "suspended";
      },
    });
    await expect(registry.setStatus(unsafe)).rejects.toThrow(/own data properties/);
    expect(getterCalled).toBe(false);
    expect(mock.calls).toHaveLength(0);
  });

  it("registers a tenant/workspace-scoped store and persists only secret references", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const result = await registry.register({
      tenantId,
      workspaceId,
      storeUrl: "https://shop.example.com/wp/",
      consumerKeyReference: "vault://odei/shop/consumer-key",
      consumerSecretReference: "vault://odei/shop/consumer-secret",
      webhookSecretReference: "vault://odei/shop/webhook-secret",
      actorId,
    });

    expect(result.storeUrl).toBe("https://shop.example.com/wp");
    expect(result.status).toBe("active");
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.woocommerce_stores"))).toBe(
      true,
    );
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    const insert = mock.calls.find((call) =>
      call.sql.includes("INSERT INTO control_plane.woocommerce_stores"),
    );
    expect(insert.values).toContain("vault://odei/shop/consumer-key");
    expect(insert.values).not.toContain("ck_live_actual_secret");
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });

  it("rejects persisted stores whose host has since been removed from the allowlist", async () => {
    const mock = mockPool({ rows: [storeRow({ store_url: "https://retired.example.com/wp" })] });
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });

    await expect(registry.getById({ storeId, tenantId, workspaceId })).rejects.toThrow(/lookup failed/);
    await expect(registry.listForWorkspace({ tenantId, workspaceId })).rejects.toThrow(/listing failed/);
  });

  it("rejects stores whose host is not on the explicit allowlist", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(
      registry.register({
        tenantId,
        workspaceId,
        storeUrl: "https://unapproved.example.com",
        consumerKeyReference: "vault://odei/shop/consumer-key",
        consumerSecretReference: "vault://odei/shop/consumer-secret",
        webhookSecretReference: "vault://odei/shop/webhook-secret",
        actorId,
      }),
    ).rejects.toThrow(/HTTPS/);
    expect(mock.calls).toHaveLength(0);
  });

  it("rejects non-HTTPS URLs and credential-bearing URLs before database access", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const base = {
      tenantId,
      workspaceId,
      consumerKeyReference: "vault://odei/shop/consumer-key",
      consumerSecretReference: "vault://odei/shop/consumer-secret",
      webhookSecretReference: "vault://odei/shop/webhook-secret",
      actorId,
    };
    await expect(registry.register({ ...base, storeUrl: "http://shop.example.com" })).rejects.toThrow(
      /HTTPS/,
    );
    await expect(
      registry.register({ ...base, storeUrl: "https://user:pass@shop.example.com" }),
    ).rejects.toThrow(/HTTPS/);
    expect(mock.calls).toHaveLength(0);
  });

  it("rejects accessor-backed and malformed persisted store rows without invoking getters", async () => {
    const unsafeRow = storeRow();
    let getterCalled = false;
    Object.defineProperty(unsafeRow, "tenant_id", {
      enumerable: true,
      get() {
        getterCalled = true;
        return tenantId;
      },
    });
    const unsafeMock = mockPool({ rows: [unsafeRow] });
    const unsafeRegistry = createPostgresWooCommerceStoreRegistry(unsafeMock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(unsafeRegistry.getById({ storeId, tenantId, workspaceId })).rejects.toThrow(/lookup failed/);
    expect(getterCalled).toBe(false);

    const malformedMock = mockPool({ rows: [storeRow({ updated_at: "not-a-date" })] });
    const malformedRegistry = createPostgresWooCommerceStoreRegistry(malformedMock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(malformedRegistry.listForWorkspace({ tenantId, workspaceId })).rejects.toThrow(
      /listing failed/,
    );
  });

  it("resolves exactly one active webhook store by canonical URL and fails closed on ambiguity", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const resolved = await registry.resolveActiveStoreForWebhook({
      storeUrl: "https://shop.example.com/wp/",
    });
    expect(resolved).toMatchObject({
      id: storeId,
      tenantId,
      workspaceId,
      status: "active",
      webhookSecretReference: "vault://odei/shop/webhook-secret",
    });
    expect(mock.calls.at(-1).values).toEqual(["https://shop.example.com/wp"]);
    expect(mock.calls.at(-1).sql).toContain("status = 'active'");
    expect(mock.calls.at(-1).sql).toContain("LIMIT 2");

    const ambiguous = mockPool({
      rows: [
        storeRow(),
        storeRow({
          id: "00000000-0000-4000-8000-000000000099",
          tenant_id: "tenant-other",
          workspace_id: "workspace-other",
        }),
      ],
    });
    const ambiguousRegistry = createPostgresWooCommerceStoreRegistry(ambiguous.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(
      ambiguousRegistry.resolveActiveStoreForWebhook({ storeUrl: "https://shop.example.com/wp" }),
    ).resolves.toBeNull();
  });

  it("rejects unapproved webhook source hosts before database lookup", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(
      registry.resolveActiveStoreForWebhook({ storeUrl: "https://attacker.example/wp" }),
    ).rejects.toThrow(/HTTPS/);
    expect(mock.calls).toHaveLength(0);
  });

  it("filters store listing by exact tenant and workspace with a bounded limit", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const listed = await registry.listForWorkspace({ tenantId, workspaceId, limit: 20 });
    expect(listed).toHaveLength(1);
    expect(mock.calls[0].values).toEqual([tenantId, workspaceId, 20]);
    await expect(registry.listForWorkspace({ tenantId, workspaceId, limit: 101 })).rejects.toThrow(/limit/);
  });

  it("rotates opaque secret references transactionally without auditing secret values", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const updated = await registry.rotateSecretReferences({
      storeId,
      tenantId,
      workspaceId,
      actorId,
      consumerKeyReference: "vault://odei/shop/key-v2",
      consumerSecretReference: "vault://odei/shop/secret-v2",
      webhookSecretReference: "vault://odei/shop/webhook-v2",
    });
    expect(updated.consumerKeyReference).toBe("vault://odei/shop/key-v2");
    expect(updated.consumerSecretReference).toBe("vault://odei/shop/secret-v2");
    expect(updated.webhookSecretReference).toBe("vault://odei/shop/webhook-v2");
    const audit = mock.calls.find((call) => call.sql.includes("INSERT INTO control_plane.audit_events"));
    expect(audit.values.join(" ")).toContain("woocommerce.store.secret_references_rotated");
    expect(audit.values.join(" ")).not.toContain("vault://odei/shop/secret-v2");
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });

  it("rolls back secret-reference rotation when the audit write fails", async () => {
    const mock = mockPool({ failAudit: true });
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(
      registry.rotateSecretReferences({
        storeId,
        tenantId,
        workspaceId,
        actorId,
        consumerKeyReference: "vault://odei/shop/key-v3",
        consumerSecretReference: "vault://odei/shop/secret-v3",
        webhookSecretReference: "vault://odei/shop/webhook-v3",
      }),
    ).rejects.toThrow(/could not be rotated/);
    expect(mock.calls.some((call) => call.sql === "ROLLBACK")).toBe(true);
    expect(mock.calls.some((call) => call.sql === "COMMIT")).toBe(false);
  });

  it("denies secret-reference rotation for an inactive administrator", async () => {
    const mock = mockPool({ adminRows: [] });
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    await expect(
      registry.rotateSecretReferences({
        storeId,
        tenantId,
        workspaceId,
        actorId,
        consumerKeyReference: "vault://odei/shop/key-v3",
        consumerSecretReference: "vault://odei/shop/secret-v3",
        webhookSecretReference: "vault://odei/shop/webhook-v3",
      }),
    ).rejects.toThrow();
    expect(mock.calls.some((call) => call.sql.includes("UPDATE control_plane.woocommerce_stores"))).toBe(
      false,
    );
    expect(mock.calls.some((call) => call.sql === "ROLLBACK")).toBe(true);
  });

  it("changes store status transactionally and audits the operation", async () => {
    const mock = mockPool();
    const registry = createPostgresWooCommerceStoreRegistry(mock.pool, {
      allowedHosts: ["shop.example.com"],
    });
    const updated = await registry.setStatus({
      storeId,
      tenantId,
      workspaceId,
      actorId,
      status: "suspended",
    });
    expect(updated.status).toBe("suspended");
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });
});
