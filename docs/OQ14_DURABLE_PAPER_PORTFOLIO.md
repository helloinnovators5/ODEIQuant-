# OQ-14 — Durable paper portfolio state

## Capability

The MongoDB runtime composes a tenant/workspace-scoped paper portfolio state store backed by two collections:

- `paper_portfolios`: one versioned current portfolio per tenant/workspace/portfolio.
- `paper_portfolio_fills`: immutable fill idempotency records.

The store supports initial portfolio creation, scoped reads and transactional fill application. A fill event and the corresponding portfolio projection are written in one MongoDB transaction. The unique fill key is `(tenantId, workspaceId, portfolioId, fillId)`; the portfolio update is guarded by the expected version. Replaying the same fill ID and payload returns the current persisted portfolio without applying the fill twice. Reusing the ID with a different payload returns a conflict. Stale versions are rejected. Insufficient cash or position fills are rejected without persisting an event.

The store uses the canonical OQ-14 `createVirtualPortfolio` and `applyFill` domain functions, preserves integer minor-unit accounting and validates persisted scope, version/fill-count consistency, positions and timestamps before returning state.

## Runtime access

After configuring `MONGODB_URI` and `MONGODB_DATABASE`, the server runtime exposes `paperPortfolioStore` (and `mongoRuntime.paperPortfolios`). The store requires a MongoDB replica set or sharded deployment because fill application uses multi-document transactions.


## Execution workflow integration and recovery

When the durable paper portfolio store is configured, `executePaperWorkflow` now reads the tenant/workspace/portfolio snapshot and uses that persisted projection as the authoritative portfolio. A new portfolio may be initialized from an empty opening portfolio only; a non-empty in-memory portfolio is never used to silently recreate missing durable history.

After the OQ-15 order aggregate records its deterministic fill event, the workflow applies the same event ID to the OQ-14 store. The portfolio store commits its fill event and projection together with optimistic version checks. If projection persistence fails after the order fill has been committed, the workflow returns `recovery_required`, never a successful portfolio result. A retry of the original idempotency key loads the filled order and replays its fill events through the portfolio store; already-applied events are idempotent and missing projections are repaired.

The order aggregate and portfolio projection are separate MongoDB transactions, not one cross-collection transaction. The durable order fill is the recovery source of truth; until replay reconciliation succeeds, the workflow explicitly reports recovery required. Live broker execution remains unavailable.

## Acceptance boundary

The paper execution workflow now wires the durable portfolio store to OQ-15 fill history and performs deterministic replay recovery. The two aggregates are still committed in separate transactions; cross-collection atomicity is not claimed. Real MongoDB replica-set crash injection, multi-order concurrent recovery, and account-reservation/ledger/settlement reconciliation remain required for full OQ-14/OQ-15 acceptance. Broker/exchange execution remains separate and no live execution is enabled.

A MongoDB replica-set integration test now exercises the full paper execution path against real MongoDB collections: it injects a failure after the durable order fill and before the portfolio projection, verifies the workflow returns `recovery_required`, retries the same idempotent request, and asserts that the fill is applied exactly once. The test is gated by `MONGODB_REPLICA_SET_TEST_URI`; a passing workflow is not evidence that the test executed unless the job logs confirm the variable was configured and the test was not skipped.
