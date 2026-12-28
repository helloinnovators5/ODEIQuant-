# OQ-23 — Persistent subscription and invoice store

**Status:** implementation PR; not production-accepted.  
**Scope:** PostgreSQL persistence foundation for tenant/workspace-scoped subscription lifecycle and issued invoices.

## Implemented in this change

- Adds migration `026_oq23_persistent_billing.sql` with subscription and invoice tables.
- Enforces tenant/workspace consistency through composite foreign keys.
- Persists subscription plan, state, currency, integer minor-unit price, billing period and optimistic version.
- Persists invoice line items, tax basis points, recomputed subtotal/tax/total, issue status and optional due date.
- Adds `createPostgresBillingStore(pool)` with tenant/workspace-scoped reads, row-locked state transitions, independent approver checks for cancellation, and transactional audit writes.
- Invoice issuance re-computes totals using the existing exact-arithmetic domain function and refuses a mismatch before persistence.
- Exposes the store through the server runtime when PostgreSQL is configured.

## Explicit non-goals and remaining work

This change does **not** provide a payment gateway, card/bank collection, recurring billing scheduler, dunning, refunds, tax jurisdiction calculation, customer portal, email delivery, accounting settlement, or webhook-driven payment confirmation. It does not mark invoices paid. Provider integration must remain a separate, idempotent and reconciled workstream.

Before production acceptance, add API authorization/routes and frontend wiring; verify tenant/workspace RBAC at the mutation boundary; add migration-backed integration tests; add idempotent invoice issuance and concurrency/replay tests; implement provider-specific payment events only after credentials, legal and operational gates; and validate tax/invoice numbering requirements for each supported jurisdiction.

## Verification required

The PR must pass Vite CI, Browser E2E, PostgreSQL migration tests, MongoDB replica-set integration tests and CodeQL. A passing PR validates the new code path and migration suite, not a fully operational billing service.
