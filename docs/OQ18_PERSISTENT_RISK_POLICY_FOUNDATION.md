# OQ-18 Persistent Risk Policy Foundation

## Scope

Migration `011_oq18_persistent_risk_policy_foundation.sql` establishes a tenant/workspace-scoped persistence boundary for risk policy state.

- Every existing and newly created workspace receives an initial policy.
- Initial state is fail-closed: kill switch enabled, execution disabled, and all numeric limits set to zero.
- Monetary limits use PostgreSQL `numeric`, not floating-point storage.
- Drawdown is represented as a fraction in the inclusive range 0–1.
- Policy changes are represented by immutable, monotonically versioned events.
- An event is accepted only when its actor is an active administrator with active membership in the active tenant and workspace.
- The event trigger updates the current policy projection in the same database transaction.
- Direct updates/deletes to the current projection are rejected; policy event history rejects UPDATE, DELETE and TRUNCATE.

## Important security and operational limits

This is a persistence foundation, not an enabled trading control. The current application runtime does not yet read this policy as a mandatory authorization gate on order creation, approval, submission, fills, or broker adapters. No HTTP route or UI is added by this migration. No policy change workflow is exposed.

The optional `change_request_id` field is a provenance link only; this migration does not independently prove that the linked request is approved for the exact policy payload. The application service must enforce separation of duties, exact request fingerprint binding, fresh authorization, idempotency, transaction-bound audit, and the required approval count before it inserts a policy event.

Until that service and mandatory execution-path integration are implemented and tested:
- Keep broker routing and live execution disabled.
- Treat missing policy state, stale policy versions, database errors, and unavailable risk evaluation as deny.
- Do not mark OQ-18 as built or verified.
- Do not interpret a policy row or passing schema test as evidence of runtime risk enforcement.

## Verification added

The PostgreSQL invariant suite checks default fail-closed state, event-driven projection, sequential version enforcement, active-membership enforcement, direct-state mutation rejection, and append-only event history. CI must pass on this branch before this foundation is accepted.


## Authoritative account snapshot read

The MongoDB account reservation adapter now exposes `getAccount({ tenantId, workspaceId, accountId })`. It reads only the exact scoped account record, validates the required cash, exposure, position and risk fields, returns a frozen snapshot, and returns `null` when no account record exists. It deliberately permits reading stopped or disabled accounts so operators can inspect their state; reservation creation and commit continue to enforce their own active/risk-clear gates.

This is a read primitive, not proof that the execution workflow consumes the snapshot. The execution workflow still needs an end-to-end integration that reserves, rechecks and releases/commits capacity safely for supported order directions, with portfolio/fill reconciliation. Do not mark account-wide execution operational until those tests and trusted reconciliation writers exist.
