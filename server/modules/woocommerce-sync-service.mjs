const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DECIMAL = /^(?:0|[1-9]\d{0,17})(?:\.\d{1,8})?$/;
const PRODUCT_STATUSES = new Set(["publish", "draft", "pending", "private"]);
const ORDER_STATUSES = new Set([
  "pending", "processing", "on-hold", "completed", "cancelled", "refunded", "failed", "trash",
]);
const STOCK_STATUSES = new Set(["instock", "outofstock", "onbackorder"]);

function readDataRecord(value, label) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const descriptors = Object.getOwnPropertyDescriptors(value);
  const record = Object.create(null);
  for (const key of Reflect.ownKeys(descriptors)) {
    const descriptor = descriptors[key];
    if (typeof key !== "string" || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only own data properties.`);
    }
    record[key] = descriptor.value;
  }
  return record;
}

function requiredUuid(value, label) {
  if (typeof value !== "string" || !UUID.test(value)) throw new TypeError(`${label} must be a UUID.`);
  return value.toLowerCase();
}

function requiredScope(value, label) {
  if (typeof value !== "string" || value.trim().length < 1 || value.length > 128) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value.trim();
}

function boundedInteger(value, label, fallback, maximum) {
  const resolved = value === undefined ? fallback : value;
  if (!Number.isSafeInteger(resolved) || resolved < 1 || resolved > maximum) {
    throw new RangeError(`${label} must be between 1 and ${maximum}.`);
  }
  return resolved;
}

function requiredString(value, label, maximum, { allowEmpty = false } = {}) {
  if (
    typeof value !== "string" ||
    value.length > maximum ||
    (!allowEmpty && value.trim().length === 0) ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    throw new TypeError(`${label} is invalid.`);
  }
  return value;
}

function decimal(value, label, { allowEmpty = false } = {}) {
  if (allowEmpty && value === "") return "";
  if (typeof value !== "string" || !DECIMAL.test(value)) {
    throw new TypeError(`${label} must be a non-negative decimal string.`);
  }
  return value;
}

function timestamp(value, label) {
  if (typeof value !== "string" || value.length > 64) throw new TypeError(`${label} is invalid.`);
  const normalized = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}Z`;
  const date = new Date(normalized);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${label} is invalid.`);
  return date.toISOString();
}

function denseArray(value, label, maximum) {
  if (!Array.isArray(value) || value.length > maximum) throw new TypeError(`${label} must be a bounded array.`);
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (let index = 0; index < value.length; index += 1) {
    const descriptor = descriptors[String(index)];
    if (!descriptor || !Object.hasOwn(descriptor, "value") || !descriptor.enumerable) {
      throw new TypeError(`${label} must be dense own data entries.`);
    }
  }
  if (Reflect.ownKeys(descriptors).some((key) => key !== "length" && !/^(0|[1-9]\d*)$/.test(String(key)))) {
    throw new TypeError(`${label} contains unsupported properties.`);
  }
  return value;
}

function projectProduct(value) {
  const row = readDataRecord(value, "WooCommerce product");
  if (!Number.isSafeInteger(row.id) || row.id < 1) throw new TypeError("WooCommerce product ID is invalid.");
  if (!PRODUCT_STATUSES.has(row.status)) throw new TypeError("WooCommerce product status is invalid.");
  const modifiedAt = timestamp(row.date_modified_gmt ?? row.date_modified, "WooCommerce product modified date");
  const stockStatus = row.stock_status ?? "instock";
  if (!STOCK_STATUSES.has(stockStatus)) throw new TypeError("WooCommerce product stock status is invalid.");
  const stockQuantity =
    row.stock_quantity === null || row.stock_quantity === undefined
      ? null
      : row.stock_quantity;
  if (stockQuantity !== null && (!Number.isSafeInteger(stockQuantity) || stockQuantity < 0)) {
    throw new TypeError("WooCommerce product stock quantity is invalid.");
  }
  const payload = Object.freeze({
    id: row.id,
    sku: requiredString(row.sku ?? "", "Product SKU", 256, { allowEmpty: true }),
    name: requiredString(row.name, "Product name", 512),
    type: requiredString(row.type ?? "simple", "Product type", 64),
    status: row.status,
    price: decimal(row.price ?? "", "Product price", { allowEmpty: true }),
    regularPrice: decimal(row.regular_price ?? "", "Product regular price", { allowEmpty: true }),
    salePrice: decimal(row.sale_price ?? "", "Product sale price", { allowEmpty: true }),
    stockStatus,
    stockQuantity,
    modifiedAt,
  });
  return Object.freeze({ externalId: row.id, sourceModifiedAt: modifiedAt, payload });
}

function projectOrderLineItem(value) {
  const row = readDataRecord(value, "WooCommerce order line item");
  const productId = row.product_id ?? 0;
  const variationId = row.variation_id ?? 0;
  if (!Number.isSafeInteger(productId) || productId < 0) throw new TypeError("Order line product ID is invalid.");
  if (!Number.isSafeInteger(variationId) || variationId < 0) throw new TypeError("Order line variation ID is invalid.");
  if (!Number.isSafeInteger(row.quantity) || row.quantity < 0 || row.quantity > 1_000_000) {
    throw new TypeError("Order line quantity is invalid.");
  }
  return Object.freeze({
    productId,
    variationId,
    quantity: row.quantity,
    name: requiredString(row.name ?? "", "Order line name", 512, { allowEmpty: true }),
    sku: requiredString(row.sku ?? "", "Order line SKU", 256, { allowEmpty: true }),
    subtotal: decimal(row.subtotal ?? "0", "Order line subtotal"),
    total: decimal(row.total ?? "0", "Order line total"),
  });
}

function projectOrder(value) {
  const row = readDataRecord(value, "WooCommerce order");
  if (!Number.isSafeInteger(row.id) || row.id < 1) throw new TypeError("WooCommerce order ID is invalid.");
  if (!ORDER_STATUSES.has(row.status)) throw new TypeError("WooCommerce order status is invalid.");
  if (typeof row.currency !== "string" || !/^[A-Z]{3}$/.test(row.currency)) {
    throw new TypeError("WooCommerce order currency is invalid.");
  }
  const createdAt = timestamp(row.date_created_gmt ?? row.date_created, "WooCommerce order created date");
  const modifiedAt = timestamp(row.date_modified_gmt ?? row.date_modified, "WooCommerce order modified date");
  const lineItems = denseArray(row.line_items, "WooCommerce order line items", 500).map(projectOrderLineItem);
  const payload = Object.freeze({
    id: row.id,
    number: requiredString(String(row.number ?? row.id), "Order number", 64),
    status: row.status,
    currency: row.currency,
    total: decimal(row.total, "Order total"),
    discountTotal: decimal(row.discount_total ?? "0", "Order discount total"),
    shippingTotal: decimal(row.shipping_total ?? "0", "Order shipping total"),
    taxTotal: decimal(row.total_tax ?? "0", "Order tax total"),
    createdAt,
    modifiedAt,
    lineItems: Object.freeze(lineItems),
  });
  return Object.freeze({ externalId: row.id, sourceModifiedAt: modifiedAt, payload });
}

export class WooCommerceSyncError extends Error {
  constructor(code, runId = null) {
    super("WooCommerce synchronization could not be completed.");
    this.name = "WooCommerceSyncError";
    this.code = code;
    this.runId = runId;
  }
}

/**
 * Bounded, idempotent WooCommerce catalog/order pull synchronization.
 * Only whitelisted non-customer fields are projected into the local mirror.
 */
export function createWooCommerceSyncService(options = {}) {
  const { restClient, storeRegistry, syncStore } = readDataRecord(
    options,
    "WooCommerce sync service options",
  );
  if (typeof storeRegistry?.getById !== "function") {
    throw new TypeError("A tenant-scoped WooCommerce store registry is required.");
  }
  if (typeof syncStore?.beginRun !== "function" || typeof syncStore?.writePage !== "function") {
    throw new TypeError("A durable WooCommerce sync store is required.");
  }
  if (
    typeof syncStore.completeRun !== "function" ||
    typeof syncStore.failRun !== "function" ||
    typeof restClient?.listProducts !== "function" ||
    typeof restClient?.listOrders !== "function"
  ) {
    throw new TypeError("WooCommerce REST and sync lifecycle methods are required.");
  }

  async function run(resource, input = {}) {
    const request = readDataRecord(input, "WooCommerce sync request");
    const storeId = requiredUuid(request.storeId, "storeId");
    const tenantId = requiredScope(request.tenantId, "tenantId");
    const workspaceId = requiredScope(request.workspaceId, "workspaceId");
    const actorId = requiredUuid(request.actorId, "actorId");
    const maxPages = boundedInteger(request.maxPages, "maxPages", 20, 100);
    const perPage = boundedInteger(request.perPage, "perPage", 100, 100);
    let runId = null;
    try {
      const store = await storeRegistry.getById({ storeId, tenantId, workspaceId });
      if (
        !store ||
        store.id !== storeId ||
        store.tenantId !== tenantId ||
        store.workspaceId !== workspaceId ||
        store.status !== "active"
      ) {
        throw new WooCommerceSyncError("STORE_NOT_ACTIVE");
      }
      const started = await syncStore.beginRun({ storeId, tenantId, workspaceId, actorId, resource });
      runId = started?.runId;
      if (typeof runId !== "string" || !UUID.test(runId)) throw new WooCommerceSyncError("SYNC_RUN_NOT_CREATED");
      let reachedEnd = false;
      for (let page = 1; page <= maxPages; page += 1) {
        const list = resource === "products" ? restClient.listProducts : restClient.listOrders;
        const raw = await list.call(restClient, {
          storeId,
          tenantId,
          workspaceId,
          page,
          perPage,
          orderBy: "id",
          order: "asc",
        });
        if (!Array.isArray(raw) || raw.length > perPage) {
          throw new WooCommerceSyncError("INVALID_UPSTREAM_PAGE", runId);
        }
        const records = raw.map(resource === "products" ? projectProduct : projectOrder);
        if (records.length > 0) {
          await syncStore.writePage({ runId, storeId, tenantId, workspaceId, resource, records });
        }
        if (raw.length < perPage) {
          reachedEnd = true;
          break;
        }
      }
      const state = reachedEnd ? "completed" : "partial";
      const result = await syncStore.completeRun({
        runId,
        storeId,
        tenantId,
        workspaceId,
        resource,
        state,
      });
      return Object.freeze({ ...result, resource, state });
    } catch (error) {
      const code =
        error instanceof WooCommerceSyncError
          ? error.code
          : typeof error?.code === "string" && /^[A-Z][A-Z0-9_]{1,63}$/.test(error.code)
            ? error.code
            : "SYNC_FAILED";
      if (runId) {
        try {
          await syncStore.failRun({ runId, storeId, tenantId, workspaceId, resource, errorCode: code });
        } catch {
          // Keep the externally visible error generic.
        }
      }
      throw new WooCommerceSyncError(code, runId);
    }
  }

  return Object.freeze({
    syncProducts: (input) => run("products", input),
    syncOrders: (input) => run("orders", input),
  });
}
