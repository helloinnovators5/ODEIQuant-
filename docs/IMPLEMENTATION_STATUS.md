# Current-main operational checkpoint — 2 January 2027, after PR #867

This checkpoint supersedes earlier implementation/deployment snapshots below wherever they conflict. Historical records remain preserved.

- Main: `f81974abf763baede947403a951e3e7dbf502781` (PR #867).
- PR #867 exact-head Vite CI, Browser E2E and CodeQL passed. Post-merge main runs were still in progress at snapshot time.
- Documentation: 94 Markdown/YAML sources, 94 manifest entries and 94 unique HTML destinations; no missing or stale manifest paths.
- Production: latest inspected READY deployment `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL`, source `b245bfdc486d9746f869785b4dacd58967c0193a`; it is behind main. Homepage and health are 200; readiness is 503 (MongoDB true, authentication/PostgreSQL/application false). Production docs manifest remains at 89 entries.
- Vercel production env inventory (decryption disabled) contains only `MONGODB_URI` (sensitive), `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS`, `VERCEL_ALLOWED_PROJECT_IDS`; no hidden production variables, `DATABASE_URL` or OIDC provider config were present.
- The production OIDC configuration is not safely inferable: it requires a real issuer, client credentials, endpoints, encryption key/reference and MFA policy. No values were decrypted or changed.
- Current runtime still has PostgreSQL-backed control-plane dependencies, including Notice Board and MAC sync. MongoDB connectivity alone does not establish full native-store migration.
- OQ-01–OQ-24 remain 24 In Progress / 0 Verified Built. No full authenticated production lifecycle, live trading or profitable autonomous trading claim is made.

# Current-main parallel engineering checkpoint — 2 January 2027, after PR #866

This checkpoint supersedes older main-branch, documentation-count and CI observations below wherever they conflict. Historical checkpoints remain preserved as dated evidence.

## Source and CI identity

- Current main: `56bdb1bd26bfc676d33ce0732e99ac18c2385b2e` (PR #866: include all repository-wide documentation in the HTML library).
- Latest exact-main Vite CI run `53311954915`: passed.
- Latest exact-main Browser E2E run `53311954938`: passed.
- Latest exact-main CodeQL run `53311955051`: passed.
- PR #859 merged as `9150c55b266f5ccd89693a1ec79eedc60966c481`: MongoDB durable fixed-window quota storage primitive and replica-set concurrency/reset/isolation tests.
- PR #861 merged as `b245bfdc486d9746f869785b4dacd58967c0193a`: MongoDB-native Developer Platform API-key lifecycle repository and runtime preference, with replica-set integration coverage.
- PR #864 merged as `ffa27194affd37bed91f4151c4752af680456fd8`: API responsiveness smoke checks now validate JSON API response contracts, not only HTTP status.
- PR #866 merged as `56bdb1bd26bfc676d33ce0732e99ac18c2385b2e`: repository-wide documentation sources are included in the HTML library.

## Documentation inventory

- Current `docs/library-manifest.json`: **94** source documents.
- Current recursive `docs/` tree: **94** Markdown/YAML sources.
- Missing manifest paths: **0**; stale manifest paths: **0**; duplicate HTML destinations: **0**.
- `docs/README.md` records 94 sources and the generated standalone HTML contract.
- The latest production deployment still serves the prior 89-entry manifest; the 94-source repository version has not yet been deployed. Do not conflate source parity with production HTML rollout.

## Current production evidence

- Latest inspected production deployment: `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL`, state READY, source commit `b245bfdc486d9746f869785b4dacd58967c0193a`, alias `https://odeiquant.vercel.app`.
- Production homepage and `/v1/health`: HTTP 200.
- Production `/v1/module-reports`: HTTP 200; 24 engines, 24 passing deterministic self-checks, 16 adapter interfaces and 122 exports.
- Production `/v1/ready`: HTTP 503 with `mongodb=true`, `authentication=false`, `postgres=false`, `application=false`. Keep production readiness closed.
- The current main SHA is newer than the deployed production SHA. The latest source/HTML-library build is therefore not yet confirmed live.

## Parallel implementation state

- OQ-01–OQ-24: 24 active workstreams, 24 In Progress, 0 Not Started, 0 Verified Built. Engine self-checks do not satisfy module-level end-to-end acceptance.
- Developer Platform: MongoDB quota store and MongoDB API-key lifecycle repository are merged. API-key persistence foundation is stronger, but complete route/middleware enforcement, entitlement and plan lifecycle, billing-grade metering, analytics, retention, portal, SDKs, OAuth/service accounts, webhook operations and production load acceptance remain incomplete.
- Notice Board: MongoDB lifecycle, immutable audience snapshots, idempotent notifications and inbox/read-state primitives are merged. PostgreSQL remains the HTTP/worker authority; no production cutover is claimed.
- Frontend: automated responsive checks cover all 24 OQ routes across 12 widths in Chromium, Firefox and WebKit; automated axe checks cover selected homepage/dashboard/knowledge-base/module states. Manual screen-reader and real-device sign-off, actual browser zoom, authenticated production journeys, visual regression and production browser acceptance remain outstanding.
- Backend responsiveness: bounded API smoke checks validate JSON contracts. They are not authenticated load, concurrency, saturation, soak, failure-recovery or production SLO evidence.
- MongoDB: production readiness currently reports MongoDB true, but application readiness is blocked by authentication and transitional PostgreSQL dependencies. Complete native-store migration, reconciliation and failover/backup/restore acceptance before removing transitional dependencies.
- MAC/Vercel: worker foundations remain partial; verified production sync, complete project/secret-provider binding, supervised execution and drift/retry/reconciliation acceptance are outstanding.
- Trading: buy-side reservation and simulation foundations do not establish full sell/close/reduce lifecycle, broker reconciliation, live trading or profitable autonomous performance.
- Other active parallel lanes remain tracked by issues #760, #307–#314, #318, #327, #348–#350, #352, #115 and #163, alongside umbrella issue #329.

## Safety and release boundary

Do not deploy or promote an unverified build, change production secrets, weaken MongoDB network restrictions, enable live-money execution, or claim production readiness/profitability without the relevant independent evidence. Production deployment lag and the HTTP 503 readiness response remain explicit blockers.

---

## Current-main parallel engineering checkpoint — 2 January 2027, PR #859

- Current main base for this clean quota branch: `df4bafe53550a1bef03c7889e09b5cecb69f1ef0` (PR #856). The quota work is isolated in [PR #859](https://github.com/helloinnovators5/ODEIQuant-/pull/859), created from this current main SHA.
- Earlier quota PR #858 is not a safe merge candidate: its head was 38 commits ahead and 2 commits behind main, GitHub reported it non-mergeable, and its Vercel check failed at the build-rate limit. PR #859 cleanly reapplies only the quota store, unit/integration tests, runtime composition and package test-script changes on current main.
- PR #859 is a MongoDB durable fixed-window quota storage primitive. The API-key service/runtime still uses the PostgreSQL repository; no MongoDB API-key repository exists yet. API-key middleware/route enforcement against the MongoDB counter, entitlement resolution, usage analytics, billing metering, retention, portal/SDK/webhook management and production load acceptance remain incomplete. No production quota enforcement is claimed.
- PR #853 is merged: MongoDB Notice Board lifecycle, publication-time audience snapshots, idempotent notifications and inbox/read-state primitives exist. PostgreSQL remains the Notice Board HTTP and worker authority; no production cutover is claimed.
- PR #854 is merged: mobile dashboard drawer contrast was corrected and expanded mobile navigation accessibility scans passed 92 tests (10 skipped, 0 failures). Manual screen-reader and real-device sign-off, actual browser zoom interaction, authenticated production journeys, visual regression baselines and backend load/concurrency/soak/SLO measurements remain outstanding.
- The current production documentation manifest returns 89 documents, 89 unique source paths and 89 unique HTML destinations. The prior full source retrieval and deployed-page sweep passed 89/89 HTML routes. Re-run the complete source/manifest/generated-HTML reconciliation after the next documentation-changing merge.
- Latest Vercel production deployment is `dpl_7VoMh3ze6uUyn1ayUaDdg9s2xkNx` (READY, source SHA `7df68dce86d9a030b3bf07b5fd81ebd46adbf997`), behind current main `df4bafe53550a1bef03c7889e09b5cecb69f1ef0`. Fresh canonical production probes: homepage, `/v1/health`, `/v1/module-reports` and documentation manifest return HTTP 200; `/v1/ready` returns HTTP 503 with MongoDB true and authentication/PostgreSQL/application false. Keep readiness gates closed; no current-main production promotion is established.
- Current authoritative module catalog: **24 active / 24 In Progress / 0 Not Started / 0 Verified Built**. The production module-report endpoint reports 24 engines, 24 passing deterministic self-checks, 16 adapter interfaces and 122 exports; these do not constitute full module acceptance. Older 12 In Progress / 12 Not Started counts retained below are historical snapshots and are superseded by this current catalog.

## Post-merge implementation checkpoint — 2 January 2027

- Main commit: `c9885fc8b99021e448ef8f4cebe8a7733aca44cc` (PR #854).
- PR #853 merged as `3c681aa80c3c75c151765812232df66503b35f34`. MongoDB Notice Board lifecycle/inbox primitives now include transactional scheduled publication/expiry, publication-time audience snapshots, idempotent recipient notifications, recipient-scoped inbox/read state and publication-snapshot acknowledgement coverage.
- Exact PR #853 checks passed: Vite CI, CodeQL, Browser E2E, MongoDB replica-set integration and PostgreSQL migration tests. Post-merge Vite CI, MongoDB replica-set integration and PostgreSQL migration tests passed; the subsequent PR #854 mainline CodeQL and Browser E2E also passed.
- PR #854 merged as `c9885fc8b99021e448ef8f4cebe8a7733aca44cc`. The expanded mobile-navigation axe scans found and fixed a 4.09:1 dashboard drawer label contrast defect; the new shared label color calculates to 4.78:1 against the drawer background. Exact-head Browser E2E passed 92 tests, 10 skipped, 0 failures.
- **Not fully operational:** Notice Board HTTP authority and scheduled worker remain PostgreSQL-backed. No production data migration or MongoDB worker cutover occurred.
- **Production deployment lag:** latest verified production deployment remains `dpl_7VoMh3ze6uUyn1ayUaDdg9s2xkNx`, source SHA `7df68dce86d9a030b3bf07b5fd81ebd46adbf997` (PR #852). No production deployment for `c9885fc8b99021e448ef8f4cebe8a7733aca44cc` is verified. Vercel preview attempts for PR #854 were rejected by the free daily deployment cap.
- Production `/v1/ready` remains HTTP 503: MongoDB true; authentication, PostgreSQL and application false. The 24 module self-checks are not 24 fully accepted modules.
- Main branch protection remains disabled (`protected: false`); issue #318 tracks the owner-side change, which is not exposed by the available GitHub integration.

## MongoDB Notice Board parallel implementation — 2 January 2027, PR #853

- Added MongoDB-native transactional scheduled publication/expiry, immutable publication-time recipient snapshots, idempotent notification enqueue, recipient-scoped inbox/read-state operations and publication-snapshot acknowledgement coverage.
- Replica-set integration tests passed on implementation commit `661ca7883bf123028143f475f5bd1e51126f5589`, including concurrent lifecycle worker replay.
- PR #853 is merged. MongoDB lifecycle, publication-time audience snapshots, idempotent notifications and inbox/read-state primitives are implemented; PostgreSQL remains the Notice Board HTTP and worker authority, and production cutover is not claimed.
- PostgreSQL remains the Notice Board HTTP and worker authority. Existing production data has not been migrated and no cutover is claimed.

# Production and whole-ecosystem verification checkpoint — 2 January 2027, after PR #850

This checkpoint supersedes older main/deployment observations below where they conflict. Historical entries remain preserved as dated evidence.

## Source and deployment identity

- Repository main at audit start: `4f22fdacbe829e97709d602c3a88e4c2f47fb00e` (PR #850).
- Vercel production deployment: `dpl_8MFkDrW1RVPSqT3ect2DQgf1Fcig`, state `READY`, branch `main`, exact source SHA `4f22fdacbe829e97709d602c3a88e4c2f47fb00e`.
- Canonical production origin: `https://odeiquant.vercel.app`.

## Live production probes

| Probe | Result | Interpretation |
|---|---:|---|
| Homepage | HTTP 200 | Vite application shell is served |
| `/v1/health` | HTTP 200 | Basic HTTP health route responds |
| `/v1/module-reports` | HTTP 200 | Module report endpoint responds |
| `/v1/ready` | HTTP 503 | Application is not production-ready |
| Documentation manifest | HTTP 200 | 89 source entries, 89 unique source paths and 89 unique HTML destinations |
| Every manifest-listed HTML destination | HTTP 200 (89/89) | Full deployed HTML library route sweep passed |

The readiness response is `not_ready`: `mongodb=true`, `authentication=false`, `postgres=false`, `application=false`. A successful health route, report route or deployment state is not a substitute for readiness or an authenticated workflow.

## Production environment metadata (values not retrieved)

The Vercel production environment metadata currently lists four configured keys: `MONGODB_URI` (sensitive; value deliberately not retrieved), `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS` and `VERCEL_ALLOWED_PROJECT_IDS`. No PostgreSQL or OIDC provider configuration keys appear in this inventory. Do not invent, retrieve, log or commit missing credentials. The MongoDB health check is positive, but the application remains blocked by the authentication and PostgreSQL readiness dependencies.

## Runtime observation

- Vercel aggregated runtime-error query over the preceding 24 hours returned no runtime errors.
- The recent 30-minute runtime-log query returned no matching error/fatal logs.
- The Hobby plan rejected a 60-minute runtime-log query because its retention window was exceeded. No production latency, RUM, load, concurrency, soak or SLO conclusion can be drawn from these observations.

## Documentation library audit

- Repository manifest and source inventory: 89 Markdown/YAML sources, 89 unique paths and 89 unique HTML destinations.
- Each of the 89 manifest-listed deployed HTML destinations was fetched individually and returned HTTP 200.
- This is a complete manifest-path and deployed-page availability sweep. It is not a substitute for manual paragraph-by-paragraph legal, financial, security or external-source fact checking.
- Existing docs explicitly retain the implementation boundary: OQ-01–OQ-24 are delivery In Progress; passing deterministic self-checks are not full module acceptance.

## Remaining blockers and next parallel work

1. **Authentication/OQ-01/OQ-02:** production OIDC provider configuration and complete authenticated session/workspace lifecycle remain outstanding.
2. **MongoDB-native application runtime:** MongoDB is configured and its health check passes, but PostgreSQL readiness remains false and parts of the runtime still depend on PostgreSQL. Complete domain-store parity, migration/reconciliation and single-writer cutover before removing PostgreSQL dependencies; do not dual-write or silently fall back.
3. **Notice Board:** MongoDB lifecycle processing, recipient notification fan-out, inbox/read state and supervised worker acceptance remain outstanding; HTTP authority is still PostgreSQL-backed.
4. **Trading/OQ-15/OQ-18:** current account reservation path is buy-entry-only; sell/close/reduce lifecycle and portfolio reconciliation remain blocked. Live trading and profitability are not established.
5. **OQ-19/OQ-20:** settlement-to-ledger reconciliation and full account/broker statement matching remain incomplete.
6. **MAC/Vercel:** configured least-privilege project allowlist and worker foundations exist; complete production worker operation, approval lifecycle and drift/reconciliation acceptance remain outstanding.
7. **Frontend/backend responsiveness:** the existing Playwright responsive matrix covers all 24 module routes and selected public/mobile navigation states. API smoke and browser checks are not authenticated production load/soak tests. Continue real-device, screen-reader, authenticated workflow, concurrency, failure-recovery and SLO evidence.
8. **Repository governance:** branch protection status remains unverified because the integration could not read the branch-protection endpoint. Do not claim enforced protection until read-back evidence exists.

No production environment values were decrypted or changed, no paid plan or quota was changed, no live trading control was enabled, and no credentials were written to the repository.

---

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

## Status interpretation

Implementation, self-check, integration, deployment and end-to-end acceptance are separate evidence levels. Do not promote a module to operational/verified based only on exported code, passing unit tests or a READY Vercel deployment.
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

# Current-main and production checkpoint — 2 January 2027, main 9807e07

This is the newest evidence snapshot. It supersedes earlier current-main and production claims in this file where they conflict; older checkpoints remain as historical records.

- **Main:** `9807e07d280ceeccf81619edeb17e69cfeba9f33`. PR #836 (documentation reconciliation) is merged as `9807e07`.
- **Current production:** Vercel production deployment `dpl_7DcWLuUoDdPs5snqaFNWRUkptv2r` is READY and aliases the canonical `https://odeiquant.vercel.app`, but is still built from `5f50ecf717903fceb6c25df71829f032eaaa7232`. It is behind main. The last production deployment attempt for newer main was rejected with HTTP 402 by Vercel's rolling daily deployment API allowance. No billing or security setting was changed; no bypass or repeated deployment attempt was made.
- **Production API recheck (2 January 2027):** `GET /v1/health` returned HTTP 200 with `{"status":"ok"}`. `GET /v1/ready` returned HTTP 503 with `{"status":"not_ready"}`. This production version predates PR #835, so its response does not expose the new dependency-level check object.
- **Vercel production environment inventory (names/types only):** `VERCEL_ALLOWED_PROJECT_IDS` (plain), `ADMIN_ALLOWED_ORIGINS` (plain), `MONGODB_URI` (sensitive), and `MONGODB_DATABASE` (plain). No values were decrypted or included. The existence of these variables does not prove a successful app-to-Atlas connection, initialized collections/indexes, or transaction/failover acceptance.
- **MongoDB:** Atlas runtime principal `odei_quant_runtime` is scoped to `readWrite` on `odei_quant`. The user-requested Atlas network access list was not changed. The application connection and production database operations remain unverified.
- **Merged engineering increments:** PR #828 MAC provider capability validation; #829 bounded backend responsiveness profile; #830 cross-browser responsive route coverage; #832 documentation checkpoint; #833 MongoDB ledger reversal query batching; #834 axe-core accessibility fixes and scans; #835 dependency-level readiness diagnostics; #836 current-main documentation reconciliation. Exact-head checks passed for the merged changes.
- **Active engineering increment:** PR #837 adds per-claim opaque fencing tokens to MongoDB MAC operation-job leases, with token-checked renew/finish and stale-worker regression coverage. Its MongoDB replica-set integration workflow has passed; Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL were still running at this checkpoint. It does not complete the MongoDB-approved Vercel sync request-store cutover.
- **Documentation inventory:** `docs/library-manifest.json` declares 89 entries; the current main tree contains all 89 unique source paths, and all 89 generated HTML paths are unique. The prior 89-source structural/status-marker scan remains the most recent full-content scan. This latest check verified manifest/tree consistency, not a fresh line-by-line semantic read of every file.
- **Frontend responsiveness/accessibility:** all 24 OQ module routes have a 12-width matrix across Chromium, Firefox and WebKit. Automated axe-core WCAG 2.1/2.2 A/AA scans passed for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px. Manual screen-reader, real-device and formal conformance acceptance remain outstanding.
- **Backend responsiveness:** the merged harness measures bounded GET-only health/readiness/module-report route behavior, warmup, throughput/latency percentiles, HTTP/network/timeout failures and per-route failure rates. It is not representative authenticated load testing or a production SLO certification.
- **Readiness blockers:** current production remains on pre-#835 code and returns 503. The current Vercel environment inventory does not include PostgreSQL `DATABASE_URL` or OIDC provider configuration. Production authenticated readiness must remain fail-closed until these are configured and tested.
- **MAC / Notice Board:** MongoDB metadata/provider/job primitives exist. The approved change-request/approval/sync state and Vercel worker still use transitional PostgreSQL. Notice Board HTTP routes/lifecycle worker remain PostgreSQL-backed. Generic MongoDB MAC jobs are not a substitute for independent approvals and approved-sync state.
- **Trading / finance:** buy-side reservations exist; authoritative position inventory and atomic sell/close/reduce remain blocked. Settlement-to-ledger, fee/funding mapping, external statement ingestion and portfolio projection recovery are incomplete. No profitable autonomous forward performance or live-money readiness is established.
- **Module acceptance:** 24 In Progress / 0 Verified Built. Registry status, CI success, report endpoints or a READY deployment are not full module acceptance.
- **Open work:** 17 issues remain in the parallel programme, including MongoDB operations, MAC cutover, OQ-15/OQ-18 exits, OQ-19/OQ-20 settlement, providers/research, authenticated production lifecycle, Notice Board, Developer Platform, Telegram, WooCommerce, WordPress, PQC/Solana and repository governance.

---

# Current-main and production checkpoint — 2 January 2027

This checkpoint supersedes earlier current-main and production observations below where they conflict. Historical dated records remain for traceability.

- **Main:** `675c5d1b06c3e95798d1c510e626453815b842ef`.
- **Current production:** Vercel deployment `dpl_7DcWLuUoDdPs5snqaFNWRUkptv2r` is READY on the canonical `https://odeiquant.vercel.app`, but it is still built from commit `5f50ecf717903fceb6c25df71829f032eaaa7232`. Main is newer.
- **Latest production deployment blocked:** Vercel rejected the deployment request for main commit `675c5d1` with HTTP 402, `api-deployments-free-per-day` (more than 100 deployments in the rolling 24-hour allowance; retry-after 86,400 seconds). No billing/security setting was changed and no further deployment API retries were attempted. The latest main changes are merged but not yet live.
- **Merged engineering increments:** PR #828 MAC provider capability validation; PR #829 bounded all-module API responsiveness profile; PR #830 Chromium/Firefox/WebKit responsive matrix; PR #832 current-main documentation checkpoint; PR #833 MongoDB ledger reversal batch lookup; PR #834 axe-core WCAG accessibility checks and frontend fixes; PR #835 dependency-level readiness diagnostics. Their required exact-head checks passed.
- **Production endpoint observation on deployed commit `5f50ecf`:** `/v1/health` returned HTTP 200; `/v1/ready` returned HTTP 503 `not_ready`; `/v1/module-reports` and all 24 individual `/v1/module-reports/OQ-01` through `OQ-24` routes returned HTTP 200. All 24 module records remain `In Progress`.
- **Documentation HTML coverage:** production `/docs/library-manifest.json` returned 89 entries; every one of the 89 manifest HTML paths returned HTTP 200 on the deployed production version. The HTML endpoints return generated standalone documents; the HTML files are not individually committed as source files. The existing source audit records a structural/status-marker scan of all 89 source entries. This is not a legal review, penetration test or external-citation verification.
- **Frontend responsiveness and accessibility:** all 24 OQ module routes are covered at 12 viewport widths (320–1920 CSS px) in Chromium, Firefox and WebKit. Public homepage/navigation, keyboard and focus behavior are covered. axe-core WCAG 2.1/2.2 A/AA scans passed for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px. Manual screen-reader, real-device and formal conformance acceptance remain outstanding.
- **Backend responsiveness:** PR #829 adds bounded warmup, optional all-module GET route sweeps, throughput/latency percentiles, HTTP/network/timeout failures and per-route failure rates. This is a repeatable read-only smoke profile, not a representative authenticated load test or a production SLO certification.
- **MongoDB production configuration:** a dedicated Atlas user `odei_quant_runtime` has `readWrite` only on database `odei_quant`. Vercel production environment inventory contains `MONGODB_URI` (sensitive), `MONGODB_DATABASE=odei_quant`, `ADMIN_ALLOWED_ORIGINS=https://odeiquant.vercel.app`, and `VERCEL_ALLOWED_PROJECT_IDS` scoped to the ODEI Quant project. The first three were present when the current production deployment was created; the project allowlist was added afterwards and will apply on the next deployment. The Atlas network access list was left unchanged as requested. The application-to-MongoDB connection and production collection/index initialization have not yet been verified.
- **Readiness gates:** PR #835 adds safe boolean checks for authentication, PostgreSQL, MongoDB and application wiring to `GET /v1/ready`, and probes MongoDB even if PostgreSQL or OIDC is missing. This code is merged but not yet deployed to production because of the Vercel deployment limit. Production still lacks PostgreSQL `DATABASE_URL` and OIDC provider configuration; authenticated production readiness remains unverified and must stay fail-closed.
- **MAC / Notice Board:** MAC provider metadata/job persistence exists, but approved change-request/approval/sync state and Vercel worker still use transitional PostgreSQL. Notice Board HTTP routes/lifecycle worker remain PostgreSQL-backed despite MongoDB persistence adapters.
- **Trading / finance:** buy-side reservations exist; authoritative position inventory and atomic sell/close/reduce remain blocked. Settlement-to-ledger and portfolio projection recovery are incomplete. No profitable autonomous forward performance or live-money readiness is established.
- **Module acceptance:** 24 In Progress / 0 Verified Built. Registry status, CI success, report endpoints or a READY deployment are not module acceptance.
- **Open work:** 17 repository issue lanes remain open across whole-ecosystem audit, market data/AI ingestion, authenticated production lifecycle, Notice Board, MongoDB operations, ledger/settlement, account-wide risk reservations, MAC/Vercel sync, workspace onboarding, repository governance, broker execution, frontend/backend integration, Developer Platform, WooCommerce, Telegram, PQC/Solana and WordPress.

# Current-main engineering checkpoint — 2 January 2027

This checkpoint supersedes earlier current-main and production observations below where they conflict. Historical dated records remain for traceability.

- **Main:** `7b9043f3216dbe9fd2cf9e2786bb097f74248e29`.
- **Recent merged work:** PR #828 MAC provider capability validation; PR #829 bounded all-module API responsiveness profile; PR #830 Chromium/Firefox/WebKit responsive browser acceptance. Each exact-head required Vite CI, Browser E2E and CodeQL checks passed. PR #828 also passed MongoDB replica-set and PostgreSQL migration integration checks.
- **Production deployment:** Vercel reports deployment `dpl_323ExY2wgnPC26ajErrUGJotFLPs` as READY from this exact main commit; its aliases explicitly include `https://odeiquant.vercel.app`.
- **Canonical production API observation (2 January 2027):** `/v1/health` returned HTTP 200; `/v1/ready` returned HTTP 503 `not_ready`; `/v1/module-reports` returned HTTP 200 with 24 module records, 24 deterministic self-checks passing, 16 adapter-interface modules and 122 exported functions; `/docs/library-manifest.json` returned HTTP 200 with 89 entries. These are public endpoint observations, not authenticated production acceptance or proof that all integrations are connected.
- **Production configuration:** latest read-only Vercel environment inventory returned zero project variables and zero hidden production variables. OIDC, MongoDB, trusted-origin/session and other required runtime configuration remain unavailable/unverified. No values were decrypted or changed.
- **Documentation library:** the canonical manifest contains 89 Markdown/YAML source entries; the existing audit records a structural/status-marker scan of all 89 and one generated standalone HTML page per manifest entry. Historical dated snapshots remain intentionally preserved. This is not a legal review, penetration test or external-citation verification.
- **Frontend responsiveness:** the same 24-module responsive route matrix and public-homepage/navigation suite now runs in Chromium, Firefox and WebKit. Exact-head Browser E2E passed on PR #830. WCAG/axe, screen-reader, touch-target and real-device acceptance remain outstanding.
- **Backend responsiveness:** PR #829 merged a bounded, GET-only API profile with warmup, optional OQ-01–OQ-24 report-route sweep, per-route throughput/latency percentiles, HTTP/network/timeout failures and failure rates. This improves reproducibility and coverage; no controlled workload report or agreed production SLO has yet been attached.
- **MongoDB:** native datastore decision remains binding. Selected MongoDB adapters and replica-set CI exist; production application DB/least-privilege configuration, backup/restore/failover acceptance and full control-plane cutover remain incomplete.
- **MAC / Notice Board:** MAC provider metadata/job persistence exists, but approved change-request/approval/sync state and Vercel worker still use transitional PostgreSQL. Notice Board HTTP routes/lifecycle worker remain PostgreSQL-backed despite MongoDB persistence adapters.
- **Trading / finance:** buy-side reservations exist; authoritative position inventory and atomic sell/close/reduce remain blocked. Settlement-to-ledger and portfolio projection recovery are incomplete. No profitable autonomous forward performance or live-money readiness is established.
- **Module acceptance:** 24 In Progress / 0 Verified Built. Registry status, CI success or a READY deployment is not module acceptance.
- **Open work:** 17 repository issue lanes remain open across whole-ecosystem audit, market data/AI ingestion, authenticated production lifecycle, Notice Board, MongoDB operations, ledger/settlement, account-wide risk reservations, MAC/Vercel sync, workspace onboarding, repository governance, broker execution, frontend/backend integration, Developer Platform, WooCommerce, Telegram, PQC/Solana and WordPress.

# Current-main audit checkpoint — 1 January 2027, after PR #826

PR #826 is merged as `8db30e63c3d105f41a922af053e22e9a2a9f3402`. The README's MAD baseline now agrees with the current evidence register: 24 In Progress, 0 Not started, 0 Verified Built. This is a work-status classification, not operational acceptance.

- **Documentation inventory:** `docs/library-manifest.json` contains 89 canonical Markdown/YAML entries. The generated HTML library and index are present. Structural/status-marker reconciliation is recorded; this is not a legal review, penetration test, or validation of every external research citation.
- **Frontend responsiveness:** the existing Chromium suite covers all 24 OQ module routes at 12 viewport widths (320–1920 CSS px), public-homepage overflow at 10 widths (320–1440 px), and mobile keyboard/sidebar focus behavior. Firefox/WebKit, real-device, screen-reader, axe/WCAG, touch-target and full authenticated production workflows remain unverified.
- **Backend responsiveness:** PR #823's bounded GET-only harness is on main at `6d007437869d3074676b5075caa588e5b1310e6d`; Vite CI, Browser E2E and CodeQL passed on that exact commit. It includes health/readiness/module-report coverage and explicitly allowlisted OQ module report routes. No controlled production load test or SLO baseline is claimed.
- **Production deployment:** Vercel has started production deployment `dpl_8nk4z7JWVtz9XxLNzo6H4oFt9FkT` for this merge commit; last observed state was **INITIALIZING**. Do not claim the merge is live until deployment is READY and the canonical alias is verified on that deployment.
- **MongoDB:** remains the native datastore direction. Production connection configuration, dedicated least-privilege application credentials, database provisioning and platform-wide migration are not complete.
- **MAC:** MongoDB persistence foundations exist, but approved-request/approval storage, secret resolution, production Vercel worker cutover, retries/compensation and end-to-end reconciliation remain outstanding.
- **Notice Board:** MongoDB persistence adapters exist; HTTP routes and lifecycle worker cutover, inbox/read-receipt parity and notification fan-out remain outstanding.
- **Identity:** MongoDB OIDC/invitation code and Workspace Members UI exist; production IdP registration, MFA, trusted origins, client-secret/KMS configuration, delivery and authenticated production acceptance remain unverified.
- **Trading:** buy-side reservation foundations and signed paper qualification verifier exist. Authoritative instrument inventory, atomic sell/close/reduce reservations, durable order/fill/portfolio/ledger recovery, production broker integration and independent forward-performance evidence remain outstanding. No profitability or live-money readiness is claimed.
- **Module acceptance:** 24 In Progress / 0 Not started / 0 Verified Built. A registry status, passing CI or READY deployment does not satisfy module-level acceptance.

The 17 open engineering issue lanes remain the source of outstanding implementation work. This checkpoint supersedes earlier current-main statements where they conflict; historical dated records below are retained for audit traceability.

---

# Current-main audit checkpoint — 1 January 2027, commit 79bdbad3

PR #823 (backend responsiveness route coverage) and PR #824 (holistic documentation/status reconciliation) are now merged. This snapshot supersedes the earlier 0531d1a5 checkpoint below.

This is the newest repository snapshot and supersedes older current-main statements below where they conflict. Earlier dated snapshots are retained as history.

- **Main:** `0531d1a5dbfca844008471d5c749e1a86d11ba31`. Vite CI, Browser E2E and CodeQL passed on this exact main commit.
- **Documentation:** 89 canonical Markdown/YAML sources are listed in `docs/library-manifest.json`; the build generator produces 89 standalone HTML editions. The full 89-source structural/status-marker audit has been completed. It is not a legal review, penetration test or line-by-line validation of every external research citation.
- **Frontend:** Chromium tests cover all 24 OQ module routes at 12 viewport widths (320–1920 CSS px), public homepage overflow at 10 widths (320–1440 px), mobile keyboard navigation and sidebar focus behavior. Cross-browser Firefox/WebKit, real-device, screen-reader, axe/WCAG, touch-target and full authenticated workflow acceptance remain open.
- **Backend responsiveness:** main contains the bounded GET-only health/readiness smoke harness. It reports throughput and p50/p95/p99/max latency, but no controlled production measurement or SLO baseline has been recorded. PR #823 merged as `6d007437869d3074676b5075caa588e5b1310e6d`. The GET-only harness now includes `/v1/module-reports` by default and supports explicitly allowlisted OQ-01–OQ-24 report routes through `API_RESPONSIVENESS_ROUTES`; Vite CI, Browser E2E and CodeQL passed on the exact PR head.
- **Production:** the canonical alias remains on READY deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax`, commit `9209dfa456653154ef69aba3bfb44a16529098b1`, behind current main. Vercel's project environment inventory returned zero variables and zero hidden production variables. Keep readiness fail-closed; do not invent or expose credentials.
- **MongoDB:** the official driver is a package dependency and is injected by `server/index.mjs` and the Nitro Vercel route. MongoDB is native and selected runtime adapters exist. Production `MONGODB_URI` / database configuration is absent; the Atlas application database and dedicated least-privilege application user are not provisioned. The platform-wide control-plane migration is incomplete.
- **MAC:** PR #804's MongoDB variable metadata/provider/job/deployment persistence is merged and runtime-exposed. The approved request/approval repository and Vercel sync worker still use transitional PostgreSQL stores. Vault/KMS resolution, worker cutover, retries/compensation and end-to-end non-production Vercel reconciliation remain outstanding.
- **Notice Board:** MongoDB persistence adapters exist, but current HTTP routes and lifecycle worker remain on the PostgreSQL store. Inbox/read-receipt parity, lifecycle batching, notification fan-out and safe single-authority cutover remain outstanding.
- **Identity:** MongoDB OIDC/invitation code and Workspace Members UI are merged. Production IdP registration, MFA, trusted origins, KMS/client-secret providers, callback, trusted invitation delivery and authenticated production acceptance remain unverified.
- **Trading:** buy-side reservation foundations and signed paper qualification verifier exist. Authoritative instrument inventory and atomic sell/close/reduce reservations, durable order/fill/portfolio/ledger recovery, production broker adapter and independent forward-performance evidence remain outstanding. No profitability or live-money readiness is claimed.
- **Module acceptance:** 24 In Progress / 0 Not started / 0 Verified built. Shared foundations, passing CI and deployment READY do not satisfy module-level acceptance.

## MongoDB Atlas production-foundation inspection — 1 January 2027

- Atlas `ODEI Quant / Cluster0` is active (IDLE), MongoDB 8.0.40, AWS EU_WEST_3, Free tier, replica-set topology.
- Current database inventory contains `sample_mflix`, `admin` and `local`; no ODEI application database or runtime collections yet.
- Only Atlas DB user is `helloinnovators5_db_user` with `atlasAdmin` on `admin`. Do not reuse this for application runtime. Dedicated least-privilege app credentials are not yet provisioned.
- Atlas network access list was inspected read-only: `0.0.0.0/0` “Allow Access anywhere” and `45.152.183.238/32` exist. The explicitly requested open rule was left unchanged.
- The Vercel project still has zero environment variables, so no MongoDB connection URI/database name is configured in production. No credentials were retrieved or changed; no database or access-list mutations were performed.

# Production observation — 1 January 2027, direct canonical-domain checks

- `https://odeiquant.vercel.app/`: HTTP 200, public Vite homepage HTML served.
- `https://odeiquant.vercel.app/docs/index.html`: HTTP 200, documentation-library index served.
- `https://odeiquant.vercel.app/docs/library-manifest.json`: HTTP 200, but this deployed manifest contains 88 entries. Current main contains 89 canonical Markdown/YAML source files and the merged PR #816 corrects the repository manifest and HTML generator to 89. Production has not yet received that change.
- `https://odeiquant.vercel.app/#/dashboard`: HTTP 200 for the SPA document shell. This is not proof of an authenticated dashboard session or successful module data loading.
- `https://odeiquant.vercel.app/v1/health`: HTTP 200 with JSON `{"status":"ok"}`.
- `https://odeiquant.vercel.app/v1/ready`: HTTP 503 with JSON `{"status":"not_ready"}`. Production readiness is correctly fail-closed.
- Vercel project `odeiquant` currently lists **zero project environment variables** and zero hidden production variables. Therefore the production runtime cannot satisfy the required PostgreSQL, MongoDB, trusted-origin/session and OIDC configuration gates. No secret values were read, created, changed or exposed.
- The canonical production alias is on READY deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax`, commit `9209dfa456653154ef69aba3bfb44a16529098b1`. Current main is `31fe415c9d6fc241ac69619866a1a1988a2a5988`; production is behind main.
- No production load-test result is claimed. Runtime log query on Hobby retention returned no logs for 24h; the last 1h error query returned no runtime errors, but that does not explain the readiness failure. The project environment inventory is the concrete blocker currently verified.

This observation is read-only. Configure required environment values through the owner-controlled secure Vercel settings/secret manager and verify provider connectivity before promoting a new deployment. Do not copy secret values into source, chat, logs or browser-visible variables.

# Current-main engineering checkpoint — 1 January 2027, commit 022a197

This checkpoint supersedes earlier status statements below where they conflict. Historical dated records are retained for audit traceability.

- **Main:** `022a1972ac72982f4cd045b3b256819b243cc145`.
- **Exact-main CI:** Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL control-plane migration tests and CodeQL all passed on this exact commit.
- **Production:** canonical alias `https://odeiquant.vercel.app` is assigned to READY deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax`, built from `9209dfa456653154ef69aba3bfb44a16529098b1`. Production is therefore behind current main. Deployment READY and alias assignment do not prove route-level, authenticated or API-readiness acceptance.
- **Frontend responsiveness:** the merged Chromium suite covers all 24 OQ module routes at 12 viewport widths (320–1920 CSS px), zoom-equivalent widths and mobile sidebar focus behavior. Public homepage overflow/navigation coverage spans 10 widths (320–1440 px), including keyboard-operated mobile navigation. This is substantial Chromium coverage, not exhaustive cross-browser, device, assistive-technology or every-workflow acceptance.
- **Backend responsiveness:** `npm run test:api-responsiveness` is a bounded, read-only health/readiness smoke harness for an explicitly supplied controlled URL. It reports throughput and p50/p95/p99/max latency, status counts and failures. It is not a representative application workload, production benchmark or SLO certification. No controlled performance result is attached yet.
- **Documentation inventory:** recursive main tree contains 89 canonical Markdown/YAML source documents under `docs/`, plus `docs/index.html` and `docs/library-manifest.json`. The manifest and generator contain 89 entries; build output produces 89 standalone HTML pages. This audit reviewed all 89 source documents for scope, status and stale markers; it does not claim line-by-line legal/security review of every external reference.
- **Merged foundations:** PRs #792, #793, #795, #802, #804, #805, #807, #808 and subsequent mainline changes are included in current main. Their scope remains bounded by the specific acceptance gaps recorded below.
- **Remaining critical gates:** full MongoDB control-plane/MAC worker cutover; production OIDC/MFA/KMS and workspace lifecycle; authoritative sell/close/reduce reservations; settlement and ledger reconciliation; licensed market data and AI provenance; operational Notice Board, Developer Platform, Telegram, WooCommerce and WordPress; PQC implementation; and evidence-backed module acceptance.
- **Trading:** no independently verified profitable forward performance is established. Live-money execution must remain fail-closed.

# Current-main checkpoint — 1 January 2027, after PRs #807–#811

This section supersedes earlier status statements in this file where they conflict. Historical checkpoints are retained for audit traceability.

- **Main:** `f057ee4fe734484a233a184056200db3c9cf97a3`. Mainline Vite CI, Browser E2E and CodeQL all passed.
- **Production:** canonical alias `https://odeiquant.vercel.app` resolves to READY deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax`, built from commit `9209dfa456653154ef69aba3bfb44a16529098b1`. PR #809/#810/#811 changes are newer than that deployment and are not yet promoted. Do not equate READY with route-level/authenticated acceptance.
- **Frontend responsiveness:** PR #810 merged accessible public mobile navigation, visible focus, keyboard operation and real-browser overflow/navigation tests at 10 widths (320–1440px). Existing authenticated route matrix covers OQ-01–OQ-24 at 12 widths (320–1920px), plus 200%-zoom-equivalent CSS widths and sidebar focus management. This is substantial Chromium layout coverage, not complete screen-by-screen/device/browser/accessibility acceptance.
- **Backend responsiveness:** repository CI verifies correctness and route behavior, but no current reproducible API throughput/latency/load baseline or production SLO evidence was found in the reviewed package scripts and acceptance registers. Request latency, concurrent load, database pool saturation, queue/worker lag, streaming responsiveness and tail latency remain unmeasured; see `FRONTEND_BACKEND_RESPONSIVENESS_ACCEPTANCE.md`.
- **Documentation inventory:** repository tree contains 89 canonical source documents under `docs/` (Markdown/YAML), plus `docs/index.html` and `docs/library-manifest.json`. The manifest contains 89 entries and the README reports 89 source files. The generator produces 89 standalone HTML pages at build time; these pages are build outputs, not separately maintained source files. This is inventory/manifest reconciliation, not a claim that every paragraph in every source has been independently re-reviewed in this checkpoint.
- **PR #807 merged:** signed Ed25519 paper qualification evidence verifier and stricter risk/recovery gates. No qualifying evidence package or live authorization is established.
- **PR #804 merged:** MongoDB MAC persistence primitives; active authenticated MAC API, Vault/KMS resolution and Vercel worker execution remain outstanding.
- **PR #805 merged:** sandbox-only broker certification; no production broker adapter or live execution.
- **PR #793/#795 merged:** MongoDB OIDC/invitation API and workspace member UI. Production IdP/MFA/KMS/email configuration and full member lifecycle acceptance remain outstanding.
- **Trading:** account-wide buy-side reservations exist; authoritative position inventory and atomic sell/close/reduce reservations remain blocked. Profitable autonomous trading is not demonstrated.
- **Module acceptance:** no OQ module is promoted to Verified Built merely because shared foundations or CI passed.

## Next parallel engineering gates

1. Close the production promotion gap for merged PR #810 and current main after Vercel quota permits, then run canonical URL, API, browser and authenticated smoke tests.
2. Build and run a reproducible backend responsiveness suite: p50/p95/p99 latency, throughput, error rate, concurrency, MongoDB pool/wait metrics, queue lag, timeout/retry behavior and streaming/worker responsiveness, with thresholds derived from explicit service SLOs.
3. Complete MongoDB operational acceptance (least-privilege app principal, replica-set/sharded transaction behavior, backup/restore, failover and recovery evidence).
4. Complete MAC API/store cutover, Vault/KMS resolution, supervised Vercel worker, idempotent retry/compensation and drift reconciliation.
5. Complete authoritative sell/close/reduce reservations, portfolio reconciliation and ledger/settlement matching.
6. Continue market-data/AI provenance, research-council evaluation, broker sandbox/provider certification, Notice Board, Developer Platform, Telegram, WooCommerce, WordPress and PQC work in parallel.
7. Reconcile all requirement records and module statuses against deployed, provider-backed evidence; do not infer completion from source code or a passing build.

# Current-main frontend and deployment checkpoint — 1 January 2027, after PR #810

- PR #810 merged the public homepage mobile navigation fix: the four section links now have an accessible menu toggle at <=560px, with `aria-expanded`, `aria-controls`, visible focus and keyboard operation.
- New real-browser tests cover public homepage overflow at 10 viewport widths (320–1440px) and keyboard opening, link visibility and closing after anchor navigation. Exact PR-head Vite CI, Browser E2E and CodeQL all passed.
- The latest main commit is `d4cf2d48dbef95557b6bd8237b240ec126168a5e`. Mainline Vite CI, Browser E2E and CodeQL are running after merge; the corresponding PR-head checks passed.
- **Production promotion is blocked:** Vercel rejected a new production deployment with HTTP 402 `api-deployments-free-per-day` (more than 100 deployments; retry after 24 hours). The CLI fallback is unavailable because the previous Vercel sandbox has stopped. No billing/security setting was changed.
- Canonical alias `odeiquant.vercel.app` remains assigned to READY deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax`, built from previous commit `9209dfa456653154ef69aba3bfb44a16529098b1`. The PR #809 documentation reconciliation and PR #810 mobile navigation are merged in GitHub but not yet deployed to the canonical production domain.
- Direct HTTP production route probes were unavailable in this check. Do not equate Vercel READY/alias assignment with route-level or authenticated production acceptance.

# Current-main verification checkpoint — 1 January 2027, commit 9209dfa

This is the newest repository and deployment checkpoint. It supersedes earlier dated status statements in this file where they conflict; older checkpoints remain historical evidence.

- **Mainline:** commit `9209dfa456653154ef69aba3bfb44a16529098b1`. PR #807 (signed independent paper-trading qualification) and PR #808 (MAC/broker/paper documentation reconciliation) are merged.
- **CI on this exact main commit:** Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests all completed successfully. The latest Browser E2E job completed successfully in Chromium.
- **Production deployment:** Vercel deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` is READY, targets production, was built from this exact main commit and has the canonical alias `odeiquant.vercel.app` assigned. This verifies deployment state and alias assignment, not a successful live authenticated user journey. Direct HTTP route probes could not be completed in this check; do not infer /v1/ready or authenticated login success from READY.
- **Responsive coverage:** `e2e/responsive-layout.spec.mjs` exercises all 24 module routes at 12 viewport widths (320–1920 CSS px), tests mobile navigation visibility and keyboard reachability at 320px, desktop navigation at 1440px, zoom-equivalent widths of 640/960px, and mobile sidebar focus trapping/restoration. Browser E2E passed. This is substantial route/layout coverage, not proof that every page, device/browser combination, assistive technology or real production journey has been accepted.
- **Documentation inventory:** the recursive docs tree contains 90 files: 87 Markdown sources, one YAML source, the library index and manifest. The manifest contains 88 source entries; the build generator enforces exact one-to-one source/manifest coverage and generates 88 standalone HTML pages. The single committed `docs/index.html` is the library index; generated per-document HTML pages are build outputs copied to Vite/Vercel static output.
- **MAC/MongoDB:** PR #804's MongoDB MAC metadata/provider/job/deployment persistence foundation is merged, but the authenticated MAC API and worker, Vault/KMS resolution, retries/compensation and end-to-end Vercel sync are not complete. The MAC worker's transitional PostgreSQL request/approval/execution persistence remains a migration boundary.
- **Identity:** PRs #793/#795 are merged. Production IdP registration, MFA, trusted origins, KMS key, confidential secret, production callback, email delivery and successful authenticated production acceptance remain unverified. Keep readiness fail-closed.
- **Broker/trading:** PR #805 is sandbox-only and cannot enable live execution. PR #807 adds fail-closed signed paper evidence qualification; no qualifying signed evidence package or repeatable profitable forward performance is established. Live-money transmission remains disabled.
- **OQ-15/OQ-18:** buy-side reservation foundations exist; authoritative instrument inventory and atomic sell/close/reduce reservations remain outstanding. PR #802's paper exposure arithmetic correction does not unlock exit execution.
- **No OQ module is promoted to Verified Built by this checkpoint.** CI success, deployment READY, persistence adapters, responsive route tests and a signed-evidence verifier are not substitutes for module-level deployed, provider, security, acceptance and runtime evidence.

## Current parallel priorities

1. Complete MongoDB control-plane migration and MongoDB-native MAC API/worker execution.
2. Complete authenticated production OIDC/MFA/KMS and workspace-member lifecycle, including trusted email delivery and production browser acceptance.
3. Implement authoritative instrument-position inventory and atomic exit reservations, then connect fills, ledger, settlement and recovery.
4. Complete licensed OQ-05/OQ-06 market-data ingestion, freshness/failover, provenance, alerts and OQ-09 research lineage.
5. Continue Notice Board, Developer Platform, Telegram operating system, WooCommerce, WordPress plugin, billing/marketplace/institutional and PQC work in parallel.
6. Extend frontend acceptance beyond the current 24 module-route matrix to every authenticated/public screen, tablet/mobile navigation states, accessibility, keyboard/screen-reader checks and deployed API-backed journeys.
7. Verify MongoDB production replica-set backup/restore/failover, least-privilege access, observability and incident recovery.

# Current-main checkpoint — 1 January 2027, after MAC and broker foundations

This checkpoint supersedes earlier statements below where they conflict.

- **PR #804 merged:** MongoDB-native MAC persistence foundation for environment-variable metadata, provider bindings, durable operation jobs, deployment history, worker leases/fencing and audit. Real replica-set integration is included. This is not yet a live MAC-to-Vercel worker: authenticated MAC API/UI, Vault/KMS resolution, provider execution, retries/compensation and production worker deployment remain transitional/outstanding.
- **PR #805 merged:** sandbox-only broker certification harness. It validates provider adapter contracts and reports certification results with `liveExecutionEnabled: false`. It is not a production broker adapter and does not authorize real orders.
- **PR #802 merged:** signed sell-side paper exposure arithmetic correction. This does not unlock account-reserved sell/close/reduce; authoritative instrument-position inventory and atomic exit reservations remain required.
- **PR #807 open:** Ed25519-signed independent paper-trading qualification evidence, stricter 3% daily-loss/3-position/attached-stop/recovery criteria and server-pinned public-key verification. Vite CI and PostgreSQL migration tests passed on the current head; Browser E2E and CodeQL are running. No qualifying evidence package or live authorization is claimed.
- **Identity:** PRs #793 and #795 merged MongoDB-native OIDC login composition, workspace invitation API and Members/invitation UI. Production IdP, MFA, trusted origins, KMS key, confidential client secret, callback and authenticated user journey remain unverified; email delivery is `not_configured`.
- **Datastore:** MongoDB is native, with selected tested adapters. The platform remains mixed during migration; PostgreSQL-backed control-plane configuration, approvals/change requests, Vercel sync and other repositories remain. MAC's new MongoDB store is not yet the active API/worker authority.
- **Trading:** profitable autonomous trading and live-money readiness are not established. All live order paths remain fail-closed pending the full identity, broker, risk, reservation, recovery, ledger, reconciliation and independent forward-performance gates.

# Current-main delivery checkpoint — 1 January 2027, after PR #795

This checkpoint supersedes earlier open-PR statements below where they conflict; historical checkpoints remain for traceability.

- **PR #792 merged:** MongoDB-native OQ-06 market-intelligence persistence with tenant/workspace-scoped idempotency, concurrent duplicate protection, classification-integrity checks and runtime composition. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration and CodeQL passed.
- **PR #793 merged:** MongoDB-native OIDC browser-login composition, bearer identity resolution, authenticated workspace invitation list/create/revoke endpoints, encrypted one-time state and BSON Binary-safe decryption. Replica-set integration verifies invitation acceptance, identity/membership creation and replay rejection.
- **PR #795 merged:** MAC Workspace Members UI and invitation acceptance page. It supports creating, viewing and revoking workspace invitations and surfaces the one-time link in memory. Automatic email delivery remains `not_configured`.
- **Production identity boundary:** source code and CI integration are implemented; production OIDC issuer/client registration, MFA policy, trusted origins/callback, KMS key, confidential secret, live callback and real workspace sign-in remain unverified. Do not claim production login is activated.
- **MongoDB architecture boundary:** MongoDB is native and now has selected operational adapters for identity/sessions/workspaces/invitations/audit, OQ-06 and other module foundations. The full control-plane migration is not complete. PostgreSQL-backed configuration/change requests/Vercel environment sync and other transitional repositories remain; no platform-wide MongoDB cutover is claimed.
- **OQ-15/OQ-18:** account-wide MongoDB reservations still support buy-side entries only. Sell/close/reduce remains blocked until authoritative instrument-position inventory and atomic exit reservations are implemented. PR #798 tracks a separate signed-exposure arithmetic correction; it does not unlock sell execution.
- **Trading:** profitable autonomous trading and live-money readiness are not established. Live order transmission remains disabled pending provider/legal/account identity, risk, broker certification, persistence, recovery, reconciliation, monitoring and independent forward-performance acceptance.
- **Module acceptance:** no OQ module is promoted to Verified Built by these increments. Preserve the six evidence categories: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and healthy runtime.

# Current-main parallel engineering checkpoint — 1 January 2027, after PRs #792–#795

This checkpoint supersedes earlier open-PR statements below where they conflict; historical checkpoints remain for traceability.

- **PR #792 merged** as `85e6847bc4610d40ddb5a1dd732e7b98f3868f6b`. MongoDB-native OQ-06 market-intelligence persistence, tenant/workspace-scoped idempotency, concurrent duplicate protection, classification-integrity checks and runtime composition are merged. Licensed provider adapters, scheduled ingestion, freshness/failover, economic calendar and alert delivery remain open.
- **PR #793 merged** as `875dae7c62bec5f7101bee742fd20db409f2ae18`. MongoDB OIDC environment composition and authenticated workspace invitation list/create/revoke APIs are in main. Production issuer/client/KMS/secret configuration, email delivery, full membership lifecycle and deployed identity-provider acceptance remain unverified.
- **PR #794 merged** as `a4482700c2849fe0b6f11947bf8a007dc4c70e13`, refreshing OQ-06/workspace onboarding evidence.
- **PR #795 merged** as `6949a6d9204b1ab4488cc3db4f0a0e0b1713f01b`. Workspace member/invitation UI and invitation acceptance guidance are now in main. Exact-head Vite CI, Browser E2E and CodeQL all passed. The UI accurately says email delivery is not configured and only displays the one-time link in current browser memory.
- **MongoDB native architecture:** MongoDB is the intended platform-wide native datastore. Some control-plane and MAC change-request/sync adapters still use PostgreSQL transitional paths. Do not silently call these migrated or introduce competing authorities. Each remaining subsystem needs MongoDB parity, transaction/audit/security tests and an explicit cutover.
- **MAC Vercel sync:** the supervised worker, Vault resolver, Vercel client, approval checks, bounded leases, partial-failure reconciliation and graceful shutdown exist. The current worker still uses the PostgreSQL change-request/approval/sync store; it is not MongoDB-native end-to-end. No Vercel/Vault credentials, project allowlist or live sync were provisioned or verified in this checkpoint.
- **OQ-15/OQ-18:** MongoDB account-scoped buy-side entry reservations and risk controls exist. Sell/close/reduce lifecycle and authoritative instrument inventory remain incomplete. No broker submission or live-money capability is claimed.
- **OQ-19/OQ-20:** MongoDB ledger and settlement persistence foundations exist. Complete provider fill/fee/funding/settlement ingestion, external reconciliation and exception recovery remain open.
- **OQ-24 / delivery governance:** all 24 workstreams are active in the registry; this is not 24 Verified Built modules. Keep six acceptance evidence categories separate: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and healthy runtime.
- **Production:** mainline CI success and a READY Vercel deployment do not prove configured production OIDC, connected MongoDB operational health or authenticated user journey. Do not claim those without live evidence.
- **Trading:** profitable autonomous trading is not established. Live-money transmission remains disabled until legal/provider/account identity, broker certification, trusted market data, risk, persistence, recovery, reconciliation, monitoring and independent forward-performance gates pass.

## Parallel work lanes (keep moving independently)

1. Workspace identity and invitations: PR #795 is merged; complete trusted email delivery and deployed OIDC/MFA acceptance.
2. MongoDB control-plane migration: migrate MAC change requests, approvals, configuration and Vercel sync persistence without loss of separation-of-duties, expiry/scope, immutable audit or worker recovery.
3. MAC execution: bind allowlisted Vercel project and approved Vault/KMS secret provider through server-only configuration; verify preview-only sync, retries, partial reconciliation and measured MAD health.
4. Trading: complete sell/close/reduce and account-wide reservations only after authoritative instrument inventory, then connect fills, portfolio, ledger and settlement with restart-safe reconciliation.
5. OQ-05/06/09: licensed data entitlements, ingestion/failover, provenance, research lineage and model benchmark/drift acceptance.
6. Ecosystem products: Notice Board, Developer Platform, Telegram, WooCommerce, WordPress, billing/marketplace/institutional and PQC work.
7. Platform assurance: MongoDB replica-set operational acceptance, backup/restore/failover, repository protection, responsive and accessibility coverage, deployment smoke tests and incident/rollback runbooks.

# Current-main delivery checkpoint — 1 January 2027, after PR #792

This newest checkpoint supersedes earlier open-PR and OQ-06 statements below where they conflict; historical checkpoints remain for traceability.

- **Mainline:** PR #792 merged as `85e6847bc4610d40ddb5a1dd732e7b98f3868f6b`. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL control-plane migration tests and CodeQL all passed before merge. This increment adds MongoDB-native OQ-06 market-intelligence persistence, tenant/workspace-scoped idempotency, concurrent duplicate protection, classification-integrity checks and MongoDB runtime composition.
- **OQ-06 boundary:** this is a persistence layer, not a licensed provider feed or completed market-intelligence product. Provider licensing, ingestion scheduling, source freshness/quality, economic-calendar integration, alert delivery, model provenance and production provider verification remain outstanding.
- **PR #793 open:** MongoDB OIDC environment composition and authenticated workspace invitation list/create/revoke endpoints are under test. It adds server-only KMS/client-secret providers and invitation-bound OIDC start via POST body. It is not merged or production-accepted yet. Dashboard Members UI, trusted email delivery, resend/suspend/reactivate/role-change workflows and deployed identity-provider acceptance remain outstanding.
- **Latest production baseline:** main commit `85e6847bc4610d40ddb5a1dd732e7b98f3868f6b` passed all five post-merge workflows. A green build/test pipeline does not establish that production environment variables, OIDC, MongoDB service health or authenticated user journeys are configured and working.
- **Old PRs:** PR #768 was closed because the expanded responsive acceptance suite is already present on main. PR #761 remains an old, non-mergeable branch 64 commits behind main; do not merge wholesale. Port only reviewed missing slices to branches based on current main.
- **Module acceptance:** no OQ module is marked Verified Built by these increments. Maintain six independent evidence categories: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and healthy runtime.
- **Trading:** profitable autonomous trading is not established. Live-money transmission remains disabled pending legal/provider/account identity, risk, broker certification, persistence, recovery, reconciliation, monitoring and independent forward-performance acceptance.

# Current-main engineering checkpoint — 1 January 2027, after PR #788

This addendum supersedes earlier statements below where they conflict. Historical checkpoints are retained for audit traceability.

- **Mainline and production:** PR #788 merged as `3766be132d26497f7d15aa23de523b7b8dd3f07f`. Vite CI, Browser E2E and CodeQL passed on that exact main commit. Vercel reports deployment `dpl_3fa5URghFd6CKMxjhxNdty4RNxDv` READY for production on the same commit, with the canonical alias `https://odeiquant.vercel.app` attached. This verifies deployment assignment/state, not every route or authenticated production workflow.
- **Documentation URL:** the canonical library address is `https://odeiquant.vercel.app/docs/index.html`. The generator emits canonical links for standalone HTML pages so they do not canonicalize to deployment-specific preview URLs.
- **OIDC foundation:** PR #784's encrypted MongoDB-native OIDC transaction store and runtime composition are merged. Production issuer/client/redirect configuration, KMS key and secret-provider wiring, Vercel server-only environment configuration, trusted delivery and successful live authenticated callback/session tests are not established by this checkpoint. Keep readiness fail-closed.
- **Autonomous Knowledge System:** the MongoDB adapter, scoped collections/indexes, version snapshots, full-text search, optional vector-search interface, graph records and audited maintenance findings are source-level foundations. Authenticated private-knowledge routes, permission binding, ingestion/embedding workers, vector-index provisioning, hybrid ranking, grounded cited answers, graph traversal, scheduled maintenance and production least-privilege/restore verification remain outstanding.
- **Documentation inventory:** `docs/library-manifest.json` declares 88 source documents. The recursive generator/build contract is one standalone HTML page per manifest entry. The README's old hard-coded “85 pages / 85 manifest entries” statement is stale and is corrected in this checkpoint; use the manifest as the source of truth.
- **Parallel OQ delivery:** PR #789 is open to align the frontend/MAD registry with the canonical server catalog and activate the remaining twelve frontend workstreams; PR #790 is open with the first tenant-scoped MongoDB OQ-06 market-intelligence persistence slice. Their exact-head CI is being revalidated after correcting stale assertions; neither PR is merged or production-accepted by this checkpoint.
- **Module acceptance:** a status label, deterministic self-check, interface, adapter, unit test or preview deployment is not module acceptance. Preserve the six evidence categories: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and healthy runtime. Do not describe the 24-module ecosystem as fully built; no Verified Built declaration is made here.
- **Trading and financial safety:** autonomous profitability is not established. Live-money order transmission, funding and settlement actions remain gated on identity, risk, provider certification, reconciliation, operational monitoring and independently verified forward performance. Demo balances and simulated fills must never be treated as real account evidence.

## Immediate parallel lanes

1. **Governance/authentication:** finish MongoDB-native identity, OIDC/KMS/secret-provider composition, workspace/member APIs and UI, trusted delivery, approval scope/expiry, audit and production configuration.
2. **Market intelligence/research:** complete licensed OQ-06 provider adapters, freshness/provenance, economic calendar and alert delivery; connect OQ-05 data to OQ-09 research lineage and OQ-10 versioned strategy workflows.
3. **Trading/risk/finance:** finish OQ-15 sell/close/reduce lifecycle, account-wide OQ-18 reservations, broker certification, restart recovery, immutable OQ-19 ledger and OQ-20 settlement reconciliation.
4. **Platform/ecosystem:** continue MAC Vault-to-Vercel worker, MAD evidence reporting, Knowledge System ingestion, Notice Board delivery, Telegram, Developer Platform, WooCommerce/WordPress, billing/marketplace/institutional and PQC work.
5. **Frontend quality:** keep responsive coverage across all module routes and supported widths; expand keyboard, focus, touch-target, accessibility, cross-browser, zoom, network and performance acceptance rather than equating a passing Chromium matrix with complete accessibility certification.

# Autonomous Knowledge System engineering checkpoint — 1 January 2027

This section supersedes earlier knowledge-base capability statements where they conflict. The source branch is main at the latest knowledge-system implementation commit chain ending in `a2f0f99f5f54ce4a21ad5f26706f1873c56b0e76`.

## Delivered source changes

- Added `server/adapters/mongodb-knowledge-base.mjs`: MongoDB-native private knowledge repository with mandatory tenant/workspace scope, current document records, immutable version snapshots, full-text search, optional Atlas Vector Search, ingestion-run records, graph nodes/edges and maintenance findings.
- Added compound tenant/workspace indexes, source identity uniqueness, document-version uniqueness, full-text indexes and graph integrity checks.
- Added transactional document-version audit append through the existing MongoDB append-only audit writer. Graph node/edge mutations and maintenance findings emit governed audit events.
- Composed the repository into `server/adapters/mongodb-runtime.mjs`; runtime initialization now provisions the knowledge collection indexes.
- Added adapter tests for required runtime dependencies, scoped indexes, missing-scope rejection, database-bound tenant/workspace filtering, invalid vectors and graph endpoint isolation.
- Added `docs/AUTONOMOUS_KNOWLEDGE_SYSTEM.md` defining security boundaries, collections, ingestion, retrieval, citations, graph, maintenance, governance and rollout acceptance.
- Added the new document to the HTML documentation manifest. The documentation catalogue now contains 88 source documents.

## Remaining work — not represented as operational

- Authenticated private-knowledge HTTP routes and permission checks bound to the active server-resolved tenant/workspace context.
- Repository/code/module/report ingestion connectors, allowlists, secret redaction, incremental cursors, idempotent retry/dead-letter processing and scheduled workers.
- Embedding generation, model/version provenance and an actually provisioned/health-checked Atlas Vector Search index.
- Hybrid full-text/vector/metadata rank fusion and retrieval evaluation.
- Grounded AI answer orchestration, claim-level citations, source-version display, calibrated evidence confidence, abstention and prompt-injection isolation.
- Graph traversal/query APIs, lineage resolution and cross-source entity reconciliation.
- Scheduled stale-source, missing-evidence, contradiction and knowledge-gap detection with review workflows.
- Browser/API end-to-end coverage, production least-privilege MongoDB credentials, backup/restore and live authenticated tenant-isolation verification.

## Validation boundary

The prior mainline Vite CI and Browser E2E runs on commit `8a9e89f9352e0201bdb38f34da9772bb474e2377` exposed one formatting failure in `src/App.tsx` and an asynchronous Knowledge Base test that asserted a document before the public index reported Ready. Both have been corrected in subsequent commits. Exact-head Vite CI, Browser E2E and CodeQL were queued for the new knowledge adapter/test changes at this checkpoint; no pass is claimed until those exact-head workflows finish. MongoDB runtime initialization still depends on the configured production MongoDB URI, database and appropriate credentials. No production deployment or private-data end-to-end test is claimed from these source commits.

# Current-main verification checkpoint — 31 December 2026

This section supersedes earlier deployment, API-routing, documentation-count and responsive-coverage statements below where they conflict. Historical entries are retained for audit traceability.

## Production deployment recheck — 31 December 2026, 11:02 UTC

Vercel now reports the production alias READY on main commit `a773c6df92509d40ccf93f634b25103b6ccc6f2b` (deployment `dpl_FFLCZdiu4Uw9sTcJyhwKvGfDwGa7`), which includes PR #781's MongoDB invitation-store runtime composition. Fresh probes against `https://odeiquant.vercel.app` after that deployment returned:
- `/v1/health`: HTTP 200 JSON `{"status":"ok"}`.
- `/v1/ready`: HTTP 503 JSON `{"status":"not_ready"}`.
- `/v1/auth/session`: HTTP 200 JSON `authenticated:false, loginAvailable:false, selectedWorkspaceId:null`.
- `/v1/auth/oidc/start`: HTTP 503 `OIDC_LOGIN_UNAVAILABLE`.
- `/v1/module-reports`: HTTP 200; 24 engines and 24 passing self-checks, with all module delivery statuses still `In progress`.

This confirms the latest merged source is deployed and the API remains live. It does not mean MongoDB runtime connectivity, OIDC login, invitation delivery, authenticated membership management or readiness is operational. Preserve the 503 fail-closed gate.

## Additional verified engineering checkpoint — 31 December 2026, 11:10 UTC

- **PR #780 merged** as `2b8507c9222e805c3aeaa4cc7324af6f6d0d32f6`. In addition to PR #769's 24-route × 12-width Chromium matrix, it adds all-24-route checks at 640px and 960px CSS widths as 200%-zoom-equivalent viewports, and verifies mobile sidebar focus trapping, Shift+Tab/Tab wrap, Escape dismissal and focus restoration. Exact-head Vite CI, Browser E2E and CodeQL passed. Post-merge Vite CI passed; post-merge Browser E2E and CodeQL were still running at this checkpoint.
- **PR #781 merged** as `a773c6df92509d40ccf93f634b25103b6ccc6f2b`. It adds a MongoDB-native transactional invitation repository to the runtime with SHA-256 token digests, exact issuer/email binding, one-use expiry, verified-identity acceptance, membership create/reactivate, audit-in-transaction and unique indexes. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration and CodeQL all passed. Post-merge workflows are running; authenticated HTTP routes, OIDC callback acceptance, trusted email delivery and member UI remain incomplete.
- **Workspace Members remains incomplete:** authenticated HTTP membership management, trusted email delivery, complete OIDC callback/acceptance, member dashboard, migration reconciliation, suspension/revocation session invalidation and production configuration remain required. PR #761 remains divergent and must not be merged wholesale.
- Responsive coverage is improved but still not a full accessibility/performance certification: full WCAG/axe, screen-reader, cross-browser Firefox/WebKit, touch-target, slow-network/offline and performance acceptance remain open.


## Live production and ecosystem recheck — 31 December 2026, 08:30 UTC

This is the newest direct runtime and infrastructure observation. Vercel confirms the production alias is READY on main commit 9cbdc00124ed6b1c88d85f164a4c25f120257eda (deployment dpl_3Fuexe8fvcNWAWtP35foJDENd8Lk), matching the PR #777 merge. The endpoint probes below were repeated after that deployment.

- **Production API routing:** after the verified deployment, `GET https://odeiquant.vercel.app/v1/health` returned HTTP 200 with JSON `{"status":"ok"}`. `GET /v1/ready` returned HTTP 503 with JSON `{"status":"not_ready"}`. The API route is live; dependency readiness remains correctly fail-closed.
- **Production identity:** `GET /v1/auth/session` returned HTTP 200 with `authenticated:false`, `loginAvailable:false` and no selected workspace. `GET /v1/auth/oidc/start` returned HTTP 503 `OIDC_LOGIN_UNAVAILABLE`. Administrative sign-in and authenticated workspace access are not operational.
- **Public module evidence endpoint:** `GET /v1/module-reports` returned 24 module records, 24 deterministic engine implementations, 24 passing self-checks, 16 adapter interfaces and 119 exports. Each module's `deliveryStatus` remains `In progress`. Engine existence/self-checks are not full integration, security review or Verified Built acceptance; the global register remains **24 In Progress / 0 Verified Built**.
- **MongoDB Atlas recheck:** Cluster0 is IDLE on AWS EU_WEST_3, MongoDB 8.0.40, FREE tier. The visible databases remain only `sample_mflix`, `admin` and `local`; no ODEI application database is present. The sole DB user `helloinnovators5_db_user` has `atlasAdmin` on `admin` and is not suitable for application runtime. The app database name and dedicated least-privilege runtime principal are not configured. A fresh Vercel environment inventory with decrypt=false returned zero variables and hiddenProductionEnvCount=0, so no production MongoDB URI/database, PostgreSQL transition URI, OIDC issuer/client or KMS/secret-provider configuration is present in the project inventory. Do not reuse this admin user.
- **Network access:** the requested `0.0.0.0/0` / “Allow Access anywhere” entry remains unchanged; a separate `45.152.183.238/32` entry is also present. The broad access rule is a known exposure risk; preserve it as explicitly instructed and do not widen or alter the list.
- **Documentation library:** `docs/library-manifest.json` parses with 87 entries, and `docs/README.md` also reports 87. The generator recursively checks exact source/manifest parity, unique HTML destinations, expected paths and existence of every standalone HTML page during `npm run build`. The previous complete 87-source content review remains the holistic source-review evidence; this runtime recheck is not represented as a new independent reread of all 87 documents.
- **CI/PRs:** PR #776 post-merge Vite CI, Browser E2E and CodeQL all passed on `3d8c7987b7f18a829db1c232f6b26e281f544ec7`. PR #777's clean-main readiness-copy correction passed exact-head Vite CI, Browser E2E and CodeQL, then merged as `9cbdc00124ed6b1c88d85f164a4c25f120257eda`. Its post-merge workflows are queued at this checkpoint. The original divergent PR #775 was closed without merging.
- **Workspace Members:** PR #761 remains divergent at 171 commits ahead / 16 behind main. Do not merge it wholesale; selectively port and validate the member UI, responsive styles, MongoDB session/workspace/invitation lifecycle and authenticated API slices.
- **Responsive acceptance:** the merged Chromium matrix covers 24 module routes at 12 widths from 320px to 1920px. 200% zoom, WCAG/axe and screen-reader testing, comprehensive keyboard/focus and touch-target checks, Firefox/WebKit, slow-network/offline behavior, performance and the Workspace Members surface remain open.
- **Release boundary:** production deployment SHA is verified as the PR #777 merge, but MongoDB runtime connectivity, authenticated OIDC login, full MongoDB-native control-plane cutover, broker reconciliation and profitability remain unverified. Keep real-money order transmission disabled and preserve fail-closed readiness.


- **Mainline code fix:** PR #773 merged as `f2a78a4cef008816b583eba71131cc4a43ac413f`. Production readiness now requires the transitional PostgreSQL services, composed browser OIDC/session lifecycle, and an initialized native MongoDB runtime. The readiness handler pings MongoDB before it can return ready. Regression tests prove PostgreSQL + browser OIDC without MongoDB remains HTTP 503; the fully composed test runtime is the only path to HTTP 200.
- **PR #773 exact-head validation:** Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL passed before merge. Post-merge runs were still in progress at the last poll. The Vercel check failed because the free daily deployment quota (>100 deployments/day) was exhausted; this is not a code-test failure and no deployment is claimed.
- **API routing:** PR #767 is merged. The last direct production check recorded in issue #329 returned JSON `/v1/health` HTTP 200 and JSON `/v1/ready` HTTP 503 (`not_ready`). This confirms the SPA-shell routing defect was corrected at that check, while readiness correctly remained fail-closed. A new live check was not available during this checkpoint.
- **Responsive coverage:** PR #769 is merged. Browser E2E exercises all 24 module routes at 12 Chromium viewport widths (320, 360, 390, 414, 600, 680, 768, 900, 1024, 1280, 1440 and 1920px), asserts root/body horizontal overflow, checks mobile navigation keyboard reachability and desktop navigation visibility. It found and fixed a 1px OQ-12 overflow at 320px. This is not a full WCAG, 200% zoom, Firefox/WebKit, touch-target or performance certification.
- **Workspace Members responsive patch:** the dedicated `.workspace-members` CSS remains only on divergent PR #761. That branch is 171 commits ahead and 13 behind main; it must be split/rebased selectively. Its responsive patch has not received fresh exact-head browser validation and is not included in the merged 12-width matrix.
- **Documentation inventory:** `docs/library-manifest.json` declares 87 documents; the manifest's `documents` array contains 87 entries, matching `docs/README.md`. The prior holistic audit records retrieval and review of all 87 Markdown/YAML sources. The build remains the release-level proof that all sources generate standalone HTML pages.
- **Global module acceptance:** 24 OQ modules remain In Progress / 0 Verified Built. Targeted hardening, tests and documentation corrections do not certify complete module operation.
- **Production configuration:** the ODEI MongoDB application database and least-privilege runtime principal are not yet evidenced; the Atlas inspection found only `sample_mflix`, `admin` and `local`, with the visible `atlasAdmin` user unsuitable as the application identity. The explicitly requested Atlas `0.0.0.0/0` access-list entry remains unchanged. Vercel environment inventory previously returned zero entries; do not invent or commit credentials.
- **Deployment evidence:** the canonical domain remains `https://odeiquant.vercel.app`. Current deployment-to-main SHA could not be reverified in this checkpoint: the Vercel deployment-list API returned 403, and the PR Vercel check was quota-limited. Do not claim the merged readiness fix is deployed.
- **Release/trading boundary:** no authenticated production lifecycle, MongoDB production connection, real broker order path, or repeatable profitable autonomous trading has been accepted. Keep readiness fail-closed and live-money order transmission disabled until the documented provider, identity, persistence, risk, reconciliation, operational and release gates pass.

---

# Verified Vercel and CI recheck — 30 December 2026

- **Vercel project binding is now verified.** The connected Vercel team contains the `odeiquant` project, linked to `helloinnovators5/ODEIQuant-` with the Vite framework. The canonical production domain `odeiquant.vercel.app` is attached and verified. This supersedes historical statements below that the project/domain binding was absent.
- **Production deployment is not current with main.** The production alias currently resolves to a READY deployment built from main commit `925ca671585ec457933b507fcb49d7c04aeaeecb`. Main has since advanced to `c513febbc8d841ba9b9e60e78c5425a6330db325`, which removes the unverified environment-backed OIDC adapter. The deployment has not yet been replaced with this newer main head.
- **Exact-main CI correction:** the deployed `925ca` commit's Vite CI failed at `format:check` in the two newly added environment OIDC adapter files; lint passed and the remaining gates were skipped. Main commit `c513feb` removes those unverified files, and its push workflows all passed: Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL. The failed historical run is not evidence that current main fails.
- **Preview evidence:** a READY Vercel preview exists for branch `feat/nitro-mongodb-trading-readiness` at commit `ed83974b5cae88b24c23f0204780113b339f38c7`. This is not the latest PR #761 head and does not by itself prove the latest invitation/API changes are deployed or accepted.
- **MongoDB Atlas recheck:** connected successfully to the ODEI Quant Atlas project and inspected the active `Cluster0` (AWS `EU_WEST_3`, MongoDB 8.0.40). The cluster contains `sample_mflix`, `admin` and `local`; no ODEI application database is visible yet. One database user exists with project-wide `atlasAdmin` on `admin`, which is broader than the intended least-privilege application role. The network access list contains the explicitly owner-requested `0.0.0.0/0` entry (`Allow Access anywhere`) plus a single `/32`; this entry was left unchanged as instructed. Atlas tool connectivity proves the management connector can reach the cluster, not that the Vercel runtime has an application connection. Do not reuse the broad admin account as the app identity; establish the application database name and provision a dedicated least-privilege runtime principal before production cutover.\n- **Production configuration remains absent:** the project environment-variable inventory returned zero entries (including no hidden production variables). Therefore no production MongoDB connection, OIDC issuer/client configuration, KMS key provider or confidential-client secret provider is verified. Keep readiness fail-closed and sign-in disabled until approved server-only dependencies are provisioned and tested.
- **Access control:** Vercel SSO protection is enabled for deployment URLs except custom domains. The canonical custom domain is verified, but authenticated application-level OIDC login and role/workspace acceptance remain separate unverified gates.
- **Release decision:** do not promote the current preview or enable live trading. First deploy the exact current main head to a non-production preview, verify JSON `/v1/health` and fail-closed `/v1/ready`, configure the approved MongoDB/OIDC/KMS dependencies, and complete real browser/session/workspace tests. Then reconcile the production alias only after release gates pass.

---

# Latest parallel engineering and full-documentation scan — 1 January 2027

- **Notice Board fix PR #755 merged** as `e1ef7108a0d41a13dae1f41c0c90cb68976ab8db`. It corrects a literal escaped-digit regular expression in MongoDB viewer-role array validation; valid dense role arrays with two-digit indexes were incorrectly rejected. A 12-role regression test exercises the `role-10` match.
- Exact PR-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL all passed. Post-merge main workflows are pending at this checkpoint and must be rechecked before claiming post-merge success.
- A fresh recursive GitHub tree was not truncated and enumerated 85 documentation source files. The full 85-entry manifest was opened and the canonical documentation set was scanned across the blueprint, OQ acceptance, architecture, infrastructure, execution, finance, ecosystem integrations, frontend, operations, marketing and public handbook. Manifest and `docs/README.md` both report 85.
- **Documentation security classification finding:** `docs/README.md` correctly states this repository is public and internal-only runbooks/threat models/access-control details should not be committed here, but the current documentation tree includes substantial internal architecture and operational material. No credential exposure is inferred by this finding. Owner-led classification and history review is required before public-release assurance; no documents were silently deleted or relocated. Tracked in issue #329.
- **Repository governance:** rulesets read returned an empty list; branch-protection read returned 403 to the connected integration. Main protection remains unverified, not confirmed absent. Tracked in #318.
- The full 16-workstream programme remains open. Module acceptance remains 24 In Progress / 0 Verified Built. No production deployment, live broker execution or profitability claim is made.

---

# Latest holistic documentation and engineering checkpoint — 1 January 2027

This checkpoint supersedes earlier dated summaries below; historical records are retained for audit context.

- **Mainline baseline:** `main` was `83fe1f93abd446c3c03057b5f597eff6b2a755c1` before the two code merges recorded here.
- **PR #747 merged** as `84b0dfd92fc3ae27c8065b92445db9490280848d`: OQ-20 settlement-reconciliation worker batch-array boundary validation. Its rebased exact head passed Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL. The MongoDB replica-set workflow is path-filtered to MongoDB adapter/runtime changes and did not apply to this worker-only change.
- **PR #751 merged** as `22760820769c6c48b1c13e49ef0b193749e13e13`: OQ-22 Developer Platform API-key scope-array validation. Its rebased exact head passed Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL. The MongoDB replica-set workflow did not apply to this PostgreSQL-backed module change.
- **PR #750 merged** as `491027025260db14ba1b0911361d2f8f474cd0b7`: OQ-05 MongoDB market-data batch-array validation; all five exact-head workflows passed.
- **PR #749 merged** as `f860364a403f6519b76f342af3a8485c77373a8e`: OQ-15/OQ-18 MongoDB reservation-expiry batch-array validation; all five exact-head workflows passed.
- **PR #753 merged** as `83fe1f93abd446c3c03057b5f597eff6b2a755c1`: prior engineering checkpoint documentation.
- **Holistic documentation audit:** the 84-source docs library inventory was reconciled; a new audit record is now included, making 85 manifest entries. The build generator verifies one-to-one source/manifest/generated-HTML coverage, renders Markdown tables and resolves safe internal Markdown links to HTML pages.
- **Toolchain/docs reconciliation:** README and contributor guidance now match Node `>=22.24.0` and TypeScript `~7.1.2`; V2 control-plane traceability and the architecture identity-status paragraph were refreshed.
- **Global OQ acceptance remains unchanged:** 24 active workstreams / 24 In Progress / 0 Verified Built. These PRs are targeted hardening and documentation work, not complete module acceptance.
- **Tracked parallel workstreams remain active (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified because the Vercel GitHub Login Connection and ODEI project binding are absent. Do not change unrelated Vercel projects or secrets.
- **Trading boundary:** sell/close/reduce-position lifecycle and authoritative broker inventory remain incomplete. Live execution remains gated by provider, legal/jurisdiction, identity, data, risk, persistence, reconciliation, operational and release evidence. No profitability claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative instrument-level inventory, sell/close/reduce reservations, per-fill risk and crash/cancel/partial-fill reconciliation.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable worker scheduling, exception handling and restart-safe ledger reconciliation.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data, revision-aware point-in-time provenance, frozen datasets and independently verified research lineage.
4. **Frontend/auth/MAC (#308/#311/#163):** Vercel project binding, authenticated preview lifecycle, supervised workers, deployment health and rollback evidence.
5. **Platform lanes (#327/#348/#349/#350/#352/#313/#115):** continue provider lifecycle and independent implementation slices with explicit acceptance boundaries.
6. **Operations/governance (#307/#318):** MongoDB backup/restore/failover evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 30 December 2026 (main 282c73e7)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `282c73e78b753f490bb38baf36f567e957044824`.
- **PR #740 merged — OQ-15/OQ-18 fail-closed position classification:** account reservation creation no longer trusts caller-supplied `opensPosition: false`. Until authoritative instrument-level broker inventory exists, every new entry reserves a fresh open-position slot. Legacy reserved records classified as adds may be released/expired but cannot commit without inventory evidence. Regression tests cover both behaviors. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL all passed. Post-merge main workflows have started and are pending at this checkpoint.
- **PR #739 merged — global implementation checkpoint after webhook payload hardening:** exact-head Vite CI, Browser E2E and CodeQL passed.
- **PR #738 merged — OQ-22 durable webhook dispatch payload snapshots:** bounded immutable JSON snapshots are validated before dispatch; exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL passed.
- **PR #737 merged — global status checkpoint after Notice Board authorization:** exact-head and post-merge Vite CI, Browser E2E and CodeQL passed.
- **PR #736 merged — OQ-21 Notice Board active-membership authorization:** feed and acknowledgement paths require active membership and active administrator status.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built. Targeted hardening increments do not change module-level acceptance.
- **Tracked open workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and deployment reconciliation remain blocked/unverified.
- **Trading risk boundary:** add-to-position classification cannot be supplied by strategy/request callers. New entries reserve position slots until authoritative instrument-level inventory/reconciliation is implemented. Sell/close/reduce lifecycle, broker fills and full portfolio reconciliation remain incomplete.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitability or production-live capability claim is made.
- **Governance:** branch-protection enforcement remains unverified.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations and fill/reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** actual Vercel project binding, authenticated preview lifecycle, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 30 December 2026 (main e47ebe44)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `e47ebe445312fe685a81b1d4f8a703c2d4114e6c`.
- **PR #738 merged — OQ-22 durable webhook dispatch payload snapshots:** the webhook worker now treats a claimed payload as untrusted at the dispatch boundary. It builds a bounded 256 KiB / 64-level JSON snapshot, rejects accessors, symbols, sparse/custom arrays, custom prototypes, cycles, non-finite numbers and non-JSON values without invoking getters or serialization hooks, and deep-freezes the snapshot before dispatch. Regression tests cover nested getters, immutable snapshots, invalid shapes and size limits. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. This is targeted worker-boundary hardening only; production provider supervision, delivery observability, production credentials and full Telegram/WooCommerce activation remain incomplete.
- **PR #737 merged — global status checkpoint after #736:** refreshed the central implementation register. Exact-head Vite CI, Browser E2E and CodeQL passed; post-merge Vite CI, Browser E2E and CodeQL passed.
- **PR #736 merged — OQ-21 Notice Board active-membership authorization:** acknowledgement writes require active tenant/workspace membership and an active administrator account inside the same transaction, with membership/account rows locked through receipt persistence. Feed SQL also enforces active membership. Exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL passed; post-merge Vite CI, Browser E2E and PostgreSQL migration passed (post-merge CodeQL passed in the prior checkpoint).
- **PR #735 merged — central status checkpoint refresh:** exact-head and post-merge Vite CI, Browser E2E and CodeQL passed.
- **PR #734 merged — OQ-22 Developer API key clock validation:** key issuance, expiry authorization and quota-window calculation use intrinsic Date validation and bounded timestamps; exact-head and post-merge Vite CI, Browser E2E, PostgreSQL migration and CodeQL passed.
- **PR #731 merged — OQ-20 worker-lease expiry validation:** persisted lease expiry timestamps are intrinsically validated; exact-head and post-merge workflows passed.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built. These targeted increments do not change module-level acceptance.
- **Parallel workstreams remain open (16 tracked):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and non-production end-to-end reconciliation remain blocked/unverified.
- **Governance:** branch-protection enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitable autonomous-trading claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations and fill/reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** actual Vercel project binding, authenticated preview lifecycle, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 30 December 2026 (main 04c36a13)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `04c36a1374e41aa70fb190094963b4718ffba8b8`.
- **PR #736 merged — OQ-21 Notice Board active-membership authorization:** Notice Board acknowledgement writes now require active tenant/workspace membership and an active administrator account inside the same transaction. The membership and account rows are locked for the receipt transaction, preventing concurrent deactivation from racing acknowledgement. Feed queries also enforce active membership in SQL rather than relying solely on caller context. Regression tests cover inactive-member rejection and database-level feed scoping. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. This is targeted authorization hardening only; it does not complete the Notice Board UI, notification delivery lifecycle, moderation, attachment handling or production operations.
- **PR #735 merged — central status checkpoint refresh:** recorded PR #734 and the current evidence boundary. Exact-head Vite CI, Browser E2E and CodeQL passed; post-merge Vite CI, Browser E2E and CodeQL also passed.
- **PR #734 merged — OQ-22 Developer API key clock validation:** injected service clocks are read through `Date.prototype.getTime.call` and a bounded epoch range. Key issuance, expiry authorization and quota-window calculation avoid instance-overridable `getTime` access; invalid clocks fail closed. Regression coverage exercises issuance, authorization and durable quota consumption with hostile own getters. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed; all four post-merge workflows also passed. This is targeted API-key clock hardening only; the Developer Platform portal, API catalog, SDKs and full durable quota enforcement remain incomplete.
- **PR #731 remains merged — OQ-20 worker-lease expiry validation:** persisted lease expiry timestamps are copied through the intrinsic Date operation, with explicit fail-closed renewal validation. Exact-head Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL passed; post-merge workflows also passed.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built. These targeted increments do not change module-level acceptance.
- **Parallel workstreams remain open (16 tracked):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and non-production end-to-end reconciliation remain blocked/unverified.
- **Governance:** branch-protection enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitable autonomous-trading claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations and fill/reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** actual Vercel project binding, authenticated preview lifecycle, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 30 December 2026 (main 0df4d53b)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `0df4d53bcfe338c7045c4fd0713e7e659e30876f`.
- **PR #734 merged — OQ-22 Developer API key clock validation:** injected service clocks are now read through `Date.prototype.getTime.call` and a bounded epoch range. Key issuance, expiry authorization and quota-window calculation no longer call instance-overridable `getTime` methods. Invalid clocks fail closed. Regression coverage exercises issuance, authorization and durable quota consumption with hostile own getters. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. This is targeted API-key clock hardening only; the Developer Platform portal, API catalog, SDKs and full durable quota enforcement remain incomplete.
- **PR #731 remains merged — OQ-20 worker-lease expiry validation:** persisted lease expiry timestamps are copied through the intrinsic Date operation, with explicit fail-closed renewal validation. Exact-head Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL all passed.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built. These targeted increments do not change module-level acceptance.
- **Parallel workstreams remain open (16 tracked):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and non-production end-to-end reconciliation remain blocked/unverified.
- **Governance:** branch-protection enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitable autonomous-trading claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations and fill/reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** actual Vercel project binding, authenticated preview lifecycle, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 30 December 2026 (main 6bdd3aa2)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `6bdd3aa2fdcfcb239c2ae2cada02279817b23aac`.
- **PR #731 merged — OQ-20 MongoDB worker-lease expiry validation:** lease expiry timestamps returned from persistence are now copied through the intrinsic `Date.prototype.getTime.call` operation, not instance-overridable methods. Renewal explicitly rejects malformed expiry values before returning a lease. Regression coverage proves hostile own `getTime` getters are not invoked during acquire or renewal. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration, MongoDB replica-set integration and CodeQL all passed. This is targeted worker-lease hardening only; it does not complete settlement/treasury reconciliation or establish provider statement matching and production operations.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built. This targeted increment does not change module-level acceptance.
- **Parallel workstreams remain open (16 tracked):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and non-production end-to-end reconciliation remain blocked/unverified.
- **Governance:** branch-protection enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitable autonomous-trading claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations and fill/reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** actual Vercel project binding, authenticated preview lifecycle, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 27c46577)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `27c465771014307e6da1ba96bdf861e6c031a421`.
- **PR #729 merged — OQ-21 Notice Board clock validation:** the PostgreSQL Notice Board feed, lifecycle batch and acknowledgement paths now validate caller-supplied clocks without invoking arbitrary object coercion hooks. Strings and numeric timestamps are converted as primitives; genuine Date instances are read through `Date.prototype.getTime.call`; invalid objects and dates are rejected before database access. Regression tests prove `valueOf` and `Symbol.toPrimitive` are not invoked. Exact-head Vite CI, PostgreSQL control-plane migration tests, Browser E2E and CodeQL all passed. This is targeted input-hardening, not completion of the Notice Board platform or production lifecycle supervision.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built; this targeted increment does not change module-level acceptance.
- **Parallel workstreams remain open (16 tracked at prior checkpoint):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and non-production end-to-end reconciliation remain blocked/unverified.
- **Governance:** branch-protection enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitable autonomous-trading claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations, fill projection and reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** authenticated preview lifecycle, actual Vercel project binding, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 1f1d5635)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `1f1d5635b53b5a105744843ba70f7b08d4aad631`.
- **PR #727 merged — OQ-18 position-slot accounting:** the autonomous risk gate now consumes an open-position slot only when a proposal opens from flat or reverses directional exposure. Adding exposure to an already-open position no longer consumes a second slot; protective-stop requirements for exposure increases and reversals remain enforced. Exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL all passed. This is a risk-gate semantics correction only; broker-authoritative position inventory, account-wide reconciliation, close/reduce reservation lifecycle and live execution remain incomplete.
- **Global OQ acceptance:** the evidence-based register remains 24 modules In Progress and 0 Verified Built; this targeted increment does not change module-level acceptance.
- **Parallel workstreams remain open (16 tracked at prior checkpoint):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel sync is partially operational in repository/CI scope, but actual ODEI project binding, authorized GitHub Login Connection, approved production secret resolution and non-production end-to-end reconciliation remain blocked/unverified. No unrelated Vercel project or environment values have been changed.
- **Governance:** branch-protection enforcement remains unverified; ruleset listing was empty and branch-protection reads were inaccessible to the connected integration.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence. No profitable autonomous-trading claim is made.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** authoritative account inventory, close/reduce-position reservations, fill projection and reconciliation for partial fills, rejects, cancels and interrupted transitions.
2. **OQ-19/OQ-20 (#314):** provider statement matching, durable scheduling, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed data access, provenance, revision-aware point-in-time history and reproducible research/forecasting.
4. **Frontend/auth/MAC (#308/#311/#163):** authenticated preview lifecycle, actual Vercel project binding, durable supervision and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** continue independent, narrow implementation increments with explicit external dependencies.
6. **Operations/governance (#307/#318):** replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 88d03f43)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `88d03f4336dbc34f6e1aa1d4039ea8c01f410226`.
- **PR #725 merged — OQ-22 bounded webhook dead-letter recovery:** expired processing records that exhausted their attempts are now reaped in batches of at most 100 per inbox claim call. Cleanup remains atomic per record and subsequent worker polls continue draining larger backlogs. Regression coverage verifies a 101-record backlog leaves one record for the next poll. Exact-head validation, Vite build, dependency audit, PostgreSQL migration, MongoDB replica-set integration, Chromium and CodeQL all passed. This is bounded cleanup hardening, not completion of provider dispatch, production supervision or the Telegram/WooCommerce platforms.
- **PR #723 merged — OQ-20 settlement worker re-entrancy guard:** the worker now installs its active-operation promise before invoking injected reconciliation code; a re-entrant call returns `already_running`. Exact-head validation, Chromium, PostgreSQL migration, TypeScript/JavaScript analysis and CodeQL all passed; post-merge Vite CI, Browser E2E, migration and CodeQL passed. Provider statement matching, production scheduling, multi-process coordination and complete OQ-19/OQ-20 acceptance remain outstanding.
- **Global OQ acceptance:** the evidence-based register still classifies all 24 OQ modules as In Progress and 0 as Verified Built. These targeted reliability increments do not change module acceptance status.
- **Open workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational; batch execution and the polling executable are integrated, but production process supervision, actual ODEI project binding, approved production secret resolution, provider drift/deployment health reconciliation and non-production end-to-end evidence remain outstanding. The connected Vercel team previously exposed no ODEI project and no Git-linked projects; an authorized project-link attempt was rejected because the account lacked a GitHub Login Connection. No project or deployment was created and no environment values were changed.
- **Governance:** branch-protection details remain inaccessible to the connected GitHub integration and the visible ruleset listing was empty; enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and release evidence.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** close/reduce-position reservations and account-wide reconciliation for partial fills, rejects, cancels and interrupted transitions; use authoritative broker/account state.
2. **OQ-19/OQ-20 (#314):** durable settlement scheduling, provider statement matching, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09 (#312):** licensed provider access, provenance, revision-aware point-in-time history and reproducible research/forecasting evidence.
4. **Frontend/auth/MAC (#308/#311/#163):** durable process supervision, actual Vercel project binding, authenticated preview lifecycle and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** advance independently with narrow, testable changes and documented external dependencies.
6. **Operations/governance (#307/#318):** establish replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 72b3df7d)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main at checkpoint:** `72b3df7d78eab171810b7be666b8123646993ba5`.
- **PR #721 merged — Telegram account-link clock validation:** the account-link service now validates injected clock Dates using `Date.prototype.getTime.call`, avoiding execution of an instance-overridden `getTime` getter. The regression test verifies the malicious getter is never invoked and the canonical epoch value is used. Exact-head validation, PostgreSQL migration, Chromium, TypeScript/JavaScript analysis and CodeQL all passed. This is targeted account-linking input hardening, not completion or production activation of the Telegram operating system.
- **PR #720 merged — implementation-status checkpoint:** records PR #719 and reconciles the previous dated implementation status.
- **PR #719 merged — OQ-05 MongoDB market-data Date validation:** the persistence adapter validates injected clock values and persisted `createdAt` timestamps through the intrinsic Date operation, stores a fresh canonical Date, and includes hostile-getter regression coverage. All six exact-head checks passed. This is targeted timestamp/input hardening, not completion of OQ-05 or production data-provider acceptance.
- **PR #717 merged — OQ-15 reservation expiry worker contract:** the worker accepts and aggregates the adapter's `not_due` result when a previously selected candidate is rechecked and its persisted deadline is no longer due. This is not completion of OQ-15/OQ-18, close/reduce execution or portfolio reconciliation.
- **Global OQ acceptance:** the latest evidence-based register still classifies all 24 OQ modules as In Progress and 0 as Verified Built. These targeted reliability increments do not change module acceptance status.
- **Open workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational; the batch API and polling executable are integrated, but production process supervision, actual ODEI project binding, approved production secret resolution, provider drift/deployment health reconciliation and non-production end-to-end evidence remain outstanding. The connected Vercel team previously exposed no ODEI project and no Git-linked projects; an authorized project-link attempt was rejected because the account lacked a GitHub Login Connection. No project or deployment was created and no environment values were changed.
- **Governance:** branch-protection details remain inaccessible to the connected GitHub integration and the visible ruleset listing was empty; enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release evidence.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** close/reduce-position reservations and account-wide reconciliation for partial fills, rejects, cancels and interrupted transitions; use authoritative broker/account state.
2. **OQ-19/OQ-20 (#314):** durable settlement scheduling, provider statement matching, ledger reconciliation and exception recovery.
3. **OQ-05/OQ-06/OQ-09/OQ-10/OQ-13 (#312):** licensed provider access, provenance, revision-aware point-in-time history and reproducible research/forecasting evidence.
4. **Frontend/auth/MAC (#308/#311/#163):** durable process supervision, actual Vercel project binding, authenticated preview lifecycle and deployment smoke/recovery evidence.
5. **Platform and advanced lanes (#327/#348/#349/#350/#352/#313/#115):** advance independently with narrow, testable changes and documented external dependencies.
6. **Operations/governance (#307/#318):** establish replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 325b2fba)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `325b2fba1e974331b8e0bb82fb93118a3fbf733e`.
- **PR #711 merged — MAC/Vercel bounded batch execution:** the worker now exposes a bounded batch operation that polls only approved request IDs within the configured project allowlist, validates batch bounds and request IDs, processes requests sequentially, isolates per-request failures and returns sanitized partial-failure results. Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed before merge. This is a callable batch primitive; the existing supervised polling executable is being updated in PR #712 to consume this batch API; production process supervision, project binding and credentials remain outstanding.
- **PR #709 merged — OQ-05 market-data freshness clock validation:** freshness evaluation uses the intrinsic Date operation and cached epoch value, with regression coverage for hostile own getters. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed before merge. This is targeted input hardening, not completion of market-data ingestion/provenance.
- **Previous implementation evidence retained:** PRs #707/#708 (settlement and expiry-worker Date hardening), #710 (checkpoint), #701/#702 (MongoDB transaction topology and checkpoint), #700 (strict UTF-8 WooCommerce webhook parsing), #697 (partial cryptographic inventory), #695/#694 (MAC/Vercel lease fencing), #692 (safe webhook snapshots), #690 (Developer Platform webhook timestamp canonicalization), #689 (Notice Board fail-closed visibility), #687 (treasury clock validation), #684 (reservation expiry compare-and-set), #682/#686 (Telegram provider/runtime reconciliation), and #680 (market-data normalization/freshness) remain targeted increments, not whole-module completion.
- **Global OQ acceptance:** the evidence-based register still classifies all 24 OQ modules as In Progress and 0 as Verified Built. Focused changes and passing CI do not establish whole-module completion.
- **Open workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational; the bounded worker is now callable, but scheduler activation, actual ODEI project binding, approved production secret resolution, provider drift/deployment health reconciliation and non-production end-to-end evidence remain outstanding. The connected Vercel team previously exposed no ODEI project and no Git-linked projects; an authorized project-link attempt was rejected because the account lacked a GitHub Login Connection. No project or deployment was created and no environment values were changed.
- **Governance:** branch-protection details remain inaccessible to the connected GitHub integration and the visible ruleset listing was empty; enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release evidence.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** add close/reduce-position reservations and account-wide reconciliation for partial fills, rejects, cancels and interrupted transitions; preserve trusted authoritative account state.
2. **OQ-05/OQ-09/OQ-10/OQ-13 (#312):** complete provider-neutral market data provenance, revision-aware point-in-time history, licensed provider access and reproducible research/forecasting evidence.
3. **Frontend/auth/MAC (#308/#311/#163):** complete and verify PR #712's worker integration, establish durable process supervision, actual Vercel project binding, authenticated preview lifecycle and deployment smoke/recovery evidence.
4. **Finance and platform lanes (#314/#327/#348/#349/#350/#352/#313/#115):** advance independently with narrow, testable changes and documented external dependencies.
5. **Operations/governance (#307/#318):** establish real replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 0a5848b5)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `0a5848b5827f4812f4ce008654c7068f382b30fe`.
- **PR #707 merged — OQ-20 persisted settlement Date validation:** ledger-posting timestamps are checked with the intrinsic `Date.prototype.getTime.call`, avoiding an instance-overridable property. Regression coverage verifies a hostile own getter is not invoked. Exact-head Vite CI, Browser E2E, PostgreSQL migration, MongoDB replica-set integration and CodeQL checks all passed before merge. This is targeted input hardening, not completion of OQ-19/OQ-20 or provider reconciliation.
- **PR #706 merged — implementation-status checkpoint:** records PR #705 reservation Date hardening, the deployment/governance evidence and current parallel workstreams.
- **PR #708 merged — OQ-15 expiry-worker clock validation:** uses the intrinsic Date operation and adds an overridden-getter regression test. Exact-head PostgreSQL migration, Vite CI, Browser E2E and CodeQL checks all passed before merge.
- **PR #709 open — OQ-05 market-data freshness clock validation:** caches the intrinsic Date epoch for all freshness comparisons and adds an overridden-getter regression test. Its first Vite run caught formatting-only issues, which were corrected; checks for the updated head are pending.
- **Other recent targeted increments:** #705 reservation Date validation; #703 settlement input validation; #701/#702 MongoDB transaction topology and status checkpoint; #700 strict UTF-8 WooCommerce webhook parsing; #697 partial cryptographic inventory; #695/#694 MAC/Vercel lease fencing; #692 safe webhook snapshots; #690 canonical Developer Platform webhook timestamps; #689 Notice Board fail-closed visibility; #687 treasury clock validation; #684 reservation expiry compare-and-set; #682/#686 Telegram adapter/runtime reconciliation; #680 market-data normalization/freshness.
- **Global OQ acceptance:** the evidence-based register still classifies all 24 OQ modules as In Progress and 0 as Verified Built. Focused changes and passing CI do not establish whole-module completion.
- **Open workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational pending the correct ODEI project/account binding, approved secret resolution and non-production end-to-end reconciliation. The connected Vercel team exposes no ODEI project and no Git-linked projects; an authorized project-link attempt was rejected because the account lacks a GitHub Login Connection. No project or deployment was created and no environment values were changed.
- **Governance:** branch-protection details are inaccessible to the connected GitHub integration and the visible ruleset listing is empty; enforcement remains unverified.
- **Live execution:** real-money order transmission remains gated on provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release evidence.

## Next parallel engineering priorities

1. **OQ-15/OQ-18 (#309):** add close/reduce-position reservations and account-wide reconciliation for partial fills, rejects, cancels and interrupted transitions; preserve trusted authoritative account state.
2. **OQ-05/OQ-09/OQ-10/OQ-13 (#312):** complete provider-neutral market data provenance, revision-aware point-in-time history, licensed provider access and reproducible research/forecasting evidence.
3. **Frontend/auth/MAC (#308/#311/#163):** finish durable worker supervision, actual Vercel project binding, authenticated preview lifecycle and deployment smoke/recovery evidence.
4. **Finance and platform lanes (#314/#327/#348/#349/#350/#352/#313/#115):** advance independently with narrow, testable changes and documented external dependencies.
5. **Operations/governance (#307/#318):** establish real replica-set failover/restore/restart evidence and enforceable repository rulesets.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main bad0cf65)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `bad0cf65f73b77b567bbd18c16096c282567682a`.
- **PR #703 merged — OQ-20 settlement input hardening:** transition envelopes, settlement records, approvals, provider evidence and reconciliation inputs now require safe own-data records; inherited, symbol-keyed and accessor-backed fields are rejected without invoking getters. Regression coverage includes each boundary. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed before merge. This is a targeted validation fix, not completion of OQ-19/OQ-20 or production treasury operations.
- **PR #702 merged — implementation checkpoint:** refreshed the global workstream record after MongoDB topology readiness PR #701 and corrected the superseded WooCommerce PR #698 status.
- **PR #701 merged — MongoDB transaction topology guard:** runtime checks require a replica set or sharded topology with logical sessions. This does not prove production replica-set failover, backup, restore or restart acceptance.
- **Other recent targeted increments:** PR #700 (strict UTF-8 WooCommerce webhook parsing), #697 (partial cryptographic inventory), #695/#694 (MAC/Vercel lease fencing), #692 (safe webhook payload snapshots), #690 (canonical Developer Platform webhook timestamps), #689 (Notice Board fail-closed visibility), #687 (settlement trusted-clock validation), #684 (reservation expiry compare-and-set), #682/#686 (Telegram adapter/runtime reconciliation), and #680 (market-data freshness/normalization).
- **Global OQ acceptance:** the evidence-based implementation register still classifies all 24 OQ modules as In Progress and 0 as Verified Built. Focused changes and passing CI do not establish whole-module completion.
- **Open PRs:** 0 at this checkpoint.
- **Open parallel workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB replica-set operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational until the correct ODEI Vercel project/account binding, approved secret resolution and non-production end-to-end reconciliation are evidenced.
- **Repository governance:** issue #318 remains open; branch protection and required checks are not claimed as enforced without repository ruleset evidence.
- **Live execution boundary:** real-money order transmission remains disabled until provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release gates are evidenced.

## Next parallel engineering priorities

1. Continue #309: sell/close/reduce-position reservations, reversal handling, partial-fill/cancel races, and order/fill/position/cash/exposure/ledger convergence. The current MongoDB reservation adapter explicitly supports buy-side entry reservations only.
2. Continue #312: provider-neutral ingestion and provenance contracts; use only providers with verified licensing and access; keep synthetic fixtures separate from production market history.
3. Continue #308/#163/#311: complete durable MAC worker supervision and reconciliation, connect the actual Vercel project through the required account integration, then test authenticated frontend lifecycle on a real preview deployment.
4. Continue #307/#318: replica-set operations and enforceable branch protection with required checks; do not treat workflow definitions as branch protection.
5. Continue #314 and ecosystem lanes #327/#348/#349/#350/#352/#313/#115 in parallel, respecting documented external dependencies and production gates.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 393d1c77)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `393d1c77584655e9510a4199c0f39196ced9624a`.
- **PR #701 merged:** MongoDB runtime initialization now checks `hello` after ping and requires a replica-set or sharded topology with logical sessions. Regression coverage rejects standalone MongoDB, accepts sharded topology, and updates the server-runtime mock to model replica-set metadata. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL all passed before merge. This is a topology readiness guard, not proof of production replica-set operations, failover, backup or restart acceptance.
- **PR #700 merged:** WooCommerce webhook parsing rejects malformed UTF-8 after HMAC verification; it does not complete the WooCommerce integration or durable delivery platform. PR #698 was closed as superseded by #700.
- **MAC/Vercel lease integrity:** PRs #694/#695 remain merged; success and failure transitions are fenced by active execution lease ownership. This does not establish worker supervision or production activation.
- **Other recent targeted increments:** PRs #697 (partial cryptographic inventory), #692 (safe webhook payload snapshots), #690 (canonical Developer Platform webhook timestamps), #689 (Notice Board fail-closed visibility), #687 (settlement trusted-clock validation), #684 (reservation expiry compare-and-set), #682/#686 (Telegram adapter/runtime status reconciliation), and #680 (market-data freshness/normalization).
- **Global OQ acceptance:** the evidence-based implementation register still classifies all 24 OQ modules as In Progress and 0 as Verified Built. Focused changes and passing CI do not establish whole-module completion.
- **Open pull requests:** 0 at this checkpoint.
- **Open parallel workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB replica-set operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational until the correct ODEI Vercel project/account binding, approved secret resolution and non-production end-to-end reconciliation are evidenced.
- **Repository governance:** issue #318 remains open; branch protection and required checks are not claimed as enforced without repository ruleset evidence.
- **Live execution boundary:** real-money order transmission remains disabled until provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release gates are evidenced.

## Next parallel engineering priorities

1. Continue #309: account-scoped exposure reservations, direction reversal and close/reduce semantics, fresh trusted state, partial-fill/cancel races, and order/fill/position/cash/exposure/ledger convergence.
2. Continue #312: provider-neutral ingestion and provenance contracts; use only providers with verified licensing and access; keep synthetic fixtures separate from production market history.
3. Continue #308/#163/#311: complete durable MAC worker supervision and reconciliation, connect the actual Vercel project through the required account integration, then test authenticated frontend lifecycle on a real preview deployment.
4. Continue #307/#318: replica-set operations and enforceable branch protection with required checks; do not treat workflow definitions as branch protection.
5. Continue #314 and ecosystem lanes #327/#348/#349/#350/#352/#313/#115 in parallel, respecting documented external dependencies and production gates.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 8118e2a8)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `8118e2a8e741c2713ed51ec74c388a9f3d28be18`.
- **PR #697 merged:** adds a source-derived partial cryptographic inventory for OIDC RS256, administrative session tokens, Developer API credential hashing, WooCommerce/Telegram webhook authentication, reservation intent digests and Vault transport policy. It separates public-key signature risks from symmetric/hash mechanisms and records provider/deployment unknowns. Exact-head Vite CI, Browser E2E and CodeQL passed. No production cryptographic algorithm was changed; no PQC deployment or Solana signing integration is claimed.
- **PR #698 open:** WooCommerce webhook parsing now rejects malformed UTF-8 after HMAC verification rather than permissively replacement-decoding raw signed bytes before JSON parsing. A regression test signs a malformed UTF-8 payload. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL were in progress at this checkpoint; mergeability must be rechecked after CI.
- **MAC/Vercel lease integrity:** PRs #694 and #695 remain merged. Both successful and failed sync state transitions are fenced by active, unexpired execution lease ownership. This does not establish worker supervision or production activation.
- **PQC acceptance boundary:** source inventory is partial and not exhaustive. Actual OIDC issuer/JWKS algorithms, TLS negotiation, key custody, HSM/KMS profiles, provider capabilities and full dependency/infrastructure inventory remain unverified. No cryptographic migration is enabled.
- **Global OQ acceptance:** the latest evidence-based implementation register classifies all 24 OQ modules as In Progress and 0 as Verified Built. Targeted fixes and passing CI do not establish whole-module completion.
- **Open pull requests:** #698.
- **Open parallel workstreams (16):** #352 WordPress; #350 WooCommerce; #349 Developer Platform; #348 Notice Board; #329 whole-ecosystem audit; #327 Telegram; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana; #312 market-data/AI provenance; #311 authenticated frontend; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB replica-set operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational until the correct ODEI Vercel project/account binding, approved secret resolution and non-production end-to-end reconciliation are evidenced.
- **Repository governance:** issue #318 remains open; branch protection and required checks are not claimed as enforced without repository ruleset evidence.
- **Live execution boundary:** real-money order transmission remains disabled until provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release gates are evidenced.

## Next parallel engineering priorities

1. Continue #309: account-scoped exposure reservations, direction reversal and close/reduce semantics, fresh trusted state, partial-fill/cancel races, and order/fill/position/cash/exposure/ledger convergence.
2. Continue #312: provider-neutral ingestion and provenance contracts; use only providers with verified licensing and access; keep synthetic fixtures separate from production market history.
3. Continue #308/#163/#311: complete durable MAC worker supervision and reconciliation, connect the actual Vercel project through the required account integration, then test authenticated frontend lifecycle on a real preview deployment.
4. Continue #307/#318: replica-set operations and enforceable branch protection with required checks; do not treat workflow definitions as branch protection.
5. Continue #314 and ecosystem lanes #327/#348/#349/#350/#352/#313/#115 in parallel, respecting documented external dependencies and production gates.
---

# Latest parallel engineering checkpoint — 29 December 2026 (main 58561a1a)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `58561a1aa35b9e70ddd84c72afda6d47cef77d32` — `fix: require canonical timestamps for developer webhooks (#690)`.
- **PR #690 merged:** OQ-22 webhook verification now rejects negative verification clocks and requires canonical positive decimal epoch-millisecond timestamp notation. Zero and scientific-notation encodings are rejected before signature comparison. Regression tests cover the invalid clock and non-canonical timestamp forms. Exact-head validation, Chromium, migration, TypeScript/JavaScript analysis and CodeQL all passed.
- **PR #689 merged:** Notice Board `canViewNotice` fails closed when persisted lifecycle dates, lifecycle state or the supplied visibility clock are malformed. Regression coverage verifies invalid publish/expiry dates and clocks do not grant visibility. Exact-head validation, Chromium, migration, TypeScript/JavaScript analysis and CodeQL all passed.
- **PR #688 merged:** refreshed this implementation checkpoint after PR #687.
- **PR #687 merged:** OQ-20 settlement transitions reject invalid trusted clock inputs (non-finite, fractional, negative or otherwise unsafe epoch timestamps) before settlement approval evaluation. Regression tests and exact-head validation, migration, Chromium, TypeScript/JavaScript analysis and CodeQL passed.
- **PR #684 merged:** OQ-15/OQ-18 reservation expiry rechecks the persisted deadline at transition time and uses an expiry compare-and-set, preventing stale sweep candidates from expiring a reservation whose deadline was extended.
- **PR #682 and #686 merged:** Telegram provider documentation reconciles an existing provider adapter with runtime registration status. The adapter exists, but the default server entrypoint does not register it; production provider activation remains incomplete.
- **Acceptance boundary:** these are targeted safety/documentation increments, not completion of their owning modules. They do not establish production provider licensing, live broker execution, trading profitability, complete treasury reconciliation or authenticated production deployment.
- **Global OQ acceptance:** the committed catalogue/status evidence still classifies all 24 OQ modules as In Progress and 0 as Verified Built. Focused changes and passing CI must not be promoted into whole-module completion claims.
- **Open pull requests:** 0 at this checkpoint.
- **Open parallel workstreams (16):** #352 WordPress plugin/integration platform; #350 WooCommerce integration platform; #349 Developer Platform and portal; #348 Notice Board platform; #329 whole-ecosystem audit; #327 Telegram operating system; #318 repository governance; #314 ledger/settlement/treasury; #313 PQC/Solana readiness; #312 market-data/AI provenance; #311 authenticated frontend lifecycle; #309 execution reservations/reconciliation; #308 MAC/Vercel worker; #307 MongoDB replica-set operations; #163 frontend/backend integration; #115 VT Markets production execution.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational until the correct ODEI Vercel project/account binding, approved secret resolution and non-production end-to-end reconciliation are evidenced.
- **Repository governance:** issue #318 remains open. The connected GitHub integration could not read the branch-protection endpoint in this run, so server-enforced required checks are not claimed as active.
- **Live execution boundary:** implementation and test work may continue, but real-money order transmission remains disabled until provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release gates are evidenced.

## Next parallel engineering priorities

1. Continue #309: account-scoped exposure reservations, direction reversal and close/reduce semantics, fresh trusted state, partial-fill/cancel races, and order/fill/position/cash/exposure/ledger convergence.
2. Continue #312: provider-neutral ingestion and provenance contracts; use only providers with verified licensing and access; keep synthetic fixtures explicitly separate from production market history.
3. Continue #308/#163/#311: complete durable MAC worker supervision and reconciliation, connect the actual Vercel project through the required account integration, then test authenticated frontend lifecycle on a real preview deployment.
4. Continue #307/#318: replica-set operations and enforceable branch protection with required checks; do not treat workflow definitions as branch protection.
5. Continue #314 and ecosystem lanes #327/#348/#349/#350/#352/#313/#115 in parallel, respecting documented external dependencies and production gates.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main dc269a4f)

This checkpoint supersedes the older dated summaries below; historical entries are retained for audit context.

- **Canonical main:** `dc269a4f8c38ff9742ae0a2f15803e529c132e93` — `fix: fail closed on invalid treasury settlement clocks (#687)`.
- **PR #687 merged:** OQ-20 treasury settlement transitions now reject invalid trusted clock inputs (non-finite, fractional, negative or otherwise unsafe epoch timestamps) before settlement approval evaluation. Regression tests cover invalid values. Exact-head `validate`, `migration`, `chromium`, TypeScript/JavaScript analysis and CodeQL all passed before merge.
- **PR #684 merged:** OQ-15/OQ-18 reservation expiry rechecks the persisted deadline at transition time and uses an expiry compare-and-set, preventing stale sweep candidates from expiring a reservation whose deadline was extended.
- **PR #685 merged:** implementation status documentation records the PR #684 scope and explicitly preserves the incomplete OQ-15/OQ-18 acceptance boundary.
- **PR #682 merged:** Telegram provider documentation reconciles the existing provider adapter with runtime registration status. The adapter exists, but the default server entrypoint does not register it; production provider activation remains incomplete.
- **PR #686 merged:** adds the Telegram status reconciliation and lists the remaining operational gaps. This is documentation, not production bot activation.
- **Acceptance boundary:** these are targeted safety/documentation increments, not completion of their owning modules. They do not establish production provider licensing, live broker execution, trading profitability, treasury reconciliation or authenticated production deployment.
- **Global OQ acceptance:** the committed catalogue/status evidence still classifies all 24 OQ modules as In Progress and 0 as Verified Built. Focused changes and passing CI must not be promoted into whole-module completion claims.
- **Open PR snapshot:** 0 open pull request(s) were returned by GitHub at this checkpoint.
- **Active parallel issue lanes:** #352 Build official ODEI Quant WordPress plugin and integration platform; #350 Build production-grade WooCommerce integration platform; #349 Build full-fledged Developer Platform and portal; #348 Build full-fledged Notice Board platform; #329 Whole-ecosystem audit and parallel autonomous engineering; #327 Build the complete ODEI Quant Telegram operating system; #318 [Repository governance] Protect main and require CI/security checks before merge; #314 [OQ-19/OQ-20] Complete financial ledger, settlement and treasury reconciliation; #313 [PQC] Implement cryptographic inventory and Solana transaction-v2 readiness assessment; #312 [OQ-05/OQ-06/OQ-09] Complete market-data and AI provider ingestion with provenance; #311 [Frontend] Verify the complete authenticated production lifecycle; #309 [OQ-15/OQ-18] Complete account-scoped execution reservations, risk checkpoints and portfolio reconciliation; #308 [MAC] Complete durable Vercel environment-sync worker lifecycle and reconciliation; #307 [Infrastructure] Complete MongoDB replica-set operational acceptance; #163 Complete frontend-to-backend integration for workspace, approvals, MAC sync and demo lifecycle; #115 Implement VT Markets production execution programme with gated live-order activation.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational until the correct ODEI Vercel project/account binding, approved secret resolution and non-production end-to-end reconciliation are evidenced.
- **Repository governance:** issue #318 remains open. The connected GitHub integration could not read the branch-protection endpoint in this run, so server-enforced required checks are not claimed as active.
- **Live execution boundary:** implementation and test work may continue, but real-money order transmission remains disabled until provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release gates are evidenced.

## Next parallel engineering priorities

1. Continue #309: account-scoped exposure reservations, direction reversal and close/reduce semantics, fresh trusted state, partial-fill/cancel races, and order/fill/position/cash/exposure/ledger convergence.
2. Continue #312: provider-neutral ingestion and provenance contracts; use only providers with verified licensing and access; keep synthetic fixtures explicitly separate from production market history.
3. Continue #308/#163/#311: complete durable MAC worker supervision and reconciliation, connect the actual Vercel project through the required account integration, then test authenticated frontend lifecycle on a real preview deployment.
4. Continue #307/#318: replica-set operations and enforceable branch protection with required checks; do not treat workflow definitions as branch protection.
5. Continue #314 and ecosystem lanes #327/#348/#349/#350/#352/#313/#115 in parallel, respecting documented external dependencies and production gates.

---

# Latest parallel engineering checkpoint — 29 December 2026 (main 355fc888)

This checkpoint supersedes earlier dated summaries below; historical entries are retained for audit context.

- **Observed canonical main:** `355fc888b94408616b6fd49eef093d072216f7b1` — `fix: fail closed on invalid live approval clocks (#681)` (21:37:12 UTC).
- **Newly merged safety fixes since the previous checkpoint:** PR #674 rejects finalization with expired webhook-inbox leases; PR #675 rejects unsafe MongoDB Notice Board viewer-role arrays; PR #676 rejects unbounded non-streaming WooCommerce response bodies; PR #677 anchors Notice Board acknowledgement coverage to the publication-time audience snapshot; PR #678 enforces OQ-18 controls on exposure-direction reversals; PR #680 fails closed on malformed or future-received market data; PR #681 fails closed on invalid trusted clocks for live-approval expiry. PR #679 reconciles the preceding parallel-engineering documentation through PR #678.
- These are targeted hardening increments, not completion of their owning modules. They do not establish live broker execution, production provider licensing, profitability, or authenticated production deployment.
- **Repository governance blocker:** GitHub reports `main` as unprotected, with branch-protection enforcement off and no required status checks. Issue #318 remains open. PR-based workflow discipline is being followed, but server-enforced branch protection is not yet active.
- **Open PR snapshot:** no open pull requests were returned in the repository's open-PR listing at this checkpoint. Continue creating small, reviewable PRs for subsequent work rather than pushing routine engineering changes directly to `main`.
- **Global OQ acceptance:** the current committed catalogue/status evidence still classifies all 24 OQ modules as In Progress and 0 as Verified Built. A targeted fix or passing focused test must not be promoted into a whole-module completion claim.
- **Active parallel issue lanes:** #307 MongoDB operational acceptance; #308 MAC/Vercel worker lifecycle; #309 OQ-15/OQ-18 reservations and reconciliation; #311 authenticated frontend production lifecycle; #312 market-data/AI-provider provenance; #313 PQC/Solana readiness; #314 ledger/settlement/treasury; #318 repository governance; #327 Telegram; #348 Notice Board; #349 Developer Platform; #350 WooCommerce; #352 WordPress; #115 VT Markets; #163 frontend/backend integration; #329 whole-ecosystem register.
- **Production target:** `https://odeiquant.vercel.app`. Authenticated production deployment remains unverified. MAC-to-Vercel environment sync remains partially operational and deployment-blocked until the linked ODEI project, approved secret resolution and non-production end-to-end reconciliation are evidenced.
- **Live execution boundary:** implementation and test work may continue, but real-money order transmission remains disabled until provider/entity, jurisdiction, account, security, market-data, persistence, risk, reconciliation, operational and explicit release gates are evidenced.

## Next parallel engineering priorities

1. Continue #309: account-scoped exposure reservations, direction reversal and close/reduce semantics, fresh trusted state, partial-fill/cancel races, and order/fill/position/cash/exposure/ledger convergence.
2. Continue #312: implement provider-neutral ingestion and provenance contracts; use only providers with verified licensing and access; keep synthetic fixtures explicitly separate from production market history.
3. Continue #308/#163/#311: complete durable MAC worker supervision and reconciliation, connect the actual Vercel project through the required account integration, then test authenticated frontend lifecycle on a real preview deployment.
4. Continue #307/#318: replica-set operations and enforceable branch protection with required checks; do not treat CI workflow definitions as branch protection.
5. Continue #314 and ecosystem lanes #327/#348/#349/#350/#352/#313/#115 in parallel, respecting their documented external dependencies and production gates.

---

# Latest parallel engineering checkpoint — 29 December 2026 (PR #647)

This checkpoint reconciles the MongoDB control-plane composition work and preserves the remaining production acceptance boundaries. Historical entries below are retained for audit context and do not override this checkpoint.

- **PR #647 merged** as `c9307dd4d714771c1404e2490248f65a53874f58`: composes the existing MongoDB-native RBAC authorizer, tenant/workspace resolver, append-only audit writer and Notice Board store into MongoDB runtime initialization. Authorization and membership graph reads now accept the caller's MongoDB transaction session; the Notice Board bridge derives the external subject from an active persisted admin record, checks active tenant/workspace membership, and requires `admin:notice:manage`. Exact final-head Vite CI, Browser E2E, CodeQL, MongoDB replica-set integration and PostgreSQL migration workflows all passed before merge.
- **PR #647 safety boundary:** this is runtime composition, not production Notice Board cutover. HTTP routes still use PostgreSQL; canonical identity/tenant/Notice Board migration and reconciliation, database-role grants, deployment configuration and authenticated production acceptance remain outstanding. No dual writes were introduced.
- **PR #646 merged** on the parent baseline: initializes the MongoDB append-only audit writer and its index in the MongoDB runtime. **PR #645 merged**: hardens audit event sanitization against accessors, inherited properties and unsafe nested metadata. These are audit/runtime foundations, not proof that production MongoDB is configured or operational.
- **Post-merge verification for #647:** Vite CI, Browser E2E, CodeQL, MongoDB replica-set integration and PostgreSQL control-plane migration workflows all completed successfully on the merged commit. This verifies the tested runtime composition, not production MongoDB connectivity, canonical-data migration or Notice Board route cutover.
- **OQ-15/OQ-18 execution remains partial:** account reservations are transaction-backed for buy-side paper entries. Sell/close/reduce-position reservations remain blocked; full order/fill/position/cash/exposure/ledger reconciliation and crash-safe cross-aggregate atomicity remain outstanding.
- **MAC/Vercel:** the supervised Vault-to-Vercel worker and durable request/lease foundations are implemented for allowlisted development/preview environments. Vercel Git context currently reports no linked projects; actual ODEI project binding, credentials, non-production end-to-end sync and MAD health telemetry remain unverified. Production environment mutation remains gated.
- **Authenticated production frontend:** deployment and authenticated lifecycle at `https://odeiquant.vercel.app` remain unverified.
- **Global acceptance:** all 24 OQ modules remain in progress; 0 are verified fully built. Focused merged code and passing CI do not certify complete modules, live-money execution or profitability.

---

# Latest parallel engineering checkpoint — 29 December 2026

This checkpoint reconciles the latest merged implementation and active parallel workstreams. Historical entries below are retained for audit context and do not override this checkpoint.

- **PR #639 merged** as `ce92d81280435a19e2610b2edc7d885d7d141982`: adds real MongoDB replica-set crash-recovery coverage for the OQ-14/OQ-15 paper execution integration. It injects an interruption between durable order fill and portfolio projection, then retries and verifies exactly-once portfolio application. The test requires `MONGODB_REPLICA_SET_TEST_URI`; skip status must be checked before claiming execution.
- **PR #633 merged** as `1298a667ed73345d49ec3bc90ea99b24149b67a5`: `executePaperWorkflow` uses the durable portfolio snapshot, persists deterministic fill IDs, returns `recovery_required` on projection failure and repairs missing projections by replaying the durable order's fill events. The order and portfolio writes remain separate transactions; cross-aggregate atomicity is not claimed.

- **PR #641 merged** as `c760d027179569bbcefa74036609134325bc9230` (supersedes closed, unmerged PR #638): adds the transactional MAC fixture-provider contract plus the built-in isolated `quant-market-data` provider, 2,193 deterministic synthetic BTC-USD daily bars, scoped OQ-05 fixture reads, capability-aware seed/reset/remove controls and runtime registration. Synthetic data is test-only, not licensed market history or profitability evidence. Exact-head Vite CI, PostgreSQL migration tests, Browser E2E and CodeQL passed before merge.
- **PR #628 merged** as `e84d033c59dc2a92931ff6a27b4468d04471eff2`: hardens MAC synthetic demo-data operation inputs, including strict identifiers, inherited/accessor rejection and valid audit request IDs. Exact-head Vite CI, PostgreSQL migration tests, Browser E2E and CodeQL passed before merge. PR #641 now provides the built-in synthetic quant fixture lifecycle; additional domain datasets still require trusted providers.
- **PR #632 merged** as `489eda8669a94760a96bdf6d3368a6f841c3e01b`: adds tenant/workspace-scoped MongoDB paper portfolio state and immutable fill-idempotency records, transactional fill application, optimistic version checks, replay/conflict handling and runtime exposure. All five exact-head workflows passed; PR #633 subsequently integrated the store into paper execution.
- **PR #626 merged** as `ba0bbd22eb11cab344980898ff1be8bc3bf35238`: wires the WooCommerce webhook provider into `createServerRuntime` when the server-side secret resolver and idempotent dispatcher are both supplied. It requires PostgreSQL, MongoDB and an explicit host allowlist, registers the provider with the durable inbox worker, and adds an HTTP ingress integration test. A 202 response means queued, not downstream processing completed; product/order synchronization remains outstanding.
- **PR #611 closed as superseded, not merged**: its callback-only OQ-22 lease-renewal implementation is superseded by the newer main-branch worker, which already performs bounded automatic lease heartbeats and lease-loss handling.
- **PR #610 merged**: OQ-15 simulation order-state inputs now reject accessor-backed, inherited, symbol-bearing and unsupported state records; validate risk-authorizer/simulator outcomes and prevent version overflow. Simulation-only; no live broker path.
- **PR #620 merged** as `a973bc4502f8d9abab1318a77a76efe01979bd81`: tenant/workspace-scoped, active-store-only WooCommerce REST product/order read client with explicit hostname allowlist, server-side credential resolution, HTTPS-only requests, redirect rejection, bounded pagination and streaming response-size limits. This is read-only and does not implement synchronization.
- **PR #621 merged** as `ba63191db787d5eedcce7cf506020e09c86878c4`: OQ-05 append-only MongoDB OHLCV observation ledger. The runtime exposes a unique provider/instrument/interval/source-timestamp index, idempotent source replay, conflict detection for changed OHLCV, separate observation/provenance digests, bounded chronological reads and canonical provenance revalidation. All five exact-head workflows passed before merge. Licensed provider integration, provider cursors, calendar-aware gaps, adjustment policy, retention and redistribution rights remain outstanding.
- **PR #617 merged** as `7806b9ff9867dc8519b11a33b1f0103219ac8120`: WooCommerce inbound webhook provider composition. The PostgreSQL store registry resolves a source URL only when exactly one active tenant/workspace store matches; the provider resolves the opaque webhook-secret reference server-side, verifies the exact raw body and binds the verified event to store/tenant/workspace identity. Downstream effects remain an injected idempotent dispatcher. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed. Product/order synchronization, webhook provisioning and production deployment remain outstanding.
- **PR #616 merged** as `dc15ee9353f9a60b09fa3bb5ebfddecc9f43ce21`: migration 027 creates the synthetic demo-data dataset metadata and idempotent operation tables required by the existing PostgreSQL adapter. Vite CI, PostgreSQL migration tests, Browser E2E and CodeQL passed. Domain fixture generation and safe reset/cleanup remain outstanding.
- **PR #614 merged** as `224cab1caa9a16fbe1c4f9f543d3e2d13efe1b5e`: adds `npm run worker:webhook-inbox`, an operator-supplied provider-module contract, bounded polling configuration, fresh per-claim lease IDs and graceful SIGTERM/SIGINT shutdown. All five exact-head workflows passed. Deployment, provider-specific configuration, monitoring and live provider acceptance remain outstanding.
- **PR #612 merged** as `9a6c76824c576fecbcac57977860a5bf791f189e`: OQ-22 durable webhook inbox lease renewal during long-running dispatch, fenced by provider/event, worker, lease ID and unexpired ownership. Heartbeat loss prevents acknowledgement. Adapter, worker and MongoDB replica-set integration coverage were added; all five exact-head workflows passed. This does not guarantee exactly-once external side effects.
- **PR #610 merged** as `d600bbfd1b30112bbe44d7892cb459bfa70c076a`: OQ-15 simulation order-state input hardening; exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL passed.
- **PR #608 merged** as `1e0ecb03d83c406737e1068ac79e96a43a6bfae6`: added the parallel engineering programme for OQ-01–OQ-24, MAC/MAD, Developer Platform, WooCommerce, frontend quality and deployment, with evidence-based acceptance boundaries.
- **PR #607 merged** as `4e49b292a570c66f6edd8e8934aad94ffece3ff7`: MAC environment inventory now shows Vercel target IDs, sync state and last-synced timestamps without exposing secret references. The Vault KV v2 sync worker is implemented but not deployed/configured against a linked ODEI project.
- **PR #606 merged** as `9c8e89a022c2e226044a124292001ca2994b5b8a`: permission-gated Developer Platform & Commerce workspace with API-key lifecycle and WooCommerce store registry/status controls. Product/order synchronization, webhook delivery/retry operations and reconciliation remain outstanding.
- **PR #604 merged** as `86787494cad6b1974466ec7660c57bce283ebcce`: OQ-12 arbitrage input-boundary hardening.
- **PR #605 merged** as `c72b6cd3df2ce48c19302d6b2e09be38b524f88d`: clarified frontend readiness milestones and the missing demo fixture seed/reset provider.
- **PR #615 closed without merge** as superseded by PR #617, which carries its WooCommerce implementation on the updated main baseline. No unique runtime implementation was discarded.
- **PR #603 closed without merge** as a stale/conflicting documentation branch; its status statements are reconciled here and in the merged parallel programme.
- **OQ-15 PR #601 is merged**, merge commit `0643b6b3e4ef48711139f89d4c8391760b334353`. Its replica-set integration case is conditional on `MONGODB_REPLICA_SET_TEST_URI`; CI success alone does not establish that the real replica-set case ran.
- **Acceptance:** 24 OQ modules remain in progress; 0 are verified fully built. Passing focused CI, merged code or frontend presence is not full-module acceptance or proof of trading profitability.
- **Deployment:** Vercel project creation/linking previously failed because no GitHub Login Connection was configured. No `odeiquant` project/deployment was verified. Intended URL: `https://odeiquant.vercel.app`.

---

# Latest parallel engineering checkpoint — 29 December 2026

This checkpoint supersedes earlier snapshots below; historical entries are retained for audit context.

- **PR #607 merged** as `4e49b292a570c66f6edd8e8934aad94ffece3ff7`: MAC environment inventory now shows Vercel target IDs, sync state and last-synced timestamps without exposing secret references. Vite CI, Browser E2E and CodeQL passed on the exact final PR head. The existing Vault KV v2 sync worker is implemented but not deployed/configured against a linked ODEI project.
- **PR #606 merged** as `9c8e89a022c2e226044a124292001ca2994b5b8a`: added a first-class authenticated Developer Platform & Commerce frontend workspace. Vite CI (format, lint, type-check, all tests and production build), Browser E2E and CodeQL passed on the exact final PR head. API-key list/issue/rotate/revoke and WooCommerce store registry/status controls are connected to existing workspace-scoped endpoints. Product/order synchronization, webhook delivery/retry, reconciliation and live provider certification are not implemented by this PR.
- **PR #604 merged** as `86787494cad6b1974466ec7660c57bce283ebcce`: OQ-12 arbitrage input-boundary hardening; Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on the exact final PR head.
- **PR #605 merged** as `c72b6cd3df2ce48c19302d6b2e09be38b524f88d`: corrected frontend readiness milestones to distinguish the MAC Vercel sync foundation from the still-missing synthetic fixture seed/reset provider; Vite CI, Browser E2E and CodeQL passed on the exact PR head.
- **Acceptance:** 24 OQ modules remain in progress; 0 are verified fully built. Passing focused CI is not full-module acceptance or proof of trading profitability.
- **Deployment:** project creation/linking was attempted but Vercel rejected GitHub linking because no GitHub Login Connection is configured; the Vercel GitHub namespace list is empty. No `odeiquant` project was created. Intended URL: `https://odeiquant.vercel.app`.

---

# Latest parallel engineering checkpoint — 28 December 2026 (OQ-15/OQ-16 continuation)

This checkpoint supersedes older PR/deployment snapshots below. The historical implementation log is retained for traceability.

- **PR #600 merged** as `e53a0ffe95b211bd1c3f3eba3d5efe41c7c37025`: OQ-16 broker-gateway input hardening. Adapter contract checks inspect property descriptors without invoking getters, support class prototype methods, and fail closed on hostile proxies. Live approval timestamps, approval records and credential-scope arrays are validated without invoking accessors. This is gateway-boundary hardening only: no concrete broker adapter, provider certification or live execution was added.
- **PR #601 open**: OQ-15 MongoDB replica-set order concurrency coverage. It adds concurrent duplicate-fill replay, cumulative partial-fill completion, optimistic-version conflict and tenant-isolation integration coverage. The integration case skips when `MONGODB_REPLICA_SET_TEST_URI` is absent. It does not prove atomicity with portfolio projections, ledger postings or broker reconciliation. Do not count it as merged or accepted until exact-head CI passes.
- **Main commit verification**: Vite CI, PostgreSQL control-plane migration tests, Browser E2E and CodeQL all completed successfully on `e53a0ffe95b211bd1c3f3eba3d5efe41c7c37025`.
- **Global module acceptance**: 24 OQ modules remain in progress; 0 are marked Verified Built. Passing targeted CI does not establish full module acceptance, licensed provider connectivity, live-money execution or profitability.
- **Deployment**: Vercel project linking/authenticated deployment remains unverified. Intended production URL: `https://odeiquant.vercel.app`.

---

# Latest parallel engineering checkpoint — 28 December 2026

This checkpoint supersedes older PR/deployment snapshots below. The historical implementation log is retained for traceability.

- **PR #599 merged** as `7553fa12f8b64fb7e19c69805b2730adf0101856`: OQ-05 homogeneous OHLCV batch integrity. Adds exact-decimal/provenance revalidation, provider/instrument/interval consistency, duplicate/out-of-order rejection and non-fabricating observation-gap diagnostics. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed on the exact PR head; post-merge workflows were queued at the last check. This is a deterministic data-quality slice, not a licensed feed, calendar-aware gap resolver or durable point-in-time market-data service.
- **PR #598 merged** as `9a971258a2d2aec8829189139b802287eeda9ea4`: OQ-13 durable walk-forward experiment recording. Adds SHA-256 fingerprints for exact candle and target-position payloads, required frozen-dataset assertion and explicit code/configuration/source provenance, tenant/workspace-scoped MongoDB experiment persistence, fold metrics, and immutable-ledger replay/conflict handling. All four exact-head workflows and all four post-merge main workflows passed. Caller-supplied code/configuration fingerprints, frozen-data assertions and causal-signal attestations are not independently certified.
- **PR #597 merged** as `e9f615e3c17d31b8fc9af6c68a271054002b677f`: OQ-13 five-year rolling walk-forward evaluator with two complete out-of-sample folds, same-cost buy-and-hold comparison, causal-signal attestation and 15% drawdown review gate. All four exact-head and all four post-merge workflows passed. Eligibility is review-only; it does not promote or trade a strategy.
- **PR #596 merged** as `fdec62d5694d7b3b10e6117b9c7ad6767b3eba43`: supervised MAC Vault-to-Vercel sync worker. Adds Vault KV v2 resolution for `vault://` and `secret://`, allowlist-scoped development/preview polling, latest-approval checks, lease renewal, bounded retry (30-second cooldown, eight attempts), and prevents automatic replay of partial executions. All five exact-head workflows passed. Production targets and KMS references remain unsupported.
- **PR #594 merged** as `9f2bb9b7a2d5ded68aa87dff1243f34fb8b5fd47`: OQ-23 persistent billing foundation. Adds tenant/workspace-scoped subscription and invoice tables, a PostgreSQL store, row-locked lifecycle transitions, distinct cancellation approval, exact invoice reconciliation and transactional audit writes. No payment gateway or paid-state automation is included.
- **PR #593 merged** as `c1bb06c904b7caf3fc6aab88d39ca4033a59b945`: OQ-20 settlement worker distributed coordination with atomic lease ownership and fencing tokens.
- **PR #592 merged** as `f3df94024e247648e67846681f920ad1e30021d3`: MongoDB 8.0.0 runtime aligned with Node.js >=22.24.0; Node.js 20 support removed.
- **PR #595 closed unmerged** as superseded by PR #596. **PR #562 closed unmerged** as superseded by PR #592.
- **Deployment**: Vercel project linking/authenticated deployment remains unverified. Intended production URL: `https://odeiquant.vercel.app`. A connected GitHub login/installation, linked ODEI project and authorized external credentials are still required.
- **Global module acceptance**: 24 OQ modules remain in progress; 0 are marked Verified Built. Passing targeted CI does not establish full module acceptance, licensed provider connectivity, live-money execution or profitability.

# Engineering continuation — 25 December 2026

> Baseline reviewed: main `8618517ffa9091ddc5e08d785f4c71a176fa15ef`. This update records newly verified code-level gaps and PR #305; it does not change module acceptance totals.

## OQ-15 interrupted durable replay recovery — PR #305

- PR #305 adds an explicit `recovery_required` outcome when a durable idempotency reservation exists but the corresponding durable simulation-order record is missing. This covers the crash window between reservation and order creation.
- Non-terminal durable orders now require lifecycle reconciliation before retry; filled orders require portfolio reconciliation because the current paper workflow's virtual portfolio projection is not persisted by the order store.
- Regression tests cover the missing-order crash window and filled-order replay. The change remains simulation-only and never creates a second order or fill on replay.
- PR: https://github.com/helloinnovators5/ODEIQuant-/pull/305. CI is pending; do not merge or count this as accepted until required checks pass.

## Verified infrastructure gap — MongoDB driver provisioning

- `server/adapters/mongodb-runtime.mjs` and multiple MongoDB persistence adapters exist, and `server/runtime.mjs` accepts an injected `MongoClientClass`.
- The current `package.json` and `package-lock.json` do **not** declare the official `mongodb` driver. `server/index.mjs` calls `createServerRuntime()` without injecting a MongoDB driver class. Therefore setting `MONGODB_URI` in the current production entrypoint fails closed instead of connecting; the MongoDB adapter foundation is not a provisioned production runtime.
- Next work: add the official driver with a lockfile generated by the package manager, inject it from the server-only entrypoint, add replica-set integration tests and wire each adapter to its owning workflow. Do not hand-edit dependency lock metadata or claim production MongoDB readiness before these checks pass.

## MAC Vercel synchronization boundary

- The durable PostgreSQL execution store, server-side Vercel API client and injectable sync worker exist.
- Runtime composition still lacks the worker lifecycle, approved KMS/Vault secret resolver, real server-only Vercel credentials, ODEI project allowlist and trigger/recovery scheduling. No automatic environment synchronization is operational yet.
- Vercel environment mutation remains restricted to allowlisted Development/Preview environments. Production sync remains separately gated.

## Acceptance status

- 24 modules; 24 In Progress; 0 Not started; 0 Verified built.
- In Progress means engineering work exists. It is not a module completion claim.
- The existing frontend/API, deterministic quant engines, financial-domain foundations and CI suites remain substantial foundations; external market-data, AI and broker connectivity, authenticated production deployment and independent operational acceptance remain outstanding.

> **Authoritative continuation snapshot — main `97a2ef14444961fdf317903211eb9813c3b214e8` (21 December 2026):** PR #292 reconciled the whole-ecosystem research and implementation evidence; PR #293 corrected OQ-21 entitlement reporting so revoked licences have a distinct fail-closed denial reason; PR #295 added Uganda-first regulatory market-entry controls and preserved the separation between capital-markets, payment-services, broker-held assets and Quant Ledger; PR #297 hardened MAC sync by resolving and validating all secret references before the first Vercel mutation, with regression coverage for resolver failure. PR #293 passed CodeQL, PostgreSQL migration, TypeScript/JavaScript analysis, Chromium and validation checks before squash merge. PR #294 is merged and adds a server-only Vercel environment-variable API client for MAC. This is an adapter only: it does not yet compose the worker, durable request store, KMS/Vault secret resolver, runtime credentials, scheduler or allowlisted ODEI project. The existing MAC Vercel sync worker remains an injectable boundary, not an operational automatic-sync service. Earlier merged foundations include OQ-05 provenance safeguards, OQ-06 intelligence input validation, OQ-07 technical-analysis validation, OQ-08 research statistics/factor validation, OQ-09 immutable snapshots and advisory research council, OQ-10 strategy parser validation, OQ-12 arbitrage integrity, OQ-13 backtest validation, OQ-15 durable paper-order foundations, OQ-16 independent live-execution approval, OQ-17 portfolio snapshots, OQ-18 persistent emergency-stop foundations, OQ-19 append-only ledger, OQ-20 settlement-to-ledger posting and OQ-22 bounded webhook ingress. **Catalog acceptance remains 24 active workstreams / 24 In Progress / 0 Not started / 0 Verified Built.** This is workstream initiation status, not full implementation or acceptance. Vercel project search returned zero ODEI Quant projects at the last documented check. Production MongoDB driver/service provisioning, provider connectivity, broker certification, complete transactional settlement outbox/reconciliation, full MAC Vercel execution composition and live authenticated deployment remain outstanding.



# ODEI Quant — Current Implementation Status

## Current repository snapshot (21 December 2026 — parallel workstream expansion)

This section supersedes earlier dated counts and module-status tables below. The live catalog at [server/modules/catalog.mjs](../server/modules/catalog.mjs) is authoritative for delivery status.

- **24 total modules; 24 In progress; 0 Not started; 0 Verified built.** In progress: OQ-01, OQ-02, OQ-03, OQ-04, OQ-05, OQ-06, OQ-07, OQ-08, OQ-11, OQ-12, OQ-13, OQ-14, OQ-09, OQ-10, OQ-15, OQ-16, OQ-17, OQ-18, OQ-19, OQ-20, OQ-21, OQ-22, OQ-23 and OQ-24. Not started: none. No module has all six acceptance-evidence categories.
- OQ-03 now has a bounded administrative approval evaluator enforcing requester/approver separation, explicit scope and expiry; OQ-04 now validates attributed governance decisions, canonical timestamps, policy versions, HTTPS/opaque evidence references and independent reviewer sign-off; OQ-06 now normalizes provider-attributed news and economic calendar events and evaluates transparent category/impact/sentiment alert rules. These are deterministic domain foundations only; persistence, provider ingestion, delivery and deployed integration remain outstanding.\n- The six native strategy templates are implemented as deterministic completed-candle evaluators. Their signals are not broker orders and do not establish profitability or production readiness.
- OQ-17 now adds portfolio concentration/HHI diagnostics on top of exact long/short valuation and exposure; OQ-19 adds BigInt-backed trial-balance aggregation and account-level balance reporting; OQ-20 now requires provider, approval, value-time and reconciliation evidence before an approved settlement can transition to settled. These remain deterministic domain services without persistent account books, custody/payment-rail connections or production reconciliation.\n- OQ-05/OQ-11 now include a deterministic four-state market-regime classifier (calm, ranging, nervous, free fall), with three-consecutive-observation confirmation and conservative strategy routing. OQ-18 exposes a strict autonomous risk gate capped at 15% drawdown, 3% daily loss and three open positions, requiring protective stops and an emergency latch. The OQ-11/OQ-14/OQ-15 paper workflow uses this gate before intent reservation, risk approval, submission and fill. PR #267 adds a tenant/workspace/account-scoped MongoDB emergency-stop latch with monotonic revisions and manual compare-and-set restart; PR #269 wires an injected persisted-latch check at each paper-workflow authorization checkpoint and is merged. PR #270 is open with a tenant/workspace-scoped MongoDB simulation-order aggregate, atomic single-document state updates, optimistic versions and transition-event idempotency; runtime composition and adapter tests are included. The store is not yet called by the paper execution workflow, and external broker fills/reconciliation and account-wide reservations remain open. This is partially operational only: production MongoDB driver provisioning/injection, independently sourced account metrics, account-wide aggregation and broker-side kill/cancel controls remain outstanding.
- OQ-09 now rejects malformed or oversized citations, unsupported actions and invalid/missing paper-order notionals; OQ-10 rejects unknown fields throughout strategy/risk/rule/expression schemas; OQ-21 validates version lists, seat counts and expiry fields; OQ-22 includes signed-webhook validation, bounded in-process replay protection, a merged MongoDB durable replay adapter, and a merged provider-neutral ingress boundary (PR #265); provider-specific signature verification, HTTP route, durable inbox/outbox, retry worker and reconciliation remain outstanding; OQ-23 uses BigInt for exact proration rounding and invoice aggregation with safe-integer overflow rejection; OQ-24 rejects empty/duplicate/invalid mandate scopes and impossible approval thresholds. These are foundations, not complete integrations.\n- OQ-09/OQ-10/OQ-13 have a unit-tested MongoDB experiment-ledger adapter with immutable tenant/workspace-scoped records, frozen-dataset/code/configuration fingerprints, seeded runs, source references, metrics, replay/conflict detection and bounded history reads. A MongoDB runtime foundation now connects an injected driver, pings the database, prepares unique indexes for research experiments and execution idempotency, participates in readiness and closes its client during shutdown. This is **partially operational only**: `server/index.mjs` does not yet inject/provision the MongoDB driver, the adapters are not yet called by the owning research/execution workflows, and the control plane still persists to PostgreSQL. No production MongoDB service or live database integration test is claimed.
- OQ-08 now includes cross-sectional factor diagnostics (Spearman rank IC, quantile returns, top-minus-bottom spread and extreme-bucket turnover), Benjamini-Hochberg false-discovery-rate adjustment, and forecast-vs-naive error/directional metrics. OQ-13 signal-level backtests now report Sortino, annualized return, Calmar, positive-loss historical VaR/expected shortfall, absolute exposure and buy-and-hold comparison. These remain partial research/analytics functions: factor capacity/decay, point-in-time source coverage, complete rolling walk-forward and event-driven venue simulation remain outstanding.
- OQ-09 now includes a provider-neutral, four-role advisory research council with source-ID citation validation, bull/bear/analyst/quant-skeptic roles and a hard no-execution result. Model identifiers are configured from current provider catalogues; provider API adapters, credentials, production orchestration and live model calls are not connected. It also includes a bounded nightly-review selector that accepts at most three same-window, cost-aware, risk-adjusted backtest improvements and requires MFA plus distinct approvals before creating a pull-request approval record; it never edits or deploys code. The 02:00 scheduler, persistent review store and actual model-generated proposals are not connected.
- OQ-10/OQ-11 now also include deterministic market-making quote intents with inventory skew and post-only constraints, cash-bounded grid/DCA limit ladders with a protective-stop level, and volatility-adjusted momentum rotation across synchronised price histories. These are bounded strategy intents/rankings only; they do not place orders, reserve account-wide funds or establish profitability.
- OQ-14 now includes a fail-closed release-qualification evaluator requiring at least five years of point-in-time, survivorship-controlled walk-forward evidence, positive net out-of-sample returns that beat buy-and-hold, stronger benchmark Sharpe, max 15% drawdown, and 30 consecutive healthy paper days with every trade alert delivered through the configured Telegram channel. It only reports eligibility for separate human review; it cannot enable live execution. No five-year dataset, 30-day production paper record or Telegram delivery adapter is currently connected.
- OQ-15 now includes a deterministic pending-limit OMS aggregate for subsequent-bar touch, volume-capped partial fills, expiry and cancellation. It reserves buy cash locally within each order and releases the unused reservation as fills occur or the order terminates. The OQ-15 module report self-check exercises a subsequent-bar simulated fill. This remains in-memory: no durable order/fill persistence, account-wide cash/inventory reservation, atomic multi-order persistence or per-fill risk authorization is connected.
- Recent merged repository changes: PR #87/#88 (six versioned classic strategy templates); #96 (cash-reserving, volume-aware OQ-15 pending-limit OMS); #100/#101 (four-state regime classifier, strict autonomous risk policy and numeric-validator correction); #102 (four-provider advisory model council); #103 (external open-source stack and licence assessment); #104 (market-making, grid/DCA and momentum-rotation templates); #105 (mandatory OQ-18 gate through the paper execution workflow); and #106 (five-year walk-forward/30-day paper qualification evaluator and bounded nightly-review approval workflow). PR #106 head CI passed: 72 test files and 532 tests. PR #109 subsequently added OQ-08 factor/forecast diagnostics and OQ-13 risk/performance metrics; its CI passed lint, formatting, blueprint verification, type-check, all 537 tests across 72 files, Vite production build, dependency audit, CodeQL and database migration checks. Earlier CodeQL and PostgreSQL migration checks passed on the PR #102 main commit. PR #112 subsequently merged the MongoDB runtime lifecycle/readiness foundation. PR #113 reconciled implementation status documentation. PR #116 documented the VT Markets production execution programme with live activation gates. PR #117 merged authenticated, session-CSRF-protected governed change-request mutation routes; Vite CI, PostgreSQL migration tests and CodeQL passed. PR #118 added an append-only MongoDB core domain-event ledger with tenant/workspace-scoped unique identity, canonical payload digests, replay/conflict handling and bounded aggregate history; all three CI workflows passed. PR #119 wired that store into MongoDB runtime startup/index preparation, exposed it through server runtime composition, and added branded core-context persistence; Vite CI, PostgreSQL migration tests and CodeQL passed. PR #121 documented the OQ-01 trusted request-context boundary and its limits, including the need for transactional membership revalidation and the fact that the MongoDB event adapter is not full event sourcing. PR #122 bound event dispatch to the exact originating actor and request correlation context while preserving distinct cross-tenant/workspace rejection; Vite validation, PostgreSQL migration checks and CodeQL passed before merge. PR #123 reconciled the MAD/frontend module registry with the authoritative server catalog, restoring the correct 12 In progress / 12 Not started split; Vite validation, TypeScript/JavaScript analysis and CodeQL passed before merge. PR #124 reconciled implementation-status documentation with the merged OQ-01 and MAD changes; Vite validation and CodeQL passed. PR #125 normalized UUID identity comparisons returned by the trusted membership resolver and added mixed-case UUID regression coverage; Vite CI, PostgreSQL migration tests and CodeQL passed. PR #126 and PR #127 hardened MongoDB execution-intent canonical JSON validation against non-JSON values, sparse/decorated/accessor-backed arrays, subclasses, symbols and unsafe object properties; their required CI checks passed. PR #128 hardened research-experiment ledger canonicalization, and PR #129 applied equivalent strict canonicalization to core domain-event payloads; their formatting corrections were validated and required checks passed before merge. PR #130 validates MongoDB persistence-envelope top-level records before reading fields, rejecting accessors, symbols, non-enumerable and unsupported properties for both research experiments and core domain events; Vite CI, PostgreSQL migration tests and CodeQL passed, and the PR was merged. PR #132 fixes CORS preflight handling for the contract-only configuration-sync and demo-data mutation routes, explicitly permits the documented CSRF/idempotency headers, and adds regression coverage; all four reported checks (validation, migration, TypeScript/JavaScript analysis and CodeQL) passed before the PR was squash-merged on 10 December 2026. The routes remain contract-only and return audited 501 responses; this merge does not implement secret management, Vercel synchronization or demo-data lifecycle mutations. These checks do not equal module acceptance: no module is Verified built.
PR #133 and PR #135 hardened OQ-16 live-approver identity validation (rejecting blank, padded, control-character and overlong approver identities); their required CI checks passed before squash merge. PR #134 recorded that targeted hardening without changing module acceptance counts. PR #136 hardened OQ-01 request-context attachment by clearing any previously branded context before asynchronous membership revalidation; a regression test proves resolver failure leaves no stale authorization context, and Vite CI, PostgreSQL migration tests and CodeQL passed before squash merge on 10 December 2026. These targeted security fixes do not complete OQ-01 or OQ-16 and do not enable live execution.
PR #139 hardened OQ-01 core-domain-event payload construction by recursively validating JSON values before serialization and event branding. It rejects accessor-backed and non-enumerable properties, symbol keys, sparse/decorated arrays, unsafe object keys, non-finite numbers, unsupported prototypes and excessive nesting; regression coverage verifies getters are not invoked. Vite CI, PostgreSQL migration tests and CodeQL all passed before squash merge on 10 December 2026. This remains a targeted event-integrity improvement: OQ-01 is not complete, and domain-event persistence is not yet adopted by all owning domain workflows.

- **MongoDB remains the accepted native datastore architecture, with a partially operational runtime foundation.** PR #112 adds an injected-driver MongoDB client lifecycle, startup ping, unique-index preparation for execution idempotency and research experiments, readiness integration, and shutdown. However, `server/index.mjs` does not yet provision/inject the official MongoDB driver, `mongodb` is not in the dependency lockfile, the execution-idempotency and research adapters are not yet called by their owning OQ workflows, and the control plane still uses PostgreSQL. PR #118 adds the append-only `core_domain_events` store and PR #119 initializes its indexes and exposes the store to trusted server composition. `appendCoreDomainEvent` accepts only branded events bound to the exact database-verified request context. The driver still must be provisioned in the production entrypoint, and domain mutations across modules still need to adopt the event persistence path. The new OQ-15 and risk workflows still use caller-supplied/in-memory state. Platform-wide MongoDB persistence is therefore not operational.
- MAC/Vercel synchronization and Demo Data lifecycle mutations remain incomplete. Existing admin API routes for configuration and demo-data are read-only; mutation contracts are explicitly not implemented. Do not treat the interface or ADR as an operational Vercel worker or secret manager.
- Live trading remains disabled. No credentials or live broker/exchange route are inferred from strategy templates or paper execution.


**Repository:** `helloinnovators5/ODEIQuant-`  
**Branch snapshot:** `main` includes PRs #116–#130 (VT Markets production execution programme, governed change-request mutations, MongoDB domain-event ledger/runtime integration, OQ-01 request-context and UUID hardening, MAD module-status reconciliation, and strict MongoDB persistence-envelope/canonical-data validation; merged 10 December 2026).  
**Status type:** Repository-verified feature-branch snapshot; not a production-readiness declaration.

## Source-of-truth requirements

The complete 39-page Version 1.0 + Version 2.0 blueprint is now preserved in [BLUEPRINT_SOURCE_TEXT.md](BLUEPRINT_SOURCE_TEXT.md). The [Server-Side Admin Foundation ADR](architecture/SERVER_SIDE_ADMIN_FOUNDATION.md) is merged into `main` and defines the required trust boundaries, persistent records, approval controls, Vercel worker model, Demo Data isolation, MAD evidence rules and staged release gates. The new [master requirements and acceptance traceability register](REQUIREMENTS_TRACEABILITY_MASTER.md) maps the original platform scope, OQ-01–OQ-24, mandatory MAC/MAD controls, financial/security invariants and delivery gates. These documents preserve requirements; they do not change implementation status.

That preserved copy was cross-checked against the source blueprint word by word: both texts contain the same 11,209 words with identical counts, so nothing was dropped, duplicated or reordered except the cell order of wrapped table rows. One defect did surface and is fixed. Word writes list numbers at layout time, so the extraction had inherited a running sequence from earlier lists and started seven requirement lists above 1 (§22.1 at 9, §24.1 at 21, §29 at 31, §30 at 49, §32.1 at 52, §36.1 at 61, §39 at 70). Items are cited by number, so those lists now restart at 1 with their text untouched, and `npm run verify:blueprint` (wired into CI) fails if a future extraction renumbers a list or loses a page boundary.

One blueprint requirement is deliberately deviated from, and the deviation is recorded rather than left implicit in the [architecture decision record index](architecture/README.md): the browser client remains Vite + React rather than the blueprint's Next.js shell ([FRONTEND_FRAMEWORK_DECISION.md](architecture/FRONTEND_FRAMEWORK_DECISION.md)). MongoDB is the native datastore, restated platform-wide in [MONGODB_NATIVE_DATASTORE.md](architecture/MONGODB_NATIVE_DATASTORE.md); the control plane is implemented on PostgreSQL today and that layer is transitional, so [DATABASE_PLATFORM_DECISION.md](architecture/DATABASE_PLATFORM_DECISION.md) is superseded. Where a document and the repository disagree, the ADR index is the place that resolves it.

## Executive status

ODEI Quant currently has a working **Vite + React + TypeScript frontend foundation** with the MAC/MAD interface baseline, the OQ-01–OQ-24 registry, shared dashboard calculations, and a tested administrative API client contract.

It does **not** yet have the server-side platform required to operate privileged administration, persist authoritative module evidence, synchronize Vercel configuration, manage real demo-data jobs, or run the quant/trading services. The UI and API contract are foundations, not completed production services.

## OQ-01–OQ-24 implementation kickoff (5 December 2026)

All 24 module workstreams have now been opened in code through `server/modules/catalog.mjs`. The catalog contains the canonical module names, initial dependency graph, module-specific acceptance scope and graph validation. It distinguishes active workstreams from delivery status: 12 partial module slices are In progress, 12 remain Not started, and none is Verified built.

The first executable module slices are: OQ-07 Technical Analysis (deterministic SMA, EMA, Wilder RSI and MACD); OQ-13 Backtesting (lagged-signal simulation with fees/slippage, equity curve, drawdown and return metrics); OQ-08 Quant Research (statistics, covariance, correlation and OLS regression); OQ-01 Quant Core (verified-principal-derived tenant/workspace context, bounded immutable domain events, cross-tenant dispatch rejection and active-membership resolution); OQ-05 Market Data (exact-decimal OHLCV normalization, provenance and freshness); and OQ-18 Risk (deterministic fail-closed policy evaluation). These are partial slices, not complete modules.

OQ-02 Identity & Access has a separate, provider-neutral foundation: PostgreSQL-backed opaque admin sessions and workspace selection; KMS-encrypted OIDC transaction storage with hash-only state and one-time consumption; confidential authorization-code exchange and RS256 ID-token verification; browser-bound state-cookie callback; HttpOnly session and session-bound CSRF cookies; logout revocation; and explicit runtime composition hooks. The implementation notes are in [OQ02_OIDC_CALLBACK_BOUNDARY.md](OQ02_OIDC_CALLBACK_BOUNDARY.md), [OQ02_PERSISTENT_OIDC_TRANSACTIONS.md](OQ02_PERSISTENT_OIDC_TRANSACTIONS.md), [OQ02_OIDC_CODE_EXCHANGE.md](OQ02_OIDC_CODE_EXCHANGE.md) and [OQ02_HTTP_LOGIN_SESSION_ROUTES.md](OQ02_HTTP_LOGIN_SESSION_ROUTES.md). It is not operationally enabled: no approved ODEI ID issuer/client, concrete KMS or secret-provider adapter, deployed runtime injection, passkey lifecycle or controlled-provider evidence is present.

**Current acceptance boundary:** OQ-01, OQ-02, OQ-05, OQ-07, OQ-08, OQ-11, OQ-12, OQ-13, OQ-14, OQ-15, OQ-16 and OQ-18 have partial implementation and are In progress; no module is Verified built. OQ-01 now has database-derived tenant/workspace request context on authenticated browser-session requests and a protected workspace-selection route; full core orchestration, durable domain-event persistence, authoritative registry lifecycle and environment/feature-flag boundaries remain incomplete. OQ-02 has no approved/configured ODEI ID provider or concrete KMS/secret integration, deployed login runtime, passkeys, complete ABAC/delegation or API-credential lifecycle. OQ-05 has no licensed provider adapters or streaming/history persistence; OQ-18 is not yet a mandatory authorization gate in order paths. OQ-10 has no strategy persistence, sandbox runtime, review workflow or deployment authorization. OQ-15 is not connected to a persistent order store, OQ-16 gateway, fill reconciliation or any HTTP order route. OQ-07/OQ-08/OQ-13 are not yet connected to licensed market-data ingestion, full runtime deployment, security review or signed module acceptance. Other module-specific capabilities remain to be implemented in dependency order.

## OQ-01–OQ-24 deterministic engines, module reports and module screens (7 December 2026)

All 24 modules now have an executable deterministic slice, a public read-only evidence endpoint and a screen in the application. This is implementation evidence, not acceptance evidence: no module changed delivery status and none is Verified built.

- **Domain services.** `server/modules/` holds one engine per module. Eight existed (`core-context` OQ-01, `market-data` OQ-05, `technical-analysis` OQ-07, `research-statistics` OQ-08, `strategy-definition` OQ-10, `backtesting` OQ-13, `order-state-machine` OQ-15, `risk-engine` OQ-18); 16 were added for OQ-02, OQ-03, OQ-04, OQ-06, OQ-09, OQ-11, OQ-12, OQ-14, OQ-16, OQ-17 and OQ-19–OQ-24. Each is dependency-free and deterministic, performs no I/O and is covered by its own test file, so its output is reproducible without a network or a provider.
- **Provider seams, not simulated providers.** Live brokers/exchanges, KYC/KYB vendors, payment rails and AI model providers remain adapter interfaces — 16 are declared across the catalog. No credential for any of them exists in this repository, so the code names what is missing and refuses, rather than pretending a connection.
- **Fail-closed mutations.** Every mutation path requires an approval record carrying the exact operation scope, and approvals must be unexpired and attributable; tests assert that missing, expired, wrong-scope and unattributed approvals are rejected, including settlement and subscription cancellation. Nothing writes without an approval path.
- **Self-checking reports.** `server/modules/reports.mjs` assembles a report per module — engine path, exported functions, provider seams and a self-check recomputed on request. A check throws, and is reported as `fail`, when the property it claims no longer holds, so `pass` means the guard still works rather than that the function returned. `summarizeModuleReports()` currently reports 24 modules, 24 implemented, 24 self-checks passing, 16 adapter interfaces and 79 exported functions.
- **Public read-only API.** `GET /v1/module-reports` returns the index and `GET /v1/module-reports/{moduleId}` returns one report. They are unauthenticated because they expose no tenant data, credential or secret and carry no mutation, so there is no approval flow to bypass. Any other method answers `405 METHOD_NOT_ALLOWED` with `Allow: GET`; an id outside OQ-01–OQ-24 answers `404`.
- **Screens.** The module registry gained an IMPLEMENTATION column, an EVIDENCE column with one `Open` action per module and four evidence summary cards. `src/components/ModuleScreen.tsx` renders the engine path, exported functions, self-check facts, provider seams marked **Not connected**, upstream dependencies and the fail-closed notice. `src/lib/moduleReports.ts` rejects a payload that is not exactly 24 unique catalog reports and a report whose export count disagrees with its function list, so a proxy error or misconfiguration cannot make a module look implemented; when evidence is unavailable the screen says so instead of guessing.
- **Workbenches.** `server/workbench.mjs` now runs the real engine for all twenty-four modules, one entry per catalog id, and every module screen carries the form. Eight of them (`OQ-07`, `OQ-08`, `OQ-11`, `OQ-13`, `OQ-14`, `OQ-15`, `OQ-17`, `OQ-18`) calculate directly from user-supplied numbers. The other sixteen run the same engine against explicitly supplied inputs where a provider would otherwise supply them: OQ-01 binds an event envelope to a tenant context and demonstrates that a cross-tenant dispatch is refused, OQ-02 evaluates one permission against the role model, OQ-03 plans a workspace lifecycle move, OQ-04 judges jurisdiction admissibility and screens a counterparty, OQ-05 normalizes and ages a supplied OHLCV bar, OQ-06 classifies a headline, OQ-09 puts a proposal through the AI policy gate, OQ-10 statically validates a declarative strategy, OQ-12 prices a cross-venue basis against every explicit cost, OQ-16 resolves an execution mode and its retry ladder, OQ-19 posts and reverses a balanced journal entry, OQ-20 plans a settlement and reconciles it, OQ-21 labels risk and checks licence entitlement, OQ-22 negotiates an API version and authorizes a scoped key, OQ-23 prorates a period in integer minor units, OQ-24 enforces a desk mandate and refuses a cross-desk read. `GET /v1/workbench/{moduleId}` is stateless and unauthenticated for the same reason the reports are — it persists nothing, reads no tenant record and is a pure function of its query string — and it answers `405` with `Allow: GET` to any other verb, `404` for an id outside OQ-01–OQ-24, and `400 INVALID_INPUT` for a missing, malformed or over-budget parameter (a 24-parameter, 4096-character and 512-point cap). Every approval window is measured against a fixed clock, so the same query returns the same answer. Live orders stay refused: OQ-11 rejects `mode=live`, OQ-16 refuses live without a `live:execute` scope and OQ-18 applies its own policy, so the workbench cannot bypass a provider or an approval. `src/components/Workbench.tsx` renders one labelled field per parameter with working defaults; `src/lib/workbench.ts` rejects a payload that names a different module; and `server/roles-parity.test.mjs` sends every form's defaults through the engine, so a screen cannot ship a form that fails validation.
- **Role workspaces.** `src/data/roles.ts` mirrors the five user categories and their grants from `server/modules/access-control.mjs`, and `server/roles-parity.test.mjs` imports that table to compare it with the engine grant by grant, so the two cannot drift apart in silence. The topbar switcher (remembered in `localStorage`, unknown ids fall back to the first role) changes the dashboard, the KPI set and the sidebar menu through `src/components/RoleDashboard.tsx`, and a role change that cannot open the current page returns to the dashboard rather than stranding the console. A metric with no authoritative source shows a dash instead of a zero, so "not fetched" cannot be misread as "nothing there". The menu is a convenience and the API remains the authority.
- **Layout.** The header is sticky, the desktop sidebar is sticky at full viewport height, and the phone layout was reworked at 390 px: no horizontal page overflow, a scrollable registry table with a visible hint, wrapped panels and unchanged bottom navigation. Every destination is now split into tabbed, multi-card sections (`src/components/Tabs.tsx`: roving `tabindex`, arrow/Home/End keys, `aria-controls`/`aria-labelledby`, inactive panels kept mounted and `hidden`), so a page answers one question per tab instead of stacking every panel into one scroll. DM Sans and Manrope load from Google Fonts, preconnected and linked from `index.html`. Verified in a browser at 390×844 and 1440×900 — sticky header at `top: 0` while scrolled, sticky sidebar at `top: 0` at the bottom of a 2171 px page, 4 evidence cards, 24 self-check cells, engine path and two seams on OQ-16, and 11 list-valued self-check metrics on OQ-13.
- **Development default.** A committed `.env.development` sets `VITE_API_BASE_URL=same-origin` (plus the Vite proxy target), so a fresh checkout reaches the API through the dev proxy instead of the fail-closed 503. Vitest runs in `test` mode and never loads that file, so the client contract tests still prove the unconfigured client never calls the network.
- **Gates.** `biome check` clean across 141 files, `tsc -b` clean, 457 tests across 61 files (329 Node, 128 jsdom/RTL), production build and `verify:blueprint` pass.

**What this is not:** no licensed market-data feed, broker/exchange route, KYC/KYB vendor, payment rail, AI model or PostgreSQL-backed per-module persistence is connected, and no module has independent security review or signed acceptance. See [the module register](#module-by-module-register): 12 In progress, 12 Not started, 0 Verified built.

## Verified dashboard baseline

| Measure | Current value | Meaning |
|---|---:|---|
| Total core modules | 24 | OQ-01 through OQ-24 are registered |
| Verified built | 0 | No module has the required implementation, integration, security and acceptance evidence |
| Remaining | 24 | All 24 modules remain unverified |
| Verified completion | 0% | 0 ÷ 24 |
| Module registry state | 12 In progress, 12 Not started | Current canonical catalog delivery statuses; not a claim that any module is Verified built |

The shared MAD summary calculation counts only modules explicitly marked **Verified built**. Frontend scaffolds, documentation, API contracts and tests of shared foundations do not cause a quant module to count as complete.

## Post-quantum cryptography programme

A global standards and architecture investigation has been added in [POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md](POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md). It proposes an ODEI-wide PQC and cryptographic-agility programme aligned to NIST FIPS 203/204/205, NIST IR 8547 (October 2026), IETF TLS hybrid work, and relevant UK, US, EU, Canadian, Australian and Ugandan guidance.

**Implementation status: research/design only.** No PQC algorithm, hybrid TLS profile, certificate/signature format, KMS/HSM configuration, identity provider, cloud endpoint or production data-encryption setting has been changed. No production cryptographic inventory has yet been completed. Vendor support and deployed runtime capabilities remain unverified. Do not describe ODEI Quant as quantum-safe or PQC-enabled.

## Cross-cutting foundation status

| Area | Repository status | What exists | What is still missing |
|---|---|---|---|
| Frontend foundation | Implemented | Vite, React, TypeScript application and build configuration | Production deployment and full platform screens |
| MAD | Partial foundation | 24-module registry, dashboard summary calculations and tests | Authenticated authoritative backend data, per-module evidence, runtime health and operational telemetry |
| MAC | Partial foundation | Administrative interface/configuration surfaces, typed client contracts and transactional PostgreSQL change-request create/approve/reject/cancel service with immutable fingerprint and idempotency | Connected MAC routes/UI, configured identity/database, secret manager/KMS, Vercel worker, request executor/notification jobs and operational privileged controls |
| Module registry | Frontend baseline | OQ-01–OQ-24 records, unique sequential IDs and tests | Server-side system of record, ownership/dependency data and evidence-backed lifecycle workflow |
| Module evidence reports | Implemented (read-only, public) | `server/modules/reports.mjs` builds 24 reports with engine path, exports, provider seams and a self-check recomputed on request; `/v1/module-reports` and `/v1/module-reports/{id}`; strict client parser and one screen per module | Historical evidence, persistence, signed acceptance and any provider connection |
| Module workbenches | Implemented (read-only, public) for all 24 modules | `server/workbench.mjs` runs the real engine for every catalog id behind `GET /v1/workbench/{moduleId}`; bounded inputs, typed output and a run form on every module screen, with each form's defaults exercised by a parity test | Saved runs, any calculation that needs tenant data, and any result that would claim a live provider read |
| Admin API client | Client contract implemented | Typed dashboard/module/configuration/demo-data calls; safe request handling; CSRF and idempotency requirements for mutations | Connected authenticated API service and server-side CSRF enforcement |
| Admin API service | Partial server foundation | Node HTTP server factory, conditional PostgreSQL registry/RBAC/audit/configuration/demo-data/change-request adapters, OIDC RS256/MFA bearer verifier, provider-neutral browser login/callback/logout and session/CSRF route adapters, protected workspace-selection route, per-request membership context attachment, runtime OIDC composition hook, audited MAD/MAC/approval-queue read APIs and transactional change-request service source | Configured identity provider/KMS/secret providers, deployed runtime injection, ABAC and role-management runtime, remaining HTTP mutation routes, request executor/jobs/workers and deployment |
| Environment-variable governance | Partial read-only foundation | PostgreSQL metadata adapter and audited `GET /v1/admin/configuration/variables`; opaque `secret://` references only; no secret values returned | Vercel target mapping, owner catalogue, secret manager/KMS, metadata writes, approvals, synchronization worker, drift checks and rollback |
| Vercel synchronization | Not implemented | Contract for requesting governed sync | Worker, Vercel integration, allowlists, approvals, retries, drift checks, deployment verification and rollback |
| Demo Data | Partial read-only foundation | PostgreSQL adapter and audited `GET /v1/admin/demo-data`; the console opens with a labelled synthetic preview bundled in `src/data/demo.ts` (ON by default) and replaces it with the snapshot when the API answers. The demo page is a MAC surface and the only place demo data is read or managed | Governed ON/OFF, Hide/Show, Seed/Reset/Remove jobs, independent global control state, isolation enforcement, cleanup and operational audit evidence |
| Autonomous testing | Partial CI foundation | GitHub Actions type-check, Biome lint/format check, blueprint integrity check, test, build and npm audit gate (moderate+ threshold); 457 automated tests across 61 files in two Vitest projects (329 Node, 128 jsdom/RTL) | End-to-end orchestration, isolated test tenants, evidence ingestion and cleanup proof |
| OQ-02 OIDC login transactions | Partial implementation on feature branch | Migration 010; PostgreSQL store contract; KMS-encrypted nonce/PKCE payload; hashed state; expiry; atomic one-time consume; audit and replay tests; confidential OIDC code exchange/ID-token verifier; browser-bound login/callback/logout routes and CSRF cookie/header contract | Concrete KMS/secret provider, approved ODEI ID configuration, deployed runtime injection, controlled-provider acceptance and independent security review |
| OQ-02 Identity and privileged access | Partial OIDC/RBAC/session foundation | Browser Authorization Code + PKCE client, in-memory access-token storage, MFA ACR request, RS256 bearer verification, provider-neutral confidential OIDC code-exchange/ID-token verifier, PostgreSQL KMS-backed transaction-store contract, browser-bound OIDC start/callback/logout HTTP routes, HttpOnly session cookie, readable session-bound CSRF cookie/header, opaque backend session persistence and database-bound workspace selection | Concrete configured KMS/secret provider, approved ODEI ID metadata and client credentials, runtime OIDC factory composition with injected KMS/secret providers, approved ODEI ID metadata/credentials, controlled-provider E2E/security review, refresh-token lifecycle, passkey enrollment/recovery, ABAC, role-management workflows and explicit role grants/bootstrap |
| Quant/trading modules | Partial deterministic services | 24 dependency-free module engines with unit tests, fail-closed approval guards, recomputed self-checks, public read-only reports, a per-module screen and a read-only workbench on all 24 screens | Provider integrations, per-module persistence, independent risk controls, security review and signed acceptance evidence |
| Persistence, audit and observability | Partial repository foundation | PostgreSQL schema, registry/RBAC/audit adapters, transactional change-request/approval service, immutable fingerprint/idempotency and ephemeral PostgreSQL integration tests | Provisioned/configured database, HTTP-wired operations, request execution workers, durable metrics/logs/traces, alerting and recovery |
| Production release | Not deployed/verified | CI build validation | Hosting configuration, backend, deployment verification, security review and release acceptance |

## Engineering toolchain and quality gates

| Concern | Tooling | Command | Notes |
|---|---|---|---|
| Language/type gate | TypeScript 7 (`tsc -b`) | `npm run typecheck` | Strict project references over `src/` and the Vite config. |
| Lint + format | Biome 2 (`@biomejs/biome`) | `npm run lint`, `npm run format:check`, `npm run check` | One binary covers both linting and formatting. `typescript-eslint` cannot be used while `typescript` is pinned to `~7.0.2`, because its 8.x line peer-requires `<6.1.0`. |
| Test runner | Vitest 5, two projects | `npm test` | `server` project runs `server/**/*.test.mjs` under Node; `frontend` project runs `src/**/*.test.{ts,tsx}` under jsdom with Testing Library. |
| Unit/component tests | Node `node:test`-style suites + React Testing Library | `npx vitest run --project server` / `--project frontend` | `src/App.test.tsx` pins the honest baseline: 24 modules, 0 verified, no network call without an IdP, read-only approvals, demo data on by default with locked lifecycle controls. |
| Dependency integrity | Committed `package-lock.json` + `npm ci` | — | CI installs from the lockfile so a build cannot silently drift from the committed tree. |
| Runtime support | `engines` field | — | Node `>=20.19.0 <21 || >=22.12.0`, the range Vite 8 and Vitest 5 support. |

Lint policy notes: `noControlCharactersInRegex` is disabled because several security regexes deliberately reject control characters; a single file-scoped override disables `useArrowFunction` in `src/lib/identity-client.test.ts` because the mocked constructors are invoked with `new`. Both are recorded here rather than as comments inside `biome.json`, which must remain strict JSON.

**Known advisory:** none blocking. `biome lint` reports zero errors and zero warnings across 127 files as of 2026-12-07; the six `noDescendingSpecificity` warnings that previously appeared against the minified `src/styles.css` were fixed at the selector level (zero-specificity `:where()` wrappers plus two rule reorders) rather than suppressed, and each pair was checked against the component rules it could shadow.

## HTTP contract honesty

The published OpenAPI document previously described mutation routes that the service answered with `404`, which reads as "wrong URL" rather than "not built". The service now distinguishes the two:

- Paths published by contract but not implemented (`POST /v1/admin/configuration/sync-requests`, `POST /v1/admin/demo-data/operations`) answer **`501 NOT_IMPLEMENTED`**, and the refusal is written to the administrative audit trail before the response.
- Administrative read paths answer **`405 METHOD_NOT_ALLOWED`** with `Allow: GET` for any non-`GET` method.
- A `404` now means only "not part of this contract".

Both behaviours are covered by tests in `server/app.test.mjs` and described per operation by `x-implementation-status` in `docs/admin-api.openapi.yaml`. No state changes on either path.

## Server-side HTTP service foundation

A first server-side HTTP boundary is now implemented under `server/` and documented in [HTTP_SERVICE_FOUNDATION.md](architecture/HTTP_SERVICE_FOUNDATION.md). It uses Node's built-in HTTP module and does not change the existing Vite + React frontend architecture.

- Public liveness is separated from readiness. The standalone entrypoint binds to loopback by default; runtime conditionally wires PostgreSQL registry/RBAC/audit and OIDC bearer verification from server-only configuration. Readiness returns 503 until a configured database and complete identity/authentication path are available.
- Administrative dashboard and module reads require injected authentication plus an explicit `admin:read` authorization decision. Missing adapters, failed dependencies, malformed registries and adapter exceptions fail closed with sanitized responses.
- MAC configuration inventory (`GET /v1/admin/configuration/variables`) requires `admin:configuration:read` and returns allowlisted metadata plus validated opaque `secret://` references only. The SQL adapter never selects secret values; no Vercel target mappings are persisted yet.
- Demo Data inventory (`GET /v1/admin/demo-data`) requires `admin:demo-data:read` and reads only the isolated `demo_data.datasets` schema. The database constraint and adapter both require synthetic records; enabled/visible flags are derived from dataset states because no separate global control-state row exists. These endpoints are read-only and audit before returning data.
- The approval queue (`GET /v1/admin/change-requests`) requires `admin:change_request:read`, returns at most 100 sanitized summaries and excludes request payloads, secret references and idempotency keys. Queue listing is audited before response; the create/decision/cancellation service methods remain unavailable over HTTP.
- Migration `006_admin_permission_catalog` seeds the seven canonical administrative permission definitions used by MAD/MAC and change-request operations. It deliberately creates no roles or role assignments; an operator must explicitly provision role grants before an administrator can access the routes. CI asserts the catalog and absence of implicit grants.
- The registry response must contain the 24 unique canonical module IDs. A `Verified built` status is accepted only when the record contains all six required evidence categories with valid outcomes, references and timestamps. The HTTP layer allowlists response fields and does not serialize arbitrary adapter properties.
- Request correlation IDs, no-store caching, baseline security headers and exact CORS origin allowlisting are implemented.
- A read-only PostgreSQL adapter queries the module registry and current-version evidence in one repeatable-read transaction. Remote database connections require verified TLS. `server/runtime.mjs` wires the pool and adapter only when a server-only `DATABASE_URL` is configured; no database URL is configured in this repository environment.
- A PostgreSQL RBAC resolver maps a validated external identity subject to an active admin account, assigned roles and explicit permission rows; missing or malformed identity inputs deny access and database failures fail closed. Runtime wiring is conditional on database configuration. PostgreSQL CI verifies active assigned users are allowed, inactive users are denied and unassigned permissions are denied.
- A PostgreSQL audit writer inserts append-only events, validates actor/action/target/outcome/request identifiers, recursively redacts sensitive metadata keys and enforces an 8 KiB metadata limit. It returns the persisted event ID/time and fails closed on persistence errors. PostgreSQL integration CI verifies redaction and that database-level UPDATE is rejected. The runtime wires it only when a server-only database URL is configured.
- The browser retains its generic OIDC Authorization Code + PKCE client with tab-scoped transaction state and memory-only tokens. The server now also has a provider-neutral confidential code-exchange/RS256 ID-token verifier, KMS-backed OIDC transaction store, browser-bound callback, secure session-cookie/CSRF delivery and logout revocation. These are OQ-02 foundations only; no ODEI ID provider, KMS or client-secret provider is configured, and the default service entrypoint does not inject the login factory. The shell names every missing public setting in its unconfigured banner, and `npm run verify:oidc` replays the same validator against the values Vite will inline, so a wrong issuer or redirect URI is caught before a deploy; see [the administrator sign-in setup guide](operations/OIDC_ADMIN_SIGNIN_SETUP.md). `npm run dev:oidc` serves a real, loopback-only development issuer — discovery, JWKS, Authorization Code + PKCE, `acr`/`amr`/`auth_time` — so the browser path can be exercised locally against tokens the API verifier accepts; it refuses to start under `NODE_ENV=production`, binds `127.0.0.1` only and signs with an ephemeral key. Production still requires an operator-supplied tenant registration.
- The HTTP factory now requires an audit-writer adapter for admin reads and records successful reads plus denied/failed authentication and authorization attempts before responding. Audit failure returns `AUDIT_UNAVAILABLE` and no admin data is returned. The standalone entrypoint intentionally does not inject this adapter, so it remains unavailable.
- `server/runtime.mjs` conditionally wires the PostgreSQL pool, registry, RBAC resolver, audit writer and browser-session services when server-only database/origin configuration is supplied. It also accepts an explicit OIDC login factory, but the standalone entrypoint does not inject one. No database URL or approved identity/KMS providers are configured in this repository environment; readiness and administrative access therefore remain closed.
- A configurable OIDC bearer verifier checks RS256 signatures, issuer/audience/expiry/issued-at/authorized-party claims and MFA policy before mapping an external subject to an active administrator. The separate OQ-02 browser-login path now includes code exchange, ID-token verification, browser-bound state, secure session cookies, CSRF header delivery and logout revocation. No actual issuer/client credentials, concrete KMS/secret provider or deployed login factory is configured; passkeys, refresh-token lifecycle, ABAC and delegated/API credential management remain incomplete.
- A transactional change-request service creates requests with canonical SHA-256 fingerprints and per-requester idempotency keys, supports independent active-admin approval/rejection and requester cancellation, and records each transition in the same PostgreSQL transaction. Retries with the same key/fingerprint return the original request; key reuse with a different fingerprint fails closed. Raw secret/value fields are rejected; only opaque `secret://`, `kms://` or `vault://` references are accepted. A sanitized read-only approval-queue endpoint is now exposed; request creation, decisions and cancellation are not yet exposed through HTTP/MAC or connected to an executor. Every documented change-request mutation route is explicitly closed: it authenticates the caller, checks `admin:change_request:create`/`:decide`/`:cancel`, audits the attempt and then answers `503 MUTATION_SECURITY_NOT_CONFIGURED` without calling the domain service, because that service has no session-bound CSRF verifier wired through it (see [Administrative Backend Sessions and CSRF Design](architecture/ADMIN_SESSION_AND_CSRF.md)).
- PostgreSQL migration CI now runs the registry, RBAC, OIDC, audit and change-request adapters against the ephemeral PostgreSQL 16 database after applying all migrations. It verifies the 24 seeded module records, current-version evidence, active/inactive admin authorization, signed MFA token mapping, audit redaction/immutability, request idempotency, independent approval/rejection, cancellation and pooled-client release. It does not provision or contact an external database.
- Vitest integration tests exercise liveness, readiness, missing adapters, authentication, authorization, dashboard calculation, module filtering, evidence enforcement, response projection, error sanitization and origin allowlisting.

**Boundary:** these are repository-level HTTP/service foundations, not a deployed or operational admin backend. No database or identity provider is configured. OQ-02 session/login routes and CSRF enforcement exist as injectable code but remain disabled until approved ODEI ID, KMS and secret-provider dependencies are configured and deployed. Passkeys, refresh-token lifecycle, ABAC, full role/delegation management, request executor/queue/worker, Vercel integration and production deployment remain absent. Configuration, Demo Data and change-request queue routes are read-only; change-request creation, approval/rejection and cancellation answer `503 MUTATION_SECURITY_NOT_CONFIGURED` after authentication, authorization and audit, and no approved request is executed. The two mutation routes published by the OpenAPI contract answer `501 NOT_IMPLEMENTED` and are audited, rather than `404`.

## PostgreSQL control-plane schema foundation

The first PostgreSQL migration is merged into `main` at `database/migrations/001_control_plane_foundation.sql` (PR #11, merge commit `0fa9939377c30cc154e28538697c0e559df91787`). It defines the initial control-plane tables for administrators, roles/permissions, module registry and append-only evidence, environment-variable metadata with opaque secret references, change requests, separated approvals, idempotent jobs, audit events, and a separately namespaced synthetic Demo Data schema. It seeds the 24 canonical module IDs and names as **Not started**.

The migration adds database-level gates that reject self-approval, bind approval decisions to immutable request fingerprints, enforce legal change-request state transitions, and reject a **Verified built** transition unless all six evidence categories exist for the current module version. Approval, module-evidence and audit history reject row-level UPDATE/DELETE and statement-level TRUNCATE operations. PostgreSQL 16 regression tests cover these controls.

Follow-up hardening merged after the initial schema foundation:
- PR #12 hardened submitted change-request immutability and approval validation (merge commit `2db61e031bfd486d48b367530feaf6a46ddcc393`).
- PR #13 enforced the database state machine and approval-driven state changes (merge commit `574e329f829d8c313bbc77a6942d8f4d5b235f6b`).
- PR #14 added TRUNCATE protections for append-only evidence, approval and audit history (merge commit `9685ab1d6c52944b782abeb1a3cc32e381c2a169`).
- PR #16 merged `002_allow_approval_decision_transitions.sql` into `main` (merge commit `5eb0737dc6c78b3a986d8c7a3802c62581f5f5af`). It explicitly permits the approval-triggered `awaiting-approval → approved/rejected` transitions while still requiring the matching immutable decision row. It also adds a regression check against changing an approved request to rejected without a matching rejection record. The migration is present in the repository and passes PostgreSQL 16 CI; it has not been applied to any external database.
- Migration-integrity follow-up adds `003_migration_checksum_integrity.sql`: the ledger stores SHA-256 checksums for every numbered migration. The runner backfills checksums for already-recorded versions when this migration is first adopted, then fails closed if a previously stamped migration file changes. CI deliberately modifies an applied migration in a temporary regression fixture and requires the runner to reject it. The checksum baseline is established from the repository files present when migration 003 is first applied; it cannot prove that earlier historical files were never changed before that baseline existed.
- PR #23 merged migration 003, SHA-256 stamping and drift rejection (merge commit `b08320f5c82a8b1a4724fae0d624c767e829f2e0`). PostgreSQL 16 CI passed concurrent runner serialization, repeatability, the deliberate checksum-drift rejection fixture and the full control-plane invariant suite. Vite CI and CodeQL also passed. The exact runs are recorded in the automated verification section below.
- Migration 004 adds append-only protection to the migration ledger itself: UPDATE/DELETE and TRUNCATE are rejected, and the only permitted row update is the initial NULL-to-SHA-256 checksum stamp performed by the runner. Regression tests cover checksum mutation, row deletion and TRUNCATE attempts. This prevents a stamped checksum from being silently rewritten after its initial baseline is established.
- PR #25 merged migration 004 and its ledger immutability regression tests (merge commit `43de38a9d3fb736b354c9983dd0d01f9d4cc8e1e`). PostgreSQL 16 CI passed concurrent execution, repeatability, checksum-drift rejection, ledger mutation/deletion/TRUNCATE rejection and the full invariant suite. Vite CI and CodeQL also passed; exact runs are recorded below.
- Migration 005 adds a per-requester change-request idempotency key, a partial unique index and a validation constraint. The request immutability trigger now protects the key as well as the requester, operation, target, fingerprint, reason, payload and creation time. Existing rows remain compatible with NULL keys; new service-created requests require safe 16–128 character keys.

**Important boundary:** these are reviewed migration sources with passing PostgreSQL 16 CI; they have not been applied to a provisioned or production database. There is still no deployed API, configured identity provider, provisioned/external database instance, production runtime, request executor/worker, KMS, or Vercel integration. PostgreSQL registry/RBAC/audit/change-request adapters and the OIDC verifier are repository code only. PR #18 added `database/scripts/migrate.sh`, an ordered runner that skips versions already recorded in the migration ledger and verifies each migration records itself. PostgreSQL 16 CI applies all pending migrations, runs the runner a second time to verify repeatability, and executes the invariant tests. The runner is repository code only; it has not been pointed at an external or production database. PR #21 added a PostgreSQL session-level advisory lock held across the complete ordered migration scan, so concurrent runner invocations serialize rather than racing between separate connections. PostgreSQL 16 CI runs two runners concurrently against a fresh ephemeral database, then a third repeatability pass and the invariant suite; all passed. The schema is not yet an operational service and does not change any module's implementation status.

## Module-by-module register

Twelve modules have partial implementation slices and are **In progress**; the other 12 remain **Not started**. No module has complete acceptance evidence, so the Verified built count remains zero. These statuses describe delivery acceptance, not whether repository code exists: every row now has a deterministic engine, a passing self-check, a read-only report and a screen, and none of that is acceptance evidence.

| ID | Module | Current status |
|---|---|---|
| OQ-01 | Quant Core | In progress |
| OQ-02 | Identity & Access | In progress |
| OQ-03 | Quant Administration | Not started |
| OQ-04 | Compliance & Governance | Not started |
| OQ-05 | Market Data Engine | In progress |
| OQ-06 | Market Intelligence | Not started |
| OQ-07 | Technical Analysis | In progress |
| OQ-08 | Quant Research Lab | In progress |
| OQ-09 | AI Quant Engine | Not started |
| OQ-10 | Strategy Studio | Not started |
| OQ-11 | Algorithmic Trading Engine | In progress |
| OQ-12 | Arbitrage Engine | In progress |
| OQ-13 | Backtesting Engine | In progress |
| OQ-14 | Paper Trading | In progress |
| OQ-15 | Order Management System | In progress |
| OQ-16 | Exchange & Broker Gateway | In progress |
| OQ-17 | Portfolio Management | Not started |
| OQ-18 | Risk Management Engine | In progress |
| OQ-19 | Quant Ledger | Not started |
| OQ-20 | Treasury & Settlement | Not started |
| OQ-21 | Strategy Marketplace | Not started |
| OQ-22 | Developer Platform | Not started |
| OQ-23 | Subscription & Billing | Not started |
| OQ-24 | Institutional & White Label | Not started |

## Automated verification evidence

> **Read the run numbers below as history, not as the current pipeline.** They were produced
> before the lint, format and `npm ci` gates were added. The workflow now runs, in order:
> `npm ci` → `npm run lint` → `npm run format:check` → `npm run typecheck` → `npm test` →
> `npm run build` → `npm audit`. A run that predates this list passing does not prove the
> current gates pass; the first post-merge run is the baseline.
>
> The PostgreSQL workflow now also triggers on `server/**` (not just `server/adapters/**`)
> and on `package-lock.json`, because `server/app.mjs` and `server/runtime.mjs` wire the
> adapters together — a change there could break the suite with no adapter file touched.

Canonical administrative permission catalog is PR #58, head commit `431f87aceab8466142e0df506b4916105692c8a1` (merged to `main` as `2d7ddb96ea4a3463f65718e289e3c8498e9dfed7`):
- [Vite CI #47468807249](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47468807249) — **success**. Dependency audit, TypeScript checks, test suite and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47468807272](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47468807272) — **success**. Migration concurrency, repeatability, checksum/ledger integrity, permission catalog invariants, no-implicit-grants assertion and PostgreSQL adapter integration passed.
- [CodeQL #47468807260](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47468807260) — **success**.

Latest read-only change-request approval queue is PR #55, head commit `429393967b20abb63a8876cc695a569803dbb53a` (merged to `main` as `7febab23e556f553440497bf2d61d4ae3265a0be`):
- [Vite CI #47427415890](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47427415890) — **success**. All 118 tests across 15 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47427415384](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47427415384) — **success**. All migrations, concurrency/repeatability checks, schema invariants and change-request/registry/RBAC/OIDC/audit integration passed against ephemeral PostgreSQL.
- [CodeQL #47427415496](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47427415496) — **success**.

Latest opaque secret-reference compatibility verification is PR #53, head commit `ccf92d03dd2791a10e1b0b7fa3d999bfbf43c86c` (merged to `main` as `ffa91caa677e37fe92e62e4c6d55de5747c7e72e`):
- [Vite CI #47426016837](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47426016837) — **success**. All 112 tests across 15 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47426016858](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47426016858) — **success**. Migration serialization/repeatability, schema invariants and current change-request, configuration metadata and synthetic Demo Data adapter integration passed against ephemeral PostgreSQL.
- [CodeQL #47426017335](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47426017335) — **success**.

Latest audited MAC configuration and Demo Data read APIs are PR #51, head commit `35b77ff4f76262182a7dd8f794d261467d7e2ad4` (merged to `main` as `1ef9deffc137be5626d1a48033760e2a00b0064d`):
- [Vite CI #47425035709](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47425035709) — **success**. All 111 tests across 15 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47425035571](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47425035571) — **success**. Migration serialization/repeatability, checksum/ledger invariants, current change-request service integration, configuration metadata adapter and synthetic demo-data adapter passed against ephemeral PostgreSQL.
- [CodeQL #47425035557](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47425035557) — **success**.

Latest idempotent transactional change-request verification is PR #48, head commit `66126e29e8aa014dc03acb1ac3aee1a683737e50` (merged to `main` as `bf33f9e87816dba79c06c884c2b6ff8347dcf087`):
- [Vite CI #47424049981](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47424049981) — **success**. All 96 tests across 13 files passed; npm audit, type-check and production build passed.
- [PostgreSQL 16 migration and control-plane integration #47424049836](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47424049836) — **success**. All five migrations applied; concurrent runner serialization, repeatability, checksum drift, schema invariants, OIDC/RBAC/audit integration, change-request approval/rejection/cancellation, idempotent replay and immutable-key enforcement passed.
- [CodeQL #47424049934](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47424049934) — **success**.

Latest strict CORS preflight support is PR #45, head commit `9cf7e362dd72499f8c8dc5951501a5462941adf6` (merged to `main` as `20d2040b2f314f2ade6d4eb127bd5b94d5b718e0`):
- [Vite CI #47422943741](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422943741) — **success**. All 86 tests across 12 files passed; npm audit, TypeScript checks and production frontend build passed.
- [CodeQL #47422943940](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422943940) — **success**.

Latest browser OIDC Authorization Code + PKCE client is PR #42, head commit `ff5c5e18d2f205617de566618c65026bf65ebe31` (merged to `main` as `37c94ee1d7372202bf99ce229753415acd98389b`):
- [Vite CI #47422426070](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422426070) — **success**. All 83 tests across 12 files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47422426188](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422426188) — **success**. Migration serialization/repeatability, schema invariants and registry/RBAC/OIDC/audit integration passed against ephemeral PostgreSQL.
- [CodeQL #47422426088](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47422426088) — **success**.

Latest OIDC MFA bearer authentication is PR #39, head commit `9ccb47491aeb7acebb7c968c2a5f0b5b9754e9a4` (merged to `main` as `876d100ba7ea705babaf0d28b7dc4488e64770b8`):
- [Vite CI #47421084429](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47421084429) — **success**. All 69 tests across ten files passed; npm audit, TypeScript checks and production frontend build passed.
- [PostgreSQL 16 migration/adapter CI #47421084441](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47421084441) — **success**. Migration serialization/repeatability, schema invariants, and live PostgreSQL registry/RBAC/OIDC/audit integration passed against ephemeral PostgreSQL.
- [CodeQL #47421084252](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47421084252) — **success**.

Latest conditional PostgreSQL runtime wiring is PR #37, head commit `5e6842026b300d686b9b108c88140e4ea4385fdd` (merged to `main` as `7be9d80044c7e690b1858c55430867d2d869189f`):
- [Vite CI #47419252736](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47419252736) — **success**. All 58 tests across nine files passed; npm audit, type-check and frontend production build passed.
- [CodeQL #47419252492](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47419252492) — **success**.

Latest mandatory HTTP audit verification is PR #36, head commit `1e49fb88c2be2c9bc776f7deb51877395b876058` (merged to `main` as `2de9d6a8d7ce2032103babb3317f7074f1b6e132`):
- [Vite CI #47418553912](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47418553912) — **success**. All 55 tests across eight files passed; npm audit, type-check and frontend production build passed.
- [CodeQL #47418553798](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47418553798) — **success**.

Latest PostgreSQL audit writer verification is PR #35, head commit `3ddf47ca0b438e705c9e5a301ce7356a7c2c7690` (merged to `main` as `c11e527606e1ea4671965e27c85df9fc46f9b9a3`):
- [PostgreSQL 16 migration, registry, RBAC and audit integration #47417914724](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417914724) — **success**. The ephemeral database test wrote an audit event, verified recursive sensitive-field redaction, and confirmed database-level UPDATE rejection.
- [Vite CI #47417914856](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417914856) — **success**. All 52 tests across eight files passed; npm audit, type-check and frontend build passed.
- [CodeQL #47417914837](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417914837) — **success**.

Latest PostgreSQL RBAC resolver verification is PR #34, head commit `6033e71be38bbeafc2db168a87809761fae3f214` (merged to `main` as `78bd17f3031d527be726bfdbb168ee006c7612e8`):
- [PostgreSQL 16 migration, registry and RBAC integration #47417193704](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417193704) — **success**. The live adapter test verified active role grants, inactive-account denial, unassigned-permission denial, and the registry integration against the ephemeral database.
- [Vite CI #47417193433](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417193433) — **success**. All 47 tests across seven files passed; npm audit, type-check and frontend build passed.
- [CodeQL #47417193477](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47417193477) — **success**.

Latest PostgreSQL registry adapter integration verification is PR #32, head commit `c5604246f2adabdb848a132cce4ff654c3c6e771` (merged to `main` as `017dbb6bf53afbc3419edbcf37a83f153d70c3c7`):
- [PostgreSQL 16 migrations, schema invariants and live registry adapter integration #47416509479](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47416509479) — **success**. The workflow applied migrations concurrently, verified repeatability and checksum-drift rejection, ran schema invariants, then connected the adapter to the ephemeral database and verified all 24 seeded modules, deterministic ordering, current-version evidence filtering and pool-client release.
- [Vite CI #47416509288](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47416509288) — **success**.
- [CodeQL #47416509221](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47416509221) — **success**.

Latest PostgreSQL registry adapter verification is PR #30, head commit `1eeb873f168c8e5cf86c463d063df88e8edadbda` (merged to `main` as `d0d4be51baaba460f728c9a1f65b1b5b4bad01c1`):
- [Vite CI #47415732567](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415732567) — **success**. All 42 tests across six files passed, including PostgreSQL adapter tests; npm audit reported zero vulnerabilities, TypeScript checks and frontend production build passed.
- [CodeQL #47415732752](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415732752) — **success**.

Latest HTTP service foundation verification is PR #29, head commit `88eadbe39f34e06f38e1d84fc178bdd838dd1224` (merged to `main` as `a20d616e300ae60d2d11fa939c57fafa1bddd44f`):
- [Vite CI #47415093701](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415093701) — **success**. All 38 tests across five files passed, including the new HTTP security and readiness tests; npm audit, type-check and frontend production build passed.
- [CodeQL #47415093662](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47415093662) — **success**.

Latest dependency audit CI is PR #27, head commit `f108e7aee18f5f603cfa514832b382e5c8c56d5d` (merged to `main` as `7e522581270457769400de37a7b0c775a5ce2a67`):
- [Vite CI with npm audit #47410703484](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410703484) — **success**. The resolved dependency tree reported **0 vulnerabilities**; type-check, all 27 tests and production build passed.
- [CodeQL #47410703554](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410703554) — **success**.

Latest immutable-ledger verification is PR #25, head commit `80988ef090618d27fc6c7c995fa1dbf068d95b61` (merged to `main` as `43de38a9d3fb736b354c9983dd0d01f9d4cc8e1e`):
- [PostgreSQL migration concurrency, checksum drift, ledger immutability and invariant tests #47410246562](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410246562) — **success**.
- [Vite CI #47410246616](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410246616) — **success**.
- [CodeQL #47410246541](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47410246541) — **success**.

Latest migration-integrity verification is PR #23, head commit `b509354e9a0c9347f64646ef8b6d73241646a557` (merged to `main` as `b08320f5c82a8b1a4724fae0d624c767e829f2e0`):
- [PostgreSQL migration concurrency, repeatability, checksum-drift and invariant tests #47409629401](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47409629401) — **success**. The drift fixture changed an already-applied migration file and the runner rejected it as expected.
- [Vite CI #47409629382](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47409629382) — **success**.
- [CodeQL #47409629397](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47409629397) — **success**.

Latest migration-runner verification is PR #21, head commit `9df77f634eb96d661f08ab5f58d9e31479a07032` (merged to `main` as `7eabc72cc7439d725e7b0d44f5ac0368151bc892`):
- [PostgreSQL migration concurrency, repeatability and invariant tests #47289529863](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47289529863) — **success**. Two concurrent runners serialized successfully; a third run skipped recorded migrations; invariant tests passed.
- [CodeQL #47289529881](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47289529881) — **success**.

The repository CodeQL workflow was upgraded to Actions v4 in PR #20 (merge commit `b6821dbeb6386a0de1053d80f44227123c9d9150`); its [CodeQL run](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288541635) and [Vite CI run](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288541634) both passed.

Earlier migration-runner baseline — PR #18, head commit `ec223bb9d17016d0e7a9cc6be7a471ed77f1a15a` (merged to `main` as `33fed87d1e954b9179670a816e6be636030206b3`):
- [PostgreSQL migration runner and invariant tests #47288106204](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288106204) — **success**, including a second repeatability run.
- [Vite CI #47288106163](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288106163) — **success**.
- [CodeQL #47288106198](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47288106198) — **success**.

These checks validate the PR head and migration runner against an ephemeral CI database. They are not a production deployment or an external database migration.

Latest observed successful GitHub Actions run for the prior `main` baseline:

- Commit: `347009a8a58405305e0bc54c63b0971f7a68a6a1` (PR #7 merge)
- PR validation: [GitHub Actions #47283310531](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283310531) — **success**
- CodeQL: [GitHub Actions #47283310620](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283310620) — **success**
- These checks validate the documentation update and security-analysis workflow. The prior application CI baseline remains recorded below; a fresh post-merge application CI run should be used as the current code baseline.

Additional passing checks previously recorded:

- [Run #47264232300](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47264232300) — CSRF mutation fixture and API response handling tests.
- [Run #47263992080](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47263992080) — unsafe administrative API path rejection tests.

These runs validate repository checks on their respective commits. The latest merged server-side administration architecture ADR was validated by PR #6: [CI run #47283009335](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283009335) and [CodeQL run #47283009372](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/47283009372) both completed successfully. These checks validate the documentation change and repository workflows; they do not demonstrate that a backend, Vercel worker, database, secret manager or trading service is deployed.

## Security and financial boundaries

- No secret values belong in browser code or `VITE_*` variables. MAC should handle metadata and opaque secret references; secret values belong in a server-side secret manager/KMS.
- Privileged MAC actions remain unavailable until server-side authentication, authorization, approvals, CSRF/origin validation, idempotency and audit are enforced.
- Demo data must remain synthetic and isolated from production users, financial records, customer funds, broker-held assets and live execution.
- ODEI Quant trading records/assets remain separate from ODELPay HUB payment and customer-funds systems.
- Live trading is not enabled by this frontend baseline.
- No production Vercel environment, credentials or financial systems were changed by the repository work recorded here.

## Next implementation sequence

1. Provision and approve the identity provider, relational database, secret manager/KMS, hosting target and isolated worker runtime required by [the server-side foundation ADR](architecture/SERVER_SIDE_ADMIN_FOUNDATION.md).
2. Implement the server-side API, persistence and deployment environments without exposing secrets to the browser.
3. Implement ODEI ID, MFA, RBAC/ABAC, session management, approval workflows and immutable audit.
4. Build the authoritative module/evidence registry and connect MAD to it.
5. Complete the environment-variable catalogue and integrate the server-side secret manager/KMS.
6. Implement and verify Vercel sync in Development/Preview, including drift, retry, failure and rollback evidence.
7. Implement isolated Demo Data lifecycle jobs and cleanup verification.
8. Build autonomous test orchestration and publish evidence to MAD.
9. Deliver each OQ module against its original blueprint acceptance criteria; only then transition it to Verified built.

## Known residuals

These are open, deliberate and recorded. None is a silent gap.

| Residual | Detail |
|---|---|
| Database suite not executable on this workstation | No `psql`, `pg_ctl` or container runtime is installed locally, so the schema suite runs only in CI. `database/scripts/test.sh` was verified against a stubbed `psql` for its four decision paths (healthy, ledger mismatch, missing `DATABASE_URL`, propagating a suite failure) and syntax-checked with `bash -n`. The SQL itself is unvalidated locally. |
| Browser-level visual QA | Vitest/jsdom validates frontend state and DOM contracts, but component tests disable CSS and no real-browser or visual-regression pipeline is configured. Responsive layout and keyboard behavior still need browser-level acceptance evidence. |
| Administrative mutation integration | The current SPA uses direct OIDC bearer authentication; privileged mutation routes require a cookie-bound session and session-bound CSRF verification. The server runtime does not yet inject the production identity/session adapters. Approval actions therefore remain hidden, and the MAC configuration-sync and demo-data mutation routes remain audited 501 contract-only endpoints. |
| Workspace discovery | The server exposes a session-bound workspace-selection POST but no workspace-discovery GET for the browser. A workspace picker cannot be completed until a trusted membership-list endpoint and session bootstrap are integrated. |
| Branch backlog | Reduced from 81 to 20 remote heads on 2026-12-07 (61 merged branches deleted, 19 kept). [`docs/operations/BRANCH_PRUNE_RECORD_2026-12-07.md`](operations/BRANCH_PRUNE_RECORD_2026-12-07.md) lists every deleted tip SHA and the recovery command; the recurring procedure is [`docs/operations/BRANCH_PRUNE_RUNBOOK.md`](operations/BRANCH_PRUNE_RUNBOOK.md). |

## Status interpretation

This file is a point-in-time implementation report. Update it when repository evidence changes. Do not mark a capability complete solely because a screen, route, type, mock, contract or test fixture exists. A module is **Verified built** only after working functionality, integration tests, security review and acceptance evidence are recorded.

## Verified changes after the 10 December snapshot

- PR #133 and PR #135 hardened OQ-16 live-approval identity validation. `resolveExecutionMode` rejects missing, blank, padded, overlong and control-character approver identities. These are fail-closed validation improvements only; they do not enable live execution.
- PR #136 hardened OQ-01 request-context attachment by clearing stale trusted context before asynchronous workspace-membership revalidation. A resolver failure can no longer leave a previous request's context attached.
- PR #139 added canonical JSON validation for domain-event payloads, rejecting accessors, unsafe keys, sparse/decorated arrays, unsupported object types, non-finite numbers and excessive nesting before event branding. PR #140 recorded the evidence and limitations.
- PR #141 hardened browser-session authorization: a session without a database-resolved active workspace context is rejected for admin routes. This is targeted OQ-01 hardening, not full OQ-01 acceptance.
- PR #142 hardened CORS preflight handling for the contract-only configuration-sync and demo-data mutation paths. Those paths still return audited 501 responses; this did not implement either mutation.
- PR #143 connected the frontend Health panel to live `/v1/health` and `/v1/ready` probes, distinguishing process liveness from platform readiness.
- PR #146 made workstream labels derive from module delivery status and distinguished a missing self-check registration from a failed self-check.
- PR #147 added authenticated refresh for MAD/MAC snapshots, cancellable overlapping requests and clearing of cached administrative data on sign-out.
- PR #149 corrected demo-data presentation: bundled dataset metadata is labelled local preview only and is not reported as globally enabled or seeded into module engines.
- PR #150 added validated hash routing for all five destinations and OQ-01–OQ-24 detail screens, including direct links, refresh restoration, browser-history synchronization and role-aware destination redirects.
- PR #153 connected MAC inventory, distinct Vercel-target, pending-approval and latest-reported-sync metrics to the returned API metadata. Unavailable sources remain distinct from empty inventories and no sync-worker capability is implied.
- PR #155 removed the decorative workspace dropdown, labels workspace selection as not connected, and identifies the role selector as a local UI preview rather than an authorization grant. It also corrected the Health panel's readiness description to match the actual server probe (configured auth, PostgreSQL and optional MongoDB ping).
- PR #156 made module workbench requests abortable, prevents duplicate in-flight submissions, clears stale results when inputs change, and aborts requests when a module screen unmounts.
- PR #158 removed the misleading `server-enforced` identity-card label and states explicitly that the displayed role is a UI preview only.
- PR #160 labels local demo dataset rows as `Local bundle` / `Preview only`; service-provided scope and lifecycle state are shown only when a governed service snapshot exists.
- The merged PRs #141–#143, #146–#147, #149–#150, #153, #155–#156, #158 and #160 do **not** change module acceptance totals. The evidence-based registry remains **24 total, 12 In progress, 12 Not started and 0 Verified built**. No UI, route, workbench, local preview or targeted security fix alone satisfies a module's full acceptance criteria.
- Validation for the latest frontend route change: [Vite CI #49071882952](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49071882952) and [CodeQL #49071882961](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49071882961) both passed. MAC metrics validation: [Vite CI #49072328519](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072328519) and [CodeQL #49072328505](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072328505) both passed. Workspace/role preview validation: [Vite CI #49072644766](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072644766) and [CodeQL #49072644758](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072644758) both passed. Workbench lifecycle validation: [Vite CI #49072762954](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072762954) and [CodeQL #49072762969](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072762969) both passed. Role-card preview validation: [Vite CI #49072906522](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072906522) and [CodeQL #49072906548](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49072906548) both passed. Local demo-table validation: [Vite CI #49073045712](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49073045712) and [CodeQL #49073045704](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49073045704) both passed.

### Frontend integration still blocked by backend capabilities

- MAC environment inventory is read-only. The Vercel sync mutation endpoint is contract-only and returns 501; no secret manager/KMS or Vercel sync worker is connected.
- Demo data in the frontend is local metadata for a MAC preview only. Enable/disable, hide/show, seed/reset and remove lifecycle operations are not connected; the mutation endpoint is contract-only and returns 501.
- The approvals queue is read-only. The browser's current direct OIDC bearer flow does not establish the cookie-bound session required by session-bound CSRF verification, and the production session adapter is not injected by the default server runtime.
- The workspace-selection POST is session-bound, but the browser has no trusted workspace-discovery endpoint or picker.
- These are explicit integration blockers, not frontend features to simulate. Do not enable buttons or show success until the corresponding server capability and acceptance evidence exist.


## Current snapshot correction — 14 December 2026

The catalog source still defines 24 modules with **12 In progress, 12 Not started and 0 Verified built**. The current main baseline is `1f14c79a8988334dfb4c0f186dfa6d3f1682a76f`. Frontend changes merged through PR #215 are recorded in [FRONTEND_COMPLETION_REGISTER.md](./FRONTEND_COMPLETION_REGISTER.md): PR #214 resets workbench state between modules; PR #215 corrects the false offline/network disclosure. Both PR Vite CI and CodeQL checks passed, and both post-merge main checks passed. PR #215 validation recorded 89 test files / 750 tests, successful production build and zero dependency-audit vulnerabilities.

**Do not interpret these frontend checks as module acceptance.** The default runtime still needs a trusted production OIDC login integration; browser-level Playwright acceptance is absent; the Vercel sync worker and secret resolver are not operationally verified; demo-data seed/reset is not implemented by the metadata lifecycle registry; and provider-backed module acceptance evidence remains outstanding. Enable/disable/show/hide/remove metadata operations and governed approval requests are not the same as Vercel execution or synthetic fixture creation.


## Frontend verification update — 14 December 2026

Main is at `36c669c4b59c9f2b3a5f51575e6056d79840a99f`. PR #218 and PR #219 are merged and their PR plus post-merge Vite CI and CodeQL checks passed. They prevent stale privileged admin snapshots and stale selected-workspace roles from being restored by delayed requests after sign-out/session change. Latest verified frontend test baseline: 89 test files / 757 tests, successful production build and zero dependency-audit vulnerabilities (PR #219 Vite CI [49215305815](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215305815)); CodeQL [49215305791](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215305791) passed. Post-merge main checks [49215507282](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215507282) and [49215507246](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215507246) passed.

The 24-module acceptance register remains 12 In progress, 12 Not started and 0 Verified built. Frontend route and workbench coverage is not equivalent to provider-backed module acceptance. Outstanding gates remain production OIDC/session deployment, tenant/workspace isolation verification, browser/mobile/accessibility acceptance, operational Vercel sync worker and secret resolver, synthetic demo fixture seed/reset, provider-backed acceptance for each module, and deployed smoke/security/performance/rollback checks. Keep live trading disabled.


## Frontend verification update — PR #220 (14 December 2026)

Main includes merge commit `03e0f7784347f92eb162d29faee7079ced146fda`. PR #220 immediately revokes the authenticated frontend presentation when sign-out begins: in-flight admin reads are invalidated, permission and selected-workspace role state are cleared, privileged snapshots are removed, and navigation is restricted to the dashboard during the pending logout transition. Ordinary initial identity checks retain normal navigation behavior.

PR Vite CI [49218848864](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218848864) passed (89 test files / 758 tests, production build, zero dependency vulnerabilities); PR CodeQL [49218848870](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218848870) passed. Post-merge main Vite CI [49218993532](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218993532) and CodeQL [49218993558](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218993558) both passed.

The 24-module acceptance register remains 12 In progress, 12 Not Started and 0 Verified built. Outstanding gates remain production OIDC/session deployment, tenant/workspace isolation verification, browser/mobile/accessibility acceptance, operational Vercel sync worker and secret resolver, synthetic demo fixture seed/reset, provider-backed acceptance for every module, and deployed smoke/security/performance/rollback checks. Keep live trading disabled.


## Frontend verification update — PR #223 (14 December 2026)

Main includes merge commit `bd4b7a8c76faed74bd9bbf8c45a4fc68a6e48ee6`. If server-managed logout fails, the frontend clears the prior administrator label and keeps privileged navigation locked; it does not fall back to a locally persisted, potentially privileged role-preview setting while the server session may still be active. A subsequent explicit sign-in begins a new transition.

PR Vite CI [49219467449](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219467449) passed (89 test files / 759 tests, production build, zero dependency vulnerabilities); PR CodeQL [49219467480](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219467480) passed. Post-merge main Vite CI [49219605183](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219605183) and CodeQL [49219605188](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219605188) are pending verification.

The 24-module acceptance register remains 12 In Progress, 12 Not Started and 0 Verified built. Existing production OIDC/session deployment, tenant/workspace isolation, browser/mobile/accessibility acceptance, Vercel sync execution and secret resolver, synthetic demo fixture seed/reset, provider-backed acceptance for every module, and deployed smoke/security/performance/rollback gates remain open. Keep live trading disabled.


## Live authenticated deployment status — 14 December 2026

Production \`/v1/ready\` now fails closed unless PostgreSQL, trusted browser-session/CSRF security and a composed OIDC authorization-code browser login/callback adapter are all configured. This is enforced by merged PR #225 (\`9443334767a0ece665a4132aa46f69fa17edb851\`). PR checks passed: Vite CI [49220030113](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030113), PostgreSQL control-plane migration tests [49220030072](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030072), and CodeQL [49220030161](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030161). Post-merge main checks are pending verification.

**The ecosystem is not yet deployed as a live authenticated service.** Vercel reports no Git-linked projects, no Git origin connection and no deployment records for the team. Project creation failed because a Vercel GitHub Login Connection has not been added. The repository now contains a Vercel project configuration and Node.js API function entrypoint (merged PR #227), but the Vercel team still has no linked ODEI Quant project or deployment. A Vite static build does not serve the authenticated Node API.

Unblocker: add the GitHub Login Connection in Vercel. Engineering gates after that: create/link the Vite project; verify the already-implemented Vercel Node.js Function entrypoint and \`/v1/*\` routing in a live preview; configure production PostgreSQL, KMS, confidential OIDC client secret provider, trusted origins and MFA policy server-side; inject the complete OIDC browser-login adapter; perform real browser acceptance and verify the live health/readiness endpoints.

Other ecosystem gates remain: 24 OQ modules (12 In Progress, 12 Not Started, 0 Verified built), provider-backed acceptance, MAC Vercel sync worker and secret resolver, demo synthetic fixture seed/reset, tenant/workspace isolation, monitoring, rollback, accessibility/mobile and production smoke/security/performance testing. Live trading remains disabled.


## Vercel API hosting implementation update — 14 December 2026

PR #227 merged at \`0c1dd4e75cb408ed524f49f522be8f6a2073eb1d\`. A Vercel Node.js Function entrypoint now dispatches requests to the existing HTTP application; \`vercel.json\` rewrites \`/v1/*\` to the function, and the handler restores the canonical API URL while preserving query strings. The API client defaults to same-origin in production when no separate API base is configured. PR checks passed: 90 test files / 767 tests, production build, zero dependency vulnerabilities, PostgreSQL migration tests and CodeQL.

The Vercel GitHub Login Connection is still missing, so the project cannot yet be linked or deployed. Production browser authentication also remains blocked until approved PostgreSQL, KMS, confidential-client secret-provider, trusted-origin and OIDC adapter dependencies are supplied and verified. No live authenticated deployment is claimed.


## Vercel SPA routing update — 14 December 2026

Merged PR #230 (`4b9684ddd3fb15edebd72debf0f7372ba31dd0be`) adds the SPA fallback rewrite to `/index.html` after the `/v1/*` Node API rewrite and adds a regression test for rule ordering. Validation passed: 91 test files / 768 tests, production build, zero dependency vulnerabilities, PostgreSQL migration tests and CodeQL.

The API entrypoint and SPA fallback are now both present in the repository. Vercel GitHub Login Connection and a linked project are still absent, so live deployment, deep-link smoke tests, browser authentication and provider-backed ecosystem acceptance remain unverified.


## Frontend accessibility announcement checkpoint — 14 December 2026

PR #232 (`ef8cfa6b05bb5d7d110bcc5953b5277080999c55`) and PR #233 (`710b64b723ad11844e25e0d96613d40339f4eef7`) are merged. The workbench now announces its running/idle prompt and completed result through polite atomic live regions. PR #233 Vite CI [49237649636](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237649636) and CodeQL [49237649593](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237649593) passed. PR #232 post-merge main Vite CI [49237481154](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237481154) and CodeQL [49237480993](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237480993) passed. Full WCAG/axe, keyboard, focus, browser and deployed accessibility acceptance remains outstanding.

This checkpoint does not change module acceptance: 24 total, 12 In Progress, 12 Not Started, 0 Verified built. Live authenticated deployment remains blocked by the absent Vercel GitHub Login Connection and unconfigured production PostgreSQL/KMS/OIDC dependencies; provider-backed module integrations, Vercel sync execution and isolated demo fixture seed/reset also remain open.


## Mobile navigation accessibility update — 14 December 2026

PR #235 merged at `32e33475e78f9d6094766027c639ccedfd9e7287`. The phone navigation now uses a labelled modal dialog wrapper, focus entry/restoration, a Tab/Shift+Tab focus trap, Escape dismissal, and inert background content while open. Regression tests cover the keyboard flow. PR Vite CI [49242177521](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242177521) and CodeQL [49242177553](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242177553) passed; post-merge main Vite CI [49242397813](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242397813) passed. Post-merge main CodeQL [49242397758](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242397758) was still running at this checkpoint.

Full device/browser and WCAG acceptance remains outstanding. This change does not alter the module acceptance baseline (24 total, 12 In Progress, 12 Not Started, 0 Verified built) or the live deployment gates.


## Deployment environment indicator update — 14 December 2026

PR #237 (`4167654e0c3fce2b9faa3cc38bf2d98ee6d217e0`) replaces the hard-coded DEVELOPMENT badge with a validated environment label. PR #238 (`1fa8a1402d759503594a4ed1b25f46bc8436894a`) maps Vercel's built-in `VERCEL_ENV` into the public Vite environment value at build time, retaining `VITE_APP_ENV` as a fallback outside Vercel. Both PRs passed Vite CI and CodeQL. Post-merge main checks for PR #238 are still running at this checkpoint.

The label is public display metadata, not an authentication or deployment-health assertion. Vercel still has no linked ODEI project or deployment, and live authenticated provider acceptance remains outstanding.


## Continuation checkpoint — main ab103300c7e1900574b21e57981ea8abc246ea27

- Current main was re-inspected against the repository at this commit. The Vite CI, PostgreSQL control-plane migration tests, and CodeQL workflows for this exact push commit all completed successfully.
- The connected Vercel team `helloinnovators5-9220` still reports zero Git origin connections and zero linked projects. A fresh project search returned zero ODEI projects, and the deployment list returned zero deployment records. This is an account/deployment blocker, not a CI failure.
- The Vercel function entrypoint `api/[...path].mjs` still composes `createServerRuntime()` without injecting `createAdminOidcRuntimeLogin`. The OIDC factory requires approved server-side KMS encrypt/decrypt and confidential-client secret-provider capabilities, plus exact issuer/client/endpoint/origin/MFA configuration. These must not be guessed or moved into public Vite variables. Readiness must remain fail-closed until the trusted composition is configured.
- The last authoritative module acceptance register remains **24 total; 12 In Progress; 12 Not Started; 0 Verified built**. No module status is promoted by this checkpoint. Deterministic calculations, UI coverage and CI success are not substitutes for provider-backed and deployed acceptance evidence.
- MAC Vercel sync execution/secret resolver, synthetic demo fixture seed/reset, real OIDC/browser and tenant-isolation acceptance, provider-backed acceptance for each applicable module, and deployment smoke/security/accessibility/performance/rollback evidence remain open. Live trading remains disabled pending its separate qualification and authorization gates.
- No open pull requests were returned by the repository's current open-PR search at this checkpoint.

**Next execution:** reconnect GitHub in Vercel Account Settings → Login Connections and authorize `helloinnovators5/ODEIQuant-`; then re-check the team context, create/link the Vercel project, deploy a preview, inject the approved server-only production dependencies, and run the real-browser and provider acceptance gates. Do not claim a live deployment before those steps are evidenced.


## Repository continuation checkpoint — 20 December 2026

- Main baseline after browser acceptance expansion: `719f3e6784461a82f5a36541f6eaa13ead31a1fd` (PR #245).
- PR #243 corrected the production readiness predicate for a composed browser OIDC/session lifecycle; PR #244 added real Chromium shell/responsive tests; PR #245 added browser coverage for all 24 module detail routes and keyboard navigation of the overview tabs. All PR-level Vite CI, Chromium browser, and CodeQL checks passed.
- The latest authoritative module acceptance counts remain **24 total; 12 In Progress; 12 Not Started; 0 Verified built**. Browser route rendering, deterministic workbench tests and successful CI are not six-category module acceptance evidence.
- Production OIDC/KMS/client-secret composition, Vercel account GitHub connection and linked project, tenant/workspace isolation against real identities, MAC Vercel sync worker/secret resolver, synthetic demo fixture seed/reset, connected provider acceptance, and production smoke/security/accessibility/performance/rollback remain outstanding. No live deployment is claimed. Live broker execution remains disabled until its separate qualification and release gates pass.
- PR-level check evidence: PR #244 Browser E2E [50599547554](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547554), Vite CI [50599547493](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547493), CodeQL [50599547459](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547459); PR #245 Browser E2E [50599716366](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716366), Vite CI [50599716324](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716324), CodeQL [50599716322](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716322).
- PR #245 post-merge main workflows are pending at the time this checkpoint is drafted and must be reconciled after completion.


## Verified repository checkpoint — 20 December 2026

- Main commit: `cbc7602640bfe3d143b0330d05583b2507e3d1bc` (PR #247).
- Post-merge GitHub Actions checks on this exact main commit: production-build Chromium browser acceptance (`chromium`), repository validation (`validate`) and TypeScript/JavaScript CodeQL analysis all completed successfully.
- The Chromium suite now starts the Vite production build and serves it with `vite preview` at `http://127.0.0.1:4173`; it does not use the Vite development server for acceptance.
- The browser suite covers desktop navigation, sidebar interaction, a 390px viewport, all OQ-01–OQ-24 module deep links, module identity/headings, return navigation, and keyboard navigation across Overview tabs.
- This is frontend/build acceptance evidence only. It does not prove a live OIDC issuer, production KMS/client-secret integration, deployed tenant isolation, Vercel environment mutation, fixture seeding/reset, durable MongoDB workflows, or live broker execution.
- Module acceptance remains **24 total / 12 In progress / 12 Not started / 0 Verified built** until each module has its complete six-category acceptance evidence. Do not infer module completion from browser coverage.



## Post-merge verification — PR #248 (20 December 2026)

- PR #248 merged at `ea0fb53f4aa29869a888fdec66220153fe86dded`.
- PR-level Vite CI, production-build Chromium E2E and CodeQL all passed before merge.
- Post-merge main Vite CI run `50600871320`: success.
- Post-merge main production-build Chromium E2E run `50600871325`: success.
- Post-merge main CodeQL run `50600871324`: success.
- PR #248 reconciled documentation only; it did not change application code, module acceptance status, deployment readiness or provider integrations.
- Current module evidence count remains **24 total / 12 In Progress / 12 Not Started / 0 Verified built**.


## OQ-03 authorization hardening — PR #253 (20 December 2026)

- PR #253 merged to `main` at `953b6dd655ca74d6f210effa9e566df2769c14dd`.
- Workspace transition planning now fails closed for unknown membership roles. Role assignment rejects unsupported actor/target roles and malformed target-user identifiers (blank, overlong or control-character-containing values). Account-policy validation rejects unknown fields.
- Regression tests cover the unknown-role, malformed-identity and unsupported-policy cases.
- PR-level Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests passed on head `881da8722421f4a32831e82955f8c0ac49fa7014`.
- Post-merge main checks for Vite CI, Browser E2E, CodeQL and PostgreSQL migration tests were still in progress at the time of this checkpoint. No post-merge pass is claimed until those exact-commit runs finish.


## Primary-destination browser acceptance — PR #254 (20 December 2026)

- PR #254 merged to `main` at `ae70d66e66d7ba8be7fcf2ac28a768f3a0e3f8bc`.
- Expanded the production-build Chromium suite to exercise all five primary destinations, browser back/forward history, runtime page-error detection, and horizontal-overflow checks at 320, 360, 390, 680 and 768 CSS pixels.
- Corrected the Playwright locator to match the Module registry button's accessible name, which includes its module-count badge. The corrected PR-head Browser E2E run `50604084506`, Vite CI run `50604084517`, and CodeQL run `50604084510` all passed on head `7f840fae35cd951ad401ae28d19111cb9b2d90e5`.
- Post-merge main Vite CI `50604196882`, Browser E2E `50604196947`, and CodeQL `50604196933` were queued at this documentation checkpoint; do not claim those exact-main checks passed until verified.
- This is unauthenticated production-build frontend acceptance only. It does not verify deployed OIDC/session behavior, tenant isolation, MAC execution, Vercel sync, demo fixture seed/reset, provider acceptance, or live trading.
- The 24-module acceptance baseline remains 24 total / 12 In Progress / 12 Not Started / 0 Verified built. Live authenticated deployment remains blocked by the missing Vercel GitHub Login Connection and approved production-only OIDC/KMS/database dependencies.


## Reconciled main validation — 20 December 2026

- Current main documentation checkpoint: `a25cc003208287ea2df65012d3fa781d74dd12c9` (`docs: record PR 254 browser acceptance`).
- The exact main commit's Vite CI run `50604221960`, production-build Chromium Browser E2E run `50604221998`, and CodeQL run `50604221950` all completed successfully.
- PR #253 post-merge Vite CI run `50603408073` and PostgreSQL control-plane migration run `50603408040` passed. Its intermediate post-merge Browser E2E and CodeQL runs were cancelled when subsequent main commits superseded that revision; PR-head checks had passed, and the newer exact-main checks above passed.
- PR #254's corrected PR-head Vite CI `50604084517`, Chromium Browser E2E `50604084506`, and CodeQL `50604084510` all passed before merge. The later main commit above also passed all three workflows.
- These checks verify repository validation, production-build frontend behavior and static analysis. They do not establish a live Vercel deployment, configured production OIDC/KMS/database, tenant isolation in a deployed environment, automatic Vercel environment execution, demo fixture seed/reset, or provider-backed module acceptance.
- The authoritative module baseline remains **24 total / 12 In Progress / 12 Not Started / 0 Verified built**. No module is promoted by these frontend checks.
- Current external blocker is unchanged: the Vercel team still has no GitHub Login Connection, linked ODEI Quant project or deployment. The connected Vercel account must be linked before deployment verification can proceed.



## Emergency-stop recovery validation — PR #256 (20 December 2026)

- PR #256 merged to `main` at `f552cca9d37bd93a4bf00a0a1cd414b629ba901c`.
- The OQ-18 in-memory emergency-stop latch now validates restart drawdown and daily-loss fractions against finite 0–1 bounds, matching the observation-time validation. Negative and over-range recovery measurements are rejected and cannot clear the latch.
- Regression tests prove invalid recovery inputs throw while the latch remains engaged.
- PR-head Vite validation, production-build Chromium browser acceptance, CodeQL and PostgreSQL migration checks all passed on head `14d5aa2e6418e017c99840f1a0298fd55e5a833d`.
- Post-merge main checks were queued at the time of this checkpoint. This is a targeted fail-closed hardening change only: the latch remains in-memory and is not a durable production kill switch. Module acceptance remains **24 total / 12 In Progress / 12 Not Started / 0 Verified built**.


## Verified continuation checkpoint — 21 December 2026

- PR #262 merged to `main` at `f5bd3196465fedc91d3a94edb62c93634544afa5`. It adds the MongoDB-backed OQ-22 webhook replay guard with unique provider/event identity, TTL expiry, expired-identity reclamation, duplicate handling, fail-closed storage behavior, tests and integration documentation.
- PR-head checks passed on `068a738df0513f40917970e9e629203e6e67fc37`: Vite CI run 50723662151, Browser E2E run 50723662250, PostgreSQL migration run 50723662172 and CodeQL run 50723662119.
- Post-merge checks on the merge commit were still running: Vite CI 50723920744, Browser E2E 50723920746, CodeQL 50723920760 and PostgreSQL migration tests 50723920844.
- OQ-22 remains **Partially operational**: the durable adapter is merged but is not yet wired to the webhook receiver; production MongoDB driver/service provisioning and runtime injection remain absent.
- Current authoritative catalog: **24 active / 24 In Progress / 0 Not Started / 0 Verified built**. Earlier 12 In Progress / 12 Not Started counts in dated checkpoints are historical snapshots. Activation of every workstream is not completion or acceptance.
- Production blockers remain: Vercel GitHub Login Connection and project/deployment; approved production PostgreSQL/KMS/OIDC configuration; MAC secret resolution and Vercel sync worker; demo-data fixture lifecycle; provider-backed market data/AI/broker integrations; durable OMS and risk state; real tenant-isolation and deployed acceptance. Live broker execution remains disabled.


## OQ-22 durable replay runtime follow-through — 21 December 2026

- PR #262 merged the MongoDB-backed replay guard with unique provider/event identity, TTL expiry, expired-identity reclamation, duplicate rejection and fail-closed storage behavior. PR-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed. On the merge commit, Vite CI, Browser E2E and PostgreSQL migration tests passed; CodeQL was still running at last inspection.
- PR #264 is open and adds startup creation/index preparation for the `webhook_replay` collection, exposes the durable replay guard through MongoDB runtime and server runtime composition, and tests that wiring.
- PR #264 does not add a provider HTTP receiver. Production MongoDB remains optional and requires an injected driver, URI and database name. The runtime executable does not provision those dependencies. Receiver dispatch must verify signatures, await durable replay consumption and fail closed before side effects.
- No module is Verified built. Current catalog: 24 active / 24 In Progress / 0 Not Started / 0 Verified built.


## Latest verified repository continuation — OQ-22 runtime composition

- PR #264, **feat: compose durable webhook replay store into MongoDB runtime**, merged to `main` at `bb0e7c1ea5ca1398d5822aec89be1cf1a262f1e0`.
- MongoDB runtime now initializes the `webhook_replay` collection and its unique provider/event and TTL indexes, exposes the durable replay guard, and makes it available through server runtime composition.
- The corrected PR head was `6dc8f6a24a36e0af0029a790c1bbb052024bcce4`. Vite CI, production-build Browser E2E, CodeQL and PostgreSQL migration checks all passed on that PR head before merge.
- Exact post-merge main checks on `bb0e7c1ea5ca1398d5822aec89be1cf1a262f1e0` were queued at this checkpoint: Vite CI run 50724547113, Browser E2E run 50724547033, CodeQL run 50724547046 and PostgreSQL migration run 50724547076. Do not report post-merge checks as passed until each exact-commit run completes successfully.
- OQ-22 remains **partially operational**: the replay guard is now runtime-composed when MongoDB is configured, but the official MongoDB driver/service is not provisioned by the production entrypoint and no provider-facing signed webhook receiver is connected. Signature verification, provider event normalization, durable inbox/dispatch, retry/reconciliation and real MongoDB concurrency acceptance remain open.
- The authoritative catalog remains **24 active workstreams / 24 In Progress / 0 Not Started / 0 Verified built**. Workstream activation is not module completion. No module currently has all required acceptance evidence.
- Live authenticated deployment remains blocked by the Vercel GitHub Login Connection/project, approved production database/KMS/OIDC dependencies and deployed browser acceptance. MAC Vercel secret synchronization, demo-data fixture seed/reset, provider-backed market data/AI/broker integrations, durable OMS/risk state and live execution qualification remain outstanding. Live broker execution remains disabled.


## Parallel continuation — OQ-12 and OQ-15 (21 December 2026)

- **OQ-15 PR #270** adds tenant/workspace-scoped MongoDB simulation-order aggregates, unique order identity, optimistic version checks, transition-event idempotency and runtime composition. CI exposed a test-fixture mismatch in the cross-workspace write assertion; the fixture has been corrected and checks are rerunning. The adapter remains simulation-only and is not yet composed into paper execution.
- **OQ-12 PR #271** strengthens cross-venue arbitrage screening: rejects duplicate venue legs, inconsistent instrument or quote-currency metadata, zero liquidity and excessive fee inputs. Regression tests added. Initial formatter failure corrected; updated-head checks are pending/running.
- Neither PR is merged or counted as accepted completion. Both remain simulation/domain foundations, not live execution authorization.

- **OQ-09 PR #272** now adds a defensive deep copy and freeze of research market snapshots, canonical UTC timestamps, bounded source/snapshot complexity and rejection of cycles, accessors, sparse arrays and non-JSON values. Regression tests cover nested mutation attempts and malformed snapshots. Provider/model IDs remain subject to live provider catalogue and entitlement verification. PR checks are pending/running; this work is not merged.


### Verified OQ-15 simulation order aggregate — PR #270

Merged at `62a71666d00d7faa97f239a01cf5d6217306008e`. The MongoDB simulation order aggregate has unique tenant/workspace/order identity, optimistic version transitions, idempotent transition-event recording and runtime exposure. Its tests and all four required CI workflows passed. It is not yet composed into paper execution and does not complete broker order/fill persistence, account-wide reservations or reconciliation.


### Verified OQ-12 cross-venue market integrity — PR #271

Merged at `9341be38f07ab588a79f9b0576116c49b26408d7`. The arbitrage detector rejects duplicate venues, inconsistent instrument/currency metadata, zero liquidity and excessive venue fees. Regression tests and all four required CI workflows passed. This is simulation-only screening, not broker execution or proof of executable arbitrage.

### OQ-09 immutable research snapshot — PR #272

Open. The current branch adds deep defensive cloning/freezing, canonical UTC timestamp validation, source-count and snapshot complexity bounds, and rejects cycles, repeated references, accessors, sparse arrays and non-JSON data. The first Vite CI failure was a formatting issue and has been corrected on the branch. The corrected head's CI has not yet been observed; do not treat this PR as merged or passed.


## Continuation checkpoint — 21 December 2026 (verified repository state)

- **OQ-09 PR #272 merged:** `d3ff394a598102a1b2605d2b7fc911b9934941e8`. All four required checks passed (Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests). Research snapshots are now defensively copied/frozen, timestamped with canonical UTC timestamps, complexity bounded and validated against cycles, accessors, sparse arrays and non-JSON values.
- **OQ-15 PR #273 open:** [connect durable simulated orders to paper execution](https://github.com/helloinnovators5/ODEIQuant-/pull/273). The proposed runtime entry point composes MongoDB execution idempotency, emergency-stop and simulated-order stores; persists order lifecycle transitions with optimistic versions and deterministic transition IDs; and returns the durable order on replay without applying a second fill. All four PR checks were still running at this checkpoint. Not merged or accepted yet.
- OQ-15 remains simulation-only. Atomic persistence of order, portfolio, cash/inventory reservation and fill is not yet implemented; external broker reconciliation remains outstanding.
- Current module catalog remains 24 In Progress / 0 Verified Built. This is an activation register, not a claim that every module is implemented.
- Production MongoDB provisioning, authenticated Vercel deployment, MAC-to-Vercel environment sync, production OIDC/MFA/KMS, independent account-wide risk aggregation and broker certification remain blockers.


## Authoritative continuation — 21 December 2026 (main `e9c75c2beec8de09bd3a24a1314459c179327496`)

- **OQ-09 PR #272 merged:** `d3ff394a598102a1b2605d2b7fc911b9934941e8`; Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed. Model research snapshots are defensively cloned/frozen, canonical-UTC timestamped and complexity-bounded.
- **OQ-15 PR #273 merged:** `e9c75c2beec8de09bd3a24a1314459c179327496`; Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed. The runtime now composes MongoDB execution-idempotency, emergency-stop and simulated-order stores into a paper-execution entry point; order creation and lifecycle transitions are persisted, version-checked and idempotent. Replays return the durable order without applying another paper fill.
- OQ-15 is still a simulation workflow, not a complete live OMS. Portfolio/fill/cash reservations are not transactionally committed with the order aggregate; account-wide atomic reservations and external broker reconciliation remain open.
- **OQ-22 next parallel task:** a bounded HTTP webhook ingress route is being added to compose injected provider signature verifiers and dispatchers with the durable MongoDB replay guard. No provider-specific signature implementation or production webhook provider has been certified.
- Module catalog remains 24 active / 24 In Progress / 0 Verified Built. This activation count is not completion evidence.
- Production MongoDB driver/service provisioning, live authenticated Vercel deployment, MAC-to-Vercel secret sync, production OIDC/MFA/KMS, provider-backed market data, independent account-wide risk aggregation and broker certification remain blockers.


## OQ-22 webhook HTTP ingress — parallel implementation (21 December 2026)

PR #274 is open: [bounded provider webhook HTTP ingress](https://github.com/helloinnovators5/ODEIQuant-/pull/274). It adds a POST-only `/v1/webhooks/:providerId` route, exact raw-body pass-through for injected provider verifiers, a 1 MiB request limit, sanitized handler failures, provider allowlisting, and runtime composition with MongoDB durable replay protection. Runtime rejects webhook provider configuration when durable MongoDB replay storage is absent. The PR also preserves the merged OQ-15 runtime paper-execution composition. Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks were queued at the time of this update; PR #274 is not merged.

Provider-specific signature implementations, real provider configuration, durable inbox/outbox, retry processing and reconciliation after dispatch failure remain outstanding. The replay guard consumes an event identity before dispatch, so a dispatch failure requires an explicit recovery/reconciliation workflow rather than blind replay.


> **OQ-22 PR #274 CI correction — 21 December 2026:** An initial Vite CI run found formatting-only issues in the new webhook route and tests; those were corrected. On corrected head `ea58536ea7caf055187a1fc5dcd088bb2b921be3`, Vite CI, Browser E2E and PostgreSQL migration tests passed; CodeQL remained in progress at the latest check. Do not merge until CodeQL also completes successfully.


## Verified OQ-22 webhook ingress merge — 21 December 2026

PR #274 merged to main at `164e598e9702684a0dddbf0012b852a8dc56a025`. Its corrected PR head `ea58536ea7caf055187a1fc5dcd088bb2b921be3` passed all four required checks: Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests. The merged change adds the POST-only bounded raw-body webhook HTTP ingress, provider-keyed verifier/dispatcher injection and MongoDB durable replay-guard composition. The immediate post-merge main checks were queued at the latest observation and still require verification.

The OQ-22 webhook path is **partially operational as a generic server ingress foundation**, not a production provider integration. Provider-specific signature algorithms/configuration, durable inbox/outbox, retries and reconciliation after dispatch failure remain outstanding. MongoDB driver/service provisioning remains a deployment dependency. Do not claim any provider is certified or connected.


## OQ-19 durable ledger continuation — 21 December 2026

PR #275 is open: [append-only tenant/workspace-scoped MongoDB ledger store](https://github.com/helloinnovators5/ODEIQuant-/pull/275). It adds balanced-entry validation before persistence, unique scoped journal identity, chronological listing, idempotent retry/conflict detection, exact-original reversal validation, bounded reads and a create/get/list-only API. The ledger collection is composed into MongoDB and server runtime. Adapter/runtime tests cover indexes, isolation, reversals and persistence errors. CI was queued at this checkpoint; the PR is not merged. This does not yet automatically post OMS fills, coordinate journal/portfolio/treasury transactions, run financial reconciliation or enforce database-level immutability through production roles.


## 25 December 2026 — post-merge ecosystem checkpoint

Repository baseline: main `f454c8a928dafb0889ece40bc8e841ed3e8563cd` (OQ-15 recovery fix merged).

### Verified delivery in this continuation

- PR #305 merged after all four required checks passed: Vite CI, PostgreSQL control-plane migration tests, CodeQL and Browser E2E. It hardens OQ-15 durable idempotency replay: missing durable orders, non-terminal orders and filled orders awaiting portfolio reconciliation return `recovery_required`; replay cannot silently claim success or create duplicate orders/fills.
- This is an OQ-15 safety improvement, not full OMS acceptance. Account-wide reservations, lifecycle reconciliation, broker-side order/fill reconciliation and durable portfolio projection remain open.

### Cross-ecosystem blockers confirmed from source

- **MongoDB:** adapters and runtime abstraction exist, but `package.json` does not declare the official `mongodb` driver and `server/index.mjs` does not inject `MongoClientClass`. With `MONGODB_URI` configured, the current entrypoint fails closed. Add the driver using the package manager, wire shutdown/readiness, then test against a supported replica-set deployment before claiming production readiness.
- **MAC / Vercel:** PostgreSQL durable execution state, a Vercel API client and an injectable worker boundary exist. Worker lifecycle composition, approved KMS/Vault secret resolution, server-only credentials, actual ODEI project binding, scheduling/recovery and drift/deployment-health reconciliation remain incomplete. Automatic Vercel environment synchronization is not yet operational.
- **Authenticated production lifecycle:** OIDC/session foundations exist, but a real issuer/client configuration, trusted origins, production secret provisioning, live deployment smoke tests and end-to-end browser-session verification remain to be demonstrated.
- **Execution and risk:** OQ-15 replay recovery is improved; account-wide reservations, independent account metrics, persistent portfolio reconciliation, broker reconciliation and independently enforced live kill/cancel controls remain open. No live-money readiness claim is made.
- **Provider connectivity:** licensed market-data, AI model providers and certified broker/venue connections require actual credentials, entitlement and integration tests; provider-neutral interfaces are not evidence of live connectivity.

### Acceptance ledger

The module catalogue currently reports 24 active workstreams, 24 In Progress, 0 Not started and 0 Verified built. In Progress denotes active engineering foundations, not end-to-end operational completion. Module acceptance still requires traceable evidence across implementation, tests, integration, security, deployment and operational monitoring.

### Parallel engineering critical path

1. Provision the official MongoDB driver and compose it in the server entrypoint; add replica-set integration coverage.
2. Complete MAC Vercel worker composition with a real secret-provider abstraction, scoped project binding, safe scheduling, retries and reconciliation; keep production mutation gated.
3. Finish OQ-15/OQ-18 account-scoped reservations, risk checkpoints, durable portfolio projection and broker reconciliation.
4. Validate the authenticated Vite + API production lifecycle with configured OIDC, trusted origins, session bootstrap, CSRF protections and deployment smoke tests.
5. Continue provider/data/AI adapters, compliance controls, ledger/settlement outbox and PQC migration work in parallel, each with explicit acceptance evidence.

No credentials, production environment mutations or live trading were enabled by this documentation update.


## 26 December 2026 — autonomous continuation checkpoint

**Repository evidence reviewed:** module catalogue, package manifest, production server entrypoint, global research register, requirements traceability, PQC/Solana programme and VT Markets execution programme. This is a continuation note on the research branch; it does not promote any module's acceptance state.

### Current implementation classification

- **Module catalogue:** 24 active workstreams; 24 In Progress; 0 Not started; 0 Verified built. The catalog's In Progress state means work has started, not that each module is fully implemented. The acceptance standard still requires implementation, automated tests, security review where applicable, integration evidence and runtime/operational proof.
- **Implemented foundations:** Vite/React/TypeScript frontend; Node.js API foundation; PostgreSQL control-plane persistence and migration tests; OIDC/session building blocks; MAC approval and environment governance; deterministic technical-analysis and strategy evaluators; backtest metrics and validation; paper-order lifecycle foundations; risk gates and emergency-stop persistence; portfolio and append-only ledger primitives; settlement evidence checks; webhook ingress/replay controls; marketplace entitlement and institutional mandate validation; PQC and Solana research documentation.
- **Partially operational / not yet end-to-end:** OQ-09 advisory research council and experiment-ledger adapters; OQ-11/OQ-14/OQ-15 paper workflow; OQ-18 risk/emergency stop; OQ-19/OQ-20 ledger and settlement; MAC Vercel sync worker boundary; MongoDB runtime/adapters; OIDC production identity composition. Each still lacks one or more provider, persistence, deployment, reconciliation or independent acceptance links.
- **Not integrated / blocked by external prerequisites:** production MongoDB driver and entrypoint composition; real licensed market-data feeds; actual AI model-provider calls; broker certification/credentials/API entitlements; live authenticated production deployment; KMS/Vault-backed MAC secret resolution and scheduled Vercel worker; production settlement/payment provider reconciliation; five-year point-in-time dataset and 30-day healthy paper evidence; Solana PQC protocol/wallet readiness.

### Directly re-verified blockers

1. package.json still does not declare the official mongodb Node driver.
2. server/index.mjs still calls createServerRuntime() without injecting a MongoDB driver class. The existing runtime/adapters are not a provisioned production MongoDB service.
3. MAC has a durable request store, server-side Vercel API client and injectable worker boundary, but worker composition, KMS/Vault resolver, server-only credentials, ODEI project binding, scheduler, retries and drift reconciliation are not all evidenced as operational. The previous Vercel account check found zero ODEI Quant projects.
4. PR #310 research refresh is open. On latest head c6f8a20ade270f0e9cc397552fe25753bdb46528, Vite CI and Browser E2E are in progress and CodeQL is queued (runs 51742118880, 51742118887 and 51742119012). Do not merge until all required checks complete successfully on this exact head.
5. OQ-15 replay recovery was merged in PR #305, but account-wide reservations, durable portfolio projection and broker reconciliation remain outstanding. OQ-18 must be independently enforced using authoritative account state, not only caller-supplied snapshots.

### Parallel remediation register

- #307 MongoDB driver/runtime composition: https://github.com/helloinnovators5/ODEIQuant-/issues/307
- #308 MAC durable Vercel worker lifecycle: https://github.com/helloinnovators5/ODEIQuant-/issues/308
- #309 OQ-15/OQ-18 account reservations and reconciliation: https://github.com/helloinnovators5/ODEIQuant-/issues/309
- #311 authenticated production frontend lifecycle: https://github.com/helloinnovators5/ODEIQuant-/issues/311
- #312 licensed market-data and AI provider ingestion: https://github.com/helloinnovators5/ODEIQuant-/issues/312
- #313 cryptographic inventory and Solana PQC readiness: https://github.com/helloinnovators5/ODEIQuant-/issues/313
- #314 ledger, settlement and treasury reconciliation: https://github.com/helloinnovators5/ODEIQuant-/issues/314

### Acceptance guardrails

- Keep the 24-module catalog as the only source of module totals; never infer completion from issue count, commits or code volume.
- Report fully operational, partially operational, not integrated, blocked and not implemented separately.
- No live-money order transmission, production secret mutation, custody/payment operation or regulated service activation without the required legal, security, provider, account and operational release gates.
- No profitability, production readiness, regulatory compliance or PQC protection claim without independently reviewable evidence.

## 26 December 2026 — post-merge verification and execution findings

- Global research refresh PR #310 was merged into main as `e04f7c1d25422ddb27eeb34fd6ad90b5e7f7ba73`.
- On PR #310 head `cc8c36e7e3ff78cd8f7b58c344a0d3a9f42a5ce7`, Vite CI, Browser E2E and CodeQL all completed successfully (runs 51742170010, 51742169975 and 51742169972). These are PR-head checks; do not interpret them as a deployed production verification.
- A direct code review of `server/adapters/mongodb-execution-idempotency.mjs` found the current unique idempotency scope is tenant + workspace + idempotency key, without account ID. `server/modules/execution-workflow.mjs` derives exposure from caller-provided risk-policy data. Issue #309 has been updated with this concrete gap and the required account-scoped, concurrency-safe reservation design.
- `package.json` and `package-lock.json` still do not declare the official `mongodb` driver, and `server/index.mjs` still does not inject a driver into `createServerRuntime`. Issue #307 remains open. Do not edit the manifest without regenerating and testing the lockfile with the package manager.
- PR #310's earlier pending-check note is historical; the checks later passed and the PR was merged. The main branch now includes the updated global research and implementation status documents.

### Next code-first execution sequence

1. Provision MongoDB driver and lockfile using the package manager, then wire conditional driver composition and replica-set integration tests.
2. Implement account-scoped idempotency and atomic exposure reservations with concurrency tests before broadening the execution workflow.
3. Complete MAC's secret-provider and durable worker composition with project/environment allowlists and reconciliation.
4. Integrate authenticated frontend/API lifecycle, licensed data/model providers, and financial outbox/reconciliation in parallel where dependencies allow.

Status classifications remain evidence-based: module count and workstream progress do not equal completed or production-ready modules.

## 24 December 2026 — current-main verification and active remediation

- Current `main`: `d5cb4b2643173cfcfebde17b849cea63a6f95017` (PR #315 merge).
- Catalog: 24 active workstreams; 24 In Progress; 0 Not started; 0 Verified built. No module should be marked complete from domain functions or unit tests alone.
- PR #310 global research refresh and PR #315 post-merge evidence update are merged. Earlier OQ-15 replay recovery fix PR #305 remains merged.
- Direct source audit found that MongoDB idempotency used tenant/workspace/key scope only. PR #316 proposes requiring accountId, adding an account-scoped unique index, updating paper workflow/test fixtures and moving new reservations into `execution_idempotency_v2`. Legacy account-less records are retained; no automatic account assignment is performed. At this checkpoint PR #316 is open and Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks are in progress. Do not count the proposed change as merged or verified until all checks pass.
- MongoDB production remains blocked: the official `mongodb` driver is absent from package manifests/lockfile and `server/index.mjs` does not inject a driver. Use the package manager to create lockfile changes; never hand-edit lockfile metadata.
- MAC Vercel synchronization remains an injectable boundary pending worker composition, secret resolver, real server-only credentials, project allowlist and scheduler. The connected Vercel team previously returned no ODEI Quant project.
- Account-wide risk/exposure reservations, authoritative account snapshots, atomic portfolio projection and broker reconciliation remain outstanding even after the proposed idempotency-scope fix.
- Production OIDC, live authenticated deployment, licensed market-data/AI providers, broker certification, complete ledger/treasury reconciliation and Solana transaction-v2 production support remain unverified.
- Current research additions: ESMA Article 17 controls; NIST FIPS 203/204/205 and IR 8547 migration; Solana transaction-v2 ML-DSA-44 roadmap; MongoDB transactions/change streams; point-in-time quant validation; Uganda activity-specific regulatory and data-protection review. See [WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_REFRESH_2026-12-24.md](./WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_REFRESH_2026-12-24.md).


## Current verified continuation — 25 December 2026

This section supersedes earlier pending-state notes above where the same PRs or checks are discussed. It records the latest connected GitHub evidence available during this update.

### Newly merged repository work

- **PR #316 — account-scoped OQ-15 idempotency:** merged as `ab0b671e2d58f224cb5a786585cbab9761ef0be8`. The exact PR head `bcf383f64cd0f90ea3c23b84e42d41d505770e62` passed Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL. New idempotency reservations require accountId and use tenant/workspace/account/idempotency-key uniqueness in `execution_idempotency_v2`. Legacy account-less records remain in the legacy collection. This does not implement atomic account-wide exposure/cash/position reservations or fill-to-portfolio reconciliation.
- **PR #319 — whole-ecosystem research refresh:** merged as `e92d27cefcb311a37aabae6fd6ea28a612e97a29`. Vite CI, Browser E2E and CodeQL passed on its exact PR head. It updates ESMA Article 17 controls, FIX interoperability, NIST IR 8547, Solana transaction-v2, MongoDB transaction design, quantitative validation and parallel workstream priorities.
- **PR #305 — OQ-15 replay recovery:** previously merged; its recovery_required behavior prevents a durable idempotency replay from claiming success if the durable order is missing or still requires lifecycle/portfolio reconciliation.

### Post-merge main checks

For merge commit `e92d27cefcb311a37aabae6fd6ea28a612e97a29`, the latest observed push checks are: Vite CI passed; Browser E2E and CodeQL were still in progress at the time of this snapshot. These main-branch checks must be rechecked before treating the merge as fully validated on main.

### OQ-15/OQ-18 — current partial state

- Account-scoped idempotency is merged and tested.
- Durable simulated order state and interrupted-replay recovery foundations exist.
- Remaining: atomic account-wide reservations for cash, exposure and open positions; authoritative server-side account state; immutable intent binding across order identity; independent risk checkpoints at every transition; durable fill-to-position projection; broker/exchange acknowledgement and partial-fill reconciliation; crash/restart convergence tests.
- Paper workflow remains simulation-only. No live broker transmission is enabled by this work.

### Verified production integration gaps

- **MongoDB:** adapters and runtime composition exist, but `package.json`/lockfile do not provision the official `mongodb` driver and `server/index.mjs` does not inject a driver class. A configured MongoDB URI therefore fails closed at the current production entrypoint. Install through the package manager and generate the lockfile; do not hand-edit lock metadata. Add replica-set integration tests and compose stores into their owning workflows.
- **MAC/Vercel:** a server-side Vercel API client, durable store and injectable worker foundations exist. Worker lifecycle, approved AEAD KMS/Vault secret resolver, runtime credentials, ODEI project binding, scheduler, retry/reconciliation and health monitoring remain outstanding. No automatic Vercel environment sync is operational until these are composed and tested.
- **Authenticated production frontend:** Vite SPA/API routing and OIDC/session foundations exist. The connected Vercel team previously reported no linked ODEI Quant project or deployment; GitHub-to-Vercel connection, PostgreSQL, production KMS/secret providers and complete OIDC login factory remain deployment blockers.
- **External integrations:** licensed market data, AI model providers, broker connectivity/certification, payment/settlement rails and external account reconciliation remain unverified.

### Parallel remediation queue

1. OQ-15/OQ-18 transactional account reservation and portfolio reconciliation (issue #309).
2. MongoDB driver provisioning, server entrypoint injection and replica-set tests (issue #307).
3. MAC Vercel durable worker lifecycle, secret resolution and reconciliation (issue #308).
4. Authenticated production frontend lifecycle and Vercel project linkage (issue #311; related integration issue #163).
5. Market-data/AI provider ingestion and provenance (issue #312).
6. PQC cryptographic inventory and Solana v2 test-cluster compatibility (issue #313).
7. Ledger, settlement and treasury reconciliation (issue #314).
8. Main branch protection and required CI/security checks (issue #318).
9. VT Markets production adapter due diligence and implementation, with live-order transmission disabled until legal, broker, account, security, risk and operational gates are evidenced (issue #115).

### Module acceptance remains unchanged

The module catalog remains **24 active workstreams / 24 In Progress / 0 Not started / 0 Verified built**. This is workstream status, not completion. Each module must separately satisfy deployed implementation, unit tests, integration tests, security review, acceptance sign-off and runtime-health evidence before it can be called fully operational.


## Verified checkpoint — 25 December 2026, after PR #320

- Current main commit: `cd3126cdaeba06719787a2ccc8909a5f85b056be` (PR #320).
- **Post-merge main checks have now all completed successfully:** Vite CI, Browser E2E and CodeQL. This supersedes the earlier note above that these checks were still running.
- PR #316 is merged with account-scoped idempotency. PR #319 is merged with the ecosystem research refresh. PR #320 is merged with this implementation-status reconciliation.
- The only open pull request observed in the connected repository search is PR #298, a Dependabot development-tooling update (Biome 2.6.11, React types 19.3.4, jsdom 31.3.0, TypeScript 7.1.2 and Vite 8.4.4). Its branch has diverged from current main and is behind; do not merge until Dependabot rebases it and all exact-head checks pass.

### Additional OQ-15/OQ-18 code-review findings

- The MongoDB idempotency adapter now has a unique tenant/workspace/account/idempotency-key index and atomic upsert arbitration. This protects key reuse across accounts.
- The MongoDB simulated-order aggregate currently has a tenant/workspace/orderId unique key and immutable order terms, but it is not yet a transactionally coordinated account reservation or portfolio projection. It must not be mistaken for atomic cash, exposure or position control.
- The paper workflow checks caller-supplied risk inputs before reservation and again at the risk-approved transition. It still needs an authoritative account-state provider and a reservation service that serializes competing orders against the same account limits.
- The current MongoDB runtime prepares stores for idempotency, simulated orders, snapshots, emergency stops, ledger and settlements, but the production entrypoint still does not provision/inject the official driver. The MongoDB service therefore remains unverified in production.

### Current next actions

1. Rebase and validate PR #298; merge only if all required checks pass and the update is compatible with the current toolchain.
2. Implement account-level reservation as a distinct durable aggregate with transaction/session support, bounded idempotency, expiry/release rules, and concurrency tests; then integrate it into the simulation workflow and reconcile fills to portfolio projections.
3. Provision the official MongoDB Node.js driver using the package manager and regenerate the lockfile; wire it into the server-only entrypoint and add replica-set integration tests.
4. Compose MAC's durable Vercel sync worker and authenticated production frontend only after KMS/Vault, PostgreSQL, OIDC and Vercel project linkage are verified.

No live broker order transmission or funded-account action is enabled by these changes.


## Parallel execution update — 25 December 2026

- The latest main commit `a1aa2b230a631cd5095e3ceb9ea1d61b36ba8c65` has completed Vite CI, Browser E2E and CodeQL successfully.
- A new feature branch, `feat/oq15-oq18-account-entry-reservations`, adds a transaction-backed MongoDB account entry reservation adapter and unit tests. It atomically reserves account cash, exposure and open-position capacity with a versioned account-state update and reservation insert; includes idempotency, commit/release and expiry-worker primitives; and rechecks risk/capacity at commit.
- The adapter is composed into the MongoDB runtime and exposed from the server runtime, but **is not yet called by `executePaperWorkflow`**. No account-state reconciliation writer currently populates its authoritative account snapshot. It is therefore a code foundation, not operational OQ-15/OQ-18 completion.
- The adapter requires MongoDB multi-document transaction support (replica set or sharded cluster). It remains simulation/control-plane infrastructure and does not transmit broker orders.
- Required before acceptance: package-manager provisioning of the official MongoDB driver, replica-set integration tests, trusted account-state reconciliation, workflow integration, partial-fill/reversal handling, concurrency/crash-recovery tests, and runtime deployment evidence.
- This feature branch has not yet passed CI and must not be merged until exact-head Vite CI, Browser E2E, CodeQL and relevant tests pass.


### Reservation expiry hardening — 25 December 2026

- The feature branch now releases reserved cash, exposure and open-position capacity in the same MongoDB transaction when a commit attempt discovers that the reservation has expired. The reservation transitions to `expired`; a new unit assertion verifies the account counters and reservation state.
- This closes the previously identified stranded-capacity path for an expired commit. The change is on the feature branch and is not yet merged or production-verified.
- The in-memory test harness does not prove replica-set rollback, transaction retry semantics or multi-process serialization. Those remain mandatory integration tests before acceptance.


### Expiry-worker correctness follow-up — 25 December 2026

- Exact-head CI on the preceding reservation branch revision found one remaining Biome formatting failure in `server/adapters/mongodb-account-reservations.mjs`; the failure was formatter-only, while Browser E2E, CodeQL and PostgreSQL migration tests passed on that prior revision.
- The expiry scanner previously routed due reservations through the ordinary release transition, which freed capacity but recorded the lifecycle state as `released`. The latest branch revision now routes due reservations through an explicit `expired` transition and atomically decrements reserved cash, exposure and open-position capacity.
- Added a regression test for the expiry sweep and its account-capacity release. The adapter and test formatting findings from the exact CI log have also been corrected.
- The follow-up commit is `cdaed7001e86b95616efa084b11615b9d84dac6b`. No CI run is yet visible for this exact commit; do not merge or count it as verified until fresh exact-head checks pass.


### Runtime fixture correction — 25 December 2026

- The exact-head Vite run for `8111177b5e0c485319c3e3b4c783b02fe6647293` passed lint, formatting, blueprint-text verification and type-check, then failed one server runtime wiring test because its fake MongoDB client did not implement the transaction session API required by the newly composed reservation adapter.
- All 12 focused account-reservation tests passed on that run.
- Updated the runtime test fake to provide `startSession()`, `withTransaction()` and `endSession()`. Follow-up commit: `778b6afcdc674176264fe7e4572b84dd495db183`.
- Fresh exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL have been triggered for the follow-up commit and are queued/in progress. Acceptance remains pending.


## Authoritative checkpoint — 25 December 2026 (PR #322 merged)

This section supersedes earlier notes in this file that describe PR #322 as open, pending, cancelled or unmerged.

- PR #322, `feat(oq15/oq18): add transactional account entry reservations`, was squash-merged to `main`.
- Merge commit: `786e4fa43718c395917094402041a0743b76dbef`.
- The final pre-merge PR head was `68d50943f61ba2e20d36029d09583e9509001dfb`; exact-head Vite CI, PostgreSQL control-plane migration tests, Browser E2E and CodeQL all completed successfully.
- The implementation adds transaction-backed account-entry reservations scoped by tenant/workspace/account, optimistic account-version checks, cash/exposure/open-position capacity reservation, expiry transitions, capacity release and regression coverage.
- This is a merged simulation-side foundation, **not full OQ-15/OQ-18 acceptance**. It is not yet integrated into `executePaperWorkflow`; trusted authoritative account-state writing/reconciliation, replica-set transaction/rollback coverage, multi-process concurrency tests, sell/close allocation, partial fills, durable fill-to-position projection and broker reconciliation remain open.
- The PR's earlier cancelled workflow run was superseded by the successful exact-head runs above. Do not use the cancelled intermediate run as the current acceptance result.
- Module catalogue remains 24 In Progress / 0 Verified built until each module's full acceptance evidence is met.

### Parallel blockers still open

- **MongoDB production driver (#307):** `package.json` does not declare the official `mongodb` package; `server/index.mjs` does not inject `MongoClientClass`. Generate lock metadata with the package manager, not by hand.
- **MAC/Vercel (#308):** durable worker lifecycle, approved KMS/Vault resolver, allowlisted ODEI project binding, trigger/retry/reconciliation and verified deployment consumption remain outstanding. Vercel inventory previously returned no ODEI Quant project/deployment.
- **Authenticated frontend (#311 / #163):** live OIDC login, session lifecycle, tenant/role isolation, protected deployment and complete frontend-to-backend lifecycle remain unverified.
- **OQ-19/OQ-20 (#314):** append-only MongoDB ledger and durable settlement stores plus retry-safe settlement-to-ledger posting exist. The cross-store posting remains a retryable handoff, not a transactional outbox; worker retry, settlement/ledger reconciliation and replica-set recovery tests remain outstanding.
- **Provider ingestion (#312):** real licensed market-data and AI provider credentials, provider adapters, provenance/freshness operations and failure/recovery evidence remain outstanding.
- **PQC/Solana (#313):** cryptographic inventory and transaction-v2 compatibility testing remain outstanding.
- **Governance (#318):** required branch protection/status checks remain an open repository-level control.



## OQ-19/OQ-20 settlement-to-ledger recovery work — 25 December 2026

- Added a durable `ledgerPosting` marker to the MongoDB settlement aggregate. A settled record can now be marked with its deterministic SHA-256 journal entry ID, with idempotent replay and conflicting-entry detection.
- Added a bounded `listSettledUnposted` query scoped by tenant and workspace so a worker can discover settled records whose ledger marker is not yet present.
- Updated the settlement-to-ledger posting boundary to persist the marker after either a new ledger entry or an identical ledger replay. If the ledger write succeeds but marker persistence fails, the operation returns a retry-required error; the next reconciliation pass replays the deterministic ledger identity and then marks the settlement.
- Added `reconcileSettledLedgerPostings` and exposed it through the MongoDB-backed server runtime. Account mapping remains an explicit injected resolver; no debit/credit mapping is guessed.
- Added adapter, posting and runtime tests for pending-settlement discovery, marker idempotency, conflict handling, replay recovery and MongoDB-disabled fail-closed behavior.
- This is a durable polling/recovery pattern, not a multi-document atomic outbox transaction. A scheduled worker, replica-set/crash integration tests, provider-statement reconciliation, fills/fees/funding mappings and operational exception handling remain outstanding.
- Work is on branch `feat/oq19-oq20-settlement-ledger-reconciliation`; exact-head CI must pass before merge. It does not establish custody, payment-rail operation or regulatory authorization.



## Authoritative checkpoint — 25 December 2026 (PR #323 merged)

- PR #323, `feat(oq19/oq20): add durable settlement ledger reconciliation recovery`, was squash-merged.
- Merge commit: `e89bc54711443944cb7b9e3e9eb95a2be660a772`.
- Exact-head `3cca4e3e098985a140415a559768cca9c3f86b2b` passed Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL.
- MongoDB settlement records now support bounded tenant/workspace-scoped discovery of settled records without a ledger-posting marker, durable idempotent posting markers and conflicting-journal detection.
- The settlement-to-ledger recovery function retries deterministic journal identity and records the marker after either a new ledger write or an identical replay. It is exposed through the MongoDB-backed runtime; account mappings remain explicit.
- This is a durable polling/recovery pattern, **not an atomic transactional outbox**. A scheduled worker, replica-set crash/retry integration, provider-statement reconciliation, fill/fee/funding posting, exception queues and full financial reconciliation remain outstanding.
- This does not change the module acceptance count: 24 In Progress / 0 Verified Built.



## Post-merge audit refresh — 25 December 2026

**Verified main:** `e3048ccce18e7c038912c2586d8b39ce20a44cb3` (PR #324).  
**Push CI on this exact main commit:** Vite CI, Browser E2E and CodeQL all completed successfully (workflow runs 51790657038, 51790657003 and 51790656909 respectively). These results do not establish a production deployment or live authenticated runtime.

### Reconfirmed OQ-15/OQ-18 integration boundary

A fresh source read of `server/runtime.mjs`, `server/modules/execution-workflow.mjs` and `server/adapters/mongodb-account-reservations.mjs` confirms:

- The MongoDB runtime exposes `accountReservations`, but the runtime's `executePaperWorkflow` composition passes only `executionIdempotency`, `emergencyStop` and `simulatedOrders`. The reservation store is not injected into the workflow.
- `executePaperWorkflow` still requires and uses caller-provided `riskPolicy.currentExposure` to compute projected exposure. It does not obtain exposure, available cash or open-position counts from an authoritative account snapshot.
- The reservation adapter has transaction-backed reserve/commit/release/expiry primitives, version checks, tenant/workspace/account scoping and idempotency. Its contract requires a trusted account-state record; no verified production reconciliation writer currently supplies that state.
- Therefore, account-wide capacity enforcement is **not operational**. Do not wire a caller-supplied account version or risk snapshot as if it were authoritative. The next integration must define trusted account-state ownership and a crash-safe order/reservation/fill/cancel/expiry lifecycle, then test concurrency and transaction rollback on a replica set.

### MongoDB production entrypoint

The current `package.json` does not declare the official `mongodb` Node.js driver. `server/runtime.mjs` requires an injected `MongoClientClass` when `MONGODB_URI` is configured, while `server/index.mjs` calls `createServerRuntime()` without injecting one. MongoDB-backed production startup therefore remains unproven and fails closed when configured. Add the driver through the package manager and regenerate the lockfile; do not hand-edit dependency lock metadata.

### Status and acceptance

The module catalogue remains **24 active workstreams / 24 In Progress / 0 Not started / 0 Verified Built**. This is a work-progress classification, not a completion percentage. The merged PR #322 reservation adapter and PR #323 settlement recovery remain partial foundations; neither closes the integration and production verification gaps listed above.

### Parallel next actions

1. OQ-15/OQ-18: authoritative account-state reconciliation, workflow composition, transactional reservation lifecycle and replica-set concurrency/crash tests.
2. MongoDB: official driver dependency, server entrypoint injection, supported service provisioning, replica-set integration tests and backup/restore verification.
3. OQ-19/OQ-20: scheduled settlement recovery, operational leases, provider statement reconciliation, fills/fees/funding mappings and exception handling.
4. MAC: secret-provider/KMS integration, allowlisted ODEI Vercel project binding, worker scheduler, retry/drift reconciliation and redacted health evidence.
5. Authenticated frontend: deployed OIDC/PKCE and MFA lifecycle, session refresh/revocation, CSRF, tenant isolation and end-to-end health evidence.
6. Market data/AI: licensed provider connections, point-in-time ingestion, provenance/freshness/backfill and model baseline/drift evaluation.
7. Demo data: OFF-by-default isolated seed/test/reset/hide/remove lifecycle with account/ledger/broker separation tests.
8. PQC/Solana: crypto inventory and test-cluster compatibility prototypes; no production or mainnet cryptographic switch without protocol and security review.
9. Repository governance: main remains reported unprotected in the prior repository inspection; required checks and branch rules must be configured and re-read before claiming protection.

No runtime code changes are represented by this audit update. Paper execution remains separate from broker order transmission. No live broker operation, production deployment, regulatory authorization or profitability is claimed.


## Source-level continuation audit — 25 December 2026 (webhook and account-reservation boundaries)

This section records a fresh inspection of the current source files. It does not change the module acceptance count.

### OQ-15/OQ-18 — account reservations

- The MongoDB account-reservation adapter now provides transaction-backed, tenant/workspace/account-scoped **buy-side entry** reservations, atomic cash/exposure/open-position capacity checks, account-version checks, replay/conflict handling, and commit/release/expiry transitions. Its adapter tests cover the core lifecycle and capacity conditions.
- This is a substantive persistence primitive, not end-to-end execution acceptance. `server/runtime.mjs` exposes the adapter, but the `executePaperWorkflow` composition does not inject it. `server/modules/execution-workflow.mjs` still derives proposed exposure from caller-supplied `riskPolicy.currentExposure`, rather than making the reservation service authoritative.
- Required integration sequence: read a trusted account snapshot; evaluate the versioned risk policy; atomically reserve capacity; persist the order intent; submit to the paper adapter; commit/release the reservation against durable order/fill outcomes; reconcile crashes and partial transitions. Sell/close, partial-fill and reversal semantics require explicit design before broadening this primitive.
- Do not count adapter unit tests as concurrency-safe end-to-end account risk or live OMS acceptance.

### OQ-22 — webhook dispatch recovery

- `server/modules/webhook-ingress.mjs` verifies the provider request, consumes durable replay identity, then dispatches. If dispatch fails, the event remains consumed and a provider retry is rejected as duplicate.
- This is intentionally duplicate-safe but leaves a delivery/recovery gap. Do not fix it by moving replay consumption after dispatch: that can repeat downstream side effects when dispatch partially completed.
- Required architecture: durable inbox record with verified event identity and payload reference; atomic claim/lease; idempotent outbox or downstream effect key; bounded retry/backoff; dead-letter state; operator replay and provider reconciliation. Acceptance must cover crash-before-dispatch, crash-after-partial-dispatch, lease expiry and duplicate deliveries across workers.

### Production runtime boundary

- The current `package.json` still has no official `mongodb` dependency, and `server/index.mjs` calls `createServerRuntime()` without a `MongoClientClass`. MongoDB production startup therefore remains unavailable when `MONGODB_URI` is set; the runtime fails closed as designed.
- No claim of a live authenticated Vercel deployment or operational automatic MAC environment sync is made by this audit.

### Acceptance register

- 24 modules; 24 In Progress; 0 Not started; 0 Verified built.
- The reservation adapter and webhook ingress are partial foundations with the integration/recovery gaps above. This audit is evidence reconciliation, not a module completion event.


## Authoritative parallel engineering checkpoint — 26 December 2026

- PR #376, `feat(woocommerce): add authenticated workspace store management APIs`, was squash-merged to `main` after all five exact-head checks passed (CodeQL, TypeScript/JavaScript analysis, Chromium, migration and validate).
- Merge commit: `a766feb735130f8e5c5c66d8e74db00259994676`.
- The authenticated WooCommerce store-management API now exposes workspace-scoped list/register/status operations. It enforces dedicated read/manage permissions, session-bound CSRF on mutations, server-derived tenant/workspace/actor identity, and opaque secret references only.
- This is an API/control-plane milestone, not full WooCommerce integration. Credential resolution/rotation, product/customer/order synchronization, webhook delivery/retry, idempotent mapping, reconciliation and operational UI remain outstanding.
- PR #378 (Dependabot development tooling) had one exact-head validation failure: Biome 2.6.12 formatting differences in `src/data/roles.ts` and `src/lib/adminApi.ts`. The two formatter-only corrections have been committed to its branch; fresh exact-head CI is queued. It is not merged.
- PR #347 is an older documentation reconciliation branch and is not treated as current evidence; newer status reconciliation is already on main.
- No change to module acceptance: 24 active workstreams remain in progress until their individual end-to-end acceptance evidence is satisfied. No live broker execution, profitable-live-trading claim, or production authenticated deployment is certified by this checkpoint.


### Dependabot formatting follow-up — 26 December 2026

- The first formatter-only remediation for PR #378 exposed an escaping regression in the secret-reference URL regular expression in `src/lib/adminApi.ts`.
- Corrected the regex to preserve the original literal-scheme validation and pushed follow-up commit `2377622a760cda23ca1509f60f431b28908c1267` to the Dependabot branch.
- The prior validation failure is not considered resolved until fresh exact-head validation, TypeScript analysis, Chromium, migration and CodeQL checks complete successfully. PR #378 remains open.


## Autonomous trading acceptance clarification — 26 December 2026

The trading programme now has two explicitly separate acceptance gates, defined in `docs/OQ_REGIME_AWARE_AUTONOMOUS_TRADING.md`:

- **Autonomous capability:** research markets, generate traceable signals, manage risk, place authorized orders, monitor positions and reconcile executions without constant manual intervention.
- **Demonstrated profitability:** positive, repeatable, risk-adjusted net performance after fees, spreads, slippage, funding/borrow costs and losses, on genuinely unseen data and in live or sufficiently realistic forward testing.

Passing either gate alone is insufficient. No in-sample/backtest-only, simulated, paper-only or model-generated result proves profitable live autonomous trading. The current repository evidence does not pass both gates; live-money activation remains separately gated by legal, provider, security and operational readiness.

## Current parallel checkpoint — 26 December 2026

- PR #376 remains merged; authenticated workspace-scoped WooCommerce store-management APIs are present on main. Connector synchronization and reconciliation remain incomplete.
- PR #378 latest inspected exact head: `6c6b80b1eced40cc76e197b491351adfd13432ae`. Validation and migration passed; TypeScript analysis and Chromium were still running at the latest check. It remains open and must not be merged until both finish successfully.
- MongoDB production startup remains blocked: official driver dependency and lockfile are absent, and normal server entrypoint does not inject a MongoDB client class. Issue #307 records why lockfile generation must use npm and why account-state ownership/reconciliation must precede reservation workflow integration.
- The 24 OQ modules remain 24 In Progress / 0 Not started / 0 Verified Built. No completion count is changed by documentation or foundation merges.


### Dependency maintenance merge — 26 December 2026

- PR #378, development-tooling dependency group update, merged after exact-head CodeQL, TypeScript/JavaScript analysis, validate, Chromium and migration checks all succeeded.
- Merge commit: `9ff475e1464fa49179055267e6cd0b3864a4b33e`.
- Formatter fixes were applied to `src/data/roles.ts` and `src/lib/adminApi.ts`; the secret-reference URL validation regex was checked after remediation.
- The merge updates development tooling only. It does not close the MongoDB production-driver blocker or establish any module's end-to-end acceptance.
- The autonomous execution and profitability gates are now explicitly documented in `docs/OQ_REGIME_AWARE_AUTONOMOUS_TRADING.md`; both remain unpassed on current evidence.


## Parallel engineering checkpoint — 27 December 2026 (superseding)

### Verified repository changes

- **PR #409 — WooCommerce webhook header hardening:** merged as `87788b285341d73d839a77442ab813dc2517a3a2`. Sensitive headers are read through own data-property descriptors; accessor-backed values are rejected without invoking getters. The four required PR checks passed, and the four post-merge push workflows passed.
- **PR #410 — Notice Board expiry precedence:** merged as `3e7f886edf16d36912eece8509f79b0ea6940e92`. Delayed worker processing now expires a notice whose deadline has passed instead of transiently publishing it. Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed on the exact PR head.
- Earlier merged security/correctness increments remain as previously recorded (including API-key tenant/expiry/scope validation, Notice Board audience validation, Telegram provider composition, Paper Trading collection validation, and reservation expiry worker validation).

### Validation evidence and delivery boundary

- The local engineering workspace completed `npm test`: **114 test files and 1,048 tests passed**. `npm run typecheck`, `npm run build` and `git diff --check` also passed. The build emitted a non-fatal Vite configuration warning concerning an extensionless `deploymentEnvironment` import.
- Additional uncommitted changes were observed locally across Developer Platform API-key validation, Notice Board validation and Paper Trading valuation. They are **not included in this repository checkpoint** and must not be counted as remotely delivered: the attempted contents-API transfer produced an empty draft PR #412, which was closed without merging. These local edits require a working authenticated Git transfer, reviewable diff and CI before they can be accepted.

### Current acceptance status — unchanged

- All 24 OQ modules remain **In Progress**; **0 are Verified built** under the evidence-based acceptance rules.
- WooCommerce and Notice Board remain partially operational; the merged changes are focused hardening, not completion of their full integrations or production operations.
- OQ-15/OQ-18 still require sell/close/reduce-position reservation semantics, partial-fill/cancel-race handling, durable fill-to-position projection, end-to-end financial reconciliation, replica-set concurrency/crash tests and supervised production worker operation.
- MAC/MAD still require approved secret resolution, production project/credential binding, scheduled Vercel sync, drift reconciliation and health visibility.
- Developer Platform, WordPress, Telegram, PQC/Solana, market-data/AI ingestion, ledger/settlement and the full authenticated frontend retain the gaps described in the module tracker and linked issues.
- **Production deployment is not verified.** Canonical target remains `https://odeiquant.vercel.app`; Vercel Git project linking remains blocked until the GitHub Login Connection is established. Do not describe the target URL as live or authenticated until a real deployment and smoke test prove it.
- Real-money execution remains gated. Do not claim autonomous profitability without repeatable risk-adjusted net returns after costs on unseen data and realistic forward testing.

This checkpoint records verified deltas and explicit non-completion. It does not change module acceptance status or authorize live-money execution.


## Parallel engineering checkpoint — 27 December 2026 (PRs #451–#452)

- **PR #451 merged** as `9600a72c64e6311d0e3e600d46a3ac99b6024fa5`: adds a durable Telegram account-linking foundation. Challenges use 256-bit random tokens, persist only SHA-256 digests, expire after ten minutes, are consumed once, and recheck active tenant/workspace membership. Duplicate active account links are rejected; lookup and unlink are tenant/workspace/user scoped. All four exact-head workflows passed (Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL).
- This is not a complete Telegram integration. An authenticated challenge-creation API, Telegram bot `/start` consumption, command authorization, account-link UI, provider registration and supervised worker/monitoring remain outstanding. Trading actions through Telegram remain disabled until authorization and audit controls are complete.
- **PR #452 open**: adds a deterministic OQ-07 stochastic oscillator with raw %K, smoothed %K and %D, aligned null warm-up values, no-look-ahead behavior, a neutral 50 convention for zero-width ranges, strict OHLC/options validation and regression tests. Exact-head workflow results were not yet available at this checkpoint; do not merge until all required checks pass and the head SHA remains unchanged.
- OQ-07 now has additional merged candlestick-pattern, ATR and Bollinger Band primitives, but technical-analysis parity, indicator coverage, strategy integration and out-of-sample validation remain incomplete.
- **Overall acceptance remains 24 OQ modules In Progress / 0 Verified Built.** The canonical production target remains `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Live-money execution remains gated, and profitable autonomous trading is not demonstrated.

This checkpoint records bounded repository changes and validation evidence, not full module acceptance.


## OQ-07 stochastic oscillator checkpoint — 27 December 2026

- **PR #452 merged** as `97bd715f325dea487fe5bd89d461a2ae01854068` after all four exact-head workflows passed (Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL).
- Adds the stochastic oscillator primitive with raw %K, smoothed %K and %D, aligned null warm-up values, a neutral 50 convention for zero-width high/low ranges, and strict OHLC/options input validation. Regression tests cover calculation, warm-up, no-look-ahead behavior and unsafe records.
- **PR #454 open**: integrates the stochastic oscillator through the shared `server/modules/technical-analysis.mjs` entry point and adds an integration test. Its exact-head CI is running; do not merge until all required checks pass and the head SHA remains unchanged.
- OQ-07 now has SMA, EMA, RSI, MACD, candlestick patterns, ATR, Bollinger Bands and stochastic oscillator foundations. Full indicator parity, volume-based indicators, warm-up consistency across every indicator, strategy-consumer integration, dataset/provider provenance and out-of-sample validation remain incomplete.
- This is incremental OQ-07 progress only. The global module acceptance remains **24 OQ modules In Progress / 0 Verified Built**; production deployment at `https://odeiquant.vercel.app` and profitable autonomous trading remain unverified.


## Parallel engineering checkpoint — 28 December 2026 (superseding)

### Verified merges

- **PR #490 merged** as `ff8e41cdb7a72bb2385863e2e70d6e9cf45aee91`: WooCommerce persisted PostgreSQL store rows are validated as strict own-data records before registry projection. Identity, tenant/workspace, creator, HTTPS URL, opaque secret reference, lifecycle status and timestamps are validated.
- **PR #491 merged** as `787b2ef5f7ad2659134892049c6ec3576eed0737`: Telegram successful account-link results validate link and tenant/workspace/admin identities, match the returned Telegram user identity to the request and validate the canonical linked timestamp.
- **PR #492 merged** as `b3dacf6ccaa82db4a8a50c6e30853bcb6d13968a`: global implementation-status checkpoint refreshed. The PR #490/#491 open-state notes in earlier dated sections above are historical and superseded by this checkpoint.

### Active parallel pull requests — not yet accepted

- **PR #493 merged** as `9e27579f867eb5abf1b17aa8e9747abacb78b1b2` from exact head `9f1a837c069ee5c297936b319918baed6201f17a`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. The change rejects accessor-backed, inherited, extra-field and malformed notification rows and validates identifiers, flags and timestamps before API projection.
- **PR #494 merged** as `faa7e9d98582b3aeeb4582fd45c39271953970d6` from exact head `ae92ea0217ed8dd4b8a5497092bbbfeab4e8d4c1`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. The change rejects inherited, symbol-keyed and accessor-backed MongoDB account snapshots before risk/capacity decisions.

### Execution integration status correction

Current source composition in `server/runtime.mjs` passes the MongoDB `accountReservations` store into `executePaperWorkflow`. The workflow reads the authoritative account snapshot, builds the risk input from persisted exposure, reserved exposure, open positions, daily loss, drawdown and emergency-stop state, then reserves and commits buy-side paper-entry capacity. Earlier dated audit statements in this document saying the runtime did not inject account reservations are superseded by the later source composition and this checkpoint.

This is still **partial OQ-15/OQ-18 capability**, not end-to-end account-wide execution acceptance:
- Authoritative account-state population/reconciliation and a successful production-like MongoDB replica-set run remain unverified.
- Reservation semantics are buy-side paper entries only; sell, close, reduce-position, short and reversal allocation remain fail-closed/not implemented.
- Partial fills, cancel races, durable fill-to-position/portfolio projection, account cash/exposure reconciliation, ledger reconciliation, multi-process crash recovery and supervised production worker operation remain open.
- No broker order is submitted by `executePaperWorkflow`; it remains a paper workflow. Live-money execution stays separately gated.

### Global acceptance and deployment

- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. Focused security, persistence and input-validation merges do not certify a module as fully operational.
- Notice Board, Developer Platform, WooCommerce and Telegram have additional verified foundations, but full UI, provider delivery/synchronization, operational supervision and end-to-end acceptance remain incomplete.
- MAC/MAD still require approved production secret resolution, production project/credential binding, scheduled Vercel synchronization, drift reconciliation and health visibility.
- The canonical production target remains `https://odeiquant.vercel.app`; authenticated production deployment is not verified. Do not treat the target URL as live until project linking, deployment and authenticated smoke tests succeed.
- Profitable autonomous trading is not demonstrated. It requires repeatable risk-adjusted net returns after all costs on unseen data and realistic forward/live testing. No live-money activation is inferred from this engineering authorization.


## Parallel engineering checkpoint — 28 December 2026 (latest)

### Verified settlement and risk increments

- **PR #497 merged** as `d980774a77e79f23509561e2160c1760e507958d` from exact head `796d3b13d60ae30dbad155b511a0e2e51cc0be7e`. Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. MongoDB settlement documents, nested settlement aggregates and transition histories are validated as own-data records/dense arrays before fields are read.
- **PR #495 merged** as `68f4130f6bb577f58467075df6fe6a09feaac239`, reconciling prior global status and correcting stale account-reservation runtime-composition notes.

### Active PRs — not yet accepted

- **PR #496 merged** as `16c1d9a8b366ba655b29e4f3f8350a06e1e077b3` from exact head `4807e514acfbf02d6eb16ce84d284541c94ea831`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. It adds a bounded single-flight settlement-to-ledger reconciliation worker and MongoDB runtime factory. The worker requires explicit tenant/workspace scope and an injected account-mapping resolver, returns aggregate-only counts and supports retry after failure. It is an invocable worker primitive, not a distributed lease, scheduled worker or production supervisor.
- **PR #498 merged** as `b0ec4b43418274f652fe8b8cdf722cb677e82acc` from exact head `361e6ad8af9b9b4dd50b0f0186c1206cc7199e2a`; Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL all passed. It rejects accessor-backed/inherited/unsupported persisted latch records, verifies tenant/workspace/account scope and validates operation options before reading them.
- **PR #500** — OQ-17 MongoDB portfolio snapshot persistence validation. Latest observed exact head: `7ef05bef51d449f5439be2ab3f0f13cfeb2c12e7`; PostgreSQL control-plane migration tests were queued at the latest poll. It validates stored snapshot documents/aggregates, identity/scope and bounded dense list results before projection.

### OQ-18 emergency-stop acceptance

- The MongoDB emergency-stop store is durable and account-scoped, with monotonic latch revision and compare-and-set restart requiring manual confirmation and recovered risk metrics.
- PR #498 is an additional persistence-boundary hardening increment; until it merges, this new validation is not part of main.
- Full OQ-18 acceptance still requires demonstrated end-to-end risk-engine integration, durable kill-switch behavior under concurrent processes/restarts, operational alerting and verified production deployment. The existing 15% drawdown and 3% daily-loss ceilings remain unchanged.

### OQ-20 settlement-to-ledger acceptance

- The existing settlement lifecycle requires provider confirmation, reconciliation and independent approval before settlement; deterministic ledger entry identity makes the cross-store posting retry-safe.
- PR #496 adds a bounded worker wrapper, but no scheduler/distributed lease/production supervision is claimed. Account mapping must be explicitly supplied by a trusted resolver.
- Provider integration, real MongoDB replica-set execution, durable outbox/worker supervision, settlement-provider reconciliation and end-to-end operational evidence remain outstanding.

### Global acceptance

- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. Focused security/persistence improvements do not certify full modules.
- Production authenticated deployment at `https://odeiquant.vercel.app` remains unverified; repository project linking, deployment and authenticated smoke tests are still required.
- Profitable autonomous trading is not demonstrated; it requires repeatable risk-adjusted net returns after costs on unseen data and realistic forward/live testing. No live-money activation is inferred from routine engineering authorization.


## Parallel engineering checkpoint — 28 December 2026 (latest)

### Newly verified merges

- **PR #500 merged** as `4d61abd39d62ad75649fd918f6ab0ff2dea76324`: OQ-17 MongoDB portfolio snapshot reads, duplicate replay handling and bounded history projection now validate persisted document/aggregate own-data shape and identity/scope before projection. All four exact-head workflows passed.
- **PR #501 merged** as `f8060c9b39f3738caa1db0ae231be8043f93ef48`: OQ-09/OQ-10/OQ-13 persisted research experiment records are validated as own-data records; canonical experiment digests are recomputed and payload tampering/accessors rejected. All four exact-head workflows passed. This is lineage integrity, not evidence that strategies were run or predictive performance validated.
- **PR #502 merged** as `8d72cbecef0234b1c21adff1a3d7943d4f24563c`: MongoDB-backed runtime exposes a factory for the existing bounded account-reservation expiry worker. All four exact-head workflows passed. It remains an invocable worker primitive; host scheduling, distributed leases and production supervision are not added.
- **PR #499 merged** as `b28a1242e55680cead1bf4c9e541c5f9d8b0f4fc`: prior settlement/risk checkpoint and evidence caveats recorded.

### Active PR — not yet accepted

- **PR #503** — OQ-19 MongoDB persisted journal record validation. Latest observed exact head: `325b4771c12b31139def3b79921a50feee34915c`. It validates stored journal documents and nested entries, checks scope/identity/timestamp/reversal metadata, and validates dense history batches. Exact-head workflows have not yet appeared; do not merge until all applicable checks pass.

### Remaining operational acceptance

- OQ-17 still needs complete live account reconciliation, cash/exposure source-of-truth integration, continuous valuation and end-to-end operational evidence.
- OQ-19 still needs provider/bank reconciliation, audited settlement lifecycle, recovery evidence and complete financial controls.
- OQ-09/OQ-10/OQ-13 still need licensed point-in-time market data, actual experiment execution, walk-forward/out-of-sample evaluation, reproducibility evidence and controlled strategy promotion.
- Account-reservation expiry worker and settlement-ledger reconciliation worker are callable from MongoDB-backed runtime, but scheduled host invocation, distributed coordination/leases, alerting and supervised production operation remain outstanding.
- OQ-15/OQ-18 remain partial: buy-side paper reservations only; sell/close/partial-fill reconciliation and production broker execution are not established. Emergency-stop persistence hardening does not certify complete risk-engine integration.
- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. Targeted PR merges do not promote a module to fully operational.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading is not demonstrated and requires unseen-data plus realistic forward/live net-performance evidence after all costs.


## Parallel engineering checkpoint — 28 December 2026 (latest)

### Newly verified OQ-15/OQ-19 merges

- **PR #503 merged** as `436ebfb961018e9e6c1887a1ad3f3b2524e50aac`: OQ-19 MongoDB ledger reads now validate persisted document scope, entry identity, posting timestamp and reversal metadata; ledger history batches are dense own-data arrays. All four exact-head workflows passed.
- **PR #505 merged** as `04a640cae7e308ed5e33339d578b48f6b3df1b9e`: OQ-15 simulation-order aggregates, nested fill events, persisted tenant/workspace/order identity, version and transition-event history are validated before use. All four exact-head workflows passed. This remains simulation-only and does not add broker execution or sell/close/partial-fill reconciliation.
- **PR #504 merged** as `48b61e1d0a4e9c380deba4f4c78e38dd29a90bf6`: prior cross-module status checkpoint.

### Active PR — not yet accepted

- **PR #506** — OQ-11 MongoDB execution-idempotency reservation validation. Latest observed exact head: `ef106c7ebaa8920bfe5bb403ee61d0552910459c`. It validates stored reservation records, recomputes canonical intent digests, rejects tampered intent/scope and accessor-backed data, and validates reservation request records. At the latest poll Browser E2E was running, Vite CI and PostgreSQL migration tests were queued, and CodeQL was pending. Do not merge until all exact-head checks pass.

### Execution and financial-control boundaries

- OQ-11 remains intent-reservation only; atomic order/fill/position/cash/exposure/ledger persistence and crash-safe reconciliation remain open.
- OQ-15 remains simulation-only; live broker execution, sell/close/reduce-position paths, partial fills, cancellation races and end-to-end account reconciliation remain unverified.
- OQ-19 append-only ledger storage is hardened at the persistence boundary, but provider/bank reconciliation, audited settlement lifecycle and full financial controls remain incomplete.
- OQ-20 settlement-to-ledger posting has an invocable bounded worker; production scheduling, distributed lease/coordination, provider integration and supervised operations remain outstanding.
- OQ-09/OQ-10/OQ-13 research experiment lineage is digest-validated, but licensed point-in-time market data, actual experiment runs, walk-forward/out-of-sample evidence and controlled strategy promotion remain outstanding.
- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These targeted merges do not certify any complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading is not demonstrated and requires unseen-data plus realistic forward/live net-performance evidence after all costs.


## Developer Platform integration checkpoint — 28 December 2026

### Verified quota-policy composition

- **PR #508 merged** as `7916925dbc36dd18417f3ae41a66259432723892`: the MongoDB/PostgreSQL-backed Developer API-key service now receives a trusted runtime quota resolver when all three explicit environment settings are configured: `DEVELOPER_API_SANDBOX_QUOTA_LIMIT`, `DEVELOPER_API_PRODUCTION_QUOTA_LIMIT` and `DEVELOPER_API_QUOTA_WINDOW_MS`. Partial, malformed or unsafe settings fail startup. No default quotas are invented; without settings, quota consumption remains unavailable and protected requests fail closed.

### Active Developer API endpoint PR — not yet accepted

- **PR #509 merged** as `b0fffcd636b3cf2d08de065fa8484cd8ceb77a02` from exact head `35df84b9f50a439c47c7876092f4f0fe1fdaa71c`; Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed. It adds a public read-only Developer Workbench API at `/v1/developer/workbench/:moduleId`, protected by bearer API keys, credential-bound tenant/workspace identity and durable quota consumption. It requires `workbench:read` in the configured allowed scopes and all three quota settings above.

### Remaining Developer Platform acceptance

- PR #509 exposes deterministic, synthetic, read-only workbench calculations only; it does not expose tenant business data or trading/order mutation.
- Production API-key quota values, entitlement/tier policy, public API authentication middleware for broader resources, usage analytics, webhook management and public SDKs remain outstanding.
- The catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. The quota-policy foundation and pending endpoint do not certify the Developer Platform as fully operational.


## Developer API versioning checkpoint — 28 December 2026

- **PR #511 merged** as `1a81e509d02f4b043054c37299690c8cc8129985`: the public Developer Workbench API now negotiates `X-ODEI-API-Version` against the supported-version registry, defaults unversioned requests to the latest supported version, echoes the selected version, rejects unsupported versions before quota consumption, and permits the header in CORS preflight. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed.
- The current public Developer API surface remains a **read-only deterministic workbench**. Broader tenant-data resources, mutation APIs, public SDKs, usage analytics, webhook management and entitlement tiers remain outstanding.
- Production API-key requests still require the operator to configure `DEVELOPER_API_ALLOWED_SCOPES`, sandbox and production quota limits, and the quota window. No production quota values are assumed or invented.
- Developer Platform remains **partially operational**; this API integration does not certify the full module.
- Global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**.



## Parallel Notice Board and worker checkpoint — 28 December 2026

### Newly verified merges

- **PR #513 merged** as `69e99aca2fd9ebc742880b72193335d474c3f498`: OQ-22 webhook inbox worker validates durable retry and acknowledgement result records as strict own-data records, rejects unsupported statuses/fields and validates retry timestamps. All four exact-head workflows passed.
- **PR #514 merged** as `0416e22a2c465459455e25200e16a24fb073e71e`: Notice Board creation and persisted visibility evaluation now enforce a closed `type`/`ids` audience schema and fail closed on unsupported stored audience properties. All four exact-head workflows passed.
- **PR #515 merged** as `9aa363d3117c9e14d90dc976a2675765c4d4f3e6`: OQ-18 account-reservation expiry worker accepts only adapter-defined lifecycle outcomes and rejects unknown statuses, accessors and unsupported persisted result fields. All four exact-head workflows passed. This remains paper-reservation lifecycle hardening.

### Workspace frontend — merged

- **PR #516 merged** as `bc8d360e4b21ddc93dc8889cf968ac8f5aa0f2b8`: first-class authenticated workspace Notice Board frontend with published feed, durable inbox, mark-as-read and acknowledgement actions, route permission mapping, responsive UI and component/navigation tests. This is the initial read/inbox surface only; authoring/moderation UI, delivery preferences, attachments, export and production worker supervision remain outstanding.

### Remaining operational acceptance

- OQ-22 still requires supervised production dispatch, provider command routing, delivery preferences, bounded retry operations, dead-letter review/replay UI and verified provider credentials.
- Notice Board still requires authoring/moderation UI, preferences, attachment/export workflows and production delivery supervision. Persisted inbox/read receipts do not certify the full Notice Board.
- OQ-18 account reservation remains paper-only; production broker execution, sell/close/partial-fill reconciliation and end-to-end account/ledger consistency remain unverified.
- Global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These targeted merges do not certify any complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified pending GitHub Login Connection and Vercel project linking.


## Global implementation follow-up — 28 December 2026

### Verified merges since the prior checkpoint

- **PR #520 merged** as `a2e86e099fd59b9b1ee2587391c9ad8c6fa36f32`: OQ-15 paper qualification separates numerical `metricsQualified` screening from `paperQualified` and `liveReviewEligible`; both remain false until independent evidence verification exists. `liveExecutionAuthorized` remains false.
- **PR #521 merged** as `7b5b8195e56b2de138cdfe242fc2c4d744ad133c`: global implementation-status checkpoint and tracker reconciliation.
- **PR #522 merged** as `7e93dbb9f5ab91a83cfe58c15a58155aeaac5db0`: simulated-fill notional arithmetic must equal quantity multiplied by price, with safe-integer overflow rejected.
- **PR #524 merged** as `90d04186f3faddf45cc8123952dca60e6ca16d2d`: Notice Board lifecycle worker validates bounded counts and reconciles published/expired transitions before reporting success.
- **PR #526 merged** as `8402310243b67c0972a5270ed5f57422a5712138`: persisted WooCommerce store hostnames are revalidated against the current explicit host allowlist across lookup, listing, status and secret-reference rotation paths.
- **PR #527 merged** as `0b02e4d9779de6049c14cc4f547bd064c1ba5ece`: Developer API quota metering validates persisted counters and rejects malformed non-boolean database decision flags.

### Active Notice Board authoring work

- **PR #531** adds a permission-gated create-and-publish UI, using the existing authenticated server endpoints and their workspace, CSRF, permission and audit checks. It adds client-side content/date validation and tests for publication failure handling. It remains under exact-head CI review and is not merged.
- Immediate authoring does not yet provide draft listing/editing, a moderation queue, external email/push delivery, preferences or supervised retry operations.

### Remaining acceptance boundaries

- WooCommerce credential resolution/rotation and store synchronization/reconciliation remain incomplete.
- Developer Platform portal, public SDKs, production entitlement/tier policy, usage analytics and broader API resource coverage remain incomplete.
- OQ-15 remains simulation/paper evidence only; position projection, partial fills, sell/close paths, broker execution and full account/ledger reconciliation remain unverified.
- The global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These targeted changes do not certify any complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading is not demonstrated.

## Notice Board draft lifecycle checkpoint — 28 December 2026

- **PR #543 merged** as `e29533e4c086df13d94211669cfbec1cf86ff1eb`: PostgreSQL Notice Board draft/scheduled listing is strictly scoped to the active tenant, workspace and administrator, with bounded pagination and deterministic ordering.
- **PR #544 merged** as `7983ef65703d0f2e586a3ae6b822ff9f94381851`: authenticated `GET /v1/admin/notices/drafts` route enforces `admin:notice:manage`, verified active tenant/workspace context, bounded limits and audit-on-read. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed on exact head.
- **PR #545 merged** as `134eb5398a0749fe5ac4939c94c745eafe7e161e`: manager-only Notice Board frontend now loads and displays draft/scheduled notices with category, state and update/schedule metadata. Vite CI, Browser E2E and PostgreSQL migration tests passed on exact head; CodeQL was not triggered for this head.
- Draft listing is now integrated end-to-end through the authenticated route and manager UI. Draft editing, moderation queues, notification provider delivery/preferences/retries, attachments/export, audience snapshots and supervised production delivery remain outstanding.
- Notice Board remains **partially operational**, not fully accepted as a production-grade module.
- Global catalogue remains **24 active OQ workstreams / 24 In Progress / 0 Not Started / 0 Verified Built**. These merges do not certify a complete module.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified. Profitable autonomous trading remains unproven; live execution gates remain unchanged.

## Simulation execution fill-recording checkpoint — 28 December 2026

- **PR #547 merged** as `f90fe8524ba77f3694b7bfdb82904ea8e3ed119a`: MongoDB simulated-order persistence now exposes an optimistic-versioned, idempotent fill-recording operation. It validates fill quantity, price, notional and fee; accumulates partial fills; marks an order filled only when cumulative fill quantity reaches requested quantity; rejects overfills and conflicting event-ID reuse; and handles retries/version conflicts.
- The operation is a **simulation persistence primitive**, not a complete execution/accounting lifecycle. Fill-to-position projection, cash and exposure updates, sell/close reservations, cancel/partial-fill race handling, account snapshots, journal/ledger reconciliation and broker sandbox/live execution remain separate acceptance work.
- No broker calls, live-order activation or production execution permissions were changed by PR #547.
- OQ execution workstreams remain **In Progress**, not Verified Built. Paper/simulation status does not establish profitable autonomous trading.
- Authenticated production deployment at `https://odeiquant.vercel.app` remains unverified.

## MongoDB-native control-plane migration — active work (28 December 2026)

The binding architecture is `docs/architecture/MONGODB_NATIVE_DATASTORE.md`: MongoDB is the native datastore for the entire ecosystem, including MAC/MAD, authentication/session state, configuration metadata, approvals, audit, Notice Board, Developer Platform and operational trading data. PostgreSQL migrations and `postgres-*.mjs` adapters are transitional. No new PostgreSQL-only persistence work is accepted.

- **PR #548 closed without merge** because it introduced new PostgreSQL-only Notice Board draft-edit persistence. The capability is being rebuilt against MongoDB.
- **MongoDB Notice Board adapter groundwork is in progress**: transaction-backed create/list-drafts/update-draft/publish/archive operations, tenant/workspace filters, active-admin authorization callback, optimistic timestamp conflict detection, and append-only audit writes within the same MongoDB transaction. Unit tests cover the first adapter slice.
- This adapter is **not yet wired into the production runtime**. The runtime still composes the Notice Board from PostgreSQL, and the canonical admin-user / tenant-membership / authorization collections must be migrated before the callback can be safely bound. Publication-time notification fan-out, member feed/inbox, acknowledgement analytics, lifecycle worker, MongoDB schema validators and real replica-set tests also remain.
- The migration must not dual-write PostgreSQL and MongoDB. Data cutover requires an explicit, restartable migration with counts/checksums, tenant/workspace integrity checks, audit-chain preservation, rollback strategy and a single authoritative writer at each stage.
- MongoDB acceptance remains gated on a configured replica set, transaction/index tests, backup/restore and failover evidence, tenant isolation, readiness and production monitoring. A mocked adapter test is not production acceptance evidence.

## MongoDB-native Notice Board and execution fill checkpoint — 28 December 2026

- **PR #552 merged** as `cb4a77582b2a60504bc35ca47e9c141492770af0`: adds a MongoDB-native Notice Board persistence adapter slice with transaction-backed create, draft listing, optimistic draft editing, publish and archive; tenant/workspace-scoped queries; injected active-admin authorization; and append-only audit in the same transaction. The adapter is not yet wired into the production runtime.
- **PR #551 merged** as `b353889f28de63b1ad92ee8a94e7060302f2fa69`: the paper execution workflow now persists fills through the durable MongoDB simulated-order store's `recordFill` operation. Failed/conflicting fill persistence returns `recovery_required` rather than reporting a completed paper fill.
- **PR #553 open**: MongoDB-native RBAC authorizer groundwork. It derives permission grants from a trusted external OIDC subject, active admin record, role assignments and permission catalog. Runtime cutover remains blocked on canonical identity/role/membership data migration and reconciliation.
- MongoDB Notice Board migration remains incomplete: runtime wiring, canonical MongoDB admin/membership collections, member feed/inbox, notification fan-out, acknowledgement analytics, lifecycle worker, schema validators and real replica-set tests are outstanding.
- Execution accounting remains incomplete: durable fill events are stored on the order aggregate, but atomic portfolio-position/cash/exposure projection and ledger posting/reconciliation are not yet integrated. Sell/close/reduce lifecycle and cancel/partial-fill race recovery remain outstanding.
- No PostgreSQL/MongoDB dual-write or production cutover was introduced. PostgreSQL control-plane adapters remain transitional until each MongoDB replacement and data migration passes equivalent security, transactional and recovery acceptance.


## MongoDB-native Notice Board and control-plane integration reconciliation — 29 December 2026

This entry supersedes the older dated checkpoint below where it conflicts with newer merged source. MongoDB audit, RBAC and tenant/workspace adapters are already present: `mongodb-audit.mjs`, `mongodb-authorization.mjs` (PR #553), and `mongodb-tenant-workspaces.mjs` (PR #555; hardened by PR #559). The official `mongodb` dependency and normal server entrypoint injection are also present. These facts correct older stale notes that described those prerequisites as absent.

- **PR #552** supplies transaction-backed MongoDB Notice Board create, draft listing/update, publish and archive operations with an injected active-admin authorizer and same-transaction audit append.
- **Verified remaining gap:** `server/runtime.mjs` still constructs `createPostgresNoticeBoardStore(pool)`. `mongodb-runtime.mjs` does not compose/expose the MongoDB audit, RBAC, tenant/workspace or Notice Board stores. The adapter callback needs a trusted bridge from authenticated OIDC subject to active admin UUID, `admin:notice:manage` permission and selected active tenant/workspace membership.
- Canonical MongoDB data migration/reconciliation is still required. PostgreSQL remains the single authoritative Notice Board writer until counts/checksums, identity/role/permission/membership integrity and audit preservation are verified. No dual-write is permitted.
- Member feed/inbox, notification fan-out, acknowledgement analytics, lifecycle worker parity, schema validators and real replica-set integration/operational acceptance remain separate work.
- The full dependency sequence and release tests are documented in [MongoDB Notice Board runtime cutover](./architecture/MONGODB_NOTICE_BOARD_RUNTIME_CUTOVER.md).

## Verified engineering checkpoint — 29 December 2026

This checkpoint records the exact scope of three merged engineering increments and the current deployment blocker. A merged PR or passing focused CI is not evidence that an entire OQ module or ecosystem product is complete.

- **PR #649 merged** as `254a8e256aa04d600d335a91bbd36ab4868210a9`: added regression coverage proving that MongoDB settlement persistence rejects tampered reconciliation flags. During review, the original JavaScript reconciliation predicate was confirmed semantically correct and retained. This is test-coverage hardening, not a production logic defect fix. All five required exact-head checks passed.
- **PR #651 merged** as `b29705fdfd227e520e2cdcfc2f784846dcddea86`: fixed Developer API quota handling when trusted policy is reduced below usage already recorded in the active fixed window. A denied decision can now report the preserved over-limit usage with zero remaining; an over-limit decision marked allowed is still rejected. The optional quota clock override is also removed before delegation to the key-authorization validator. All four exact-head checks passed.
- **PR #650 merged** as `6495fdf1dbc7da9fdba1c507c37dedeb28eb2cc4`: added bounded case-insensitive Notice Board feed search across title, body, summary and category. The parameterized PostgreSQL query retains verified tenant/workspace scope, publication/expiry windows and audience filtering; the authenticated API validates query input; the workspace UI provides search/clear controls. All four exact-head checks passed.
- **Notice Board remains partially operational**: PR #653 adds a MongoDB-native published feed read with tenant/workspace scope, publish/expiry windows, audience targeting and bounded search, reusing shared visibility rules. Production route composition still uses PostgreSQL. Runtime cutover, canonical identity/membership migration, MongoDB notification/read-receipt parity, attachments, moderation, export, publication-time audience snapshots and supervised notification operations remain outstanding. PostgreSQL remains the single authoritative writer until migration/reconciliation gates pass; no dual-write is permitted.
- **Developer Platform remains partially operational**: durable PostgreSQL fixed-window quota counters and quota-aware authorization on the integrated workbench route already exist. PR #651 improves a quota-policy downgrade edge case. Full plan entitlements, broader route enforcement, usage analytics, developer onboarding/portal, SDKs and complete webhook delivery operations remain outstanding.
- **Vercel deployment blocker revalidated**: the connected Vercel team has zero linked Git projects and no matching ODEI project. An attempt to create/link `odeiquant` to `helloinnovators5/ODEIQuant-` failed because Vercel requires a GitHub Login Connection first. No Vercel project or deployment was created. The interactive GitHub connection is not available through the current tools. The intended URL remains `https://odeiquant.vercel.app`; production domain attachment, authenticated smoke testing and MAC environment sync are unverified.
- **Trading acceptance remains unchanged**: sell/close/reduce reservations, complete cross-aggregate execution/settlement reconciliation and broker-connected live execution remain gated. No claim of profitable autonomous trading is made.

## Verified engineering checkpoint — parallel work update, 29 December 2026

- **PR #653 merged** as `77c2d94ead90ccd5381a871daf47bc8eea201753`: MongoDB Notice Board now has a published-feed read path with tenant/workspace scoping, publish/expiry filters, audience targeting for all/users/workspaces/roles, bounded case-insensitive search and a bounded result limit. It reuses shared visibility and feed-ordering logic. All five exact-head workflows passed: Vite CI, Browser E2E, CodeQL, PostgreSQL control-plane migration tests and MongoDB replica-set integration tests. This is adapter parity only; production routes remain PostgreSQL-backed and no cutover was performed.
- **Telegram webhook status correction**: the generic MongoDB webhook inbox and leased worker are already runtime-composed. Authenticated provider ingress verifies and durably enqueues events before returning HTTP 202. Runtime exposes `processWebhookInboxOnce`, dispatching through registered provider handlers with stable idempotency keys, lease renewal, bounded retries and dead-letter handling. Telegram provider tests cover durable enqueue without inline dispatch and worker dispatch. Production Telegram readiness remains unverified because bot/provider configuration, command handlers, account-link integration, supervised worker scheduling/monitoring and Mini App authentication/product workflows remain incomplete.
- **Global acceptance remains evidence-based**: this adapter increment does not complete the Notice Board module or MongoDB migration; Telegram webhook infrastructure does not complete the Telegram operating system. Module acceptance requires the full issue-level gates and production evidence.
- **Post-merge verification**: the five exact-head PR checks passed. The corresponding push workflows on merge commit `77c2d94ead90ccd5381a871daf47bc8eea201753` were still running at the time of this documentation update.

## Verified engineering checkpoint — MongoDB Notice Board replica-set coverage, 29 December 2026

- **PR #655 merged** as `548b2a3d2ffee668bbf12bd13bce2aed0d6eb808`. The existing MongoDB replica-set CI now runs a real Notice Board feed integration test alongside the account-reservation, order, webhook and portfolio recovery integration tests.
- The new integration test verifies real MongoDB query behavior for tenant/workspace isolation, user and role audience matching, expiry exclusion, case-insensitive search, literal regex escaping and bounded result counts.
- All five exact-head workflows passed: Vite CI, Browser E2E, CodeQL, PostgreSQL control-plane migration tests and MongoDB replica-set integration tests.
- **Acceptance boundary:** this validates the MongoDB feed adapter against a replica set. Production Notice Board routes remain PostgreSQL-backed. Canonical identity/membership migration, notification/read-receipt parity, production runtime route integration, reconciliation and cutover gates remain outstanding. No dual-write is introduced.

## Verified MAC / Vercel worker source-audit correction — 29 December 2026

- **The Vercel sync worker is not merely injectable or unscheduled.** The repository already contains `scripts/vercel-environment-sync-worker.mjs`, a polling process with bounded batch size and interval, repeated approved-request discovery, per-request processing, SIGTERM/SIGINT handling, in-flight batch draining and runtime shutdown.
- **Runtime composition exists when configured.** `server/runtime.mjs` composes the PostgreSQL approved-sync store and `createVercelEnvironmentSyncWorker`, exposing request processing and bounded approved-request listing.
- **Secret resolution foundation exists.** `server/adapters/vault-secret-resolver.mjs` resolves opaque Vault KV v2 references over HTTPS with path validation, timeouts, redacted errors and no secret values in returned audit/result metadata. KMS references are not supported by this Vault resolver.
- **Provider mutation foundation exists.** The server-only Vercel API client supports only development/preview environments. The worker validates independent approval, expiry, project allowlist and environment, resolves the full secret set before mutation, renews leases, records applied-variable metadata and requires reconciliation after partial provider mutation.
- **What remains unverified/open:** no ODEI Vercel project is linked to the connected Vercel team; the required GitHub Login Connection is still missing. Therefore no real project ID/allowlist or production service credentials have been verified, no non-production end-to-end sync has been executed, and no production environment mutation is enabled. Worker health/queue/reconciliation metrics are not yet exposed in MAD. Operational runbook, deployment verification and drift/recovery dashboard remain outstanding.
- **Status correction:** MAC Vercel sync is **partially operational in repository/CI scope** (durable request store, worker, polling script, Vault resolver and development/preview Vercel API client). It is **not operationally accepted against a real Vercel project** and is not production-enabled. The external GitHub Login Connection remains a genuine blocker.

## Verified OQ-15/OQ-18 execution guard regression — 29 December 2026

- **PR #657 merged** as `bd34536cca1c04c00ea2f3795030001575b3acab`. It adds a regression test proving sell-side account execution is rejected before the authoritative account snapshot is read or any buy-entry reservation is created/committed.
- Exact-head Vite CI, Browser E2E, PostgreSQL control-plane migration tests and CodeQL passed.
- This is a fail-closed guardrail, not sell/close/reduce implementation. The account reservation aggregate remains buy-entry-only and does not yet maintain authoritative instrument-level inventory/position quantities. Do not remove the guard until transactional, idempotent close/reduce semantics and position reconciliation are implemented and tested.

## Verified parallel engineering checkpoint — 29 December 2026

- **PR #657 merged** as `bd34536cca1c04c00ea2f3795030001575b3acab`: adds a regression guard proving that account-reservation-backed execution rejects sell-side requests before reading the authoritative account or mutating reservations. This intentionally preserves the current buy-entry-only safety boundary. It is not sell/close/reduce implementation; instrument-level inventory and position quantity authority, concurrency-safe position mutation and cash/exposure reconciliation remain prerequisites.
- **PR #659 merged** as `48cc8d29cc2b24183a4466fe801fa6623f6190dc`: WooCommerce webhook verification now rejects ambiguous duplicate case-insensitive security headers. Duplicate signature, delivery ID, topic, resource, event and source headers fail closed; duplicate source headers are rejected before store lookup or secret resolution. Regression tests cover the ambiguity cases. This hardens ingress but does not complete commerce synchronization, outbound operations, subscription provisioning, retry/dead-letter operations or reconciliation.
- **Exact-head verification**: PR #657 Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed. PR #659 Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks passed. These are focused code increments, not module-level acceptance.
- **Trading acceptance boundary**: OQ-15/OQ-18 account reservations remain buy-entry-only. Live execution remains gated. The new regression coverage must not be interpreted as sell-side functionality or a production broker capability.
- **WooCommerce acceptance boundary**: active-store resolution, opaque secret references, exact-raw-body HMAC verification, durable inbox composition and header ambiguity rejection are implemented foundations. Production store credentials, business dispatch, product/order/refund synchronization, conflict resolution, supervised retries and reconciliation remain unverified/incomplete.
- **MAC Vercel worker source audit**: a dedicated polling executable exists at `scripts/vercel-environment-sync-worker.mjs` and is exposed as `npm run worker:vercel-environment-sync`. It validates bounded polling/batch configuration, requires an explicit project allowlist, uses server-side Vault/Vercel adapters, processes approved request IDs sequentially and drains/ closes runtime on SIGTERM/SIGINT. This narrows the implementation gap but does not prove a supervised production process, MAD health telemetry, actual project binding, real Vault credentials, provider drift reconciliation or non-production end-to-end operation. The GitHub Login Connection blocker remains; production sync is not verified.

## Verified MongoDB Notice Board acknowledgement checkpoint — 29 December 2026

- **PR #663 merged** as `0d5582af30d1350fd2d07f51d46934b8d02250ec`: MongoDB Notice Board now persists acknowledgement receipts under a unique notice/user identity, reuses shared publication/expiry/audience visibility, resolves canonical active viewer membership in the transaction, and writes the immutable receipt with its append-only audit event atomically.
- **Idempotency and concurrency evidence**: a real MongoDB replica-set test proves sequential replay returns the original timestamp and two simultaneous acknowledgement requests produce exactly one new receipt and one audit event, with the other request returning a replay result.
- **Exact-head checks**: Vite CI, Browser E2E, CodeQL, PostgreSQL control-plane migration tests and MongoDB replica-set integration tests all passed before merge.
- **Acceptance boundary**: this is MongoDB adapter parity only. Production Notice Board routes remain PostgreSQL-backed. MongoDB notification/read-receipt parity, canonical identity/membership migration reconciliation, runtime route cutover, attachments, moderation, export and supervised delivery operations remain outstanding. No dual-write or production cutover was introduced.

## Verified Developer Platform quota visibility checkpoint — 29 December 2026

- **PR #664 merged** as `6f3383b4dc04472ea443e98ccb3b4cbb73658ea4`: the workspace-scoped Developer API-key administration listing now includes validated current-window quota usage where present: used, limit, remaining, window start/reset and last-request decision. Keys with no usage row explicitly return `quotaUsage: null`. The query is scoped by tenant/workspace and exposes neither API tokens nor token digests.
- **Exact-head verification**: Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests all passed.
- **Acceptance boundary**: this provides current-window usage visibility only. Historical analytics, billing-grade metering, plan entitlements, broader route enforcement, SDKs and a complete Developer Portal remain outstanding.

## Verified MongoDB Notice Board acknowledgement analytics checkpoint — 29 December 2026

- **PR #669 merged** as `f3bb4bd4380c0233cc1eb76123f392f839ac61b5`: MongoDB Notice Board now supports acknowledgement-summary reads with active admin authorization, scoped receipt count and first/last timestamps, plus current eligible audience counts computed from active tenant/workspace memberships joined to active admin users. Audience filters support all/users/roles/workspaces.
- **Summary semantics**: the denominator is explicitly `current_active_membership`, a point-in-time count rather than a reconstruction of membership at publication time. Coverage is null when acknowledgement is not required, the audience is empty, or receipt count exceeds the current audience. A dedicated compound index supports notice-scoped time ordering; inconsistent receipt history fails closed.
- **Exact-head checks**: Vite CI, Browser E2E, CodeQL, PostgreSQL control-plane migration tests and MongoDB replica-set integration tests all passed.
- **Acceptance boundary**: this is MongoDB adapter parity only. Production routes remain PostgreSQL-backed. Notification inbox/read-receipt parity, canonical identity/membership migration reconciliation, route cutover, attachments, moderation, export and supervised delivery operations remain open. No dual-write or production cutover was introduced.

## Verified WooCommerce read-credential validation checkpoint — 29 December 2026

- **PR #668 merged** as `5d8c29552f2c8c5162cfca7ac3bf9731dba1f483`: adds a tenant/workspace-scoped, read-only store credential validation operation using the server-side secret resolver and a bounded `GET /products?page=1&per_page=1` request. It returns a minimal structured result and sanitizes invalid-credential/upstream failures.
- **Exact-head checks**: Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests all passed.
- **Acceptance boundary**: this verifies product-read API access only. It does not establish write permissions, order/customer/refund access, webhook registration, full store onboarding, product/order synchronization, retries or reconciliation.


## Verified OQ-15/OQ-18 reservation-expiry concurrency correction — 29 December 2026

- **PR #684 merged** as `277c794b62aef5bc75cd6bfcaa69947632873984`: MongoDB reservation expiry now rechecks the current reservation deadline inside the transaction before releasing account-wide reserved cash, exposure and position capacity. A stale expiry-sweep candidate returns `not_due`; the conditional update also includes the current expiry deadline as a compare-and-set predicate.
- **Regression coverage**: the test changes the persisted reservation deadline after the sweep candidate was selected and proves the reservation remains `reserved` and all account reservation counters/version remain unchanged.
- **Exact-head checks**: validation, TypeScript/JavaScript analysis, MongoDB replica-set, Chromium browser, migration and CodeQL checks all passed before merge.
- **Acceptance boundary**: this closes a specific expiry race only. It does not complete OQ-15/OQ-18 entry/exit semantics, sell/close/reduce inventory authority, full broker reconciliation or live execution acceptance. Real-money execution remains gated.


## Verified Telegram provider documentation reconciliation — 29 December 2026

- **PR #682 merged** as `c289787a1b652f181a3fe1db33951f0adb58f8a4`: `docs/TELEGRAM_WEBHOOK_IMPLEMENTATION_STATUS.md` now records that the Telegram-specific provider adapter from merged PR #407 exists, while the default server entrypoint does not register it.
- **Exact-head checks**: `validate`, `chromium`, TypeScript/JavaScript analysis and CodeQL all passed before merge.
- **Remaining operational gaps**: deployed provider registration, server-only secret resolution, trusted idempotent dispatcher, supervised worker and monitoring, BotFather credential/webhook verification, account linking, tenant authorization, command catalogue and Mini App identity/session exchange remain unverified or incomplete.
- **Acceptance boundary**: this is a documentation reconciliation only. It does not activate a production Telegram bot or establish production delivery.

## Verified parallel engineering checkpoint — 31 December 2026

- **PR #750 merged** as `491027025260db14ba1b0911361d2f8f474cd0b7`: hardened OQ-05 MongoDB market-data batch input validation. The adapter checks array own keys and data descriptors before normalization, rejects custom prototypes, sparse/accessor-backed entries and extra properties, and avoids invoking untrusted array methods. All five exact-head workflows passed: Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL.
- **PR #749 merged** as `f860364a403f6519b76f342af3a8485c77373a8e`: hardened OQ-15/OQ-18 MongoDB reservation-expiry batch validation. The adapter rejects non-standard array prototypes, sparse/accessor-backed entries and extra own properties before account processing, and validates own data descriptors. All five exact-head workflows passed: Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL. This is a batch-boundary safeguard only; it does not add sell/close/reduce inventory authority or broker execution.
- **PR #747 remains open** for OQ-20 settlement-reconciliation batch validation. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on its recorded head; no MongoDB replica-set run is associated with that head, so the five-check acceptance gate remains unmet.
- **Global module acceptance remains evidence-based:** the tracked register remains 24 modules In Progress / 0 Verified Built. These narrow adapter-boundary changes do not complete OQ-05, OQ-15/OQ-18 or OQ-20, and do not establish production data-provider readiness, authoritative sell/close/reduce inventory, complete settlement reconciliation, live broker execution or profitable autonomous trading.


# Mainline engineering evidence refresh — 30 December 2026

This section supersedes earlier dated deployment and implementation snapshots above where their branch, commit or document counts differ. Historical checkpoints remain for audit history.

- **Mainline:** PR #759 merged as `a46bf94f3d5822e135a65b363802b8df0c558931`. Its latest exact PR head passed Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL control-plane migration tests and CodeQL.
- **Documentation:** the current mainline manifest and `docs/README.md` both report 87 documentation sources. Older 84/85-source statements in historical sections are snapshot-specific.
- **PR #761:** remains unmerged and not mergeable after main advanced. The branch contains Nitro API routing and additional MongoDB/OIDC/invitation work, but the latest head lacks fresh complete CI and production deployment evidence. Reconcile against main before merge.
- **Production API:** `/v1/health` and `/v1/ready` on `https://odeiquant.vercel.app` have returned SPA HTML rather than API JSON. Vercel blocked a latest-head preview attempt on its daily build/deployment quota. API production acceptance is not met.
- **Post-merge CI:** Vite CI, Browser E2E, MongoDB replica-set integration and PostgreSQL migration checks passed on the merge push; CodeQL was still in progress at last poll. Vercel status reported a build-rate-limit failure.
- **MongoDB:** PR #759 provides membership transaction primitives and migration documentation, not a production-ready MongoDB control-plane cutover. Production app database/least-privilege credentials, session/workspace authority, data migration, email delivery, authenticated member routes, restore/failover and browser acceptance remain open. The Atlas broad network rule remains unchanged per owner instruction.
- **Responsive acceptance:** existing Browser E2E covers tested 320px–768px Chromium viewports and navigation/deep links. Desktop, zoom, keyboard/focus, touch-target accessibility, cross-browser and performance acceptance remain outstanding.
- **Whole ecosystem:** the 24 OQ module register remains 24 In Progress / 0 Verified Built. Continue all active lanes in parallel; do not claim operational completion from foundations or isolated test suites.
- **Trading:** real-money execution and profitability remain unverified and gated by provider, identity, data, risk, order lifecycle, reconciliation and forward-test evidence.


## Repository governance evidence correction — 30 December 2026

A fresh read of the central governance tracker (#318) records the current GitHub branch metadata for `main` as `protected: false`, with no required status-check contexts. This supersedes older audit language that described branch protection as merely unverified because an earlier integration read returned 403. Treat the current finding as **main branch protection is not enabled** until the repository owner applies and verifies a ruleset or branch-protection policy.

Required controls remain: PR-only changes, required Vite CI, Browser E2E, CodeQL and applicable database integration checks on the exact PR head, no force-push or branch deletion, and a documented emergency bypass. The connected GitHub toolset in this session exposes no branch-protection/ruleset mutation action, so this policy cannot be safely enabled through the available integration. No workaround or direct API call was attempted. Track owner-authorized configuration in issue #318.


# Mainline reconciliation and responsive acceptance update — 30 December 2026

- **Documentation count:** current `docs/library-manifest.json` and `docs/README.md` both report 87 source documents. This supersedes older 85-source snapshots in this file and the frontend register. The build-time documentation generator is responsible for exact recursive source/manifest/generated-HTML one-to-one coverage.
- **Repository governance:** the latest governance tracker reports `main` as `protected: false` with no required status checks. This supersedes historical statements that protection was only unverified. Issue #318 tracks owner configuration; available connected GitHub actions do not expose ruleset mutation.
- **Responsive coverage:** current Chromium coverage at 320–768px for navigation/history and module deep links is partial. Desktop/ultrawide, zoom, keyboard/focus, touch targets, accessibility, Firefox/WebKit, full-screen coverage, slow network and performance are not yet accepted.
- **Workspace Members responsive correction:** PR #761 branch commit `b4e4515bc2dec6a28fd3f91b9ec83ad2bb39e510` adds a scoped desktop/mobile form layout, bounded inputs, wrapped action buttons and contained invitation-table scrolling. PR #761 remains divergent/not mergeable; no fresh exact-head browser test validates this change. It is not mainline or production functionality.
- **Production API routing:** canonical production `/v1/health` and `/v1/ready` were previously observed returning SPA HTML instead of API JSON. Production acceptance remains blocked until exact deployed JSON responses and fail-closed readiness are verified.
- **Parallel module acceptance:** the 24 OQ module register remains 24 In Progress / 0 Verified Built. No production readiness, live execution or profitability claim follows from targeted merges or documentation coverage.


# 31 December 2026 — API routing and responsive acceptance update

- **API runtime routing:** PR #767 merged as `b23a0db2bc7c94238e5ced75ee2b767450380e49`. Nitro now owns Vercel `/v1/*` routing and dispatches to the existing server runtime through a bounded Node HTTP bridge. The broken rewrite to a nonexistent `/api/v1` function was removed. Exact-head and post-merge Vite CI, Browser E2E, MongoDB replica-set, PostgreSQL migration and CodeQL checks passed. Production deployment is still blocked by Vercel's daily deployment quota; do not claim production API acceptance until direct canonical-domain JSON probes pass.
- **Responsive defect:** PR #769 merged as `243d32b21276687e0d8217fdad097798bff12ad7`. The 12-width × 24-module Chromium matrix found and fixed OQ-12's 1px overflow at 320px, caused by an unbroken workbench helper hint. The final exact PR head passed 22 Browser E2E tests, Vite CI and CodeQL. Post-merge checks were still running at this checkpoint.
- **Responsive scope:** Chromium overflow and navigation checks now cover all 24 module routes at 320–1920px. WCAG/axe, screen readers, 200% zoom, comprehensive touch-target checks, Firefox/WebKit, network resilience and performance acceptance remain outstanding.
- **Documentation:** the current manifest and README report 87 source documents. The holistic source audit and frontend register have been reconciled; generated HTML coverage remains enforced by the build-time recursive source/manifest/output check.
- **Remaining:** PR #761 remains divergent/not mergeable; its workspace membership/OIDC/MongoDB branch features and dedicated Members CSS remain unmerged. MongoDB production operations, OIDC/tenant lifecycle, MAC worker, account-wide risk reservations, sell/close/reduce lifecycle, settlement reconciliation, market-data licensing/provenance and ecosystem integrations remain open parallel workstreams.


# Production runtime readiness evidence — 31 December 2026

- Canonical production `GET /v1/health` now returns HTTP 200 JSON `{"status":"ok"}`; `GET /v1/ready` returns HTTP 503 JSON `{"status":"not_ready"}`. The former SPA-HTML routing defect is fixed by merged PR #767; the runtime remains fail-closed.
- A non-decrypting Vercel environment inventory returned zero project environment variables and zero hidden production variables. No database or OIDC values are configured in the project at this checkpoint.
- Production readiness currently requires a PostgreSQL pool (`DATABASE_URL`), trusted browser origin/session security (`ADMIN_ALLOWED_ORIGINS` and durable session store), and an injected OIDC authorization-code login adapter (`oidcLogin`/ `oidcLoginFactory`). The Nitro route currently injects PostgreSQL and MongoDB driver classes only; it does not yet compose the OIDC login adapter or approved client-secret/KMS resolver.
- MongoDB remains the native target, but the current HTTP runtime still relies on PostgreSQL for administrator sessions, workspace selection, tenant/workspace resolution and authorization. MongoDB production URI/database/least-privilege identity and full control-plane cutover remain open. Do not make readiness green by weakening these gates.
- `.env.example` now documents the transitional PostgreSQL + native MongoDB environment contract, exact trusted origins and the injected OIDC adapter requirement. It contains empty placeholders only; no secrets or guessed provider settings.


### Direct production authentication probes

- `GET /v1/auth/session` returns HTTP 200 JSON `{"authenticated":false,"loginAvailable":false,"selectedWorkspaceId":null}`.
- `GET /v1/auth/oidc/start` returns HTTP 503 JSON error code `OIDC_LOGIN_UNAVAILABLE` and message that administrative sign-in is not configured.
- These are expected fail-closed responses with the current empty Vercel environment inventory; they are not successful login or authenticated-session evidence.


## Governance and current-main correction — 2 January 2027, after PR #851

This entry supersedes the earlier statement in the 2 January production checkpoint that branch-protection status was unverified. The latest repository governance audit recorded GitHub `main` metadata as `protected: false`, with no required status-check contexts. Therefore **main branch protection is currently not enabled**; successful PR workflows do not enforce merge protection by themselves. Issue #318 tracks owner-side configuration. The connected GitHub integration available to this engineering session does not expose a branch-protection/ruleset mutation action, so no unsupported workaround was attempted.

- Current main commit after PR #851: `6730fbc9266d4855aba8f1214ff16a6292b20c24`.
- Post-merge Vite CI, CodeQL and Browser E2E for that exact commit: all passed.
- The production deployment verified in the 2 January sweep remains deployment `dpl_8MFkDrW1RVPSqT3ect2DQgf1Fcig`, built from `4f22fdacbe829e97709d602c3a88e4c2f47fb00e`; it is not evidence that the later #851 main commit has been redeployed.
- Production `/v1/ready` remains HTTP 503 with authentication, PostgreSQL and application readiness false.
- Documentation source/manifest count remains 89; the previously completed deployed sweep returned HTTP 200 for all 89 manifest-listed HTML destinations.

Do not conflate CI success, deployment readiness, application readiness, authenticated acceptance or production performance certification. No new latency/load/SLO evidence is asserted here.


## Current-main checkpoint — 2 January 2027, after PR #859

- **PR #859 merged** as `9150c55b266f5ccd89693a1ec79eedc60966c481`. It adds a MongoDB atomic fixed-window quota counter with tenant/API-key/window identity, request-specific final-slot admission, duplicate-key first-write retry, runtime composition and unit/replica-set concurrency, reset and isolation coverage.
- **Exact PR-head validation:** Vite CI, MongoDB replica-set integration, PostgreSQL control-plane migration tests, Browser E2E and CodeQL all passed on head `a4dc8f827b6ea6592674e3c322917ea214e99f86` before merge.
- **Post-merge validation:** on merge commit `9150c55b266f5ccd89693a1ec79eedc60966c481`, Vite CI, MongoDB replica-set integration and PostgreSQL migration tests passed; Browser E2E and CodeQL were still running at the time of this checkpoint. Recheck exact merge-commit workflows before describing mainline CI as fully green.
- **Developer Platform acceptance boundary:** PR #859 is a durable quota-counter primitive only. API-key credential issuance/revocation/listing/authorization, MongoDB repository integration, API middleware/route enforcement, entitlement resolution, usage analytics, billing-grade metering, retention, portal, SDKs and webhooks remain open. No production quota enforcement is claimed.
- **Documentation audit refresh:** all 89 manifest-listed canonical Markdown/YAML sources were fetched from current main and structurally inventoried. Manifest count is 89, actual entries are 89, and HTML destinations are 89 unique paths; no source was empty. This refresh is a source inventory/structural scan, not a substitute for specialist legal, security or provider certification.
- **Production:** no deployment of merge commit `9150c55b266f5ccd89693a1ec79eedc60966c481` was verified in this checkpoint. Keep the last confirmed production deployment and its source SHA separate from current main. Do not infer deployment from merge or CI.
- **Readiness and module acceptance:** retain the last verified production readiness result as fail-closed (HTTP 503) until a fresh canonical-domain probe proves otherwise. The 24-module register remains 24 In Progress / 0 Verified Built; merged storage foundations do not complete modules.
- **Parallel lanes remain open:** MongoDB API-key repository and service wiring; OQ-15/OQ-18 authoritative inventory and atomic exit reservations (sell/close/reduce remains blocked); Notice Board MongoDB runtime cutover; MAC worker/secret-provider/Vercel reconciliation; OQ-19/OQ-20 settlement reconciliation; production identity; market-data/provider provenance; responsive and backend performance acceptance; Telegram, WooCommerce, WordPress and PQC.
- **Responsiveness boundary:** automated responsive route coverage and bounded read-only API smoke tooling exist. Manual device/screen-reader/zoom and full authenticated workflow acceptance, representative load/soak/concurrency testing, route-class SLOs, database/worker latency and production performance evidence remain outstanding.
- **Trading:** no live-money readiness or profitable autonomous forward performance is established. Live orders remain gated.


## Current-main checkpoint — 2 January 2027, after PR #861

- **PR #861 merged** as `b245bfdc486d9746f869785b4dacd58967c0193a`. It adds MongoDB-native Developer API-key lifecycle persistence: create, prefix/ID lookup, workspace listing, rotation, revocation, transactional audit, and durable quota consumption using the shared MongoDB counter store. Runtime selects this repository when MongoDB is configured; PostgreSQL remains a compatibility path where MongoDB is not configured.
- **Exact-head validation:** Vite CI, Browser E2E, MongoDB replica-set integration tests, PostgreSQL control-plane migration tests and CodeQL all passed on `9beabba690a728c94c30c907f5c299e7c3dba938`.
- **Post-merge validation:** on merge commit `b245bfdc486d9746f869785b4dacd58967c0193a`, Vite CI and MongoDB replica-set integration passed; Browser E2E, CodeQL and PostgreSQL migration workflows were still running at the last observation. Recheck before describing all post-merge workflows as green.
- **Security boundary:** the repository stores token digests, not raw credentials. Lifecycle changes and audit events share replica-set transactions. This does not prove production credential configuration, broad API route enforcement or production quota activation.
- **Remaining Developer Platform scope:** protected-resource coverage, entitlement/plan policy, billing-grade metering, durable usage history/analytics, retention, portal/onboarding, catalogue, SDKs, OAuth/service accounts, webhook management and production operational acceptance remain open. Developer Platform remains partially operational.
- **Documentation:** a new source `docs/DEVELOPER_PLATFORM_MONGODB_API_KEY_LIFECYCLE.md` records the architecture, transaction boundaries, exact validation and remaining gates. The docs manifest/standalone HTML library must be regenerated by the standard Vite build; source inventory count therefore increases from 89 to 90 after regeneration.
- **Global module status:** 24 active / 24 In Progress / 0 Not Started / 0 Verified Built. No module is promoted by this targeted persistence merge.
- **Responsiveness:** PR #861's exact-head Browser E2E passed, but this is not evidence of backend load capacity or production SLOs. Existing manual device/screen-reader/zoom and authenticated acceptance, representative load/concurrency/soak and route-class SLO evidence remain outstanding.
- **Production:** no deployment of this merge commit or new canonical-domain readiness result is claimed. Preserve fail-closed readiness until fresh production evidence proves otherwise.
- **Trading:** authoritative sell/close/reduce inventory reservations, broker certification, live-money readiness and profitable autonomous forward performance remain unverified. Live orders remain gated.


## Backend responsiveness contract correction — 2 January 2027

- The bounded API smoke harness now requires valid JSON object responses from every allowlisted health/readiness/module-report route. It rejects HTTP 200 SPA/HTML fallback responses, malformed/non-JSON bodies and JSON bodies larger than 1 MiB, and reports invalid response counts.
- It treats valid JSON HTTP 503 from `/v1/ready` as optional only when `API_RESPONSIVENESS_REQUIRE_READY` is disabled, including per-route warm-up. Strict readiness still fails on 503.
- Any failed or invalid non-readiness API route (aggregate or individual module report) now fails the overall smoke even if the health route passes. Regression tests cover each false-green/failure mode.
- This improves smoke-test correctness; it is not a production latency/load/SLO measurement.


## Production deployment and runtime checkpoint — 2 January 2027, after PR #864

- **Current main:** PR #861, #862 and #864 are merged. Latest main merge SHA is `ffa27194affd37bed91f4151c4752af680456fd8`. PR #861's exact-head and post-merge workflows passed; PR #862's exact-head and post-merge Vite CI, Browser E2E and CodeQL passed; PR #864's exact-head Vite CI, Browser E2E and CodeQL passed. Post-merge workflows for #864 were still running at this checkpoint.
- **Production deployment:** Vercel reports deployment `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL` READY, source SHA `b245bfdc486d9746f869785b4dacd58967c0193a` (PR #861), alias `https://odeiquant.vercel.app`. It does not contain PR #862 or #864.
- **Fresh production probes:** homepage HTTP 200 HTML; `/v1/health` HTTP 200 JSON `{"status":"ok"}`; `/v1/module-reports` and `/v1/module-reports/OQ-01` HTTP 200 JSON. `/v1/ready` remains HTTP 503 JSON with `mongodb=true`, `authentication=false`, `postgres=false`, `application=false`.
- **Documentation deployment gap:** current main's documentation tree and manifest reconcile at 90 sources / 90 unique HTML destinations. The production `/docs/library-manifest.json` still reports 89 entries. The new `/docs/DEVELOPER_PLATFORM_MONGODB_API_KEY_LIFECYCLE.html` path currently returns the SPA application shell rather than the standalone document; do not describe the 90-page library as deployed yet.
- **Promotion blocker:** an explicit production deployment request for main SHA `ffa27194affd37bed91f4151c4752af680456fd8` was rejected by Vercel with HTTP 402 `api-deployments-free-per-day` and a 24-hour retry window. No deployment quota, paid plan or billing setting was changed. No local Vercel CLI was installed for the mapped fallback. Retry after the quota window or after the owner resolves the Vercel limit; do not claim deployment until the canonical alias and 90-page HTML library are re-probed.
- **Readiness boundary:** the MongoDB ping is healthy, but authentication, PostgreSQL and application readiness remain false. Do not weaken readiness gates or claim authenticated production functionality.
- **Module boundary:** the production module report still exposes 24 active engines and 24 passing self-checks, but all delivery statuses remain In Progress. No module is promoted to Verified Built.
- **Responsiveness boundary:** PR #864 corrects the smoke harness's response-contract and route-failure false greens. It is not a production load benchmark. Real-device/screen-reader/zoom and authenticated acceptance, representative load/concurrency/soak and route-class SLO evidence remain open.
- **Trading boundary:** sell/close/reduce remains blocked pending authoritative inventory and atomic exit reservations. No live-money readiness or profitable autonomous forward performance is claimed.


## Repository-wide documentation coverage correction — 2 January 2027

- A whole-repository tree audit found four public documentation sources outside the original `docs/` catalogue: root `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, and the WordPress plugin's `integrations/wordpress/odei-quant/readme.txt`.
- These are now mirrored under `docs/external/` and registered as standalone HTML documents. The library therefore covers 94 documents: the 90 existing docs/ sources plus four repository-wide source mirrors.
- The documentation build verifies each mirror is byte-for-byte identical to its canonical repository source and fails if a mirror drifts. Relative Markdown links in the mirrors are resolved from the original canonical source location so root README/contributor links point to the correct library pages.
- Manifest paths and HTML destinations remain unique; the build's one-to-one source/manifest/output checks remain mandatory. This PR's Vite CI build must verify all 94 generated pages before merge.
- Machine-readable CI/workflow YAML and project configuration files are repository automation/configuration, not user-facing documentation entries; they remain governed by their own validation workflows.
- Production is still pinned to the prior 89-entry deployment until Vercel deployment quota permits a new release. Do not claim 94 HTML pages are live before production manifest and each destination are verified.


# Current-main implementation and production checkpoint — 2 January 2027, after PRs #871–#872

This addendum supersedes earlier source/deployment statements above wherever they conflict. Historical dated records remain preserved.

## Source and CI

- Main commit: `468934b0fd734c1709884c776fcf2d72ae9d52f0` (PR #872).
- PR #871 merged API responsiveness route-contract validation for health, readiness and the aggregate module catalogue. PR #872 records the current responsiveness acceptance evidence and production boundary.
- Post-merge Vite CI, Browser E2E and CodeQL all passed on the exact current main commit.

## Documentation library

- Recursive `docs/` inventory: 94 Markdown/YAML source documents.
- `docs/library-manifest.json`: 94 entries; source/manifest parity 94/94, with no missing paths, stale paths or duplicate HTML destinations.
- All 94 manifest-listed HTML destinations were individually requested from the production deployment and returned HTTP 200. A sample of 15 destinations was additionally checked for HTML content type, markup and page-specific titles; do not extend that content-type sample claim to all 94.
- This confirms route availability for the checked deployment, not a line-by-line legal/security review of every source or every generated page's semantic correctness.

## Production deployment and readiness

- Canonical production alias: `https://odeiquant.vercel.app`.
- Verified production deployment: `dpl_82QLQdVryz4aUM1pN7Dds3crCPqr`, source SHA `468934b0fd734c1709884c776fcf2d72ae9d52f0`, state READY; the canonical alias resolved to this deployment.
- Homepage and `/v1/health` returned HTTP 200. `/v1/module-reports` returned HTTP 200 with 24 module records. `/v1/ready` returned HTTP 503: MongoDB check passed, while authentication, PostgreSQL and application readiness remained false.
- A READY Vercel deployment means the deployment completed; it does not mean the application is ready or authenticated. Do not bypass the readiness gate or invent OIDC/PostgreSQL configuration.
- A bounded production runtime-error/fatal-log observation returned no matching records for the queried window. This is not a production load test, SLO result or availability certification.

## Responsiveness acceptance

- Automated frontend coverage remains: all 24 OQ module routes across 12 viewport widths (320–1920 CSS px), with responsive/navigation checks across Chromium, Firefox and WebKit; selected axe WCAG 2.1/2.2 A/AA scans and keyboard/focus assertions cover the documented page/state set.
- Manual real-device, touch-target and screen-reader acceptance, actual browser zoom interaction, reduced-motion and slow-network/offline behavior, authenticated production journeys and visual-regression sign-off remain outstanding.
- PR #871 strengthened the bounded GET-only API smoke harness with route-specific health/readiness/aggregate-catalogue JSON contracts. It remains a smoke test, not a representative workload benchmark.
- Backend throughput, route-class p50/p95/p99, concurrency/saturation, soak, MongoDB pool/transaction waits, worker lag, dependency-failure recovery and production SLO evidence remain unmeasured or unaccepted. Do not claim backend responsiveness is fully accepted from CI or smoke tests.

## Module and operational acceptance

- OQ-01–OQ-24 remain 24 In Progress, 0 Not Started and 0 Verified Built. Deterministic engine self-checks and exported domain functions do not satisfy full end-to-end module acceptance.
- MongoDB connectivity is observed in production, but full native-store migration, replica-set operations, backup/restore/failover and least-privilege app identity remain open.
- Notice Board MongoDB lifecycle primitives exist, but the active HTTP/worker authority remains PostgreSQL-backed until a restartable, checksummed, tenant/workspace-scoped migration and reconciliation is complete.
- MAC MongoDB persistence foundations exist, but approved change-request/approval authority, secret-provider binding, supervised worker lifecycle, project allowlisting, retries and drift/deployment reconciliation are not yet a verified production sync path.
- OQ-15/OQ-18 remain buy-entry reservation only; sell/close/reduce remains fail-closed pending authoritative per-instrument inventory and atomic exit reservation/partial-fill/recovery semantics.
- OQ-19/OQ-20 settlement/ledger reconciliation remains incomplete. Developer Platform API-key workbench authentication and MongoDB lifecycle foundations are partial, not full platform acceptance.
- Production authentication and PostgreSQL readiness are blocked. Live broker execution, profitable autonomous trading and production readiness are not established.

## Release and security boundary

- Do not promote a build without verifying the exact deployment source SHA and canonical alias after deployment.
- Do not change production credentials, secret values, Atlas network rules, OIDC provider configuration or branch governance through assumptions. Branch protection remains an owner-side governance gap tracked by issue #318.
- Keep live-money order submission disabled until legal/provider/account/identity/risk/persistence/reconciliation/operations acceptance is independently evidenced.
