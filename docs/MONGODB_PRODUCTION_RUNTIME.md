# Current MongoDB production checkpoint — 2 January 2027, after PR #847

This is the newest production observation and supersedes older MongoDB failure/readiness statements below where they conflict.

- Production deployment READY: `dpl_7ksaYXU1LBbHDQvJdd4u7gHj4eXQ`, main SHA `5db9418a3c975151c0edd7745cf9743298b48985`, canonical alias `https://odeiquant.vercel.app`.
- Live `/v1/ready`: HTTP 503 with `mongodb=true`, `authentication=false`, `postgres=false`, `application=false`.
- PR #847 resolved MongoDB error 85 `IndexOptionsConflict` by reusing the existing Atlas `ix_workspace_members_state` membership index name for the matching key pattern. No production index or data was modified.
- MongoDB initialization now passes the readiness check; full replica-set transaction, concurrency, restart/failover, backup/restore and end-to-end domain acceptance remain outstanding.
- Keep overall readiness fail-closed while authentication, transitional PostgreSQL and application checks are false.

---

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

# Current-main and production checkpoint — 2 January 2027, after PR #840

This checkpoint supersedes earlier current-main and production deployment statements below where they conflict. Historical dated records remain for traceability.

- **Main / production source:** PR #840 merged as `a426774cb2a3c10c9a22a8d437f92f6396580304`. Vercel reports production deployment `dpl_6qKvWSHE47MyVwyqPJB6R8yg7RFf` in READY state, built from that exact main commit, with canonical alias `https://odeiquant.vercel.app`. This was an automatic Git deployment after merge; the earlier manual deployment-quota rejection is superseded for this deployment.
- **Production verification boundary:** Vercel deployment metadata and alias assignment are verified. Direct HTTP probes of `/v1/health`, `/v1/ready` and the module-report routes were not completed in this check. Vercel reported no runtime error clusters in the last 24 hours and no individual runtime logs in the inspected 30-minute window; absence of logs is not a successful endpoint probe.
- **MongoDB:** production environment inventory includes server-only `MONGODB_URI` and `MONGODB_DATABASE`; the Atlas application principal remains scoped to `readWrite` on `odei_quant`. A READY deployment does not prove app-to-Atlas connectivity, collection/index initialization, replica-set transaction behavior, failover, backup/restore or domain reconciliation. Keep readiness fail-closed until these are tested.
- **Authentication:** production OIDC issuer/client/KMS/secret-provider composition and a real authenticated browser lifecycle remain unverified. Do not infer successful sign-in from SPA delivery or a READY deployment.
- **Engineering:** PR #840 is merged. PR #841 merged as `b347f5ac71642335c039c1d34f9a29ba840e57a1`; all five exact-head workflows (Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL) passed. The latest Vercel production deployment observed remains on `a426774cb2a3c10c9a22a8d437f92f6396580304`, so PR #841 is merged but not yet shown as deployed.
- **Frontend/backend responsiveness:** the merged responsive matrix covers the homepage and all 24 OQ module routes across Chromium, Firefox and WebKit at 12 viewport widths; automated axe-core WCAG 2.1/2.2 A/AA scans passed for the homepage, dashboard shell, knowledge base and module detail at 320px and 1440px. Manual screen-reader/real-device acceptance, representative authenticated load testing, soak/failure testing and production SLO certification remain open.
- **Documentation inventory:** `docs/library-manifest.json` contains 89 entries and 89 unique source paths; its generated HTML paths are also unique. The prior 89-source structural/status-marker scan remains the latest full-content audit. This checkpoint is not a new paragraph-by-paragraph semantic review of every source.
- **MongoDB-native migration:** MAC approved-sync and Notice Board API/lifecycle workflows remain PostgreSQL-backed transitional paths. Generic MongoDB job queue lease fencing does not complete the MAC Vercel sync request store or worker cutover.
- **Trading and module acceptance:** all 24 OQ modules remain In Progress / 0 Verified Built. Authoritative account/position state, sell/close/reduce reservations, broker certification, complete settlement reconciliation and realistic forward-performance evidence remain outstanding. Profitable autonomous trading and live-money readiness are not established.

---

# Current-main checkpoint — 2 January 2027, after PR #839

- PR #839 merged to main as `e4c0b296d0d1ba18291e86098c494d69c76f7236`; exact-head Vite CI, Browser E2E and CodeQL passed.
- MongoDB is the native datastore direction. The official Node.js driver is injected by the normal server and Nitro entrypoints; CI replica-set coverage validates isolated test-cluster behavior only.
- Production Vercel environment inventory includes `MONGODB_URI` (sensitive) and `MONGODB_DATABASE`; the Atlas application principal `odei_quant_runtime` is scoped to `readWrite` on `odei_quant`. The user-requested Atlas network access list remains unchanged.
- Production app-to-Atlas connectivity, collection/index initialization, transaction behavior, failover, backup/restore, monitoring, restart recovery and domain workflow reconciliation are not yet proven. Do not mark MongoDB production acceptance complete.
- Production remains on an older deployment; `/v1/health` last returned 200 and `/v1/ready` 503 `not_ready`. Vercel previously rejected a production deployment request with HTTP 402 due to the rolling daily allowance. Deploy latest main only after the limit permits it, then verify the canonical alias and readiness diagnostics.
- PostgreSQL-backed MAC approved-sync and Notice Board workflows remain transitional migration work. Do not create a competing datastore authority or silently fall back across stores.
- Readiness remains fail-closed pending required database, trusted-origin/session security and OIDC configuration. Do not invent identity-provider values or bypass security checks.

---

# Current-main MongoDB runtime acceptance checkpoint — 2 January 2027

This checkpoint supersedes the older 1 January production-configuration note below where it conflicts.

- The official MongoDB Node.js driver is injected by both the normal Node server entrypoint and Nitro Vercel route. The runtime has configured MongoDB support and the production Vercel environment inventory now includes `MONGODB_URI` (sensitive) and `MONGODB_DATABASE`. The secret value has not been decrypted or copied into documentation.
- Atlas application principal `odei_quant_runtime` is scoped to `readWrite` on database `odei_quant`. The user-requested Atlas network access list was left unchanged.
- The canonical production alias is still running older deployment commit `5f50ecf717903fceb6c25df71829f032eaaa7232`. Its `/v1/health` returns 200 and `/v1/ready` returns 503 `not_ready`. The newer PR #835 readiness diagnostics are merged to main but not deployed because Vercel rejected the production deployment request with HTTP 402 due to its rolling daily API allowance.
- **Not yet proven:** app-to-Atlas connectivity; successful creation/initialization of `odei_quant` collections and indexes; production transaction permissions; runtime restart recovery; multi-node failover; backup/restore; monitoring/alerting; and end-to-end workflow reconciliation.
- CI replica-set tests are isolated test-cluster evidence, not proof of production Atlas failover or disaster recovery. Production readiness must remain fail-closed until these gates pass.
- The production environment inventory does not include PostgreSQL `DATABASE_URL` or OIDC provider configuration; the application remains not ready and authenticated production acceptance is outstanding.
- MongoDB is the native datastore direction, but PostgreSQL-backed MAC approved-sync and Notice Board workflows remain transitional migration work.

# MongoDB production runtime composition

The normal Node.js server entrypoint and the Vercel catch-all API entrypoint import the official `mongodb` driver and inject its `MongoClient` class into `createServerRuntime`. The serverless function must use the same composition; otherwise a configured `MONGODB_URI` would fail the runtime's required-driver guard. Tests continue to inject fake driver classes directly, so adapter lifecycle and failure behavior remain deterministic.

## Configuration

- `MONGODB_URI`: server-only MongoDB connection URI. Do not put this value in Vite-prefixed variables, client bundles, logs, or committed files.
- `MONGODB_DATABASE`: database name matching the adapter's bounded identifier rules.

When `MONGODB_URI` is absent, the MongoDB runtime is not initialized. When it is present, startup requires `MONGODB_DATABASE`; connection, ping, index preparation, and shutdown are managed by the MongoDB runtime. Initialization failures fail closed with sanitized diagnostics.

## What this change establishes

- The production entrypoint now supplies the official driver instead of always failing the runtime's injected-driver guard.
- `mongodb` is a production dependency and `package-lock.json` was generated by npm.
- Existing dependency-injection tests remain in place; no MongoDB credentials are added to the repository.

## Still required before production acceptance

- A supported MongoDB replica-set deployment and a real server-side `MONGODB_URI` / `MONGODB_DATABASE` configuration.
- Replica-set integration tests for transaction-backed account reservations, webhook inbox/replay, ledger, settlement, and recovery paths.
- Operational evidence for readiness, backup/restore, failover, monitoring, and shutdown against the selected deployment.
- Workflow-level reconciliation and tenant-isolation evidence for each MongoDB-backed domain.

## Replica-set integration test

A real replica-set integration test now exercises concurrent account-capacity reservations, idempotent replay, and expiry recovery using the official MongoDB driver. Run it against a disposable test database on a supported replica set:

```sh
MONGODB_REPLICA_SET_TEST_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' npm run test:mongodb-replica-set
```

The test creates a uniquely named database and drops it during teardown. Use a dedicated test cluster/credential with permission to create and drop databases; never point this test at production. If `MONGODB_REPLICA_SET_TEST_URI` is absent, Node's test runner reports the integration case as skipped. A skipped run is not replica-set acceptance evidence. The repository's MongoDB workflow currently provisions an isolated MongoDB 7 single-node replica set for matching adapter/runtime changes and runs the integration suite; this is CI test-cluster evidence, not production-cluster failover evidence.

The scenario races two distinct entry intents against a one-position account capacity and asserts that only one reservation is committed, verifies same-intent replay, then advances the clock to exercise expiry recovery and release of reserved cash, exposure and position capacity.

This entrypoint composition does not migrate PostgreSQL control-plane data, prove a live MongoDB connection, or certify trading execution or production readiness.
## Continuous integration acceptance

The repository's `.github/workflows/mongodb-replica-set-ci.yml` provisions an isolated MongoDB 7 single-node replica set for pull requests and main-branch changes to MongoDB adapters. It initializes and waits for a writable primary, then runs `npm run test:mongodb-replica-set` with a disposable test database. This exercises real multi-document transaction semantics, concurrent account-capacity reservations, idempotent replay and expiry recovery. The workflow is not production-cluster failover evidence; multi-node failover, backup/restore, monitoring and operational runbooks remain separate acceptance gates.


## Current-main configuration checkpoint — 1 January 2027

The official MongoDB Node.js driver is a production dependency and is injected by both the normal Node server entrypoint and the Nitro Vercel route. CI provisions an isolated MongoDB replica set for adapter integration tests. This is not production Atlas acceptance: the Vercel project inventory currently has zero environment variables and zero hidden production variables, and the Atlas application database plus dedicated least-privilege application user are not provisioned. The production connection, backup/restore, failover and operational monitoring gates remain open.
