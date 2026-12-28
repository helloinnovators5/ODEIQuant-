import { randomUUID } from "node:crypto";
import { advanceSubscription, reconcileInvoice } from "../modules/billing.mjs";
import { insertPostgresAuditEvent } from "./postgres-audit.mjs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PLAN_KEY = /^[a-z0-9][a-z0-9._-]{1,63}$/;
const CURRENCY = /^[A-Z]{3}$/;
const INVOICE_NUMBER = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,63}$/;

function readRecord(value, label, keys) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const ownKeys = Reflect.ownKeys(descriptors);
  if (
    ownKeys.some(
      (key) =>
        typeof key !== "string" || !Object.hasOwn(descriptors[key], "value") || (keys && !keys.includes(key)),
    )
  ) {
    throw new TypeError(`${label} contains an accessor, symbol or unsupported field.`);
  }
  return Object.fromEntries(ownKeys.map((key) => [key, descriptors[key].value]));
}

function readUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function readMinor(value, label, { allowNegative = false } = {}) {
  if (!Number.isSafeInteger(value) || (!allowNegative && value < 0)) {
    throw new TypeError(`${label} must be a safe integer in minor currency units.`);
  }
  return value;
}

function readTimestamp(value, label, { optional = false } = {}) {
  if (optional && value === undefined) return null;
  if (!Number.isSafeInteger(value) || value < 0 || value > 8_640_000_000_000_000) {
    throw new TypeError(`${label} must be a valid epoch-millisecond timestamp.`);
  }
  return new Date(value).toISOString();
}

function normalizeInvoiceLines(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100) {
    throw new TypeError("Invoice line items must be a non-empty bounded array.");
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const keys = Reflect.ownKeys(descriptors);
  if (
    keys.length !== value.length + 1 ||
    keys.some(
      (key) =>
        key !== "length" &&
        (typeof key !== "string" ||
          !/^(0|[1-9][0-9]*)$/.test(key) ||
          Number(key) >= value.length ||
          !Object.hasOwn(descriptors[key], "value")),
    )
  ) {
    throw new TypeError("Invoice line items must be dense own data entries.");
  }
  return Array.from({ length: value.length }, (_, index) => {
    const item = readRecord(descriptors[String(index)].value, `Invoice line item ${index}`, [
      "description",
      "amountMinor",
    ]);
    if (
      Object.keys(item).length !== 2 ||
      typeof item.description !== "string" ||
      item.description.trim() === "" ||
      item.description.length > 256
    ) {
      throw new TypeError("Invoice line item metadata is invalid.");
    }
    readMinor(item.amountMinor, "line item amountMinor", { allowNegative: true });
    return Object.freeze({ description: item.description, amountMinor: item.amountMinor });
  });
}

function mapSubscription(row) {
  return Object.freeze({
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    planKey: row.plan_key,
    state: row.state,
    currency: row.currency,
    priceMinor: Number(row.price_minor),
    periodStartMs: new Date(row.period_start).getTime(),
    periodEndMs: new Date(row.period_end).getTime(),
    version: row.version,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  });
}

function mapInvoice(row) {
  return Object.freeze({
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    subscriptionId: row.subscription_id,
    invoiceNumber: row.invoice_number,
    currency: row.currency,
    lineItems: Object.freeze(row.line_items.map((item) => Object.freeze({ ...item }))),
    taxBps: row.tax_bps,
    subtotalMinor: Number(row.subtotal_minor),
    taxMinor: Number(row.tax_minor),
    totalMinor: Number(row.total_minor),
    status: row.status,
    dueAtMs: row.due_at ? new Date(row.due_at).getTime() : null,
    createdBy: row.created_by,
    createdAt: new Date(row.created_at).toISOString(),
  });
}

async function rollbackQuietly(client, open) {
  if (!open || !client) return;
  try {
    await client.query("ROLLBACK");
  } catch {
    // Preserve the sanitized domain error.
  }
}

export function createPostgresBillingStore(pool) {
  if (!pool || typeof pool.connect !== "function" || typeof pool.query !== "function") {
    throw new TypeError("A PostgreSQL pool with connect() and query() is required.");
  }

  return Object.freeze({
    async createSubscription(input = {}) {
      const data = readRecord(input, "Subscription input", [
        "tenantId",
        "workspaceId",
        "planKey",
        "currency",
        "priceMinor",
        "periodStartMs",
        "periodEndMs",
        "createdBy",
      ]);
      const tenantId = readUuid(data.tenantId, "tenantId");
      const workspaceId = readUuid(data.workspaceId, "workspaceId");
      const createdBy = readUuid(data.createdBy, "createdBy");
      if (typeof data.planKey !== "string" || !PLAN_KEY.test(data.planKey)) {
        throw new TypeError("planKey is invalid.");
      }
      if (typeof data.currency !== "string" || !CURRENCY.test(data.currency)) {
        throw new TypeError("currency must be an uppercase three-letter ISO code.");
      }
      const priceMinor = readMinor(data.priceMinor, "priceMinor");
      const periodStart = readTimestamp(data.periodStartMs, "periodStartMs");
      const periodEnd = readTimestamp(data.periodEndMs, "periodEndMs");
      if (Date.parse(periodEnd) <= Date.parse(periodStart)) {
        throw new RangeError("periodEndMs must be later than periodStartMs.");
      }

      const id = randomUUID();
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const inserted = await client.query(
          `INSERT INTO control_plane.billing_subscriptions
             (id, tenant_id, workspace_id, plan_key, state, currency, price_minor,
              period_start, period_end, created_by)
           VALUES ($1, $2, $3, $4, 'trialing', $5, $6, $7, $8, $9)
           RETURNING id, tenant_id, workspace_id, plan_key, state, currency, price_minor,
                     period_start, period_end, version, created_by, created_at, updated_at`,
          [
            id,
            tenantId,
            workspaceId,
            data.planKey,
            data.currency,
            priceMinor,
            periodStart,
            periodEnd,
            createdBy,
          ],
        );
        const row = inserted.rows[0];
        if (!row) throw new Error("Subscription insert returned no row.");
        await insertPostgresAuditEvent(client, {
          actorId: createdBy,
          action: "subscription.created",
          targetReference: `billing:subscription:${id}`,
          outcome: "success",
          metadata: { tenantId, workspaceId, planKey: data.planKey, currency: data.currency },
        });
        await client.query("COMMIT");
        open = false;
        return mapSubscription(row);
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Subscription could not be persisted.");
      } finally {
        client?.release();
      }
    },

    async getSubscription({ tenantId, workspaceId, subscriptionId } = {}) {
      const tenant = readUuid(tenantId, "tenantId");
      const workspace = readUuid(workspaceId, "workspaceId");
      const id = readUuid(subscriptionId, "subscriptionId");
      try {
        const result = await pool.query(
          `SELECT id, tenant_id, workspace_id, plan_key, state, currency, price_minor,
                  period_start, period_end, version, created_by, created_at, updated_at
             FROM control_plane.billing_subscriptions
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3`,
          [id, tenant, workspace],
        );
        return result.rows[0] ? mapSubscription(result.rows[0]) : null;
      } catch {
        throw new Error("Subscription read failed.");
      }
    },

    async transitionSubscription(input = {}) {
      const data = readRecord(input, "Subscription transition input", [
        "tenantId",
        "workspaceId",
        "subscriptionId",
        "event",
        "actorId",
        "approval",
        "nowMs",
      ]);
      const tenantId = readUuid(data.tenantId, "tenantId");
      const workspaceId = readUuid(data.workspaceId, "workspaceId");
      const subscriptionId = readUuid(data.subscriptionId, "subscriptionId");
      const actorId = readUuid(data.actorId, "actorId");
      const nowMs = data.nowMs ?? Date.now();
      if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new TypeError("nowMs is invalid.");
      let approval;
      if (data.approval !== undefined) {
        approval = readRecord(data.approval, "Billing approval", ["scope", "expiresAtMs", "approvedBy"]);
        approval.approvedBy = readUuid(approval.approvedBy, "approvedBy");
        if (approval.approvedBy === actorId) {
          throw new Error("Subscription cancellation requires a different approver.");
        }
      }
      let client;
      let open = false;
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const selected = await client.query(
          `SELECT id, tenant_id, workspace_id, plan_key, state, currency, price_minor,
                  period_start, period_end, version, created_by, created_at, updated_at
             FROM control_plane.billing_subscriptions
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
            FOR UPDATE`,
          [subscriptionId, tenantId, workspaceId],
        );
        const current = selected.rows[0];
        if (!current) throw new Error("Subscription was not found in the selected scope.");
        const transition = advanceSubscription({
          subscription: { state: current.state },
          event: data.event,
          ...(approval ? { approval } : {}),
          nowMs,
        });
        if (!transition.allowed) throw new Error("Subscription transition is not permitted.");
        const updated = await client.query(
          `UPDATE control_plane.billing_subscriptions
              SET state = $4, version = version + 1, updated_at = to_timestamp($5 / 1000.0)
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3 AND version = $6
            RETURNING id, tenant_id, workspace_id, plan_key, state, currency, price_minor,
                      period_start, period_end, version, created_by, created_at, updated_at`,
          [subscriptionId, tenantId, workspaceId, data.event, nowMs, current.version],
        );
        const row = updated.rows[0];
        if (!row) throw new Error("Subscription version changed during transition.");
        await insertPostgresAuditEvent(client, {
          actorId,
          action: `subscription.${data.event}`,
          targetReference: `billing:subscription:${subscriptionId}`,
          outcome: "success",
          metadata: { tenantId, workspaceId, from: current.state, to: data.event, version: row.version },
        });
        await client.query("COMMIT");
        open = false;
        return Object.freeze({ subscription: mapSubscription(row), transition });
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Subscription transition failed or was not authorized.");
      } finally {
        client?.release();
      }
    },

    async issueInvoice(input = {}) {
      const data = readRecord(input, "Invoice input", [
        "tenantId",
        "workspaceId",
        "subscriptionId",
        "invoiceNumber",
        "currency",
        "lineItems",
        "taxBps",
        "invoiceTotalMinor",
        "dueAtMs",
        "createdBy",
      ]);
      const tenantId = readUuid(data.tenantId, "tenantId");
      const workspaceId = readUuid(data.workspaceId, "workspaceId");
      const subscriptionId = readUuid(data.subscriptionId, "subscriptionId");
      const createdBy = readUuid(data.createdBy, "createdBy");
      if (typeof data.invoiceNumber !== "string" || !INVOICE_NUMBER.test(data.invoiceNumber)) {
        throw new TypeError("invoiceNumber is invalid.");
      }
      if (typeof data.currency !== "string" || !CURRENCY.test(data.currency)) {
        throw new TypeError("currency must be an uppercase three-letter ISO code.");
      }
      const lineItems = normalizeInvoiceLines(data.lineItems);
      const reconciliation = reconcileInvoice({
        lineItems,
        taxBps: data.taxBps,
        invoiceTotalMinor: data.invoiceTotalMinor,
      });
      if (!reconciliation.reconciled)
        throw new Error("Invoice total does not reconcile to its line items and tax.");
      const dueAt = readTimestamp(data.dueAtMs, "dueAtMs", { optional: true });
      const lines = lineItems;
      let client;
      let open = false;
      const id = randomUUID();
      try {
        client = await pool.connect();
        await client.query("BEGIN");
        open = true;
        const subscription = await client.query(
          `SELECT id, currency, state
             FROM control_plane.billing_subscriptions
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3
            FOR UPDATE`,
          [subscriptionId, tenantId, workspaceId],
        );
        const current = subscription.rows[0];
        if (!current || current.currency !== data.currency || current.state === "cancelled") {
          throw new Error("Invoice subscription is missing, cancelled or uses another currency.");
        }
        const inserted = await client.query(
          `INSERT INTO control_plane.billing_invoices
             (id, tenant_id, workspace_id, subscription_id, invoice_number, currency,
              line_items, tax_bps, subtotal_minor, tax_minor, total_minor, status, due_at, created_by)
           VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, 'issued', $12, $13)
           RETURNING id, tenant_id, workspace_id, subscription_id, invoice_number, currency,
                     line_items, tax_bps, subtotal_minor, tax_minor, total_minor, status,
                     due_at, created_by, created_at`,
          [
            id,
            tenantId,
            workspaceId,
            subscriptionId,
            data.invoiceNumber,
            data.currency,
            JSON.stringify(lines),
            data.taxBps ?? 0,
            reconciliation.subtotalMinor,
            reconciliation.taxMinor,
            reconciliation.expectedTotalMinor,
            dueAt,
            createdBy,
          ],
        );
        const row = inserted.rows[0];
        if (!row) throw new Error("Invoice insert returned no row.");
        await insertPostgresAuditEvent(client, {
          actorId: createdBy,
          action: "invoice.issued",
          targetReference: `billing:invoice:${id}`,
          outcome: "success",
          metadata: {
            tenantId,
            workspaceId,
            subscriptionId,
            invoiceNumber: data.invoiceNumber,
            currency: data.currency,
            totalMinor: reconciliation.expectedTotalMinor,
          },
        });
        await client.query("COMMIT");
        open = false;
        return mapInvoice(row);
      } catch {
        await rollbackQuietly(client, open);
        throw new Error("Invoice could not be issued or reconciled.");
      } finally {
        client?.release();
      }
    },

    async getInvoice({ tenantId, workspaceId, invoiceId } = {}) {
      const tenant = readUuid(tenantId, "tenantId");
      const workspace = readUuid(workspaceId, "workspaceId");
      const id = readUuid(invoiceId, "invoiceId");
      try {
        const result = await pool.query(
          `SELECT id, tenant_id, workspace_id, subscription_id, invoice_number, currency,
                  line_items, tax_bps, subtotal_minor, tax_minor, total_minor, status,
                  due_at, created_by, created_at
             FROM control_plane.billing_invoices
            WHERE id = $1 AND tenant_id = $2 AND workspace_id = $3`,
          [id, tenant, workspace],
        );
        return result.rows[0] ? mapInvoice(result.rows[0]) : null;
      } catch {
        throw new Error("Invoice read failed.");
      }
    },
  });
}
