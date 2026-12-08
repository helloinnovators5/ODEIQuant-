# Control-plane database platform — Architecture Decision Record

- Status: Superseded by [MongoDB as the native datastore](MONGODB_NATIVE_DATASTORE.md) (2026-12-07)
- Date: 2026-12-07
- Decision owners: ODEI Quant project maintainers
- Supersedes, for the administrative control plane only: blueprint §6.1, §12.1 and §34 statements that MongoDB is the primary operational database

> **Superseded — retained for history only.** This record's decision was withdrawn by the owner:
> MongoDB is the native datastore platform-wide, with no control-plane carve-out. Read the
> PostgreSQL description below as the state of the code, not as an accepted platform decision.
> The binding record is [MongoDB as the native datastore](MONGODB_NATIVE_DATASTORE.md).

## 1. Context

The Version 1.0 blueprint mandates a "MongoDB-native operational data architecture" and keeps MongoDB as the primary operational database, with a specialised time-series/analytical store for high-volume market data. The Version 2.0 supplement adds mandatory MAC/MAD control-plane requirements: configuration metadata with opaque secret references, four-eyes approval, idempotent jobs and append-only audit evidence.

The repository has implemented its first persistence layer as **PostgreSQL 16** (`database/migrations/001`–`006`) while the requirement register still named MongoDB. That contradiction is resolved here rather than left implicit.

## 2. Decision

The administrative control plane uses PostgreSQL as its system of record. *(Withdrawn — see the
supersession notice above. This describes the code that exists, not the accepted datastore.)*

1. `database/migrations/*.sql` and `server/adapters/postgres-*.mjs` are the authoritative implementation for the control plane.
2. The blueprint's MongoDB mandate is **not** withdrawn for the wider operational domain (users, strategies, orders, positions, portfolios). It remains an open, unimplemented target-state requirement for those domains.
3. High-volume market data is still expected to use a specialised analytical/time-series store; PostgreSQL is not proposed for tick storage.
4. Any future MongoDB introduction for operational collections requires its own ADR and a documented boundary between the two stores (no dual writes without an explicit outbox/transactional strategy).

## 3. Rationale and trade-offs

- The control plane's core invariants are relational: foreign keys between change requests and approvals, uniqueness of role assignments, and append-only audit tables.
- The blueprint's own V2 requirements — separation of duties, immutable decision fingerprints, legal state transitions, "Verified built" gated on six evidence categories — are easiest to enforce with database triggers and constraints. The implemented triggers reject self-approval, mutate-proof the request payload, and refuse a `Verified built` transition without complete evidence.
- Migration checksums, advisory-lock serialisation and SQL regression tests give CI-verifiable evidence that the authorities specified in `docs/REQUIREMENTS_TRACEABILITY_MASTER.md` demand.
- Trade-off: the platform now runs two data technologies over its lifetime if operational collections later adopt MongoDB. That cost is accepted because the control plane and the operational domain have different consistency and access patterns, and because separate stores keep administrative audit data away from high-churn trading documents.
- Trade-off: a relational schema is less flexible for evolving market/strategy documents. That is why the decision is explicitly scoped to the control plane.

## 4. Rejected alternatives

- **Keep MongoDB for the control plane.** Rejected: two-key uniqueness, cross-collection transactional approvals and append-only table-level enforcement would need application-only guarantees, weakening the "database-level gate" evidence the register requires.
- **Silently continue PostgreSQL without an ADR.** Rejected: it leaves the requirement register and the repository mutually contradictory, which the "evidence-driven status" and "no claim without evidence" invariants forbid.
- **PostgreSQL for everything, including ticks.** Rejected: the blueprint's storage-separation rule stands; analytical storage is a separate decision.

## 5. Consequences and follow-up work

- `docs/REQUIREMENTS_TRACEABILITY_MASTER.md` records the control-plane row as PostgreSQL/implemented and keeps the operational MongoDB obligation as target state.
- Operational-domain persistence (OQ-17–OQ-20, OQ-25+) must be decided in its own ADR before implementation.
- This ADR covers the control plane only and does not make any OQ module "Verified built".
