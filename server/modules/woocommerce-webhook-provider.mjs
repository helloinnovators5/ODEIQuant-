import { createWooCommerceWebhookVerifier } from "./woocommerce-webhook-verifier.mjs";

function readSourceHeader(headers) {
  if (!headers || typeof headers !== "object" || Array.isArray(headers)) return null;
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() !== "x-wc-webhook-source") continue;
    const descriptor = Object.getOwnPropertyDescriptor(headers, key);
    if (!descriptor || !Object.hasOwn(descriptor, "value")) return null;
    return typeof descriptor.value === "string" ? descriptor.value : null;
  }
  return null;
}

/**
 * Compose WooCommerce's raw-body signature verifier with the active store
 * registry and an operator-owned, idempotent downstream event dispatcher.
 * No credentials are persisted or logged by this adapter.
 */
export function createWooCommerceWebhookProvider(options = {}) {
  const { storeRegistry, secretResolver, dispatch } = options;
  if (typeof storeRegistry?.resolveActiveStoreForWebhook !== "function") {
    throw new TypeError("An active WooCommerce store registry is required.");
  }
  if (typeof secretResolver?.resolve !== "function") {
    throw new TypeError("A server-side WooCommerce webhook secret resolver is required.");
  }
  if (typeof dispatch !== "function") {
    throw new TypeError("An idempotent WooCommerce event dispatcher is required.");
  }

  return Object.freeze({
    providerId: "woocommerce",
    async verifyRequest({ headers, rawBody } = {}) {
      const source = readSourceHeader(headers);
      if (!source) return Object.freeze({ verified: false });
      let store;
      try {
        store = await storeRegistry.resolveActiveStoreForWebhook({ storeUrl: source });
      } catch {
        return Object.freeze({ verified: false });
      }
      if (!store || store.status !== "active") return Object.freeze({ verified: false });

      let secret;
      try {
        secret = await secretResolver.resolve(store.webhookSecretReference);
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
