# OQ-14 — Durable paper portfolio state

## Capability

The MongoDB runtime composes a tenant/workspace-scoped paper portfolio state store backed by two collections:

- `paper_portfolios`: one versioned current portfolio per tenant/workspace/portfolio.
- `paper_portfolio_fills`: immutable fill idempotency records.

The store supports initial portfolio creation, scoped reads and transactional fill application. A fill event and the corresponding portfolio projection are written in one MongoDB transaction. The unique fill key is `(tenantId, workspaceId, portfolioId, fillId)`; the portfolio update is guarded by the expected version. Replaying the same fill ID and payload returns the current persisted portfolio without applying the fill twice. Reusing the ID with a different payload returns a conflict. Stale versions are rejected. Insufficient cash or position fills are rejected without persisting an event.

The store uses the canonical OQ-14 `createVirtualPortfolio` and `applyFill` domain functions, preserves integer minor-unit accounting and validates persisted scope, version/fill-count consistency, positions and timestamps before returning state.

The cross-module `executePaperWorkflow` now accepts this durable store alongside the OQ-15 order store. It initializes or loads the scoped portfolio, records the order fill with a deterministic UUID event ID, then applies the same event to the portfolio store. Replays use the stored order fill event to reconcile a missing portfolio projection; the portfolio store's unique fill identity makes a retry idempotent. Optimistic version conflicts are retried a bounded number of times. A failed projection returns `recovery_required` rather than claiming the portfolio was updated.

## Runtime access

After configuring `MONGODB_URI` and `MONGODB_DATABASE`, the server runtime exposes `paperPortfolioStore` (and `mongoRuntime.paperPortfolios`). The store requires a MongoDB replica set or sharded deployment because fill application uses multi-document transactions.

## Acceptance boundary

The paper workflow now wires the durable portfolio store to the durable OQ-15 simulation order store and can recover a crash after the order fill is persisted but before the portfolio projection is applied. The order and portfolio writes are still separate MongoDB transactions, so this is idempotent recoverability rather than one atomic cross-collection commit. Real MongoDB replica-set fault-injection tests, concurrent portfolio fill stress tests, and operational recovery monitoring remain required. Broker/exchange execution remains separate, and no live execution is enabled by this store.
