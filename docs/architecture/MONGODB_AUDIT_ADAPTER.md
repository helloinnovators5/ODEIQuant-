# MongoDB append-only audit adapter

`createMongoAuditWriter` provides the MongoDB counterpart to the transitional
PostgreSQL audit writer.

- Validates actor, action, target, outcome and request identity.
- Redacts sensitive metadata keys and bounds depth, item count and encoded size.
- Appends immutable event documents with generated IDs, UTC timestamps and a
  schema version.
- Supports a caller-owned MongoDB transaction session so audit insertion can
  commit or roll back with the associated business mutation.
- Exposes no update or delete methods.

The adapter does not itself establish database-level immutability. Production
MongoDB credentials must deny update/delete on the audit collection, and the
collection validator and indexes must be installed before readiness. This
When MongoDB is configured, `server/runtime.mjs` composes this adapter as the MongoDB audit writer. The transitional PostgreSQL audit writer is used only on the non-MongoDB legacy path. This source-level composition does not prove a production MongoDB connection or database-level denial of audit update/delete operations.


## Runtime composition correction — 1 January 2027

The previous statement above that this adapter is not wired into `server/runtime.mjs` is stale. Current runtime composition selects the MongoDB audit writer when `MONGODB_URI` is configured; the transitional PostgreSQL audit writer is used only on the non-MongoDB legacy path. The normal Node entrypoint and Nitro Vercel route inject the official MongoDB driver. This is source-level composition, not production connection evidence: the Vercel environment inventory currently contains no MongoDB variables, and database credentials must still deny update/delete on the audit collection.
