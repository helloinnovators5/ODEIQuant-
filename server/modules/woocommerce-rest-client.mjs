const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const ORDER_STATUSES = new Set([
  "pending",
  "processing",
  "on-hold",
  "completed",
  "cancelled",
  "refunded",
  "failed",
  "trash",
]);
const PRODUCT_STATUSES = new Set(["publish", "draft", "pending", "private"]);
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

function readOwnDataRecord(value, label, allowedKeys) {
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
    if (typeof key !== "string" || !allowedKeys.has(key) || !Object.hasOwn(descriptor, "value")) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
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

function requiredReference(value, label) {
  if (typeof value !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{2,255}$/.test(value)) {
    throw new TypeError(`${label} must be an opaque secret reference.`);
  }
  return value;
}

function parseStoreUrl(value, allowedHosts) {
  if (typeof value !== "string" || value.length > 2_048) {
    throw new TypeError("The registered WooCommerce store URL is invalid.");
  }
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new TypeError("The registered WooCommerce store URL is invalid.");
  }
  if (
    url.protocol !== "https:" ||
    !HOST.test(url.hostname) ||
    !allowedHosts.has(url.hostname.toLowerCase()) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.port && url.port !== "443")
  ) {
    throw new TypeError("The registered WooCommerce store URL is not allowed.");
  }
  url.pathname = url.pathname.replace(/\/+$/, "");
  return url;
}

function boundedInteger(value, label, fallback, maximum) {
  const resolved = value === undefined ? fallback : value;
  if (!Number.isSafeInteger(resolved) || resolved < 1 || resolved > maximum) {
    throw new RangeError(`${label} must be an integer from 1 to ${maximum}.`);
  }
  return resolved;
}

function resourceId(value) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new TypeError("WooCommerce resource ID must be a positive safe integer.");
  }
  return value;
}

export class WooCommerceApiError extends Error {
  constructor(code, status = 0) {
    super("WooCommerce API request failed.");
    this.name = "WooCommerceApiError";
    this.code = code;
    this.status = status;
  }
}

async function readBoundedResponse(response) {
  if (typeof response.body?.getReader !== "function") {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > MAX_RESPONSE_BYTES) {
      throw new WooCommerceApiError("RESPONSE_TOO_LARGE", response.status);
    }
    return text;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = Buffer.from(value);
      totalBytes += chunk.length;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new WooCommerceApiError("RESPONSE_TOO_LARGE", response.status);
      }
      chunks.push(chunk);
    }
  } catch (error) {
    if (error instanceof WooCommerceApiError) throw error;
    throw new WooCommerceApiError("RESPONSE_READ_FAILED", response.status);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/**
 * Read-only WooCommerce REST API client. Credentials are resolved per request,
 * never persisted here, and never included in thrown errors or logs.
 */
export function createWooCommerceRestClient(options = {}) {
  const {
    storeRegistry,
    secretResolver,
    fetchImpl = globalThis.fetch,
    allowedHosts = [],
    timeoutMs = 10_000,
  } = readOwnDataRecord(
    options,
    "WooCommerce REST client options",
    new Set(["storeRegistry", "secretResolver", "fetchImpl", "allowedHosts", "timeoutMs"]),
  );
  if (typeof storeRegistry?.getById !== "function") {
    throw new TypeError("A tenant-scoped WooCommerce store registry is required.");
  }
  if (typeof secretResolver?.resolve !== "function") {
    throw new TypeError("A server-side WooCommerce secret resolver is required.");
  }
  if (typeof fetchImpl !== "function") throw new TypeError("A server-side fetch implementation is required.");
  if (!Array.isArray(allowedHosts) || allowedHosts.length < 1 || allowedHosts.length > 500) {
    throw new TypeError("An explicit non-empty WooCommerce host allowlist is required.");
  }
  const hosts = new Set(
    allowedHosts.map((host) => {
      if (typeof host !== "string" || host !== host.toLowerCase() || !HOST.test(host)) {
        throw new TypeError("The WooCommerce host allowlist contains an invalid hostname.");
      }
      return host;
    }),
  );
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1_000 || timeoutMs > 60_000) {
    throw new RangeError("timeoutMs must be between 1000 and 60000.");
  }

  async function resolveStore(input) {
    const { storeId, tenantId, workspaceId } = readOwnDataRecord(
      input,
      "WooCommerce store scope",
      new Set(["storeId", "tenantId", "workspaceId"]),
    );
    const id = requiredUuid(storeId, "storeId");
    const tenant = requiredScope(tenantId, "tenantId");
    const workspace = requiredScope(workspaceId, "workspaceId");
    let store;
    try {
      store = await storeRegistry.getById({ storeId: id, tenantId: tenant, workspaceId: workspace });
    } catch {
      throw new WooCommerceApiError("STORE_LOOKUP_FAILED");
    }
    if (
      !store ||
      store.id !== id ||
      store.tenantId !== tenant ||
      store.workspaceId !== workspace ||
      store.status !== "active"
    ) {
      throw new WooCommerceApiError("STORE_NOT_ACTIVE", 404);
    }
    const baseUrl = parseStoreUrl(store.storeUrl, hosts);
    const keyReference = requiredReference(store.consumerKeyReference, "consumerKeyReference");
    const secretReference = requiredReference(store.consumerSecretReference, "consumerSecretReference");
    let consumerKey;
    let consumerSecret;
    try {
      [consumerKey, consumerSecret] = await Promise.all([
        secretResolver.resolve(keyReference),
        secretResolver.resolve(secretReference),
      ]);
    } catch {
      throw new WooCommerceApiError("CREDENTIAL_RESOLUTION_FAILED");
    }
    if (
      typeof consumerKey !== "string" ||
      consumerKey.length < 8 ||
      consumerKey.length > 512 ||
      /[\r\n]/.test(consumerKey) ||
      typeof consumerSecret !== "string" ||
      consumerSecret.length < 8 ||
      consumerSecret.length > 512 ||
      /[\r\n]/.test(consumerSecret)
    ) {
      throw new WooCommerceApiError("CREDENTIAL_RESOLUTION_FAILED");
    }
    return { baseUrl, consumerKey, consumerSecret };
  }

  async function request(input, resource, id, query = {}) {
    const { storeId, tenantId, workspaceId } = readOwnDataRecord(
      input,
      "WooCommerce API request",
      new Set(["storeId", "tenantId", "workspaceId", "page", "perPage", "status", "productId", "orderId"]),
    );
    const { baseUrl, consumerKey, consumerSecret } = await resolveStore({ storeId, tenantId, workspaceId });
    const path = id === undefined ? resource : `${resource}/${resourceId(id)}`;
    const url = new URL(`${baseUrl.pathname.replace(/\/$/, "")}/wp-json/wc/v3/${path}`, baseUrl.origin);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    const authorization = Buffer.from(`${consumerKey}:${consumerSecret}`, "utf8").toString("base64");
    let response;
    try {
      response = await fetchImpl(url, {
        method: "GET",
        headers: {
          accept: "application/json",
          authorization: `Basic ${authorization}`,
        },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new WooCommerceApiError("NETWORK_OR_TIMEOUT");
    }
    const declaredLength = response.headers?.get?.("content-length");
    if (declaredLength && (!/^\d+$/.test(declaredLength) || Number(declaredLength) > MAX_RESPONSE_BYTES)) {
      throw new WooCommerceApiError("RESPONSE_TOO_LARGE", response.status);
    }
    const text = await readBoundedResponse(response);
    if (!response.ok) {
      const code =
        response.status === 401 || response.status === 403
          ? "AUTHORIZATION_FAILED"
          : response.status === 429
            ? "RATE_LIMITED"
            : response.status >= 500
              ? "UPSTREAM_UNAVAILABLE"
              : "UPSTREAM_REJECTED";
      throw new WooCommerceApiError(code, response.status);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new WooCommerceApiError("INVALID_JSON_RESPONSE", response.status);
    }
    if (resource === "products" || resource === "orders") {
      if (
        id === undefined ? !Array.isArray(data) : !data || typeof data !== "object" || Array.isArray(data)
      ) {
        throw new WooCommerceApiError("INVALID_RESPONSE_SHAPE", response.status);
      }
    }
    return data;
  }

  return Object.freeze({
    async validateReadAccess(input = {}) {
      const { storeId, tenantId, workspaceId } = readOwnDataRecord(
        input,
        "WooCommerce credential validation scope",
        new Set(["storeId", "tenantId", "workspaceId"]),
      );
      const products = await request(
        { storeId, tenantId, workspaceId },
        "products",
        undefined,
        { page: 1, per_page: 1 },
      );
      if (!Array.isArray(products)) {
        throw new WooCommerceApiError("INVALID_RESPONSE_SHAPE");
      }
      return Object.freeze({
        valid: true,
        permission: "read",
        checkedResource: "products",
      });
    },
    async listProducts(input = {}) {
      const { page, perPage, status } = readOwnDataRecord(
        input,
        "WooCommerce product listing options",
        new Set(["storeId", "tenantId", "workspaceId", "page", "perPage", "status"]),
      );
      if (status !== undefined && !PRODUCT_STATUSES.has(status)) {
        throw new TypeError("WooCommerce product status is invalid.");
      }
      return request(input, "products", undefined, {
        page: boundedInteger(page, "page", 1, 10_000),
        per_page: boundedInteger(perPage, "perPage", 50, 100),
        status,
      });
    },
    async getProduct(input = {}) {
      const { productId } = readOwnDataRecord(
        input,
        "WooCommerce product lookup options",
        new Set(["storeId", "tenantId", "workspaceId", "productId"]),
      );
      return request(input, "products", resourceId(productId));
    },
    async listOrders(input = {}) {
      const { page, perPage, status } = readOwnDataRecord(
        input,
        "WooCommerce order listing options",
        new Set(["storeId", "tenantId", "workspaceId", "page", "perPage", "status"]),
      );
      if (status !== undefined && !ORDER_STATUSES.has(status)) {
        throw new TypeError("WooCommerce order status is invalid.");
      }
      return request(input, "orders", undefined, {
        page: boundedInteger(page, "page", 1, 10_000),
        per_page: boundedInteger(perPage, "perPage", 50, 100),
        status,
      });
    },
    async getOrder(input = {}) {
      const { orderId } = readOwnDataRecord(
        input,
        "WooCommerce order lookup options",
        new Set(["storeId", "tenantId", "workspaceId", "orderId"]),
      );
      return request(input, "orders", resourceId(orderId));
    },
  });
}
