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
