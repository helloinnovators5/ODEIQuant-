## Current implementation state — after PR #853 merge, 2 January 2027

PR #853 is merged as `3c681aa80c3c75c151765812232df66503b35f34`. The MongoDB adapter now implements transactional scheduled publication/expiry, publication-time recipient snapshots, idempotent notification enqueue, recipient-scoped inbox/read-state and acknowledgement coverage against the stored publication snapshot. Exact-head MongoDB replica-set integration, PostgreSQL migration, Vite CI, CodeQL and Browser E2E checks passed.

This remains an adapter-level persistence capability, not a runtime authority cutover:
- Notice Board HTTP routes and scheduled worker still use PostgreSQL.
- Existing PostgreSQL notices/notifications have not been migrated or reconciled into MongoDB.
- No MongoDB worker has been activated.
- Continue requiring a validated migration plan, source/destination reconciliation, replica-set rollback/failure acceptance, supervised worker operation and an explicit single-writer cutover.

# MongoDB Notice Board implementation checkpoint — 2 January 2027, PR #853

PR #853 adds MongoDB-native lifecycle and notification persistence primitives. This is implementation progress, **not an HTTP-authority cutover**.

- Collection: `notice_user_notifications`, with a unique `(noticeId, recipientUserId)` index and a tenant/workspace/recipient inbox index.
- Scheduled publication and expiry run through a bounded lifecycle batch (maximum 500 notices) inside a MongoDB transaction.
- Publication resolves active tenant/workspace members at publication time, stores an immutable recipient snapshot, creates idempotent recipient notifications and appends the audit event in the same transaction.
- Direct publication uses the same recipient snapshot and notification path.
- Notification inbox reads are scoped by tenant, workspace and recipient; read-state updates preserve the first read timestamp and are idempotent.
- Acknowledgement coverage now uses the stored publication notification snapshot rather than current membership, matching the intended lifecycle semantics.
- Replica-set integration coverage verifies scheduled publication, expiry, snapshot count, inbox/read state, replay idempotency and concurrent lifecycle workers. The replica-set integration workflow passed on code commit `661ca7883bf123028143f475f5bd1e51126f5589`; the final branch also contains formatting-only corrections and is awaiting its latest full CI cycle.

## Explicit cutover boundary

The HTTP Notice Board store and the scheduled worker remain PostgreSQL-backed. This PR does not migrate existing notices or notification state, switch route authority, start a MongoDB worker, or remove PostgreSQL dependencies. Keep PostgreSQL as the sole runtime authority until data migration/reconciliation, full HTTP API parity, replica-set rollback/failure testing, supervised worker operation and deployment acceptance are verified. No production data was migrated and no live runtime authority was changed by this PR.


---

# Current-main Notice Board cutover recheck — 2 January 2027, after PR #849

This checkpoint supersedes earlier runtime inventories below wherever they conflict. The older dated sections remain historical evidence and must not be read as current implementation state.

- **Main:** PR #849 merged as `2ae4c602dd1db1fa0c572bca913ce86b7cd89f2d`. The MAC worker provider validation fix is unrelated to Notice Board persistence.
- **MongoDB composition:** `server/adapters/mongodb-runtime.mjs` now constructs and exposes `noticeBoard`, backed by MongoDB notices, acknowledgements and the MongoDB audit writer. It prepares the Notice Board indexes during MongoDB runtime initialization.
- **Trusted authorization bridge:** the MongoDB store's `authorizeAdmin` callback resolves an active admin UUID to its persisted external OIDC subject, verifies tenant/workspace membership, and checks `admin:notice:manage` through MongoDB RBAC. This is server-derived; caller-supplied IDs alone are not trusted.
- **Actual HTTP authority remains PostgreSQL:** `server/runtime.mjs` still constructs `createPostgresNoticeBoardStore(pool)`. Its API routes have not cut over to the MongoDB store.
- **Worker remains PostgreSQL-only:** `scripts/notice-board-worker.mjs` calls `createServerRuntime()` and fails when the PostgreSQL lifecycle runner is absent. MongoDB Notice Board currently has no `processLifecycleBatch` method.
- **Capability gap:** the MongoDB Notice Board store supports create, draft list/update, publish, archive, member feed, acknowledgement and acknowledgement summary. It does not yet provide publication-time recipient snapshots/notification fan-out, notification inbox/read-state APIs, or lifecycle batch processing. PostgreSQL's lifecycle processor publishes due notices, expires notices, enqueues notifications and appends audit events in one transaction. A MongoDB implementation must preserve those semantics, not merely flip status fields.
- **Safe boundary:** do not wire a MongoDB-only lifecycle worker as a substitute for missing notification fan-out, and do not silently cut over the HTTP store. Implement notification recipient snapshot/fan-out, inbox/read state and lifecycle transitions with atomic audit writes; add replica-set tests for idempotency, concurrent workers, rollback, tenant/workspace isolation and notification delivery records; then prove full interface parity and migration/reconciliation before a single-writer cutover.
- **Production acceptance:** authenticated API/UI, canonical data migration, supervised worker operation, readiness and production-like end-to-end evidence remain required. Adapter construction and index preparation do not establish production readiness.

## Next implementation slice

1. Define MongoDB notification/inbox/read-receipt collection contracts and indexes using the existing tenant/workspace/audience model.
2. Implement publication-time audience snapshot and idempotent recipient notification creation in the same MongoDB transaction as status transition and audit append.
3. Implement bounded, concurrency-safe scheduled-publication/expiry batches with the same result contract as `validateNoticeLifecycleBatchResult`.
4. Add replica-set tests for scheduled publication, expiry, immutable recipient snapshot, audit atomicity, notification replay/idempotency, concurrent workers and transaction rollback.
5. Wire a supervised MongoDB worker only after the above transaction path exists; retain PostgreSQL as the HTTP authority until complete store/API parity and migration gates pass.

---

# Current-main Notice Board cutover recheck — 1 January 2027, main c4084f3

This recheck supersedes the older runtime inventory below where it conflicts.

- `server/adapters/mongodb-runtime.mjs` now does instantiate and expose the MongoDB Notice Board store, with MongoDB audit, authorization and tenant/workspace adapters. The previous statement that those adapters were not instantiated is stale.
- `server/runtime.mjs` still chooses the PostgreSQL Notice Board store whenever a PostgreSQL pool exists; the API routes therefore remain PostgreSQL-backed. The MongoDB store is not yet the active API authority.
- MongoDB Notice Board supports create, draft list/update, publish, archive, member feed, acknowledgement and acknowledgement summary. It still lacks notification inbox/read-receipt methods and lifecycle batch processing; the existing supervised lifecycle worker is PostgreSQL-only.
- No dual-write or automatic fallback should be introduced. Migrate missing methods and test on a replica set, then perform a single-writer cutover with rollback and reconciliation evidence.

# MongoDB Notice Board runtime cutover — dependency and acceptance plan

**Checkpoint:** 29 December 2026  
**Canonical branch at audit:** `main` — `72aa8404f334e2a522f17389c11be8489c27060d`  
**Status:** persistence adapter and prerequisite adapters exist; production runtime cutover is not complete.

## Verified components already present

The earlier status entry that described the canonical MongoDB audit and RBAC/tenant adapters as wholly absent is superseded by this checkpoint. The following code is already merged:

- **PR #552** — `server/adapters/mongodb-notice-board.mjs`: transaction-backed create, draft listing, optimistic draft update, publish and archive. Business mutation and audit append use the same caller-owned MongoDB transaction session. The store receives an `authorizeAdmin` callback.
- **PR #553** — `server/adapters/mongodb-authorization.mjs`: MongoDB RBAC derives permission keys from a verified external OIDC subject, active admin record, role assignments, role-permission grants and permission catalog.
- **PR #555** — `server/adapters/mongodb-tenant-workspaces.mjs`: tenant/workspace context derives from active admin, tenant, workspace and membership records. Workspace ID is a selector; tenant and role are read from persisted records.
- **PR #559** — hardens MongoDB tenant/workspace record validation against inherited and accessor-backed properties.
- **MongoDB audit adapter** — `server/adapters/mongodb-audit.mjs`: append-only writer with redaction, bounded metadata and transaction-session support.

These are real adapter foundations, but their existence does not establish that production runtime uses MongoDB for Notice Board or that canonical records have been migrated and reconciled.

## Runtime integration gap confirmed on main

At the audited main commit:

1. `server/runtime.mjs` imports and composes `createPostgresNoticeBoardStore(pool)`.
2. `server/runtime.mjs` composes PostgreSQL authentication/authorization, audit, admin session and tenant-workspace services.
3. `server/adapters/mongodb-runtime.mjs` does not instantiate or expose `createMongoAuditWriter`, `createMongoAuthorizer`, `createMongoTenantWorkspaceResolver` or `createMongoNoticeBoardStore`.
4. The MongoDB Notice Board adapter expects an `authorizeAdmin({ actorId, tenantId, workspaceId, session })` callback. Existing MongoDB RBAC accepts a trusted external subject and permission key; the tenant resolver also accepts a trusted external subject plus selected workspace ID. A trusted bridge from persisted admin UUID to OIDC subject, permission check and tenant/workspace membership is therefore required. Browser-supplied IDs must never be treated as identity.
5. The official `mongodb` driver is already declared in `package.json`, and `server/index.mjs` injects `MongoClient`. The older statement that the driver dependency and normal entrypoint injection were absent is stale and superseded.

## Safe implementation sequence

### 1. Canonical data readiness
- Define and validate the canonical collection schemas and indexes for admin users, role assignments, role permissions, permission catalog, tenants, workspaces, tenant/workspace memberships, audit events and notices.
- Provide restartable migration from the current PostgreSQL control-plane records.
- Reconcile source/destination counts, stable identifiers, role/permission grants, tenant/workspace ownership and audit-event coverage.
- Preserve immutable audit history and record migration provenance/checksums.
- Keep PostgreSQL as the only authoritative writer until the cutover gate is explicitly satisfied. Never dual-write.

### 2. Trusted authorization bridge
- Resolve the authenticated OIDC subject to exactly one active MongoDB admin record.
- Check `admin:notice:manage` through the MongoDB RBAC authorizer.
- Resolve the selected workspace through the MongoDB tenant/workspace resolver and verify active membership.
- Require the resulting admin ID, tenant ID and workspace ID to match the request context exactly.
- Pass only that server-derived context into the MongoDB Notice Board store. Deny on missing, duplicate, malformed or inconsistent records.
- Ensure all permission and membership reads used by the mutation are transactionally consistent where the driver/adapter supports it.

### 3. Runtime composition behind an explicit cutover gate
- Compose MongoDB audit, RBAC, tenant/workspace resolver and Notice Board store in `createMongoRuntime`.
- Expose the MongoDB Notice Board store to the HTTP runtime only after canonical-data readiness and authorization bridge acceptance.
- Keep a single authoritative Notice Board writer. A feature flag alone is not a migration or rollback plan.
- Route lifecycle worker and admin API operations through the same authoritative store.
- Do not silently fall back to PostgreSQL after a MongoDB error; fail closed and surface readiness failure.

### 4. Complete missing Notice Board capabilities
- Member feed/inbox, audience snapshotting and publication-time notification fan-out.
- Read receipts and acknowledgements with tenant/workspace scoping and idempotency.
- Search, export, attachments and moderation workflows.
- Delivery preferences, provider dispatch, retries, dead-letter handling, alerting and supervised worker leases.
- Manager/member UI and authenticated end-to-end workflows.

## Required tests and release evidence

- Unit tests for trusted OIDC subject → admin → permission → tenant/workspace bridge, including inactive, duplicate, cross-tenant, stale membership and forged-ID cases.
- MongoDB replica-set integration tests for transaction rollback, audit atomicity, optimistic conflicts, publish/archive lifecycle, tenant isolation, restart/retry and worker recovery.
- Migration dry-run and repeat-run tests proving counts/checksums and no duplicate or missing audit/notice records.
- API/UI tests proving all Notice Board paths use one authoritative store and no PostgreSQL fallback occurs after MongoDB cutover.
- Backup/restore, replica-set failover, readiness, monitoring and least-privilege audit collection credentials.
- Exact-head CI and authenticated production-like end-to-end evidence before marking the module fully operational.

## Status boundary

**Partially operational:** PostgreSQL-backed Notice Board endpoints/UI, notification inbox/read-receipt foundations, and the isolated MongoDB CRUD adapter with unit tests.

**Not yet operational/accepted:** MongoDB-native Notice Board production runtime composition, canonical-data migration/cutover, complete notification lifecycle and production operational supervision.

A merged adapter or passing unit test is not evidence of full production readiness.
