# Latest holistic documentation recheck — 2 January 2027, after PR #868

## Inventory and content scan

- Current `docs/library-manifest.json` contains 94 entries.
- Recursive repository tree contains 94 Markdown/YAML documentation sources under `docs/`.
- Manifest/source parity: 94/94; no missing paths, stale paths or duplicate HTML destinations.
- All 94 manifest-listed source files were fetched and scanned in eight-file batches (total 12 batches).
- The content scan checked TODO/FIXME/XXX markers, language that could overstate production/live-trading readiness, and obsolete 85/87/88/89 source-inventory counts. Historical dated records legitimately contain old counts and old production observations; those must remain as historical evidence and be superseded by newer dated checkpoints, not silently rewritten.
- This automated phrase scan is a consistency aid, not a claim that every paragraph, code sample, link and requirement was individually proofread or independently validated. The earlier substantive audit remains complementary.

## Current implementation evidence

- Main is `171847489583c1c2910857b3721153e0aa161563`; PR #868 is merged and exact-main Vite CI, Browser E2E and CodeQL passed.
- Production remains behind main on `b245bfdc486d9746f869785b4dacd58967c0193a`; it serves an 89-entry docs manifest, while main has 94 sources.
- Production readiness is HTTP 503: MongoDB true; authentication, PostgreSQL and application readiness false.
- Public Developer workbench API-key middleware is present: `/v1/developer/workbench/*` uses Bearer credentials, `workbench:read` scope and `authorizeAndConsume` quota enforcement. Earlier statements that no public Developer API-key middleware existed were incorrect. Broader public API route coverage and the rest of the Developer Platform remain incomplete.
- OQ-01–OQ-24 remain In Progress; none are promoted to Verified Built by shared foundations or CI alone.

## Responsiveness acceptance boundary

Existing automated frontend responsive coverage and bounded API JSON smoke checks are documented in `FRONTEND_BACKEND_RESPONSIVENESS_ACCEPTANCE.md`. Manual real-device/accessibility acceptance and authenticated backend load, concurrency, soak, recovery and production SLO evidence remain open.

---

# Current documentation and ecosystem audit addendum — 2 January 2027

This addendum supersedes the earlier 1 January documentation count and older implementation/deployment snapshots below wherever they conflict. The full historical audit remains intact.

## Repository-wide documentation inventory

The latest main commit is `56bdb1bd26bfc676d33ce0732e99ac18c2385b2e` (PR #866). The manifest and recursive repository tree were reconciled:

- Manifest entries: **94**
- Markdown/YAML sources under `docs/`: **94**
- Missing source paths: **0**
- Stale manifest paths: **0**
- Duplicate generated HTML destinations: **0**

The 94 entries cover architecture, implementation, quant/trading, operations, reference, economics/integrations, security/PQC, marketing and public documentation. Four external mirror documents are included for repository README, contribution guide, security policy and WordPress plugin readme. The standard build remains responsible for generating one standalone HTML page per manifest entry.

The current production deployment still serves the previous 89-entry manifest. Therefore the source inventory is reconciled, but the 94-page HTML library has not yet been confirmed deployed.

## Current main and exact CI

- Main SHA: `56bdb1bd26bfc676d33ce0732e99ac18c2385b2e`.
- Vite CI run `53311954915`: success.
- Browser E2E run `53311954938`: success.
- CodeQL run `53311955051`: success.

## Newly merged work since the previous audit checkpoint

- PR #859: MongoDB durable fixed-window quota storage with atomic final-slot admission and replica-set concurrency/reset/isolation tests.
- PR #861: MongoDB-native Developer Platform API-key lifecycle repository, transactional create/rotate/revoke/audit foundations, and runtime preference for MongoDB when configured.
- PR #864: API responsiveness smoke checks validate JSON response contracts.
- PR #866: repository-wide documentation sources included in the HTML library.

These merges improve the implementation foundation but do not complete the entire Developer Platform or backend performance acceptance.

## Live production check

The latest inspected production deployment is `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL`, READY, source SHA `b245bfdc486d9746f869785b4dacd58967c0193a`, alias `https://odeiquant.vercel.app`.

- Homepage: HTTP 200.
- `/v1/health`: HTTP 200.
- `/v1/module-reports`: HTTP 200; 24 modules/engines, 24 deterministic self-checks passing, 16 adapter interfaces and 122 exports.
- `/v1/ready`: HTTP 503; MongoDB true, authentication false, PostgreSQL false, application false.
- The production deployment is behind current main. Production `/docs/library-manifest.json` still reports 89 entries; the current main source manifest reports 94.

A READY deployment and successful health route do not establish authenticated application readiness.

## Responsive and backend performance boundary

Automated browser coverage currently includes all 24 OQ routes across 12 viewport widths in Chromium, Firefox and WebKit, keyboard/focus behavior and selected axe WCAG 2.1/2.2 A/AA states. The remaining acceptance includes manual screen-reader and real-device checks, actual browser zoom, authenticated production journeys, touch-target and visual-regression review, and production browser acceptance.

The API responsiveness harness validates bounded GET requests and JSON response contracts. No authenticated production load, concurrency, saturation, soak, failure-recovery or SLO conclusion is established.

## Current module and workstream state

The authoritative delivery catalog remains **24 active / 24 In Progress / 0 Not Started / 0 Verified Built**. Continue parallel engineering across MongoDB-native control plane, workspace identity, MAC/Vercel sync, OQ-15/OQ-18 execution lifecycle, OQ-19/OQ-20 ledger/settlement, market-data and AI-provider ingestion, Developer Platform, Notice Board, Telegram, WooCommerce, WordPress, PQC/Solana, VT Markets and frontend/backend integration.

No production readiness, full module acceptance, live trading or profitable autonomous trading claim is made by this audit.

---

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

## Audit scope and limitations

The 89-source retrieval and consistency scan is structural and targeted; it is not legal review, external citation verification, security certification or proof of semantic correctness for every design paragraph. Continue reconciling source documents, generated HTML paths, module states, deployment SHAs and production dependency evidence after changes.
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

# Whole-ecosystem documentation audit — current-main checkpoint, 2 January 2027

## Evidence update after PR #839

- PR #839 merged as `e4c0b296d0d1ba18291e86098c494d69c76f7236`. Its exact-head Vite CI, Browser E2E and CodeQL checks passed.
- The documentation manifest inventory previously recorded 89 source documents and 89 generated HTML routes. The generated HTML pages are produced by the docs build/rewrite system; they are not necessarily committed as 89 separate HTML files.
- The latest reconciliation updated seven checkpoints: frontend/backend responsiveness acceptance, frontend completion register, MongoDB native control-plane migration, MongoDB production runtime, live authenticated deployment gates, whole-ecosystem global research/remediation and this audit.
- This is a structural and stale-marker consistency audit, not a proof of paragraph-by-paragraph semantic correctness, external citation validity, legal review, penetration testing or production security acceptance. Continue checking cross-document status, route/module names, deployment SHAs, environment inventories and unsafe readiness/trading claims whenever implementation changes.
- Frontend responsive browser coverage, automated accessibility checks and backend GET-only profiling are merged. Authenticated load testing, production SLOs, manual assistive-technology/device acceptance and production deployment verification remain outstanding.
- MongoDB production connectivity and operational recovery remain unverified; PostgreSQL-backed MAC and Notice Board workflows remain transitional. Production readiness must stay fail-closed.
- All 24 OQ modules remain In Progress / 0 Verified Built. Trading profitability, live-money readiness and broker certification are not established.

---

# Whole-ecosystem documentation scan checkpoint — 2 January 2027

This scan supersedes prior scan-completeness and current-main statements below where they conflict. Earlier dated audits are preserved as historical evidence.

## Inventory and retrieval

- Read `docs/library-manifest.json` and retrieved all **89** listed source documents from current main in bounded batches.
- Reconciled all 89 manifest source paths against the recursive main tree: **89/89 present**.
- Verified 89 unique generated HTML paths in the manifest. These are generated by the docs rewrite/build system; they are not 89 separately committed source files.
- Ran cross-document stale-marker checks for obsolete production environment inventory, old deployment IDs, historical main SHAs, outdated 88-document counts, and unsafe live-trading claims.
- The scan surfaced stale 1 January production facts in the frontend/backend responsiveness, MongoDB migration/runtime, authenticated deployment gate and global remediation documents. PR #839 adds new authoritative 2 January checkpoints to these six domain documents, retaining the historical records below. The implementation status and this audit already had newer checkpoint headers.
- This is a whole-inventory structural/status-marker and cross-document consistency pass. It is not a paragraph-by-paragraph legal review, a verification of every external citation, a penetration test, or a full semantic correctness proof of all design specifications.

## Current implementation and production facts used for reconciliation

- Main at scan time: `4a11cce526629baa6621a46b155afd74a023c930` (PR #838 merged).
- Canonical production alias `https://odeiquant.vercel.app` remains on READY deployment `dpl_7DcWLuUoDdPs5snqaFNWRUkptv2r`, built from `5f50ecf717903fceb6c25df71829f032eaaa7232`.
- Production `/v1/health`: HTTP 200. Production `/v1/ready`: HTTP 503 `not_ready`; production predates PR #835 readiness diagnostics.
- Vercel production env inventory (names/types only): `MONGODB_URI` (sensitive), `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS`, `VERCEL_ALLOWED_PROJECT_IDS`. No values were decrypted. Atlas principal `odei_quant_runtime` has `readWrite` on `odei_quant`; app-to-Atlas connection remains unverified. PostgreSQL `DATABASE_URL` and OIDC provider config are absent.
- Frontend evidence: 24 module routes × 12 viewport widths across Chromium, Firefox and WebKit; axe-core WCAG 2.1/2.2 A/AA automated scans at 320px and 1440px on homepage, dashboard shell, knowledge base and module detail. Manual screen-reader, real-device and formal conformance remain open.
- Backend evidence: bounded read-only route profiling only; no authenticated representative production load/SLO certification.
- Trading: buy-side reservations exist; authoritative position inventory and atomic sell/close/reduce remain blocked. Full provider statement ingestion and settlement/ledger reconciliation remain incomplete. No profitable autonomous forward performance or live-money readiness is established.
- Module acceptance: 24 In Progress / 0 Verified Built.

## Follow-up documentation changes

PR #839 updates the stale domain checkpoints in:
- `docs/FRONTEND_BACKEND_RESPONSIVENESS_ACCEPTANCE.md`
- `docs/FRONTEND_COMPLETION_REGISTER.md`
- `docs/MONGODB_NATIVE_CONTROL_PLANE_MIGRATION.md`
- `docs/MONGODB_PRODUCTION_RUNTIME.md`
- `docs/operations/LIVE_AUTHENTICATED_DEPLOYMENT_GATES.md`
- `docs/WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_AND_REMEDIATION.md`

PR #839 is open and its Vite CI, Browser E2E and CodeQL checks are pending/running at this checkpoint.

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

# Current-main holistic documentation audit — 1 January 2027, commit 79bdbad3

PR #823 (backend responsiveness route coverage) and PR #824 (documentation reconciliation) are merged. This snapshot supersedes the earlier 0531d1a5 checkpoint below.

This current-main section supersedes earlier current-main and production snapshots below where they conflict. Historical dated records are retained for audit history.

## Inventory and validation

- Current main: `0531d1a5dbfca844008471d5c749e1a86d11ba31`.
- `docs/library-manifest.json` contains 89 canonical Markdown/YAML source entries. `docs/README.md` defines the one-to-one generated HTML policy; the production build recursively generates one standalone HTML page per manifest entry.
- All 89 manifest source paths were retrieved from current main and structurally/status-marker scanned. The review checked document headings, implementation-state statements, stale dependency claims, old commit/PR references, and outstanding acceptance language. This is not a line-by-line legal/security review or verification of every external citation.
- Mainline Vite CI, Browser E2E and CodeQL passed on the exact current main commit.
- The scan found historical snapshots that still mention missing MongoDB driver wiring, older manifest counts, old production deployment SHAs, and superseded open PRs. These are retained only as dated history; new current-main summaries must be treated as authoritative.

## Current cross-ecosystem evidence

- MongoDB driver is declared and injected in the Node server and Nitro entrypoints. Production Atlas application DB, least-privilege app principal and production URI/database configuration remain absent. Selected adapters do not equal full control-plane migration.
- MongoDB audit writer is composed when MongoDB is configured; production connection and database-level immutable audit permissions remain unverified.
- MAC MongoDB persistence exists, but approved change-request/approval/sync state and worker execution remain on transitional PostgreSQL adapters. Do not equate durable generic MAC jobs with independently approved Vercel-sync jobs.
- Notice Board MongoDB adapter exists, but HTTP API and lifecycle worker remain PostgreSQL-backed. Notification inbox/read receipts, fan-out and cutover parity remain open.
- The OIDC/invitation and Workspace Members foundations are merged; production IdP/MFA/KMS/trusted-origin/client-secret and trusted email delivery remain unconfigured.
- Frontend Chromium responsive tests cover all 24 module routes at 12 widths and public-homepage layout/navigation at 10 widths. WCAG/axe, screen-reader, Firefox/WebKit, real-device/touch, actual browser zoom and complete authenticated workflows remain unaccepted.
- Backend health/readiness smoke metrics exist. They are not a representative application workload or production SLO. PR #823 merged as `6d007437869d3074676b5075caa588e5b1310e6d`; the bounded GET-only harness now measures the module-report collection by default and optionally accepts explicitly allowlisted OQ-01–OQ-24 report routes. Exact-head Vite CI, Browser E2E and CodeQL passed.
- OQ-15/OQ-18 buy-side reservations exist; authoritative position inventory and atomic sell/close/reduce remain blocked. Settlement-to-ledger and portfolio projection recovery are incomplete.
- Notice Board, Developer Platform, Telegram, WooCommerce, WordPress and PQC/Solana work remain separately tracked; research/scaffolds/adapters do not imply production operation.
- Module acceptance remains 24 In Progress / 0 Verified built. Profitable autonomous trading and live-money readiness are not demonstrated.

## Documentation governance findings

- Several historical documents correctly preserve older source states; they must not be interpreted as current after the later merged PRs listed above.
- The repository is public while `docs/README.md` itself says confidential operational runbooks, threat models and access-control material belong in a private store. The current audit identified this as a classification/release-review risk. No secrets were copied, exposed or removed; owner-led classification is required before relocating or deleting historical records.
- Current production alias is still assigned to deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` built from `9209dfa456653154ef69aba3bfb44a16529098b1`, behind current main. Vercel project environment inventory returned zero variables and zero hidden production variables. Do not promote readiness or claim authenticated production operation.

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

# Current-main documentation audit — 1 January 2027, commit 9209dfa

This newest audit checkpoint supersedes earlier statements in this document where they conflict; historical checkpoints remain for traceability.

## Inventory and build integrity
- Recursive `docs/` inventory: 90 files total — 87 Markdown sources, one YAML source, `index.html`, and `library-manifest.json`.
- Manifest: 89 canonical source documents. `docs/README.md` and `scripts/sync-docs-library.mjs` specify and enforce exact one-to-one source/manifest coverage, unique output paths and a generated standalone HTML page for each source.
- The generator emits 89 standalone HTML documents at build time and copies the library to Vite and Vercel static output. Generated HTML pages are build artifacts, not 89 committed source files. The canonical public index remains `https://odeiquant.vercel.app/docs/index.html`.
- This check reconciled the current main tree, manifest, generator, implementation register, requirements traceability, frontend register, MongoDB migration, MAC worker, OQ-15/OQ-18, settlement, PQC, Telegram and platform-expansion records. Older dated checkpoints remain historical; their PR-open/deployment claims must not be interpreted as current status.

## Current evidence
- Main commit `9209dfa456653154ef69aba3bfb44a16529098b1`; PR #807 and #808 merged.
- Exact-main Vite CI, Browser E2E, CodeQL and PostgreSQL migration workflows passed.
- Production Vercel deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` is READY and has alias `odeiquant.vercel.app`. Alias/build verification is not a successful authenticated user journey; direct route probes were unavailable during this check.
- Responsive browser coverage includes 24 module routes at 12 widths, mobile navigation keyboard access, desktop navigation, zoom-equivalent widths and sidebar focus trap/restore. Do not overstate this as complete accessibility or every-screen acceptance.

## Reconciled gaps
- MongoDB is native, but platform-wide control-plane migration is incomplete. MAC persistence primitives are merged; active authenticated MAC API/worker integration, Vault/KMS secret resolution and production Vercel reconciliation remain outstanding.
- OIDC/invitation API and Workspace Members UI are merged; production IdP/MFA/KMS/trusted-origin/callback and trusted email delivery remain unverified.
- Broker certification is sandbox-only. Signed paper qualification is fail-closed and does not provide performance evidence or live authorization.
- OQ-15/OQ-18 sell/close/reduce remains blocked pending authoritative instrument positions and atomic reservations.
- Ledger/settlement provider reconciliation, market-data licensing/ingestion, Telegram activation, Notice Board lifecycle, Developer Platform external SDK/usage, WooCommerce order/product synchronization, WordPress plugin delivery and PQC implementation remain separate workstreams.
- No OQ module is declared Verified Built from CI or deployment status alone; profitable autonomous trading is not established.

# Current-main audit recheck — 1 January 2027, after MAC and broker foundations

- PR #804 merged MongoDB-native MAC persistence primitives (variable metadata, provider bindings, durable jobs, deployment history, fenced leases and audit) with replica-set integration. The authenticated MAC API, Vault/KMS secret resolution, Vercel worker, retry/compensation and production deployment are not yet wired to this store.
- PR #805 merged a sandbox-only broker certification harness. It never enables live execution and does not constitute a production VT Markets adapter.
- PR #802 merged signed sell-side exposure arithmetic for paper risk evaluation. Account-reserved sells, closes and reductions remain blocked pending authoritative instrument positions and atomic exit reservations.
- PR #807 is open for signed Ed25519 paper qualification evidence and stricter operational metrics. Vite CI and PostgreSQL migration tests passed; Browser E2E and CodeQL are running. Qualification remains false without an independently signed evidence package, and live execution authorization remains false.
- MongoDB OIDC login/invitations and Workspace Members UI are merged in #793/#795, but production IdP/MFA/KMS/secret/origin/callback acceptance is outstanding and email delivery remains `not_configured`.
- No OQ module is marked Verified Built based on these increments. Profitable autonomous trading is not established.

# Current-main audit recheck — 1 January 2027, after PR #795

This checkpoint supersedes earlier statements below where they conflict; historical findings remain for traceability.

- PR #792 merged the MongoDB-native OQ-06 market-intelligence persistence slice. It has tenant/workspace-scoped idempotency, concurrent duplicate protection, classification-integrity verification and exact-head Vite, Browser E2E, MongoDB replica-set, PostgreSQL migration and CodeQL passes. Provider licensing and scheduled live ingestion remain outstanding.
- PR #793 merged MongoDB-native OIDC browser login composition, bearer identity lookup, encrypted one-time login state and workspace invitation HTTP endpoints. Real replica-set tests verify invitation creation/acceptance, new identity/membership creation, encrypted OIDC transaction persistence and replay rejection.
- PR #795 merged the MAC Workspace Members and invitation acceptance frontend. Invitation links are presented once in browser memory; email delivery is explicitly `not_configured`.
- Production OIDC remains unverified: identity-provider client/issuer/redirect registration, MFA requirements, trusted origins, KMS encryption key, confidential secret, production callback and authenticated user journey must be configured and tested before activation.
- MongoDB is now more than a target: selected modules have MongoDB adapters and CI replica-set integration. It is not yet a complete platform-wide cutover. PostgreSQL-backed control-plane configuration, approvals/change requests, Vercel sync and other repositories remain transitional.
- Account-wide OQ-15/OQ-18 reservations remain buy-side only. Authoritative instrument-position inventory and atomic sell/close/reduce reservations remain unimplemented; do not activate live execution.
- PR #798 is open for a signed sell-side paper exposure arithmetic correction. It does not enable account-reserved sell execution. Its exact-head Vite CI previously failed on a malformed test fixture; the fixture was corrected and the replacement head is under revalidation.
- All 24 OQ modules remain subject to the six evidence gates. No module is promoted to Verified Built from an adapter, UI, CI run or preview deployment alone. Profitable autonomous trading is not established.

# Current-main whole-ecosystem recheck — 1 January 2027, after PRs #792–#795

- PR #792 is merged: MongoDB-native OQ-06 persistence and runtime composition are in main. No licensed/live provider feed or scheduled ingestion is claimed.
- PR #793 is merged: MongoDB OIDC environment composition and authenticated workspace invitation list/create/revoke APIs are in main. External identity-provider configuration and successful production login/invitation acceptance remain unverified.
- PR #794 is merged and refreshes OQ-06/workspace onboarding evidence.
- PR #795 merged as `6949a6d9204b1ab4488cc3db4f0a0e0b1713f01b`: workspace member UI and invitation acceptance page are in main. Exact-head Vite CI, Browser E2E and CodeQL passed. Email delivery is explicitly not configured.
- The MAC Vercel worker exists, but its request/approval/execution persistence remains PostgreSQL-backed. MongoDB-native control-plane migration is not complete. Do not treat the worker foundation as connected to Vercel/Vault or production-ready.
- MongoDB buy-side account reservations exist; sell/close/reduce and authoritative position inventory remain open. Ledger/settlement foundations are present but full provider reconciliation is not.
- All 24 OQ workstreams are active, not all built. Preserve evidence-based acceptance and no unsupported profitability claims.
- The latest main commit's checks and Vercel READY state do not establish production OIDC, MongoDB operational acceptance or authenticated end-to-end health.

## Parallel delivery continuation

Continue workspace onboarding, MongoDB control-plane migration, MAC/Vercel sync, OQ-05/06/09 provider/research, OQ-15/18 order/risk, OQ-19/20 ledger/settlement, Notice Board, Developer Platform, Telegram, WooCommerce, WordPress, PQC, repository governance and production frontend verification in parallel. No module is promoted to Verified Built without deployed, unit, integration, security, acceptance and runtime evidence.

# Current-main audit recheck — 1 January 2027, after PR #792

This newest checkpoint supersedes earlier statements below where they conflict; historical findings remain for traceability.

- PR #792 merged as `85e6847bc4610d40ddb5a1dd732e7b98f3868f6b`. Exact-head Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration and CodeQL passed. OQ-06 now has a MongoDB-native, tenant/workspace-scoped, idempotent market-intelligence persistence slice with concurrent duplicate protection and classification-integrity verification.
- OQ-06 is not complete: no licensed external provider feed, scheduled ingestion, freshness/failover, economic calendar, alerts or production provider entitlements are claimed.
- PR #793 is open for MongoDB-native OIDC environment composition and authenticated workspace invitation list/create/revoke routes. Its initial CI run found and fixed a runtime syntax issue and formatting issues; latest exact-head checks are running. Do not treat the first failed attempt as final, and do not merge until the latest head passes all required checks.
- Workspace Members dashboard UI, trusted email delivery, invitation resend/suspend/reactivate/role changes, full data migration reconciliation and deployed OIDC/MFA verification remain outstanding.
- Current main commit passed all five post-merge workflows. This does not verify production runtime configuration or authenticated operations.
- PR #768 is closed as superseded by the newer responsive suite already on main. PR #761 is stale and non-mergeable; selectively port missing code rather than merging its outdated branch.
- All 24 OQ modules remain subject to the six evidence gates. No module is promoted to Verified Built from a persistence/API increment or passing unit tests alone. Autonomous profitable trading and live-money readiness are not established.

# Current-main documentation and delivery recheck — 1 January 2027

This addendum supersedes older deployment and workstream statements below where they conflict; historical observations remain for audit traceability.

- Main commit `3766be132d26497f7d15aa23de523b7b8dd3f07f` is the canonical documentation URL change from PR #788. Exact-main Vite CI, Browser E2E and CodeQL passed. Vercel reports the matching production deployment READY and the `odeiquant.vercel.app` alias attached.
- The canonical documentation index is `https://odeiquant.vercel.app/docs/index.html`. Generated standalone HTML pages now declare canonical URLs rooted at the production documentation path.
- The current documentation manifest declares 88 source documents. The documentation README contained a stale reference to 85 generated pages/manifest entries; the source-of-truth wording is corrected to one generated HTML page per manifest entry.
- PR #784's encrypted MongoDB-native OIDC transaction store/runtime composition is merged. Production identity configuration and successful authenticated callback/session operation remain unverified.
- The MongoDB Autonomous Knowledge System adapter is a persistence foundation. Private authenticated routes, ingestion/embedding workers, vector-index provisioning, hybrid retrieval, grounded cited responses, graph traversal, maintenance scheduling and production security/restore acceptance remain open.
- PR #789 is the open frontend/MAD registry alignment and twelve-workstream activation change. PR #790 is the open MongoDB-backed OQ-06 market-intelligence persistence increment. Both are still subject to exact-head Vite CI, Browser E2E, security and integration acceptance; neither is a production-complete module.
- Keep all 24 OQ modules subject to the six evidence gates: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and healthy runtime. Workstream activation is not Verified Built status.
- Autonomous profitable trading, authenticated production operations, licensed provider feeds, live order transmission, funds movement and settlement reconciliation are not claimed as complete.

## Parallel continuation

Continue governance/authentication, MongoDB production operations, market-data licensing and provenance, AI research/strategy lineage, account-wide risk reservations and complete order lifecycle, broker certification, ledger/settlement, MAC/MAD, Knowledge System ingestion, Notice Board, Telegram, Developer Platform, WooCommerce/WordPress, billing/marketplace/institutional and PQC in dependency-aware parallel lanes. Preserve fail-closed controls and the evidence-based status distinction.

---

## Live production and ecosystem recheck — 31 December 2026, 08:30 UTC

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

## Current-main follow-up — 30 December 2026

- Mainline includes PR #773 (`f2a78a4cef008816b583eba71131cc4a43ac413f`), which makes MongoDB a mandatory production-readiness dependency and performs a MongoDB ping before readiness can pass. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed; post-merge runs were in progress at the checkpoint. Vercel deployment is quota-limited.
- PR #767 API routing and PR #769 responsive viewport matrix are merged. The last recorded production API observation was JSON health 200 and JSON readiness 503; this checkpoint does not claim a fresh production request.
- The merged responsive matrix covers 24 module routes at 12 Chromium widths from 320px to 1920px, root/body overflow, mobile navigation keyboard reachability and desktop navigation. OQ-12's 320px one-pixel overflow was fixed. WCAG/axe, 200% zoom, Firefox/WebKit, comprehensive keyboard/focus, touch-target and performance checks remain open.
- PR #761 remains divergent (171 ahead / 13 behind main). Its Workspace Members component and dedicated responsive CSS must be selectively reconciled; do not merge the entire branch.
- The 87-source documentation manifest was re-read and still declares 87 entries, matching `docs/README.md`. The earlier complete source retrieval/review remains the basis of the holistic content scan. A clean docs build is still required to prove one-to-one generated standalone HTML output.
- Vercel deployment inventory could not be re-read because the connected deployment-list endpoint returned 403; the current PR Vercel check also failed due the daily deployment quota. The current production deployment SHA is therefore unverified.
- The global acceptance register remains 24 OQ modules In Progress / 0 Verified Built. MongoDB app DB/least-privilege credentials, OIDC/KMS configuration, authenticated production acceptance and all remaining integration workstreams remain open. No live trading or profitability claim is made.
## Follow-up source-to-code consistency pass — current main snapshot

A second complete source retrieval was performed against the current `main` documentation inventory. The recursive Git tree contains 467 entries and is not truncated. The manifest declares 85 documents; all 85 Markdown/YAML sources were retrieved in full, including the original blueprint text edition, the large implementation register, the OpenAPI contract, architecture/ADR set, all OQ implementation notes, research programmes, integration specifications, operations runbooks, marketing materials and public handbook. The manifest paths and generated HTML destinations remain one-to-one by inspection. The build generator recursively discovers every Markdown/YAML source, copies the source library to `dist/docs`, generates each standalone HTML edition, and fails if manifest count, source paths, unique HTML paths, expected destinations or generated page existence diverge. The latest mainline Vite CI, Browser E2E and CodeQL workflows all completed successfully on `64666077ae0b1ed098e0b19de34321de816fc578`; this follow-up branch still requires its own CI.

### Concrete documentation drift corrected on this branch

- `OQ01_CORE_CONTEXT_TRUST_BOUNDARY.md` incorrectly said the production server entrypoint did not provision the MongoDB driver. The current `server/index.mjs` imports the official `MongoClient` and injects it into `createServerRuntime`. The document now reflects that code fact while retaining the real limitations: production MongoDB connection/configuration is not evidenced, the control plane remains PostgreSQL, and tenant-scoped workflows have not all adopted durable event persistence.
- Four OQ-02 identity notes described code already present in the current repository as implemented on a feature branch. Their status wording now correctly says the foundations are in the main branch; configured ODEI ID/KMS/secret providers, deployed sign-in and acceptance remain incomplete.
- The six corrected source documents remain listed in the 85-document manifest, so the corrections do not change library coverage.

### Full-source findings reconfirmed

- **Trading/execution:** execution workflow remains simulation-only and explicitly denies provider order submission. Account reservations currently support buy-side entries; sell/close/reduce remains blocked pending authoritative inventory. Paper order/fill and portfolio projection recovery still spans separate transactions. Real broker reconciliation and full account/ledger consistency are not established.
- **Profitability/research:** walk-forward evaluator and immutable experiment recording are foundations, not proof of independently reproduced results. Licensed feeds, point-in-time revision history, frozen multi-asset datasets, model-provider orchestration, scheduled research and 30+ days of realistic forward paper evidence remain outstanding. No positive net risk-adjusted profitability has been established.
- **Risk:** deterministic gates and configured limits exist, but persistent authoritative policy enforcement and a production emergency-stop service across every order/fill/broker transition are not accepted.
- **Identity/MAC:** OIDC/session/CSRF/workspace-selection code exists in main but is not configured against the approved identity provider or deployed. Vercel sync is Development/Preview-only and project binding/supervision remains blocked.
- **Data/infrastructure:** MongoDB driver injection and multiple adapters exist; canonical datastore migration, configured production connection, backup/restore, multi-node failover, monitoring and owner-workflow adoption remain separate acceptance gates. PostgreSQL remains the current control-plane store.
- **Ecosystem integrations:** Notice Board notification fan-out, moderation and full runtime cutover remain open; Developer Platform portal/SDK/analytics/metering are incomplete; WooCommerce has signed webhook and read-only REST foundations but no complete synchronization/reconciliation; WordPress remains a research/scaffold/pilot lane; Telegram webhook/inbox foundations do not establish a deployed command router or Mini App.
- **PQC/Solana:** research and inventory planning only; no ODEI production PQC migration or Solana mainnet quantum-safe capability is claimed.
- **Commercial/finance:** partner ROI and payout are proposed and legally gated; ledger/settlement worker foundations do not prove external statement/bank/custody reconciliation.
- **Public documentation governance:** `docs/README.md` states the repository is public and internal-only runbooks, threat models and access-control material belong in a private store, while substantial operational/architecture records remain in this public docs tree. This is a document-classification/release-review risk, not proof that secrets are exposed. Preserve evidence and history; obtain owner-led classification before any relocation or removal.
- **Acceptance and governance:** the module register remains 24 In Progress / 0 Verified Built. No open PRs were returned by the current listing. Main branch protection remains unverified because the connected integration cannot read the administrative endpoint.

### Programme continuation

Continue all 16 tracked workstreams in parallel. Prioritize (1) authoritative inventory and safe close/reduce lifecycle, (2) provider statement reconciliation and restart-safe exception recovery, (3) licensed point-in-time market-data provenance and frozen research datasets, (4) MongoDB operational acceptance and canonical cutover planning, (5) OIDC/MAC/Vercel project-binding dependencies, and (6) Notice Board, Developer Platform, WooCommerce, WordPress, Telegram and PQC/Solana integration slices. Do not weaken live-trading, identity, security, legal, or financial release gates to manufacture progress.

---

## Follow-up full-source review — 1 January 2027

A fresh recursive `main` tree returned 467 entries with `truncated=false` and 85 documentation Markdown/YAML source files. The 85-entry manifest and `docs/README.md` both agree on the source count. The complete documentation set was opened and reviewed across the retained V1/V2 blueprint, OQ requirements, architecture decisions, identity/session, MAC/MAD/demo data, MongoDB, market-data/research, execution/risk/ledger, Notice Board, Developer Platform, WooCommerce, WordPress, Telegram, PQC/Solana, VT Markets, frontend/deployment, operations, marketing and public handbook.

### New code increment — PR #755

PR #755 merged as `e1ef7108a0d41a13dae1f41c0c90cb68976ab8db`. It fixes the MongoDB Notice Board viewer-role list index validator: a doubled escape caused indexes 10–99 to be rejected despite the documented 100-role bound. A 12-role regression test exercises a matching `role-10`. All five applicable exact-head checks passed: Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL. Post-merge checks were queued at the time of this update.

### Cross-document risk and consistency findings

- The source-of-truth implementation and acceptance registers remain consistent: 24 OQ modules In Progress / 0 Verified Built; narrow PRs are not module acceptance.
- MongoDB-native target remains distinct from production operational acceptance. Canonical migration/cutover, backup/restore and multi-node failover remain open. Notice Board's MongoDB adapter exists, but its canonical runtime cutover remains incomplete.
- OQ-15/OQ-18 lacks authoritative broker inventory and complete sell/close/reduce lifecycle. OQ-14 paper projection and OQ-15 order state use separate MongoDB transactions with explicit recovery-required handling.
- OQ-19/OQ-20 worker foundations do not establish provider statement/bank/custody reconciliation, supervised operations or a complete exception queue.
- Market-data persistence and walk-forward records do not establish licensed feeds, independently certified provenance or profitability. Research council provider calls and scheduling remain unconfigured.
- MAC/Vercel remains Development/Preview-only with project binding and production supervision blocked. OIDC/KMS/production identity and authenticated deployment acceptance remain open.
- Notice Board lacks complete notification fan-out/delivery. WooCommerce remains read/webhook foundations without complete downstream synchronization/reconciliation. Telegram production command router/Mini App remain incomplete. WordPress remains research/scaffold. PQC/Solana remains research/inventory only. Partner ROI/payout remains proposed and legally gated.
- **Public repository classification:** `docs/README.md` says this repository is public and internal-only architecture/runbook/threat-model/access-control material must not be stored here. The current docs tree nevertheless contains substantial internal implementation and operational records. This is a classification/release-review risk, not evidence that a secret is exposed. Track an owner-led document-by-document classification and history review in #329. Preserve history/evidence; do not silently delete or relocate documents.
- **Governance:** repository rulesets read returned an empty list. Branch-protection read returned 403 to the connected integration, so main protection is unverified rather than confirmed absent. Track authorized owner verification in #318.

# ODEI Quant — Holistic Ecosystem Documentation Audit

**Audit date:** 1 January 2027  
**Repository baseline:** `main` at `83fe1f93abd446c3c03057b5f597eff6b2a755c1` before this audit branch  
**Purpose:** reconcile the complete documentation library with the current repository evidence, preserve every original requirement, and identify implementation work that remains open.

## 1. Audit coverage

The recursive repository tree contained 441 files and was not truncated. The documentation-library manifest contained 84 source entries: 83 Markdown files and one OpenAPI YAML file. All 84 source paths existed in the `docs/` tree; there were no missing manifest sources, duplicate HTML destinations or stale manifest entries.

The review also covered the root `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, the WordPress plugin `readme.txt`, the documentation index, manifest, generator, package metadata and CI workflow configuration. The complete Version 1.0 / Version 2.0 blueprint text was retained and checked as the source requirements baseline.

The documentation library's 84 standalone HTML editions are generated into `dist/docs` by `npm run build`; they are not separately hand-maintained files in the source tree. This audit strengthens the generator so it checks exact manifest/source/output coverage, renders Markdown tables as tables, and rewrites safe internal Markdown links to their generated HTML destinations. The manifest is the library catalogue; Markdown/YAML remain canonical editable sources.

## 2. Reconciliations made in this audit

- **Toolchain versions:** root README and contributor guidance now match `package.json` and CI: Node.js `>=22.24.0`. TypeScript references were corrected from `~7.0.2` to `~7.1.2`.
- **Documentation count:** `docs/README.md` now records 84 source documents, not 83, and explains that standalone HTML pages are generated at build time.
- **V2 control-plane traceability:** the old labels “not implemented” and “UI placeholder only” were replaced with bounded, evidence-aligned states for the registry/MAD, identity/session foundations, configuration metadata, MAC/Vercel worker, demo-data provider, test orchestration and production hardening.
- **Architecture overview:** the 7 December 2026 identity statement was replaced with the current state: session/CSRF, OIDC transaction, code-exchange and workspace-selection foundations exist, while configured provider and deployed browser acceptance remain outstanding.
- **MongoDB operational documentation:** the production-runtime guide now accurately states that the repository CI workflow provisions an isolated MongoDB 7 replica set for matching adapter/runtime changes; this is not production-cluster failover evidence.
- **HTML generation:** the build generator now validates manifest count, unique source and HTML paths, exact source/manifest parity, expected HTML destinations and existence of every generated page. Markdown tables are rendered as semantic HTML tables, and internal documentation links resolve to generated HTML pages where available. Unsafe non-web URI schemes are rejected.

## 3. Current evidence-based ecosystem position

The authoritative OQ catalogue remains **24 active workstreams / 24 In Progress / 0 Verified Built**. “In Progress” means work has started; it does not mean the complete module is operational or accepted. The changes in this audit do not promote any module.

### Verified recent increments

- **PR #750 merged** as `491027025260db14ba1b0911361d2f8f474cd0b7`: OQ-05 MongoDB market-data batch input validation. All five exact-head workflows passed.
- **PR #749 merged** as `f860364a403f6519b76f342af3a8485c77373a8e`: OQ-15/OQ-18 MongoDB reservation-expiry batch validation. All five exact-head workflows passed.
- **PR #753 merged** as `83fe1f93abd446c3c03057b5f597eff6b2a755c1`: prior verified engineering checkpoint documentation.

These are narrow adapter-boundary and documentation increments. They do not complete OQ-05, OQ-15/OQ-18 or the wider trading lifecycle.

### Open implementation lanes

The tracked parallel programme remains active across WordPress (#352), WooCommerce (#350), Developer Platform (#349), Notice Board (#348), whole-ecosystem audit (#329), Telegram (#327), repository governance (#318), ledger/settlement/treasury (#314), PQC/Solana (#313), market-data/AI provenance (#312), authenticated frontend (#311), execution reservations/reconciliation (#309), MAC/Vercel worker (#308), MongoDB operational acceptance (#307), frontend/backend integration (#163) and VT Markets production execution (#115).

The current PRs for OQ-20 settlement batch validation (#747) and Developer Platform API-key scope validation (#751) require fresh exact-head checks after rebasing onto the latest main. A workflow absent because of a path filter is not a failed check, but it must not be reported as passed or required for an unrelated change.

## 4. Cross-document findings and continuing boundaries

| Area | Consistent current interpretation | Still open |
|---|---|---|
| MongoDB native datastore | MongoDB is the target native datastore; PostgreSQL control-plane adapters are transitional and not an approved permanent deviation. | Canonical-domain migration/cutover, complete runtime adoption, backup/restore, failover and operational acceptance. |
| Identity and administration | OIDC/session/CSRF, workspace selection, authorization and approval foundations exist. | Configured ODEI ID provider, production KMS/client-secret provider, MFA/device lifecycle, security review and deployed tenant-isolation acceptance. |
| MAC / Vercel | Metadata, approval, durable worker/lease and Development/Preview execution foundations exist. | GitHub Login Connection, ODEI Vercel project binding, supervised worker deployment, approved credentials, drift/reconciliation and deployment verification. |
| Demo data / MAD | Registry-backed dashboard and MAC lifecycle/fixture foundations exist. | Complete isolated seed/reset/remove orchestration, off-by-default production enforcement, evidence ingestion and full health/dependency coverage. |
| OQ-05 / research | Deterministic normalization, integrity and experiment-recording foundations exist. | Licensed feeds, revision-aware point-in-time provenance, calendars/corporate actions, provider failover and independently verified frozen datasets. |
| OQ-13 / profitability | Walk-forward and cost-aware evaluation foundations exist. | Independent signal lineage, representative datasets, forward paper evidence and repeatable net risk-adjusted returns. No profitability claim is established. |
| OQ-15 / OQ-18 | Paper execution and buy-entry reservations have integrated safeguards. | Authoritative instrument-level inventory, sell/close/reduce reservations, per-fill risk across all paths, partial-fill/cancel recovery and account-wide reconciliation. |
| OQ-19 / OQ-20 | Immutable ledger and settlement worker/replay foundations exist. | Provider statement matching, finance-approved mappings, durable scheduling/supervision, exception queues and full restart-safe reconciliation. |
| Notice Board | Publication, membership and receipt/lifecycle foundations exist. | Complete member/admin UX, notification outbox/provider delivery, moderation, attachment lifecycle, export and production supervision. |
| Developer Platform | Workspace-scoped API-key and quota foundations exist. | Full portal/catalogue, SDKs, usage analytics, broad resource authorization, durable metering and production client acceptance. |
| WooCommerce / WordPress | WooCommerce signed webhook/read foundations and a WordPress plugin research/scaffold exist. | Product/order synchronization, writes, cursor checkpoints, retries/reconciliation, OAuth/site linking, plugin UX and real-site pilot acceptance. |
| Telegram | Durable inbox/worker foundations and integration specifications exist. | Default runtime provider registration, command router, account linking, Mini App identity, user workflows and supervised operations. |
| PQC / Solana | Research, inventory and migration planning exist. | Complete cryptographic inventory, approved crypto-agility implementation, wallet/client interoperability and independently accepted test-cluster work. No mainnet PQC claim. |
| Partner support / ROI | Commercial and payout architecture is proposed. | Legal/tax approval, signed agreements, verified accounting, entitlement, payout controls and partner acceptance. It is not implemented. |
| Frontend / deployment | Vite/React application, module surfaces and production-build browser tests exist. | Vercel Git connection/project, production OIDC/KMS/database configuration, authenticated browser acceptance, accessibility/performance, rollback and health evidence. |
| Governance | CI and review workflows exist. | Enforceable branch protection/rulesets and verified required-check configuration. |

## 5. Documentation consistency rules

1. `docs/BLUEPRINT_SOURCE_TEXT.md` and `docs/REQUIREMENTS_TRACEABILITY_MASTER.md` remain the preserved scope authorities. This audit does not reduce or renumber original requirements.
2. `docs/IMPLEMENTATION_STATUS.md` is the dated implementation/evidence register. The newest top checkpoint is authoritative; older dated sections remain historical evidence and must not be mistaken for current status.
3. `docs/architecture/README.md` and individual ADRs remain the architecture decision authority. MongoDB remains the native target; PostgreSQL is transitional.
4. `docs/README.md`, `docs/library-manifest.json` and `docs/index.html` define the documentation library. The build must fail if any source is omitted or any generated HTML page is missing.
5. Research documents are not implementation evidence. In particular, the public handbook describes intended workflows with an availability disclaimer; Telegram, WordPress, WooCommerce, PQC/Solana and partner ROI documents remain explicit about their implementation boundaries.
6. A merged PR or passing focused test is evidence for its exact changed slice only. Module acceptance requires the full six evidence categories and relevant deployed/runtime acceptance.

## 6. Next parallel engineering priorities

1. Complete exact-head validation and merge readiness for #747 and #751; fix any failures rather than bypassing checks.
2. Continue OQ-15/OQ-18 authoritative inventory and close/reduce reservation lifecycle.
3. Continue OQ-19/OQ-20 provider reconciliation, durable scheduling and exception recovery.
4. Advance licensed market-data/provenance and independent research lineage.
5. Continue MAC/Vercel and MongoDB operational acceptance without modifying unrelated projects or secrets.
6. Continue Notice Board, Developer Platform, WooCommerce, WordPress and Telegram provider lifecycles in parallel.
7. Advance PQC/Solana inventory and crypto-agility work without claiming protocol migration.
8. Complete authenticated preview deployment, accessibility/security/performance and repository governance gates when external permissions are available.

**Release boundary:** production live trading remains disabled until provider/entity/jurisdiction, identity, data, persistence, independent risk, order/position/ledger reconciliation, security, operational recovery and release acceptance are all evidenced. No autonomous profitability or production deployment claim is made by this audit.


## Follow-up verification — 30 December 2026 (workspace-management branch)

This section records a new source-level review after the workspace-member MongoDB foundation was added. It supplements the earlier whole-tree audit; it does not convert planned work into accepted capability.

### Documentation source/library reconciliation

- The workspace branch adds `docs/MONGODB_NATIVE_CONTROL_PLANE_MIGRATION.md` and `docs/WORKSPACE_MEMBER_MANAGEMENT.md`.
- The documentation-library manifest now includes that source and its standalone HTML output path; the manifest count and handbook count are updated to **87**.
- The browser E2E failure on the preceding branch head was traced to the new Markdown source being absent from `docs/library-manifest.json`. This was a build-server startup failure, not a responsive-layout assertion failure.
- The library generator enforces exact one-to-one source/manifest coverage and verifies every generated HTML page. The new CI run must pass this check before the documentation library is considered reconciled.

### MongoDB-native control-plane decision

- MongoDB remains the native authoritative datastore for identity, tenant/workspace membership, RBAC, sessions, workspace selection, invitations and security audit.
- Existing MongoDB authorization and tenant/workspace resolver adapters are present, and the workspace branch adds transactional member administration primitives for existing active identities.
- The current `main` HTTP runtime still constructs PostgreSQL-backed session, workspace-selection, tenant/workspace and authorization services. The MongoDB adapters are not yet the complete runtime authority.
- The branch's migration design now records session and CSRF token hashing, OIDC identity binding, workspace-selection consistency, transactional invitation acceptance, source/target reconciliation, controlled cutover and rollback. These are acceptance requirements, not completed runtime behavior.
- Member invitation endpoints, email delivery, verified OIDC acceptance, dashboard Members UI, session invalidation on suspension/revocation and production provider verification remain outstanding.

### Frontend, backend and responsiveness evidence

- The previous Browser E2E run failed before tests because the Vite web server could not start: the documentation source tree and manifest differed. It did not produce evidence of a mobile/desktop rendering regression.
- The Vite CI run failed at `biome format .` because of one formatting defect in `server/adapters/mongodb-runtime.mjs`; lint passed. The line was reformatted on the workspace branch.
- The latest rerun is tracked on the branch's current head; until Vite CI, Browser E2E, MongoDB integration, migration tests and CodeQL all complete successfully, this branch is not release-qualified.
- Existing responsive CSS and browser coverage do not establish end-to-end backend responsiveness. Production API health, latency, request cancellation, reconnect behavior and authenticated browser-to-server integration remain separate acceptance gates.

### Whole-ecosystem status — no scope reduction

The existing OQ register remains **24 active workstreams / 24 In Progress / 0 Verified Built**. The parallel programme remains responsible for OQ-01/OQ-02 identity and sessions; MongoDB migration; MAC/MAD and demo data; Notice Board; OQ-05/OQ-06 market data; OQ-09/OQ-10/OQ-13 research and walk-forward; OQ-11–OQ-18 execution and risk; OQ-19/OQ-20 ledger and settlement; OQ-21–OQ-24 marketplace, developer platform, billing and institutional workflows; Telegram; WooCommerce; WordPress; PQC/Solana; VT Markets; deployment, security, accessibility, performance and documentation.

No production identity, live broker execution, profitable autonomous trading, or whole-module acceptance is inferred from this source review or from isolated passing adapter tests.


### Production API routing verification — 30 December 2026

A direct production probe of `https://odeiquant.vercel.app/` returned the Vite SPA HTML successfully (HTTP 200). Direct probes of `/v1/health`, `/v1/ready`, `/api/v1/health` and `/api/v1/ready` also returned the same SPA HTML with `content-type: text/html`, not the expected JSON API responses. The browser health/readiness client therefore cannot treat these responses as a healthy API. No production function runtime logs were returned for the probe window.

The production deployment observed during the probe is READY on main commit `56ffabad8b623a28ba925604dc9e2be3a6835187`. Its build log shows a Vite static build producing the client bundle and 85 HTML documentation pages; it does not show a backend function build step. The repository has `api/[...path].mjs` and a Vercel rewrite to `/api/v1/:path*`, but their presence in source does not prove that the Vite deployment emits or routes a serverless function.

Vercel's current Vite guidance states that Vite does not provide Vercel Functions by itself and recommends adding Nitro when the Vite app needs API routes: [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) and [Vite + Nitro](https://vercel.com/docs/frameworks/full-stack/vite-with-nitro). A preview deployment is being tested with an explicit non-framework build configuration to determine whether the existing standalone API entrypoint can be deployed without changing the Vite application. If that path does not emit a function, the supported Nitro integration or another explicit server deployment architecture must be implemented and verified.

**Status:** production API routing is currently not verified and the observed responses are incorrect for health/readiness. Do not claim backend health, authenticated production integration, or workspace-member access from the SPA's HTTP 200 response.


### Preview routing experiment result — 30 December 2026

A preview deployment was created from the workspace branch with a per-deployment manual build configuration, then a second preview was built after temporarily setting the project framework to no-framework while retaining `npm run build`, `npm ci` and `dist` output. Both previews returned the SPA HTML for `/api/v1/health` and `/v1/health`; neither produced a JSON health response. The second preview build logs showed only the Vite client build and documentation generation, with no emitted backend function. The Vercel project framework setting was restored to **Vite** after this unsuccessful experiment; the existing production custom domain remains attached.

This rules out a simple output-directory or manual-build override as a sufficient fix. The next supported implementation path is to integrate the official Nitro Vite plugin and define server-side API routes under the configured `server/` directory, while preserving the existing ODEI Node HTTP runtime and its security contracts. Vercel's guidance explicitly says Nitro adds API routes and that server routes become Vercel Functions; it also warns that Nitro routes belong under the configured server directory, not the repository-root `api/` directory. This is an implementation task, not yet completed. Production API routing remains broken until a preview returns JSON for both health and readiness, authenticated endpoints pass, and the same result is verified after production promotion.

## Current repository reconciliation — 30 December 2026

This dated addendum supersedes earlier document-count statements for the current branch snapshot; historical counts above remain historical evidence.

### Exact manifest reconciliation

- The current main branch manifest declares **85** source documents and contains 85 entries.
- The workspace-management branch and the MongoDB/Nitro branch each declare **87** source documents and contain 87 entries.
- Both 87-entry branch manifests were checked for duplicate source paths, duplicate HTML destinations and invalid path/format entries; none were found.
- The 87-source set includes the MongoDB-native control-plane migration and workspace-member-management specifications. The 87 generated standalone HTML pages are build outputs under `dist/docs`; Markdown/YAML remain canonical source documents.
- The documentation README and manifest both state 87 for the workspace branch. The current mainline remains at 85 until the branch changes are integrated.

### Public-repository classification and release review

The repository's documentation README states that the repository is public and internal-only runbooks, threat models and access-control material belong in a private store. The docs tree contains operational and architecture records that therefore require explicit owner-led classification. This is a governance and release-review risk, not evidence that credentials or secrets are exposed. Preserve audit evidence and Git history; do not silently delete, rewrite or relocate documents. Review each source and its history for public-release suitability, secret references, personal data, tenant-specific material and security-sensitive operational detail before publishing further content.

### Build and acceptance boundary

A manifest's structural validity is not proof that all generated HTML pages render correctly or that every document is safe for public release. The exact branch must pass the documentation generator, Vite CI, browser E2E, MongoDB integration, migration tests and CodeQL. The current PR #759 head has all five GitHub Actions checks green; PR #761's latest head has no workflow runs and is not certified by older checks.

The responsive-browser evidence currently covers 320–768px, navigation/history and the 24 module deep links. It does not close full accessibility, keyboard/focus, zoom, touch-target, performance or cross-browser acceptance. Production `/v1/health` and `/v1/ready` were observed returning SPA HTML instead of API JSON; production API routing remains a release blocker.

### Programme-wide implementation boundary

The OQ and ecosystem register remains active across identity, MongoDB, MAC/MAD, demo-data controls, Notice Board, market data, research lineage, execution and risk, ledger and settlement, Developer Platform, billing, WooCommerce, WordPress, Telegram, PQC/Solana, VT Markets, frontend/backend integration, deployment, security and governance. Research/specification coverage is not implementation evidence. No live-money trading readiness or profitable autonomous trading claim is made without full end-to-end and forward-performance evidence.


## Mainline evidence refresh — 30 December 2026

- **Current mainline merge:** PR #759 merged as `a46bf94f3d5822e135a65b363802b8df0c558931`. Its exact PR head `bdd56490d70802cfc4ad16e177a64e6c4f4ea5a3` passed Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL control-plane migration tests and CodeQL before merge.
- **Documentation inventory:** mainline `docs/library-manifest.json` declares 87 sources, and `docs/README.md` also reports 87. Earlier audit passages in this file that state 85 describe an older snapshot and are historical, not the current inventory. The 87-entry manifest is the current indexed catalogue; a fresh complete source-tree-to-generated-HTML build remains the authoritative coverage check for every release.
- **PR #761 remains unmerged:** its latest recorded head is `68888c3daf9583c9e308000f9ba33fed4126db04`. The branch is divergent from main and GitHub reports it not mergeable. It adds Nitro API routing, MongoDB session/workspace/invitation adapters and workspace invitation UI, but its latest head has not received a fresh complete CI run in the current evidence snapshot. Do not treat those branch changes as mainline or production capabilities.
- **Production API routing remains defective:** `https://odeiquant.vercel.app/v1/health` and `/v1/ready` have returned SPA HTML instead of the API JSON contract. A Vercel deployment attempt for the latest PR #761 head was rejected by the daily deployment quota. No current-head preview or production acceptance is established.
- **MongoDB control-plane:** PR #759 adds transactional membership primitives and runtime/index foundations. It does not complete production MongoDB provisioning, least-privilege app credentials, session/workspace-selection cutover, invitation email delivery, authenticated member endpoints, data migration/reconciliation or production browser acceptance. Preserve the owner-requested Atlas `0.0.0.0/0` access-list entry unchanged; document its broad exposure as a risk and do not reuse the visible `atlasAdmin` principal for application runtime.
- **Post-merge checks:** Vite CI, Browser E2E, MongoDB replica-set integration and PostgreSQL migration checks passed on the merge push. CodeQL was still in progress at the last poll. The Vercel status check reported a build-rate-limit failure; this is a deployment-platform blocker, not evidence that the source build or API routes are healthy.
- **Acceptance boundary:** all 24 OQ modules remain In Progress / 0 Verified Built in the central acceptance register. Targeted PRs and unit/integration tests are not whole-module or production acceptance. Live trading remains gated; no profitability claim is supported.

### Immediate continuation lanes

1. Reconcile PR #761 against current main without dropping either branch's security invariants; rerun all exact-head checks and fix API route deployment mapping.
2. Add responsive E2E coverage beyond the existing 320–768px Chromium checks: desktop breakpoints, 200% zoom, keyboard/focus, touch targets, horizontal overflow, cross-browser and slow-network behavior.
3. Finish MongoDB app-database provisioning, least-privilege runtime principal, replica-set operational acceptance, backup/restore and failover evidence.
4. Complete OQ-15/OQ-18 close/reduce and authoritative inventory; OQ-19/OQ-20 settlement exception reconciliation; licensed data/research provenance; MAC worker supervision; and all ecosystem integration lanes.
5. Keep public-repository classification review owner-led. This audit records classification risk; it does not infer a secret exposure or silently remove historical material.


## Repository governance evidence correction — 30 December 2026

A fresh read of the central governance tracker (#318) records the current GitHub branch metadata for `main` as `protected: false`, with no required status-check contexts. This supersedes older audit language that described branch protection as merely unverified because an earlier integration read returned 403. Treat the current finding as **main branch protection is not enabled** until the repository owner applies and verifies a ruleset or branch-protection policy.

Required controls remain: PR-only changes, required Vite CI, Browser E2E, CodeQL and applicable database integration checks on the exact PR head, no force-push or branch deletion, and a documented emergency bypass. The connected GitHub toolset in this session exposes no branch-protection/ruleset mutation action, so this policy cannot be safely enabled through the available integration. No workaround or direct API call was attempted. Track owner-authorized configuration in issue #318.


## Whole-source scan reconciliation — 30 December 2026

A complete fetch pass over all 87 paths declared in the current mainline `docs/library-manifest.json` confirmed that the manifest count is 87 and matches `docs/README.md`. The source review covered architecture and ADRs, OQ-01–OQ-24 records, trading and research, MAC/MAD, MongoDB, frontend, integrations, finance, operations, public handbook, marketing and PQC/Solana records. The generator script `scripts/sync-docs-library.mjs` performs the definitive recursive source-tree/manifest/HTML one-to-one check during `npm run build`.

### Cross-document drift and unresolved risks

- Older 85-source statements remain in historical checkpoint sections, including the frontend completion register; they must be interpreted as dated snapshots. The current count is 87.
- The top of this audit and older implementation-status entries contain historical “branch protection unverified” wording. The current governance tracker reports `protected: false` with no required checks; the newer governance correction supersedes the older wording.
- `docs/admin-api.openapi.yaml` still declares `https://api.example.invalid` as its server URL and explicitly calls it a placeholder. This is not a usable API endpoint. The contract should use the canonical ODEI origin while clearly warning that production `/v1/*` JSON routing remains unaccepted.
- The source tree includes internal operational/security architecture in a public repository. This is a classification/release-review risk, not proof of credential exposure. No source should be deleted or moved without owner-led classification and history review.
- The 87-source manifest is not by itself proof that generated pages are accessible in production. Require the exact mainline build to pass the generator's recursive coverage checks and verify the deployed docs index and each page.
- The frontend register's responsive acceptance remains incomplete. Current viewport checks do not prove full route/component, zoom, keyboard, touch-target, accessibility, cross-browser or performance coverage.

### Programme continuation

Keep API routing, authenticated OIDC/workspace lifecycle, MongoDB production operations, MAC worker, account-wide risk reservations, sell/close/reduce lifecycle, settlement reconciliation, market-data licensing/provenance, Telegram, Notice Board, Developer Platform, WooCommerce, WordPress, PQC and VT Markets in parallel dependency-aware lanes. Preserve fail-closed readiness and the live-trading release gates.


## 31 December 2026 — API runtime and responsive acceptance follow-up

- PR #767 merged to main as `b23a0db2bc7c94238e5ced75ee2b767450380e49`. It resolves the source-level Vercel routing defect: Nitro provides the `/v1/*` handler and dispatches through the existing Node server runtime with a bounded request bridge. The former rewrite targeted a nonexistent `/api/v1` function. All five exact-head and all five post-merge checks passed.
- PR #769 merged as `243d32b21276687e0d8217fdad097798bff12ad7`. Its 12-width × 24-module Chromium matrix found and fixed a 1px OQ-12 overflow at 320px, caused by an unbroken workbench helper hint. All 22 exact-head Browser E2E tests, Vite CI and CodeQL passed. Post-merge workflows are still in progress at this checkpoint.
- This responsive evidence is limited to Chromium root/body overflow and navigation assertions. WCAG/axe, screen readers, 200% zoom, full touch-target acceptance, Firefox/WebKit, offline/slow-network and performance remain unverified.
- **Deployment boundary:** Vercel's daily deployment quota has prevented a current-head preview for the Nitro routing fix. The API handler is merged and CI-tested, but canonical production `/v1/health` and `/v1/ready` are not yet reverified after deployment. Keep production API acceptance open.
- PR #761 remains divergent/not mergeable; its workspace membership/OIDC/MongoDB changes and Workspace Members CSS must be reconciled in a separate, carefully scoped delivery.


## Production runtime configuration gap — 31 December 2026

The production API route now works, but readiness remains closed:

- Canonical `/v1/health` returns HTTP 200 JSON; `/v1/ready` returns HTTP 503 JSON `not_ready`.
- A Vercel project environment inventory using `decrypt=false` returned no configured variables and no hidden production variables.
- Source inspection shows readiness requires PostgreSQL connectivity and a complete browser authentication boundary: trusted origins/session security plus an injected OIDC authorization-code login adapter. The Nitro route currently injects database drivers but no OIDC login factory or KMS/client-secret provider.
- MongoDB is the intended native datastore, but current production HTTP runtime code still uses PostgreSQL for administrator sessions, workspace selection, tenant resolution and authorization. The migration is not complete. The environment example now documents the transitional dual-store requirements without inventing secrets.
- Never change readiness to return 200 by bypassing identity/session/MFA/database checks. Production configuration and owner-approved identity/database providers remain required.


### Direct production authentication probes

- `GET /v1/auth/session` returns HTTP 200 JSON `{"authenticated":false,"loginAvailable":false,"selectedWorkspaceId":null}`.
- `GET /v1/auth/oidc/start` returns HTTP 503 JSON error code `OIDC_LOGIN_UNAVAILABLE` and message that administrative sign-in is not configured.
- These are expected fail-closed responses with the current empty Vercel environment inventory; they are not successful login or authenticated-session evidence.


## Follow-up audit — 2 January 2027

### Source inventory verification

A fresh current-main retrieval of every entry in `docs/library-manifest.json` completed on 2 January 2027:

- Manifest `documentCount`: 89.
- Actual `documents` array length: 89.
- Unique `htmlPath` destinations: 89.
- Retrieved canonical source files: 89/89; no retrieved source was empty.
- The source set includes the OpenAPI YAML, architecture and operations notes, all OQ capability specifications, research/trading references, PQC/Solana, Telegram, WooCommerce, WordPress, workspace, MAC/MAD, and whole-ecosystem registers.

This confirms manifest-to-source inventory cardinality and successful source retrieval. It does not claim that every external reference has been revalidated, nor replace specialist security, legal, regulatory, broker or financial acceptance.

### Cross-document status reconciliation

- PR #859 merged as `9150c55b266f5ccd89693a1ec79eedc60966c481`, adding the durable MongoDB fixed-window quota counter and replica-set tests. This is a Developer Platform persistence primitive, not complete API-key lifecycle or quota enforcement.
- Current module acceptance remains 24 In Progress / 0 Verified Built. Historical dated snapshots in this audit and in `IMPLEMENTATION_STATUS.md` remain historical; use the latest dated checkpoint rather than treating older deployment SHA, document counts or module statuses as current.
- MongoDB is the native datastore direction, but PostgreSQL-backed routes/workers and production cutover remain in selected workflows. Adapter parity is not runtime cutover.
- OQ-15/OQ-18 sell/close/reduce remains blocked pending reconciliation-owned per-instrument inventory and atomic exit reservation/commit/release semantics.
- Notice Board MongoDB lifecycle primitives do not establish production route/worker cutover while PostgreSQL remains the runtime authority.
- MAC worker/provider foundations do not prove supervised production operation, approved secret resolution, project binding or successful Vercel sync.
- Responsive browser coverage and bounded API smoke tooling do not prove manual accessibility acceptance, representative backend load performance or production SLOs.
- Production authentication/readiness, complete settlement reconciliation, licensed market-data ingestion, Developer Platform API-key lifecycle, Telegram, WooCommerce, WordPress and PQC remain separately gated workstreams.
- No autonomous profitability or live-money trading readiness is claimed.


## Cross-document reconciliation — 2 January 2027, after PR #861

- PR #861 merged as `b245bfdc486d9746f869785b4dacd58967c0193a`; its exact PR head passed all five checks: Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL.
- MongoDB API-key lifecycle now has a dedicated source document, `DEVELOPER_PLATFORM_MONGODB_API_KEY_LIFECYCLE.md`, and the platform expansion/status registers were reconciled. The 89-source count recorded above is historical for the pre-PR #861 documentation set; the new source raises the expected inventory to 90 after the manifest and HTML generator are rebuilt.
- PR #861 is a partial Developer Platform persistence/lifecycle slice. It does not complete broad protected-resource enforcement, plan entitlements, billing-grade metering, usage analytics, portal, SDKs, OAuth/service accounts, webhook management or production operational acceptance.
- The 24-module catalogue remains 24 In Progress / 0 Verified Built. Targeted merges do not promote complete modules.
- PR #861 Browser E2E passing does not certify backend responsiveness, production performance, manual accessibility, authenticated production workflows or route-class SLOs.
- Production deployment/readiness and live-money trading status are not inferred from merge or CI. The latest post-merge workflow and canonical production checks must be verified independently.


## Production acceptance refresh — 2 January 2027, after PR #864

- Current main includes merged PR #861 (MongoDB API-key lifecycle), #862 (90-source documentation reconciliation) and #864 (API responsiveness smoke contract validation).
- The current-main docs tree and manifest have exact one-to-one coverage: 90 canonical Markdown/YAML sources, 90 manifest entries, 90 unique source paths and 90 unique HTML destinations. The new Developer Platform lifecycle source is present and non-empty.
- Production is still on READY deployment `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL`, source SHA `b245bfdc486d9746f869785b4dacd58967c0193a` (PR #861). Production manifest remains at 89 and the new lifecycle HTML URL currently resolves to the SPA shell; this is a deployment lag, not a missing main-branch source.
- Fresh production probes: homepage, health and module-report endpoints return HTTP 200; health/module reports return JSON. Readiness remains HTTP 503 because authentication, PostgreSQL and application checks are false while MongoDB is true.
- Promotion of main SHA `ffa27194affd37bed91f4151c4752af680456fd8` was rejected by Vercel's daily deployment API limit (HTTP 402, `api-deployments-free-per-day`, 24-hour retry). No billing or quota setting was changed. Keep production claims pinned to the actual deployment SHA.
- PR #864's exact-head Vite CI, Browser E2E and CodeQL passed; post-merge workflows were still running at the last observation. The harness now rejects SPA HTML as API success and detects failures on all allowlisted non-readiness routes.
- The module catalogue remains 24 In Progress / 0 Verified Built. Production readiness, authenticated journeys, backend performance SLOs, authoritative exit inventory, settlement reconciliation, Notice Board cutover, MAC/Vercel sync, licensed market data, Telegram, WooCommerce, WordPress and PQC remain separate gates.
- No live-money readiness or autonomous profitability is claimed.


## Repository-wide source coverage expansion — 2 January 2027

- The original 90-entry catalogue covered canonical Markdown/YAML files inside `docs/`, but the repository-wide tree audit found four additional public documentation sources outside that folder: root `README.md`, root `CONTRIBUTING.md`, root `SECURITY.md` and the WordPress plugin's `readme.txt`.
- The completeness update mirrors these four sources under `docs/external/`, adds them to the manifest and generates their own HTML pages. The new expected catalogue is 94 documents (90 existing docs/ sources + four exact mirrors).
- The build checks byte-for-byte equality between each mirror and canonical source before generating the library, preventing silent drift. Link resolution uses each canonical source's original directory.
- CI/workflow YAML files and project configuration are treated as machine-readable automation/configuration rather than documentation pages.
- Vercel production remains on the older 89-entry deployment because the daily deployment API limit blocked promotion; production HTML coverage must not be reported as 94 until re-deployed and verified.


## Post-PR #869 deployment and CI recheck — 2 January 2027

- Current main: `81d6ac317d04631281a7d54859bcc8ff9fd5d07d`.
- All four exact-main workflows completed successfully: Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests.
- Latest Vercel production deployment: `dpl_2DRJDhjZMgmBXBb7NrwALNLo92io`, state READY, source SHA matches current main. This supersedes older deployment observations above where they conflict.
- The previous holistic scan covered all 94 manifest-listed documentation sources in 12 batches and confirmed 94/94 source-to-manifest parity with unique HTML destinations. This checkpoint does not claim a new paragraph-by-paragraph human proofread.
- Vercel runtime-error aggregation returned no runtime errors for the selected 24-hour window; the 30-minute production error/fatal log query returned no matching records. Log-query results are bounded by plan retention and are not proof that no user-visible issue exists.
- Frontend/backend responsiveness still has explicit manual and load/SLO acceptance gaps. OQ-01–OQ-24 remain in progress and none is promoted to Verified Built by CI or deployment status alone.
- Deployment READY must not be conflated with `/v1/ready` application readiness. Keep authentication, PostgreSQL-dependent runtime paths and application readiness fail-closed until independently verified.
