# OQ-14 — Durable paper portfolio state

## Capability

The MongoDB runtime composes a tenant/workspace-scoped paper portfolio state store backed by two collections:

- `paper_portfolios`: one versioned current portfolio per tenant/workspace/portfolio.
- `paper_portfolio_fills`: immutable fill idempotency records.

The store supports initial portfolio creation, scoped reads and transactional fill application. A fill event and the corresponding portfolio projection are written in one MongoDB transaction. The unique fill key is `(tenantId, workspaceId, portfolioId, fillId)`; the portfolio update is guarded by the expected version. Replaying the same fill ID and payload returns the current persisted portfolio without applying the fill twice. Reusing the ID with a different payload returns a conflict. Stale versions are rejected. Insufficient cash or position fills are rejected without persisting an event.

The store uses the canonical OQ-14 `createVirtualPortfolio` and `applyFill` domain functions, preserves integer minor-unit accounting and validates persisted scope, version/fill-count consistency, positions and timestamps before returning state.

## Runtime access

After configuring `MONGODB_URI` and `MONGODB_DATABASE`, the server runtime exposes `paperPortfolioStore` (and `mongoRuntime.paperPortfolios`). The store requires a MongoDB replica set or sharded deployment because fill application uses multi-document transactions.

## Acceptance boundary

This is a durable portfolio state primitive, not end-to-end execution reconciliation. The existing `executePaperWorkflow` is not yet wired to use this store for every fill or crash-recovery replay. Broker/exchange execution remains separate, and no live execution is enabled by this store. The next integration step is to make the order-fill event and paper portfolio projection recoverable together through the OQ-15 order lifecycle, then prove crash/replay behavior against a real MongoDB replica set.
