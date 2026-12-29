# WooCommerce durable webhook provider

## What is implemented

The WooCommerce webhook provider composes the existing exact-raw-body HMAC verifier with the PostgreSQL store registry and a server-side secret resolver.

- Resolves the canonical X-WC-Webhook-Source to an active store.
- Requires exactly one active registry match. If multiple tenants/workspaces registered the same URL, resolution fails closed rather than guessing ownership.
- Resolves only the store's opaque webhook-secret reference at verification time; secret bytes are not persisted in PostgreSQL or included in the verified envelope.
- Verifies the exact raw request bytes, HMAC signature, delivery UUID and WooCommerce event metadata.
- Adds the resolved store ID, tenant ID and workspace ID to the durable inbox payload.
- Delegates downstream effects to an operator-owned dispatcher. The dispatcher receives the durable worker's stable idempotency key and must use it for all external side effects.

## Operator composition

An operator-managed provider module can construct the provider using:

- storeRegistry: createPostgresWooCommerceStoreRegistry(...), with the explicit store-host allowlist.
- secretResolver: a server-only resolver such as the Vault KV v2 resolver.
- dispatch: an application-specific, idempotent handler for supported WooCommerce topics.

Export the resulting provider in the webhookProviders array consumed by worker:webhook-inbox. Keep credentials and provider modules server-side. Do not expose consumer keys, webhook secrets, or raw request payloads in logs.

## Important boundaries

This adapter does not implement product/order synchronization, outbound WooCommerce API operations, webhook subscription provisioning, business-specific order mapping, retries to external systems or reconciliation. The dispatcher is intentionally injected rather than pretending generic order processing is complete. Production acceptance still requires configured Vault references, an active store, an operator provider module, a deployed worker, monitored dead-letter/retry handling and end-to-end idempotency tests against a real WooCommerce test store.
## Scoped WooCommerce REST read client

The server-side `createWooCommerceRestClient` provides bounded read-only access to the WooCommerce REST API v3 for products and orders. Each call re-resolves the store by store ID, tenant and workspace, requires active status, checks the registered hostname against an explicit allowlist, and resolves consumer key/secret bytes from the secret provider at request time. It uses HTTPS, Basic authentication, GET-only endpoints, redirect rejection, request timeouts, bounded pagination and a 2 MiB response limit enforced while streaming the response. Errors contain safe codes and never echo upstream response bodies or credentials.

Example operator composition:

```js
const commerceApi = createWooCommerceRestClient({
  storeRegistry,
  secretResolver,
  allowedHosts: ["shop.example.com"],
});
const orders = await commerceApi.listOrders({ storeId, tenantId, workspaceId, page: 1, perPage: 50 });
```

This is a read-only API capability, not automatic synchronization. It does not create/update/delete WooCommerce resources, map WooCommerce data into ODEI domain records, schedule incremental syncs, or provide cursor checkpoints/reconciliation. Those remain separate acceptance work.

## Server runtime composition

The server runtime can now compose this provider directly when both `woocommerceWebhookSecretResolver` and `woocommerceWebhookDispatch` are injected into `createServerRuntime`. The runtime requires PostgreSQL, MongoDB, and a non-empty `WOOCOMMERCE_ALLOWED_STORE_HOSTS` allowlist; it rejects partial configuration and duplicate registration of the `woocommerce` provider. Verified HTTP deliveries are persisted through the existing durable webhook inbox, and the injected dispatcher is registered with the lease-based inbox worker.

This removes the need for a separately exported provider module for this integration path, but it does not remove the need to supply a server-side secret resolver and a correctly idempotent application dispatcher. The runtime exposes configured provider IDs for diagnostics. A successful ingress response means the verified delivery was queued, not that downstream order/product processing completed.
