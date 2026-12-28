import { describe, expect, it } from "vitest";
import { createPostgresBillingStore } from "./postgres-billing.mjs";

const tenantId = "00000000-0000-4000-8000-000000000101";
const workspaceId = "00000000-0000-4000-8000-000000000102";
const adminId = "00000000-0000-4000-8000-000000000103";
const approverId = "00000000-0000-4000-8000-000000000104";
const subscriptionId = "00000000-0000-4000-8000-000000000105";
const invoiceId = "00000000-0000-4000-8000-000000000106";
const timestamp = new Date("2026-12-01T00:00:00.000Z");

function subscriptionRow(overrides = {}) {
  return {
    id: subscriptionId,
    tenant_id: tenantId,
    workspace_id: workspaceId,
    plan_key: "quant-pro",
    state: "active",
    currency: "USD",
    price_minor: "12000",
    period_start: timestamp,
    period_end: new Date("2027-01-01T00:00:00.000Z"),
    version: 1,
    created_by: adminId,
    created_at: timestamp,
    updated_at: timestamp,
    ...overrides,
  };
}

function invoiceRow(overrides = {}) {
  return {
    id: invoiceId,
    tenant_id: tenantId,
    workspace_id: workspaceId,
    subscription_id: subscriptionId,
    invoice_number: "INV-2026-001",
    currency: "USD",
    line_items: [{ description: "Quant Pro", amountMinor: 10_000 }],
    tax_bps: 2_000,
    subtotal_minor: "10000",
    tax_minor: "2000",
    total_minor: "12000",
    status: "issued",
    due_at: null,
    created_by: adminId,
    created_at: timestamp,
    ...overrides,
  };
}

function mockPool({ subscription = subscriptionRow(), invoice = invoiceRow() } = {}) {
  const calls = [];
  let released = false;
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [] };
      if (sql.includes("INSERT INTO control_plane.audit_events")) {
        return { rows: [{ id: adminId, occurred_at: timestamp }] };
      }
      if (sql.includes("INSERT INTO control_plane.billing_subscriptions")) {
        return { rows: [subscriptionRow({ id: values[0], state: "trialing", plan_key: values[3] })] };
      }
      if (sql.includes("FROM control_plane.billing_subscriptions") && sql.includes("FOR UPDATE")) {
        return { rows: subscription ? [subscription] : [] };
      }
      if (sql.includes("UPDATE control_plane.billing_subscriptions")) {
        return { rows: [subscriptionRow({ state: values[3], version: 2, updated_at: new Date(values[4]) })] };
      }
      if (sql.includes("INSERT INTO control_plane.billing_invoices")) {
        return {
          rows: [
            invoiceRow({
              id: values[0],
              invoice_number: values[4],
              currency: values[5],
              line_items: JSON.parse(values[6]),
              tax_bps: values[7],
              subtotal_minor: String(values[8]),
              tax_minor: String(values[9]),
              total_minor: String(values[10]),
              due_at: values[11],
              created_by: values[12],
            }),
          ],
        };
      }
      throw new Error("Unexpected billing SQL.");
    },
    release() {
      released = true;
    },
  };
  return {
    pool: {
      connect: async () => client,
      query: async (sql, values = []) => {
        calls.push({ sql, values });
        if (sql.includes("FROM control_plane.billing_subscriptions")) {
          return { rows: subscription ? [subscription] : [] };
        }
        if (sql.includes("FROM control_plane.billing_invoices")) {
          return { rows: invoice ? [invoice] : [] };
        }
        throw new Error("Unexpected billing pool query.");
      },
    },
    calls,
    wasReleased: () => released,
  };
}

describe("PostgreSQL OQ-23 billing persistence", () => {
  it("creates a tenant/workspace-scoped subscription with an atomic audit event", async () => {
    const mock = mockPool();
    const store = createPostgresBillingStore(mock.pool);
    const result = await store.createSubscription({
      tenantId,
      workspaceId,
      planKey: "quant-pro",
      currency: "USD",
      priceMinor: 12_000,
      periodStartMs: timestamp.getTime(),
      periodEndMs: new Date("2027-01-01T00:00:00.000Z").getTime(),
      createdBy: adminId,
    });

    expect(result).toMatchObject({
      tenantId,
      workspaceId,
      planKey: "quant-pro",
      state: "trialing",
      currency: "USD",
      priceMinor: 12_000,
    });
    expect(
      mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.billing_subscriptions")),
    ).toBe(true);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
    expect(mock.wasReleased()).toBe(true);
  });

  it("reads a subscription only within the requested tenant and workspace", async () => {
    const mock = mockPool();
    const store = createPostgresBillingStore(mock.pool);
    const result = await store.getSubscription({ tenantId, workspaceId, subscriptionId });
    expect(result).toMatchObject({ id: subscriptionId, tenantId, workspaceId, state: "active" });
    expect(mock.calls[0].values).toEqual([subscriptionId, tenantId, workspaceId]);
  });

  it("transitions a subscription under row lock and requires a distinct cancellation approver", async () => {
    const mock = mockPool({ subscription: subscriptionRow({ state: "active" }) });
    const store = createPostgresBillingStore(mock.pool);
    const result = await store.transitionSubscription({
      tenantId,
      workspaceId,
      subscriptionId,
      event: "cancelled",
      actorId: adminId,
      approval: {
        scope: "billing:approve",
        expiresAtMs: timestamp.getTime() + 60_000,
        approvedBy: approverId,
      },
      nowMs: timestamp.getTime(),
    });
    expect(result.subscription.state).toBe("cancelled");
    expect(result.subscription.version).toBe(2);
    expect(mock.calls.some((call) => call.sql.includes("FOR UPDATE"))).toBe(true);
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.wasReleased()).toBe(true);
  });

  it("rejects self-approved cancellation before opening a database connection", async () => {
    const mock = mockPool();
    const store = createPostgresBillingStore(mock.pool);
    await expect(
      store.transitionSubscription({
        tenantId,
        workspaceId,
        subscriptionId,
        event: "cancelled",
        actorId: adminId,
        approval: {
          scope: "billing:approve",
          expiresAtMs: timestamp.getTime() + 60_000,
          approvedBy: adminId,
        },
        nowMs: timestamp.getTime(),
      }),
    ).rejects.toThrow(/different approver/);
    expect(mock.calls).toHaveLength(0);
  });

  it("issues only reconciled invoices in the subscription currency and audits the issue atomically", async () => {
    const mock = mockPool({ subscription: subscriptionRow({ state: "active" }) });
    const store = createPostgresBillingStore(mock.pool);
    const result = await store.issueInvoice({
      tenantId,
      workspaceId,
      subscriptionId,
      invoiceNumber: "INV-2026-001",
      currency: "USD",
      lineItems: [{ description: "Quant Pro", amountMinor: 10_000 }],
      taxBps: 2_000,
      invoiceTotalMinor: 12_000,
      createdBy: adminId,
    });
    expect(result).toMatchObject({
      tenantId,
      workspaceId,
      subscriptionId,
      invoiceNumber: "INV-2026-001",
      status: "issued",
      subtotalMinor: 10_000,
      taxMinor: 2_000,
      totalMinor: 12_000,
    });
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.billing_invoices"))).toBe(
      true,
    );
    expect(mock.calls.some((call) => call.sql.includes("INSERT INTO control_plane.audit_events"))).toBe(true);
    expect(mock.calls.at(-1).sql).toBe("COMMIT");
  });

  it("rejects unreconciled invoices and accessor-backed lines before database writes", async () => {
    const mock = mockPool();
    const store = createPostgresBillingStore(mock.pool);
    await expect(
      store.issueInvoice({
        tenantId,
        workspaceId,
        subscriptionId,
        invoiceNumber: "INV-2026-002",
        currency: "USD",
        lineItems: [{ description: "Quant Pro", amountMinor: 10_000 }],
        taxBps: 2_000,
        invoiceTotalMinor: 11_999,
        createdBy: adminId,
      }),
    ).rejects.toThrow(/does not reconcile/);
    let getterCalled = false;
    const line = { amountMinor: 10_000 };
    Object.defineProperty(line, "description", {
      enumerable: true,
      get() {
        getterCalled = true;
        throw new Error("must not execute");
      },
    });
    await expect(
      store.issueInvoice({
        tenantId,
        workspaceId,
        subscriptionId,
        invoiceNumber: "INV-2026-003",
        currency: "USD",
        lineItems: [line],
        taxBps: 0,
        invoiceTotalMinor: 10_000,
        createdBy: adminId,
      }),
    ).rejects.toThrow(/accessor/);
    expect(getterCalled).toBe(false);
    expect(mock.calls).toHaveLength(0);
  });

  it("reads invoices within the selected tenant and workspace", async () => {
    const mock = mockPool();
    const store = createPostgresBillingStore(mock.pool);
    const result = await store.getInvoice({ tenantId, workspaceId, invoiceId });
    expect(result).toMatchObject({ id: invoiceId, tenantId, workspaceId, totalMinor: 12_000 });
    expect(mock.calls[0].values).toEqual([invoiceId, tenantId, workspaceId]);
  });
});
