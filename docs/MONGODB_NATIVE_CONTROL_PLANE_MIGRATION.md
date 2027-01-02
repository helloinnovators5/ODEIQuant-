# Current-main and production checkpoint — 2 January 2027, after PR #847

This checkpoint supersedes older current-main and production observations below where they conflict. Historical records are retained for traceability.

- **Main:** PR #846 merged as `3d4142b8799f5395f5d1daaa11b289a33346b9e2` (API responsiveness warm-up integer validation and successful HTTP 200 warm-up assertions). PR #847 merged as `5db9418a3c975151c0edd7745cf9743298b48985` (reuse the existing Atlas tenant-membership index name and add a regression assertion).
- **Production deployment:** Vercel confirms READY deployment `dpl_7ksaYXU1LBbHDQvJdd4u7gHj4eXQ`, built from exact main SHA `5db9418a3c975151c0edd7745cf9743298b48985`, with canonical alias `https://odeiquant.vercel.app`. Project framework is Vite.
- **Direct production probes:** `/v1/health` HTTP 200; `/v1/module-reports` HTTP 200; `/v1/ready` HTTP 503 with `authentication=false`, `postgres=false`, `mongodb=true`, `application=false`.
- **MongoDB repair:** production logs previously identified MongoDB error 85 `IndexOptionsConflict`: Atlas already had `tenant_workspace_memberships` index `ix_workspace_members_state` for `{ tenantId: 1, workspaceId: 1, state: 1 }`, while the resolver requested the same key pattern as `ix_membership_workspace_state`. PR #847 aligned the name. Production readiness now reports MongoDB true. No Atlas index or production data was dropped, rebuilt or mutated.
- **Remaining production dependencies:** the read-only Vercel environment inventory contains `VERCEL_ALLOWED_PROJECT_IDS`, `ADMIN_ALLOWED_ORIGINS`, `MONGODB_URI` and `MONGODB_DATABASE`. It does not contain `DATABASE_URL` or production OIDC configuration. Secret values were not decrypted. PostgreSQL-backed MAC/Notice Board transitional paths and production identity configuration remain unaccepted; keep readiness fail-closed.
- **Post-merge CI:** PR #847 exact-head CodeQL, Vite validation, Chromium, MongoDB replica-set and PostgreSQL migration checks passed before merge. Post-merge main validation, CodeQL, Chromium, replica-set and migration workflows are tracked separately; replica-set and migration have passed at this checkpoint, with remaining mainline checks still running.
- **Frontend/backend responsiveness:** the existing merged matrix covers the homepage and all 24 OQ module routes across Chromium, Firefox and WebKit at 12 viewport widths. Automated axe-core WCAG 2.1/2.2 A/AA scans passed for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px. PR #846 repairs warm-up request parsing in the bounded GET-only API responsiveness harness. Manual screen-reader/real-device acceptance, representative authenticated load/concurrency, soak/failure testing and production SLO certification remain open.
- **Documentation inventory:** the live `/docs/library-manifest.json` returns 89 entries, 89 unique source paths and 89 unique generated HTML paths. The previous whole-inventory audit retrieved all 89 manifest-listed source files and performed structural/status-marker and cross-document consistency checks. This checkpoint does not claim legal review, external citation validation or paragraph-by-paragraph semantic proof.
- **Module acceptance:** production `/v1/module-reports` reports 24 modules, 24 implemented module engines, 24 passing self-checks, 16 adapter interfaces and 122 exports. All 24 delivery statuses remain `In progress`; therefore **24 In Progress / 0 Verified Built**. Self-checks and report endpoints are not end-to-end acceptance.
- **Trading/finance:** account-wide authoritative position inventory, sell/close/reduce reservations, complete settlement reconciliation, broker certification and realistic forward-performance evidence remain outstanding. Profitable autonomous trading and live-money readiness are not established. Live-money orders remain disabled.

## MongoDB-native migration status

MongoDB is the native datastore direction. The production MongoDB initialization index-name conflict is resolved by PR #847 and the live readiness probe now reports `mongodb=true`. The control-plane migration is still incomplete: approved MAC change requests/approvals and Vercel sync, plus Notice Board HTTP/lifecycle workflows, retain transitional PostgreSQL-backed paths. The production readiness gate remains closed because PostgreSQL and authentication checks are false. Next work is the MongoDB-native approved request/approval store, transactional audit, expiry/scope/separation-of-duties, fenced worker composition, secret-provider resolution and safe reconciliation. Do not create dual authority or enable production secret sync.
# Current repository and production checkpoint — 2 January 2027, after PR #843

This is the newest operational snapshot in this document. It supersedes every older deployment, main-SHA, manifest-count, readiness and workflow statement below where they conflict. Older observations are retained as historical evidence only.

- **Main:** PR #843 merged as `1c564d0e72fa9b36f2874ee2ac8c247b3c08caf4`. PR #841 (MongoDB MAC job lease fencing) is also merged as `b347f5ac71642335c039c1d34f9a29ba840e57a1`.
- **Production deployment:** the latest Vercel production deployment independently observed remains `dpl_6qKvWSHE47MyVwyqPJB6R8yg7RFf`, READY, built from `a426774cb2a3c10c9a22a8d437f92f6396580304`, with alias `https://odeiquant.vercel.app`. Thus PR #841 and PR #843 are merged to main but are not yet represented by the observed production deployment.
- **Direct production probes:** `/v1/health` returned HTTP 200; `/v1/module-reports` returned HTTP 200 and reports 24 OQ modules; `/v1/ready` returned HTTP 503 `not_ready` with `authentication=false`, `postgres=false`, `mongodb=false`, and `application=false`. A healthy process endpoint does not mean the application is ready.
- **MongoDB:** Atlas confirms the `odei_quant` database, the `odei_quant_runtime` principal with `readWrite` scoped to that database, and the existing access-list entries (including `0.0.0.0/0`) remain unchanged. Production application initialization has logged a sanitized generic MongoDB runtime failure. PR #844 adds safe stage-only diagnostics; it is open and must pass exact-head checks before merge. App connectivity, initialization/index success, replica-set transaction behavior, failover and recovery are not yet accepted.
- **Authentication:** production OIDC issuer/client/KMS/secret-provider composition and a real authenticated browser lifecycle remain unverified. Do not infer successful sign-in from SPA delivery or a READY deployment.
- **Frontend/backend responsiveness:** merged coverage tests the homepage and all 24 OQ routes across Chromium, Firefox and WebKit at 12 viewport widths; automated axe-core WCAG 2.1/2.2 A/AA scans passed for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px. Manual screen-reader/real-device acceptance, representative authenticated load/concurrency, soak/failure testing and production SLO certification remain open.
- **Documentation audit:** the manifest has 89 entries, 89 unique source paths and 89 unique generated HTML paths. This turn retrieved all 89 manifest-listed source files and scanned for obsolete 88-document counts, superseded production/main SHAs and unsupported live-trading-readiness claims. Matches found in older sections of five documents are historical snapshots superseded by this checkpoint, not current status. This scan is a full-source retrieval plus targeted consistency scan, not a claim of legal review or paragraph-by-paragraph semantic proof.
- **Module/trading acceptance:** 24 modules remain In Progress / 0 Verified Built. Account/position inventory, sell/close/reduce reservations, complete settlement reconciliation, broker certification and realistic forward-performance evidence remain outstanding. Profitable autonomous trading and live-money readiness are not established.

---

# Current-main migration checkpoint — 2 January 2027, main 4a11cce

This checkpoint supersedes older current-main and production configuration statements below where they conflict. Historical migration evidence is retained.

- MongoDB is the native datastore direction. The official Node.js driver is declared and injected in both normal Node and Nitro Vercel entrypoints. Replica-set integration CI covers selected transaction-backed adapters.
- Atlas runtime principal `odei_quant_runtime` has least-privilege `readWrite` on `odei_quant`. Vercel production environment inventory includes `MONGODB_URI` (sensitive), `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS` and `VERCEL_ALLOWED_PROJECT_IDS`. Values were not decrypted. Application connectivity, collection/index initialization and production transaction/failover behavior remain unverified.
- Canonical production alias remains on older commit `5f50ecf717903fceb6c25df71829f032eaaa7232`; current main is `4a11cce526629baa6621a46b155afd74a023c930`. Production `/v1/health` is 200; `/v1/ready` is 503. PR #835 diagnostics are merged but not live because the Vercel production deployment request was blocked by the daily API allowance.
- PR #837 is open and hardens generic MongoDB MAC job leases with per-claim fencing tokens, renewal and stale-worker rejection. MongoDB replica-set, PostgreSQL migration, Vite CI and CodeQL passed; Browser E2E is still running. This does not complete the MAC approved-sync request-store cutover.
- MAC approved change requests/approvals and Vercel sync execution remain PostgreSQL-backed. Notice Board HTTP routes/lifecycle worker remain PostgreSQL-backed. MongoDB metadata/provider/job primitives are not the active authority for these workflows.
- Full MongoDB control-plane migration requires source/target reconciliation, safe cutover/rollback, independent approvals and scope/expiry/idempotency guarantees, supervised worker lifecycle, secret-provider integration and end-to-end non-production provider verification.
- OQ-15/OQ-18 remain buy-entry reservation only; authoritative instrument inventory and atomic sell/close/reduce remain blocked. OQ-19/OQ-20 full provider statement ingestion and settlement/ledger reconciliation remain incomplete.
- Production OIDC/KMS/trusted-origin configuration, authenticated browser acceptance, multi-node failover, backup/restore and operational monitoring remain outstanding. Do not mark the MongoDB platform fully accepted.

# Current-main migration checkpoint — 1 January 2027, commit 79bdbad3

PR #823 and PR #824 are merged. This checkpoint supersedes earlier current-main summaries below.

This checkpoint supersedes older current-main snapshots below where they conflict. Historical migration evidence is retained.

- The official MongoDB driver is declared and injected by both the normal Node server entrypoint and Nitro Vercel route. CI runs real replica-set integration against an isolated test cluster.
- MongoDB is native and selected runtime adapters are composed when `MONGODB_URI` is configured. The Vercel project currently has zero environment variables and zero hidden production variables; no production MongoDB connection or database is configured.
- The Atlas inspection found no ODEI application database and no dedicated least-privilege application user. Do not reuse the existing `atlasAdmin` user.
- MongoDB OIDC/session/workspace/invitation/audit, OQ-06, account reservations and MAC persistence foundations exist. The platform-wide control-plane migration is not complete.
- MAC approved change requests/approvals and Vercel sync execution remain on transitional PostgreSQL repositories. PR #804's MongoDB metadata/provider/job/deployment store is not yet the active approved-sync request store.
- Notice Board HTTP routes and lifecycle worker remain PostgreSQL-backed despite the MongoDB adapter existing.
- Production OIDC/KMS/trusted-origin configuration, authenticated browser acceptance, full MAC worker cutover, authoritative sell/close/reduce reservations and ledger/settlement reconciliation remain unverified.
- Current main is `0531d1a5dbfca844008471d5c749e1a86d11ba31`; Vite CI, Browser E2E and CodeQL passed. Production alias remains on older commit `9209dfa456653154ef69aba3bfb44a16529098b1`.

## Direct MongoDB Atlas infrastructure inspection — 1 January 2027

- Atlas project `ODEI Quant` contains one active `Cluster0` cluster, state `IDLE`, MongoDB `8.0.40`, AWS `EU_WEST_3`, Free tier. Its topology reports a replica set, so replica-set transaction support is available subject to driver connectivity and tested permissions.
- The connected project currently lists only `sample_mflix`, `admin` and `local` databases; no ODEI Quant application database or ODEI runtime collections are present yet.
- The only Atlas database user returned is `helloinnovators5_db_user` with `atlasAdmin` on `admin`. This administrative identity must not be used by the application runtime. A dedicated least-privilege ODEI application user and approved secret storage are still required.
- The network access list contains the existing `0.0.0.0/0` “Allow Access anywhere” entry and `45.152.183.238/32`. The user explicitly instructed that the open entry be left unchanged; no access-list modifications were made.
- No Atlas credentials or connection strings were copied into source, browser assets, logs or chat. No database, user, collection or access-list mutation was performed during this inspection.

# Current-main migration checkpoint — 1 January 2027, main c4084f3

- PR #804 merged the MongoDB-native MAC persistence primitives (variable metadata, provider bindings, durable jobs, worker leases/fencing, deployment history and audit) with replica-set integration tests. The store is exposed by MongoDB runtime but does not yet replace the authenticated MAC API or approved Vercel-sync request/approval repository.
- PR #805 merged sandbox-only broker certification. It never enables live execution and is not a production broker adapter.
- PR #807 merged signed paper qualification requiring independently signed evidence; the qualification result never authorizes live orders.
- PR #817 merged the API responsiveness smoke-harness numeric-validation and JSON-output fixes, with regression tests. Vite CI, Browser E2E, MongoDB replica-set, PostgreSQL migration and CodeQL all passed at its exact head.
- MongoDB is runtime authority for browser sessions, workspace selection, membership resolution, RBAC and audit when configured. The platform remains mixed: PostgreSQL still owns several repositories, including registry/configuration, Notice Board, developer API, billing, MAC change/approval and Vercel sync paths.
- The canonical Vercel project currently has zero project environment variables and zero hidden production variables. `/v1/health` is 200; `/v1/ready` is 503. Production alias remains on deployment commit `9209dfa`, behind current main `c4084f3`.
- Production OIDC/KMS/trusted-origin configuration, authenticated production browser acceptance, full MAC worker cutover and live broker execution remain unverified. No module is promoted to Verified Built by these increments.

# Current-main migration checkpoint — 1 January 2027, main 9209dfa

PR #804's MongoDB-native MAC persistence foundation and PR #807's signed paper qualification are merged. The latest main commit is `9209dfa456653154ef69aba3bfb44a16529098b1`; Vite CI, Browser E2E, CodeQL and PostgreSQL migration tests passed. Vercel production deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` is READY and has the canonical alias.

This does not complete the MongoDB control-plane cutover. MAC environment metadata/provider/job/deployment stores exist, but authenticated MAC APIs and worker composition, Vault/KMS secret resolution, production Vercel sync, retries/compensation and reconciliation remain outstanding. Transitional PostgreSQL repositories remain for MAC change requests, approvals and sync execution. Production OIDC/MFA/KMS/trusted origins and invitation email are not configured/verified. No OQ module is promoted to Verified Built by this deployment.

# MongoDB-Native Control-Plane Migration — current implementation addendum (1 January 2027)

This addendum supersedes older progress statements below where they conflict; the migration decision and acceptance requirements remain in force.

## New merged implementation evidence

- **PR #793** merged as `875dae7c62bec5f7101bee742fd20db409f2ae18`. It composes MongoDB OIDC environment support and exposes authenticated workspace invitation list/create/revoke operations through the server runtime. It does not by itself complete every identity/control-plane collection migration or prove production OIDC.
- **PR #795 merged** as `6949a6d9204b1ab4488cc3db4f0a0e0b1713f01b`: the workspace member/invitation dashboard UI and invitation acceptance page are in main. Exact-head Vite CI, Browser E2E and CodeQL passed. This UI is not a substitute for configured OIDC, trusted email delivery or deployed security acceptance.
- MongoDB-native workspace membership/invitation, admin sessions, session workspace selection, RBAC, OIDC transaction, audit and market-intelligence adapters exist. Continue to verify each owning workflow's runtime wiring and production behavior independently.

## Remaining migration boundaries

- MAC change requests, approvals, environment configuration and Vercel sync execution still use PostgreSQL-backed stores in the current worker path. The existing worker is supervised and has atomic claims/leases, approval expiry/scope checks, Vault reference resolution, Vercel API integration, redacted outcomes and partial-failure reconciliation, but it is not a MongoDB-native end-to-end workflow.
- Migrate the request/approval/configuration/sync state to MongoDB with transaction-backed separation of duties, immutable audit, idempotency, lease fencing, retry and partial-reconciliation semantics preserved. Keep PostgreSQL data available for controlled migration and verification; do not silently dual-write or create competing authorities.
- Finish full workspace member lifecycle and invitation delivery, issuer/subject reconciliation, account and role policy governance, MFA and production acceptance.
- Require explicit source/target counts, checksums or equivalent invariant checks, rollback/recovery evidence and an approved cutover plan before removing any PostgreSQL compatibility path.

# MongoDB-Native Control-Plane Migration

**Status:** Architecture decision and migration gate; implementation is not yet complete.

## Decision

MongoDB is ODEI Quant's native datastore and the intended authoritative persistence layer for identity records, workspace memberships, tenant/workspace resolution, RBAC, browser sessions, CSRF state, and their audit events. PostgreSQL must not remain a competing authority for these same records.

This decision does not mean that every existing PostgreSQL-backed subsystem can be switched by changing one connection string. Each owning workflow must be migrated with its existing security, transactional, audit, idempotency, and recovery guarantees preserved.

## Verified implementation inventory

The repository already contains MongoDB-native building blocks:

- `server/adapters/mongodb-authorization.mjs`: resolves permissions from persisted administrator identities, role assignments, role-permission grants, and permission catalogue records.
- `server/adapters/mongodb-tenant-workspaces.mjs`: resolves the selected workspace from verified OIDC subject plus active MongoDB identity, tenant, workspace, and membership records.
- `server/adapters/mongodb-runtime.mjs`: initializes a replica-set/sharded MongoDB topology and wires the MongoDB authorizer and tenant/workspace resolver.
- The workspace-member branch adds `server/adapters/mongodb-workspace-members.mjs` for transactional list/assign/suspend/revoke primitives.

The current HTTP runtime in `server/runtime.mjs` still constructs PostgreSQL-backed administrator sessions, workspace selection, tenant/workspace resolution and authorization. The MongoDB authorizer and resolver returned by `createMongoRuntime` are not yet the complete runtime authority. In particular, browser-session persistence and workspace selection still depend on PostgreSQL adapters. The member store is not yet exposed through authenticated HTTP routes or a dashboard surface.

## Required MongoDB control-plane collections

Use the existing collection names where established; define and validate schemas before migration:

| Collection | Responsibility | Required invariants |
|---|---|---|
| `admin_users` | OIDC issuer/subject identity and active status | Unique issuer + subject; verified identity only; no client-supplied identity |
| `tenants` | Tenant lifecycle and display metadata | Stable UUID; active-state enforcement |
| `workspaces` | Workspace lifecycle and tenant ownership | Stable UUID; tenant ownership immutable or explicitly audited |
| `tenant_workspace_memberships` | Workspace roles and membership lifecycle | Unique user/workspace; tenant/workspace consistency; active/suspended/revoked |
| `role_assignments` | Global/control-plane role grants | Unique user/role; governed changes |
| `role_permissions` | Role-to-permission grants | Unique role/permission; controlled catalogue |
| `permissions` | Canonical permission keys | Unique normalized permission key |
| `admin_sessions` | Opaque browser sessions | SHA-256 token hashes only; expiry, idle timeout, revocation, issuer/subject binding |
| `admin_session_audit` or `audit_events` | Security and membership audit | Append-only semantics; actor, action, target, outcome, timestamp, safe metadata |
| `workspace_invitations` | Pending member invitations | Hashed random token only; expiry; single-use; issuer/verified-email binding; state transitions |

All multi-document security transitions must use MongoDB transactions on a replica set or sharded cluster. Index creation must be idempotent and completed before readiness.

## Migration sequence

### 1. Inventory and compatibility contract
- Enumerate every PostgreSQL table, query, migration and runtime dependency that participates in identity, membership, RBAC, session, workspace selection, audit and tenant isolation.
- Freeze explicit adapter contracts for session creation, lookup/touch, CSRF verification, revocation, workspace discovery, workspace selection, membership resolution and permission checks.
- Identify all callers and tests before replacing an adapter. No silent fallback between databases.

### 2. MongoDB session authority
- Implement a MongoDB session repository matching the existing session-service contract.
- Generate 256-bit opaque session and CSRF tokens; persist only SHA-256 hashes.
- Enforce recent MFA authentication, issuer/subject/admin identity binding, idle and absolute expiry, account deactivation and revocation.
- Implement constant-time CSRF hash comparison and atomic session touch/revoke operations.
- Audit session create, revoke and security-relevant transitions without recording raw tokens.
- Add concurrency, expiry, replay, account-deactivation and transaction-failure tests.

### 3. MongoDB workspace-selection authority
- Implement session-bound list/select operations using the same MongoDB transaction boundary.
- Derive the actor from the server-bound session, not request payloads.
- Resolve tenant, workspace, membership and role from active MongoDB documents.
- Reject stale selections after membership suspension/revocation; clear or invalidate selected workspace and active sessions as required.
- Add paging, cross-tenant, concurrent revoke/select and stale-session tests.

### 4. Runtime cutover
- Wire MongoDB session, workspace-selection, tenant/workspace resolver, and RBAC adapters as one composition in `server/runtime.mjs`.
- Make MongoDB configuration and replica-set transaction capability mandatory for production control-plane readiness.
- Remove PostgreSQL-backed session/membership/RBAC authority from the production path. Do not retain a hidden PostgreSQL fallback.
- Keep PostgreSQL-backed unrelated modules explicitly classified as not-yet-migrated until their own MongoDB migration is completed; do not describe the whole product as MongoDB-only prematurely.

### 5. Invitations and membership management
- Create random high-entropy invitation tokens and store only token hashes.
- Persist invitation workspace, tenant, role, invited email, trusted OIDC issuer, inviter, expiry and lifecycle state.
- Deliver invitations through a configured server-side email provider; never expose provider credentials to the browser.
- Acceptance requires a verified email claim and exact trusted issuer match. Consume invitation and create/reactivate membership atomically. Prevent replay and concurrent double acceptance.
- Prevent role escalation, cross-tenant writes, self-escalation and last-workspace-admin lockout.
- Audit issue, resend, accept, expire, revoke, suspend, reactivate and role-change operations.

### 6. Authenticated API and dashboard
- Expose workspace-scoped member list/invite/resend/revoke/suspend/reactivate/role-change endpoints.
- Derive tenant, workspace and actor only from authenticated server request context.
- Apply permission checks and CSRF protection to every mutation.
- Add a Members surface to workspace settings with pending, active, suspended, revoked and expired states.
- Enforce immediate loss of access after suspension/revocation, including existing sessions and in-flight workspace selection.

### 7. Data migration and cutover safety
- Export and reconcile existing PostgreSQL control-plane records into MongoDB with deterministic ID mapping and counts.
- Detect duplicate external subjects, duplicate memberships, orphaned users/workspaces, invalid roles, and inconsistent tenant ownership; quarantine rather than silently repair ambiguous records.
- Verify source/target counts, checksums, uniqueness constraints, permission equivalence and sampled authorization outcomes.
- Use a controlled write freeze or an explicitly designed dual-write/outbox migration with reconciliation. Do not improvise dual writes.
- Define rollback before production cutover. Preserve a recoverable source snapshot and migration ledger.
- After cutover, make the old PostgreSQL control-plane tables read-only for a defined observation period, then retire them under a separately reviewed migration.

### 8. Production acceptance
- Verify production MongoDB URI, database, replica-set/sharded topology, TLS, least-privilege credentials, backups and restore drills.
- Verify OIDC issuer, audience, JWKS, callback URI, trusted origins, MFA/ACR/AMR policy and verified-email behavior.
- Verify email provider domain, sender, delivery, bounce handling and secret storage.
- Run end-to-end invite → OIDC login → acceptance → workspace selection → role-authorized resource access.
- Prove suspension/revocation blocks new requests and invalidates existing sessions.
- Prove expired/replayed/concurrently accepted tokens, cross-tenant access and privilege escalation are rejected.
- Verify production health/readiness and deployed revision before calling member access operational.

## Non-negotiable safeguards

- No client-provided user, tenant, workspace, role or membership ID is trusted as authorization evidence.
- No raw session, CSRF or invitation token is stored, logged or audited.
- No membership activation bypasses the governed invitation/assignment path.
- No production fallback to PostgreSQL for MongoDB-owned identity or membership decisions.
- No deployment or completion claim while a critical acceptance test or required production integration remains unverified.

## Current status

The MongoDB RBAC and tenant/workspace resolver building blocks exist, and a transactional membership primitive is under review in PR #759. The MongoDB session repository, MongoDB session-bound workspace-selection repository, invitation lifecycle, authenticated endpoints, dashboard UI, complete migration/reconciliation, and production provider verification remain outstanding. PR #759 is not an operational member-access release.


## Mainline status supersession — 30 December 2026

The earlier “Current status” section above is historical and is superseded by this update:

- PR #759 merged to main as `a46bf94f3d5822e135a65b363802b8df0c558931`. It adds MongoDB transactional workspace membership primitives, runtime construction/index initialization and migration documentation. Its five exact-head checks passed before merge.
- PR #761 contains additional MongoDB-native browser-session, workspace-selection, OIDC, invitation and Nitro API work, but remains unmerged and not mergeable against current main. Its latest recorded head is not validated by a fresh complete CI run. These branch capabilities must not be described as mainline or production-operational.
- The current implementation is therefore **partially advanced, not cut over**. Production MongoDB application database and least-privilege credentials, full session/workspace/RBAC authority, reconciled data migration, authenticated member HTTP routes, verified invitation acceptance and trusted email delivery, and production end-to-end acceptance remain open.
- Production `/v1/health` and `/v1/ready` on the canonical domain have returned SPA HTML instead of JSON. Vercel quota blocked the latest-head deployment attempt. API routing and deployment acceptance remain blockers.

Do not infer production readiness from merged membership primitives, branch-only OIDC/invitation code, or passing isolated tests. Keep readiness fail-closed and retain the documented rollback, tenant isolation, audit, token hashing and replay protections.


## Production readiness checkpoint — 31 December 2026

- The canonical production API now returns JSON: `/v1/health` → HTTP 200 `{"status":"ok"}`; `/v1/ready` → HTTP 503 `{"status":"not_ready"}`. Nitro routing is deployed and the SPA fallback no longer handles `/v1/*`.
- Vercel's non-decrypting project environment inventory returned zero variables and zero hidden production variables. Therefore no production database, trusted-origin or OIDC settings are present at this checkpoint.
- The current HTTP runtime still requires PostgreSQL for registry, sessions, workspace selection, tenant resolution, authorization, audit and several module stores. MongoDB is the native datastore target, but the full identity/session/RBAC cutover is not complete. Do not remove PostgreSQL configuration until all these owning workflows have MongoDB transaction/audit/recovery parity and migrated records are reconciled.
- Readiness also requires a trusted browser origin/session security boundary and an injected OIDC authorization-code adapter. The current Nitro route passes `PoolClass` and `MongoClientClass` only; no `oidcLoginFactory`, client-secret/KMS provider or callback composition is supplied. Environment variables alone do not enable browser login.
- Required environment keys are now listed in `.env.example`: `DATABASE_URL`, `MONGODB_URI`, `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS`, and the OIDC issuer/audience/JWKS/MFA policy. Values remain empty placeholders; no credentials or provider settings have been invented.

### Production readiness prerequisites still open

1. Provision an application-scoped PostgreSQL role for transitional modules and a separate least-privilege MongoDB application user on the configured replica set; verify TLS, backups and restore.
2. Provision the approved MongoDB application database and complete migration of identity, sessions, workspace selection, tenant resolution, RBAC and audit authority before retiring PostgreSQL for those domains.
3. Select/configure the approved OIDC issuer, client ID, exact callback URI, MFA ACR/AMR policy and trusted origin. Implement the authorization-code/PKCE adapter using the approved secret/KMS provider; never put client secrets in VITE variables.
4. Inject the OIDC adapter and secret provider into the Nitro runtime through a typed, tested server-side composition.
5. Re-run production health/readiness and full browser sign-in → session → workspace → authorized request tests. Keep `/v1/ready` at 503 until all gates pass.


## Production readiness guard — 30 December 2026

PR #773 merged as `f2a78a4cef008816b583eba71131cc4a43ac413f`. In production, the readiness endpoint now requires all of the following:
1. Transitional PostgreSQL services are initialized.
2. Browser OIDC/session composition is present.
3. The native MongoDB runtime is configured and initialized.
4. The MongoDB runtime successfully answers its ping.

This prevents a PostgreSQL-only deployment from being reported ready while ODEI Quant's native MongoDB dependency is absent or unreachable. Regression tests cover the missing-MongoDB 503 case and the fully composed dependency case. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed before merge; post-merge checks were pending at the checkpoint. Vercel deployment was rate-limited, so the guard is merged in source but not verified as deployed.

This does **not** complete the MongoDB-native control-plane migration. PostgreSQL still backs portions of sessions, workspace selection, authorization and tenant resolution. No ODEI application database or dedicated least-privilege runtime principal was evidenced in the last Atlas inspection. Do not reuse the visible `atlasAdmin` account. Preserve the owner-requested `0.0.0.0/0` access-list entry unchanged; record its broad exposure as an explicit risk. Continue the adapter migration, data migration, replica-set operations, restore/failover and production runtime acceptance without weakening readiness.
