# Current MongoDB-native migration checkpoint — 2 January 2027, after PR #847

- MongoDB is the native datastore direction. Production MongoDB initialization now passes after PR #847 corrected the tenant-membership index name; live `/v1/ready` reports `mongodb=true`.
- The overall production readiness gate remains HTTP 503 because authentication, transitional PostgreSQL and application checks are false.
- The migration is incomplete: MAC approved-change requests/approvals and Vercel sync, plus Notice Board HTTP/lifecycle workflows, still have PostgreSQL-backed paths.
- Do not claim platform-wide MongoDB migration, and do not remove transitional PostgreSQL dependencies until MongoDB-native stores pass migration, concurrency, audit, recovery and end-to-end acceptance without dual authority.

This checkpoint supersedes older production observations below where they conflict.

---

# MongoDB as the native datastore — Architecture Decision Record

- Status: Accepted
- Date: 2026-12-07
- Decision owners: ODEI Quant project maintainers (owner directive)
- Supersedes: [Control-plane database platform](DATABASE_PLATFORM_DECISION.md)
- Restates as binding: blueprint §6.1, §12.1 and §34 — MongoDB is the primary operational database

## 1. Context

The superseded record accepted PostgreSQL 16 as the control-plane system of record and scoped the
blueprint's MongoDB mandate out of the control plane. It reasoned from implementation order: the
first persistence layer happened to be written in SQL, so the substitution was recorded as a
decision. That converts a sequencing fact into an architectural commitment the owner does not hold.

The owner has directed that MongoDB is the native database of the ODEI Quant ecosystem, with no
control-plane carve-out. This record restores the blueprint's mandate as the platform-wide target
and demotes the shipped PostgreSQL layer to transitional implementation.

## 2. Decision

1. **MongoDB is the native datastore for the whole platform.** Persistence, session, audit and
   per-module storage target MongoDB, for the administrative control plane and the operational
   domain alike. No subsystem is exempt.
2. **The control-plane collections move to MongoDB**: module registry and evidence, configuration
   metadata and secret references, change requests and approvals, the append-only audit trail,
   administrative sessions and CSRF state, and demo-data snapshots.
3. **`database/migrations/*.sql` and `server/adapters/postgres-*.mjs` are transitional.** They are
   the current implementation, not the accepted platform. They exist until the equivalent MongoDB
   collections and adapters pass the same tests.
4. **No new PostgreSQL-only work is authorised.** New persistence begins against MongoDB; changes
   that deepen the PostgreSQL layer need a further superseding record.
5. **The connection string is a server-only secret** held in the managed secret store. It is never
   a `VITE_`-prefixed setting, never part of a client bundle and never committed.
6. **Storage separation outside the document store stands.** High-volume market data still targets
   a specialised time-series/analytical store rather than either the document store or PostgreSQL.
   That remains a separate decision and is not made here.

## 3. Rationale and trade-offs

- The blueprint is the requirements authority, and the MongoDB mandate was never withdrawn for the
  operational domain. A control-plane exception narrowed it further than any requirement permits;
  the honest record is the one the owner holds.
- The superseded record's strongest argument was real: the control plane's invariants are enforced
  today at database level — foreign keys between change requests and approvals, unique role
  assignments, and triggers that reject self-approval, mutate-proof a request payload and refuse a
  `Verified built` transition without complete evidence. MongoDB must reproduce those guarantees
  through JSON-schema validation, unique compound indexes and multi-document transactions before
  the migration reaches parity.
- **Trade-off:** that reproduction is engineering cost, and the guarantees are enforced by
  application-visible schema rather than by triggers. Accepted: the alternative is a datastore the
  owner has not authorised.
- **Implementation checkpoint (1 January 2027):** CI now runs real MongoDB replica-set integration tests, and MongoDB-backed identity/session/workspace/invitation/audit, OQ-06 market-intelligence and account-reservation adapters are implemented in selected workflows. These are executed source-level and CI integration evidence; they do not prove a production Atlas connection, production credentials, backup/restore, least-privilege configuration or a platform-wide cutover.

## 4. Rejected alternatives

- **Keep the PostgreSQL control-plane carve-out.** Rejected by owner directive. The carve-out was
  the substance of the superseded record, and it is exactly what this record removes.
- **Keep PostgreSQL now and name MongoDB a target for operational collections only.** Rejected: it
  preserves the same exemption under softer wording and leaves the register contradicting the
  owner.
- **Dual-write both stores during a transition.** Rejected: two systems of record with no
  transactional boundary silently diverge, and the control plane's audit trail would no longer have
  a single authority.

## 5. Consequences and follow-up work

- Every document that described PostgreSQL as the accepted system of record is corrected to describe
  it as the current implementation: the [record index](README.md), [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md),
  [requirements-traceability.md](../requirements-traceability.md), [REQUIREMENTS_TRACEABILITY_MASTER.md](../REQUIREMENTS_TRACEABILITY_MASTER.md)
  and [CONTRIBUTING.md](../../CONTRIBUTING.md).
- **Outstanding migration work**, in order: collection schemas with validators covering the current
  tables; adapters replacing `server/adapters/postgres-*.mjs` behind the same injected interfaces;
  a MongoDB equivalent of the PostgreSQL integration workflow so the guarantees above are tested
  rather than asserted; and a readiness gate that stays closed until a configured MongoDB connection
  answers.
- The platform is in a mixed transitional state: selected workflows persist through MongoDB adapters, while PostgreSQL-backed control-plane configuration, change requests/approvals, Vercel environment synchronization and other repositories remain. Production-wide MongoDB connectivity, data migration/reconciliation, backup/restore, least-privilege operations and final readiness acceptance are not verified. Do not describe the platform as fully migrated or claim production MongoDB readiness.
- This record makes no OQ module `Verified built`. Reaching a datastore is not acceptance evidence.


## MAC and broker implementation checkpoint — 1 January 2027

PR #804 adds MongoDB collections and a tested persistence adapter for MAC environment-variable metadata, provider bindings, durable operation jobs, worker leases/fencing, deployment history and audit. It is a persistence foundation only. The authenticated MAC API/UI, Vault/KMS resolution, Vercel worker execution, retry/compensation, production secret sync and end-to-end reconciliation still require migration from the transitional PostgreSQL repositories.

PR #805 adds a sandbox-only broker adapter certification harness. It cannot authorize or transmit live orders. Production broker integration, account permissions, legal entity/venue validation, sandbox certification against the actual broker and settlement/reconciliation remain separate acceptance gates.

