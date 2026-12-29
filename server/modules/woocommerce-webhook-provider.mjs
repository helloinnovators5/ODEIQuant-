import { createWooCommerceWebhookVerifier } from "./woocommerce-webhook-verifier.mjs";

function readOwnDataRecord(value, label, allowedFields) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  ) {
    throw new TypeError(`${label} must be a plain data record.`);
  }
  const record = Object.create(null);
  for (const key of Reflect.ownKeys(value)) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (
      typeof key !== "string" ||
      !allowedFields.has(key) ||
      !descriptor ||
      !Object.hasOwn(descriptor, "value")
    ) {
      throw new TypeError(`${label} must contain only supported own data properties.`);
    }
    record[key] = descriptor.value;
  }
  return record;
}

function readSourceHeader(headers) {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) return null;
  const matches = Object.keys(headers).filter((key) => key.toLowerCase() === "x-wc-webhook-source");
  if (matches.length !== 1) return null;
  const [key] = matches;
  const descriptor = Object.getOwnPropertyDescriptor(headers, key);
  if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
  return typeof descriptor.value === "string" ? descriptor.value : null;
}

/**
 * Compose WooCommerce's raw-body signature verifier with the active store
 * registry and an operator-owned, idempotent downstream event dispatcher.
 * No credentials are persisted or logged by this adapter.
 */
export function createWooCommerceWebhookProvider(options = {}) {
  const { storeRegistry, secretResolver, dispatch } = readOwnDataRecord(
    options,
    "WooCommerce provider options",
    new Set(["storeRegistry", "secretResolver", "dispatch"]),
  );
  const storeLookup = storeRegistry?.resolveActiveStoreForWebhook;
  const resolveSecret = secretResolver?.resolve;
  if (typeof storeLookup !== "function") {
    throw new TypeError("An active WooCommerce store registry is required.");
  }
  if (typeof resolveSecret !== "function") {
    throw new TypeError("A server-side WooCommerce webhook secret resolver is required.");
  }
  if (typeof dispatch !== "function") {
    throw new TypeError("An idempotent WooCommerce event dispatcher is required.");
  }

  return Object.freeze({
    providerId: "woocommerce",
    async verifyRequest(input = {}) {
      const { headers, rawBody } = readOwnDataRecord(
        input,
        "WooCommerce webhook request",
        new Set(["headers", "rawBody"]),
      );
      const source = readSourceHeader(headers);
      if (!source) return Object.freeze({ verified: false });
      let store;
      try {
        store = await storeLookup.call(storeRegistry, { storeUrl: source });
      } catch {
        return Object.freeze({ verified: false });
      }
      if (!store || store.status !== "active") return Object.freeze({ verified: false });

      let secret;
      try {
        secret = await resolveSecret.call(secretResolver, store.webhookSecretReference);
      } catch {
        return Object.freeze({ verified: false });
      }
      let verifier;
      try {
        verifier = createWooCommerceWebhookVerifier({
          secret,
          expectedSource: store.storeUrl,
        });
      } catch {
        return Object.freeze({ verified: false });
      }
      const result = await verifier.verifyRequest({ headers, rawBody });
      if (result.verified !== true) return result;
      return Object.freeze({
        verified: true,
        eventId: result.eventId,
        payload: Object.freeze({
          ...result.payload,
          store: Object.freeze({
            id: store.id,
            tenantId: store.tenantId,
            workspaceId: store.workspaceId,
          }),
        }),
      });
    },
    async dispatch(input = {}) {
      return dispatch(input);
    },
  });
}
