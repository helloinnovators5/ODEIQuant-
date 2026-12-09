# MongoDB execution idempotency adapter

- Status: Implemented adapter; runtime integration pending
- Scope: OQ-11 execution-intent reservation for the OQ-11/OQ-14/OQ-15 paper workflow

## Behaviour

`server/adapters/mongodb-execution-idempotency.mjs` implements the existing
`idempotencyStore.reserve()` contract using a MongoDB collection. The reservation
key is the compound scope `tenantId + workspaceId + idempotencyKey`. A unique
compound index arbitrates concurrent upserts across application processes.
Canonical JSON hashing makes object property order irrelevant while detecting a
different intent under a reused key. Duplicate-key races are resolved by reading
the winning reservation. Database errors fail closed.

Before enabling the adapter, call `ensureIndexes()` and wait for it to succeed.
The application must use a MongoDB deployment that enforces unique indexes.
Do not catch connection, write-concern, or index errors and continue in memory.

## Explicit limits

This change persists idempotency reservations only. It does not yet persist OMS
orders, portfolios, fills, or append-only execution events, and it does not make
the paper workflow atomic across those aggregates. The adapter is not wired into
`server/runtime.mjs`; the current runtime still uses PostgreSQL for the admin
control plane and does not configure MongoDB. No MongoDB URI, credential, or
production database has been supplied or verified. Do not mark OQ-11/OQ-14/OQ-15
as production complete on the basis of this adapter.

The next migration step is a MongoDB client lifecycle and runtime configuration,
followed by transaction-backed order/portfolio/event persistence and integration
tests against a replica-set MongoDB deployment. Keep live broker execution disabled.
