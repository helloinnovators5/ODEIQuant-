# Current-main recheck — 2 January 2027, after PR #868

This is the newest repository and deployment checkpoint. Earlier production probe rows in this document remain historical observations; they do not describe the 94-source current-main build.

- Main: `171847489583c1c2910857b3721153e0aa161563`. PR #868 merged; post-merge Vite CI, Browser E2E and CodeQL all passed.
- Current repository documentation manifest: 94 Markdown/YAML sources, 94 manifest entries and 94 unique HTML destinations.
- Production remains on deployment `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL`, source SHA `b245bfdc486d9746f869785b4dacd58967c0193a`; production still serves an 89-entry manifest. The current-main docs build has not yet been verified in production.
- Production homepage and `/v1/health` return 200. `/v1/ready` returns 503 with MongoDB true and authentication, PostgreSQL and application readiness false.
- The Vite CI and Browser E2E suites passing is not equivalent to real-device, screen-reader, zoom, authenticated-journey, backend throughput, saturation, soak or production SLO acceptance.
- Existing responsive test coverage includes all 24 OQ module routes at 12 viewport widths (320–1920px), with Chromium, Firefox and WebKit checks and keyboard/focus assertions. This is substantial automated coverage, not exhaustive manual acceptance.
- The API responsiveness smoke harness validates JSON response contracts for bounded GET-only checks. It is not a load/latency benchmark and does not establish tail-latency or concurrency SLOs.

## Corrected Developer Platform API-key evidence

The public `/v1/developer/workbench/*` route is already protected by Bearer API-key authorization in `server/app.mjs`. It calls `developerApiKeyService.authorizeAndConsume` with `workbench:read`, and the service enforces credential validity, expiry/revocation, scope, tenant/workspace context and quota. `server/app.test.mjs` and `server/modules/developer-api-keys.test.mjs` cover these behaviors. The previous statement that public Developer API-key middleware was absent was incorrect.

The remaining gap is complete coverage of the planned public API surface and end-to-end operational acceptance, not absence of all public API-key middleware.

---

## Current responsiveness and parallel quota checkpoint — 2 January 2027

- PR #854 merged the mobile dashboard drawer contrast correction and expanded axe scans for the mobile navigation and dashboard sidebar. Browser E2E passed 92 tests, 10 skipped, 0 failures.
- Existing automated responsive coverage includes all 24 OQ routes across 12 viewport widths, keyboard focus trapping/restoration, public mobile navigation and zoom-equivalent 640px/960px layout tests. These are automated viewport checks, not manual browser-zoom or real-device evidence.
- Manual screen-reader and real-device sign-off, authenticated end-to-end production journeys, visual regression baselines, touch-target review, production browser acceptance, backend latency percentiles, throughput, saturation, concurrent request/worker tests, soak/failure recovery and explicit SLO measurements remain outstanding.
- Developer Platform durable quota work is now isolated in clean current-main PR #859. It is not yet API middleware enforcement or production load evidence. The earlier PR #858 branch is stale/non-mergeable and must not be merged.

## Post-merge responsive/accessibility checkpoint — 2 January 2027

PR #854 merged as `c9885fc8b99021e448ef8f4cebe8a7733aca44cc`. Its added axe WCAG 2.1/2.2 A/AA scans cover the expanded public mobile navigation and expanded dashboard mobile sidebar at 320px. The new scan found a genuine low-contrast dashboard drawer label issue (4.09:1); changing the shared label color from `#667893` to `#71839f` yields a calculated 4.78:1 against `#0c1423`.

Exact-head Browser E2E passed 92 tests, 10 skipped, 0 failures. Post-merge Vite CI, CodeQL and Browser E2E all passed on main commit `c9885fc8b99021e448ef8f4cebe8a7733aca44cc`.

Existing automated coverage includes all 24 OQ module routes across 12 viewport widths, mobile keyboard focus trapping/restoration, public mobile navigation and 640/960px zoom-equivalent layout checks. Still outstanding: actual browser zoom interaction, manual screen-reader and real-device sign-off, authenticated end-to-end workflows, visual regression baselines, production browser acceptance, and backend production load/concurrency/soak/SLO measurements.

# Responsive and accessibility coverage correction — 2 January 2027, PR #854

A source recheck confirms the current Playwright suite already automates several checks that older entries below described as pending:

- All 24 OQ module routes are checked across 12 viewport widths from 320px to 1920px.
- The mobile sidebar has keyboard reachability, focus trapping, Escape dismissal and focus restoration checks.
- Public mobile navigation is checked for keyboard operation and post-navigation dismissal.
- The suite includes 640px and 960px CSS viewport equivalents for common 200% zoom scenarios. These are zoom-equivalent layout tests, not a substitute for testing actual browser zoom controls.
- Public homepage responsive behavior is checked at multiple mobile/tablet/desktop widths.
- Axe WCAG 2.1/2.2 A/AA scans cover the public homepage, dashboard shell, knowledge base and module detail at 320px and 1440px.
- PR #854 adds axe scans for the expanded public mobile navigation and expanded dashboard mobile sidebar states. The first run exposed a real sidebar-label contrast defect (4.09:1 against the drawer background); the shared label color was raised to `#71839f` (calculated contrast 4.78:1) rather than suppressing the finding.

Still outstanding: manual screen-reader and real-device sign-off, actual browser zoom interaction, authenticated end-to-end workflows, visual regression baselines, production browser acceptance, and backend load/concurrency/soak/SLO measurements. No backend performance conclusion is inferred from frontend tests.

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

# Current-main engineering checkpoint — 2 January 2027, after PR #849

This checkpoint supersedes older main-branch and CI observations below where they conflict. Historical production observations remain dated and are not proof of the latest commit being deployed.

- **Main commit:** `2ae4c602dd1db1fa0c572bca913ce86b7cd89f2d` (PR #849). The PR's exact-head Vite CI, MongoDB replica-set integration, PostgreSQL migration, CodeQL and Chromium Browser E2E checks passed before merge.
- **Production deployment:** a deployment of this exact main SHA has not been independently verified in this checkpoint. The canonical production URL remains `https://odeiquant.vercel.app`; do not infer production rollout from a GitHub merge.
- **Existing frontend evidence:** the merged browser matrix covers the homepage and all 24 OQ module routes in Chromium, Firefox and WebKit across 12 viewport widths. Automated axe-core WCAG 2.1/2.2 A/AA scans passed for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px.
- **Remaining frontend acceptance:** manual screen-reader and real-device checks, authenticated user workflows, broader route-by-route accessibility coverage, visual regression review and production browser acceptance remain outstanding. Existing automated coverage is not a blanket claim that every frontend issue is fixed.
- **Existing backend responsiveness evidence:** the API responsiveness harness is bounded and GET-only, with strict warm-up parsing and successful HTTP 200 assertions. It is not representative authenticated load/concurrency testing, soak/failure testing, or production SLO certification.
- **Latest backend readiness boundary:** the earlier observed production readiness probe returned HTTP 503 with MongoDB true and authentication/PostgreSQL/application false. Re-probe after a deployment of the current SHA before changing this status.
- **Module acceptance:** 24 module engines and self-checks do not equal 24 fully operational modules. Delivery status remains 24 In Progress / 0 Verified Built until end-to-end acceptance evidence is recorded.

## Required continuation

Continue responsive browser testing at narrow and wide breakpoints, keyboard/focus and screen-reader flows, authenticated route coverage, API concurrency/latency/failure recovery, and deployment-specific smoke tests. Record exact commit, browser/device, viewport, route, test result and any remaining manual acceptance. Never describe a bounded smoke test as a load test or claim production SLO compliance without measured evidence.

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

## Latest acceptance boundary

The responsive browser matrix and automated axe-core checks are merged evidence, not formal WCAG conformance or real-device sign-off. The backend responsiveness harness measures bounded read-only GET endpoints; it is not representative authenticated load testing, soak testing or production SLO certification. The readiness probe remains HTTP 503 as recorded above.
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

## Current-main checkpoint — 2 January 2027, after PR #839

- PR #839 is merged to main as `e4c0b296d0d1ba18291e86098c494d69c76f7236`; its exact-head Vite CI, Browser E2E and CodeQL checks passed.
- PR #839 reconciled seven documentation checkpoints, including this acceptance record, frontend completion, MongoDB native migration/runtime, authenticated deployment gates and whole-ecosystem research/audit.
- PR #830 responsive coverage spans Chromium, Firefox and WebKit across the homepage and all 24 OQ module routes at 12 viewport widths (320–1920 CSS px). PR #834 automated axe-core WCAG 2.1/2.2 A/AA checks and fixed reported contrast, accessible-name and keyboard-scroll-region defects. Manual screen-reader, real-device and formal conformance checks remain open.
- PR #829's bounded GET-only route profiler is a smoke profile, not representative authenticated load testing, soak testing or production SLO certification. Define route-class SLOs and run controlled sandbox workload, concurrency, failure-mode and resource tests before acceptance.
- Production is still on the previously verified older deployment; merged main is not equivalent to deployed production. The last confirmed production probes were `/v1/health` HTTP 200 and `/v1/ready` HTTP 503 `not_ready`. Vercel's rolling daily deployment limit previously rejected a production deployment request with HTTP 402; do not retry before allowance reset or change billing automatically.
- MongoDB production environment names and the least-privilege Atlas runtime principal were configured, but application-to-Atlas connectivity, collection/index initialization, failover, backup/restore and end-to-end reconciliation remain unverified. Keep readiness fail-closed.
- 24 OQ modules remain In Progress / 0 Verified Built; do not equate merged foundations or CI passes with complete module acceptance. Real-money trading and profitability remain unverified and gated.

---

## Current-main / production recheck — 2 January 2027, main 4a11cce

This checkpoint supersedes the older 1 January environment-inventory, deployment-SHA and responsiveness summaries below where they conflict. Historical evidence is retained.

- **Main:** `4a11cce526629baa6621a46b155afd74a023c930`; PR #838 merged the current-main/production evidence refresh.
- **Production:** canonical alias `https://odeiquant.vercel.app` remains on READY deployment `dpl_7DcWLuUoDdPs5snqaFNWRUkptv2r`, built from `5f50ecf717903fceb6c25df71829f032eaaa7232`. Newer main is not deployed; Vercel previously rejected a production deployment API request with HTTP 402 due to the rolling daily deployment allowance. No billing change or bypass was attempted.
- **Direct API check:** `/v1/health` returned HTTP 200; `/v1/ready` returned HTTP 503 `not_ready`. Production predates PR #835 readiness diagnostics.
- **Frontend:** PR #830 added Chromium/Firefox/WebKit responsive route coverage for all 24 OQ module routes at 12 viewport widths (320–1920 CSS px). PR #834 added axe-core WCAG 2.1/2.2 A/AA automated scans at 320px and 1440px for homepage, dashboard shell, knowledge base and module detail, and fixed contrast, accessible-name and keyboard-scroll-region issues. Manual screen-reader, real-device/touch-target and formal conformance acceptance remain open.
- **Backend:** PR #829 added bounded warmup and allowlisted all-module GET route profiling with throughput, latency percentiles and HTTP/network/timeout failure metrics. It is not representative authenticated load testing or production SLO certification.
- **Current Vercel production env inventory (names/types only):** `MONGODB_URI` (sensitive), `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS`, `VERCEL_ALLOWED_PROJECT_IDS`. No secret values were decrypted. Atlas runtime principal `odei_quant_runtime` has `readWrite` on `odei_quant`; app-to-Atlas connection and collection/index initialization remain unverified. PostgreSQL `DATABASE_URL` and OIDC provider configuration are absent.
- **Readiness:** production remains fail-closed; do not mark authenticated production accepted until all dependencies are configured, readiness is 200, and real test-IdP browser lifecycle/negative security tests pass.
- **Trading:** no profitable autonomous forward performance or live-money readiness is established. 24 OQ modules remain In Progress / 0 Verified Built.

## Current-main update — 1 January 2027, main 79bdbad3

- Main's existing `npm run api:responsiveness` remains a bounded, GET-only smoke against `/v1/health` and `/v1/ready`; it measures throughput and p50/p95/p99/max latency and is not a production load/SLO test.
- PR #823 merged as `6d007437869d3074676b5075caa588e5b1310e6d`. The smoke profile now measures the module-report collection by default and supports explicitly allowlisted per-module report routes. It rejects external URLs and non-allowlisted routes before requests. Exact-head Vite CI, Browser E2E and CodeQL passed.
- A readiness HTTP 503 is expected while required production dependencies are absent. Do not use `API_RESPONSIVENESS_REQUIRE_READY=1` against the current production environment as a release gate until owner-configured database and identity dependencies are present.
- The Vercel project inventory currently returns zero environment variables and zero hidden production variables; no production backend performance result is available. Production SLOs must be defined before a benchmark can be accepted.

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

# Frontend and backend responsiveness acceptance

**Status:** acceptance plan; backend performance measurements are not yet evidenced.

## Scope

Responsiveness is a cross-layer property. It includes layout and interaction at supported viewport sizes, plus API and worker latency under normal and stressed workloads. A responsive CSS layout does not prove a responsive backend, and a fast local API probe does not prove production capacity.

## Current verified frontend evidence

- The authenticated browser matrix exercises all 24 OQ module routes at 12 viewport widths from 320px to 1920px in Chromium, Firefox and WebKit. The browser workflow installs all three engines and runs the same responsive route and navigation suite in each.
- The suite checks document/body horizontal overflow, mobile navigation visibility and keyboard reachability, desktop navigation, zoom-equivalent CSS widths, and mobile sidebar focus trapping/restoration.
- PR #810 adds public-homepage overflow assertions at 10 widths (320px–1440px), an accessible mobile menu toggle, keyboard activation, navigation link visibility and menu dismissal after anchor navigation.
- Exact PR-head Vite CI, Browser E2E and CodeQL passed for PR #810; current main push Vite CI, Browser E2E and CodeQL passed after PR #811.

These checks are Chromium automation. They do not establish full WCAG/axe conformance, screen-reader acceptance, Firefox/WebKit behavior, real-device touch behavior, or every authenticated screen and workflow.

## Backend responsiveness — first safe smoke harness

The repository now provides `npm run api:responsiveness` (`scripts/api-responsiveness-smoke.mjs`), with regression coverage in `npm run test:api-responsiveness`. It sends bounded, read-only GET requests to `/v1/health` and `/v1/ready` on an explicitly supplied `API_RESPONSIVENESS_URL`, reports throughput and p50/p95/p99/max latency, status counts and failures, and supports optional explicit p95/readiness gates. It defaults to 60 requests per route, concurrency 10 and a 5-second timeout. It refuses to run without an explicit base URL. This is a health/readiness smoke baseline only, not a representative workload, full load test or SLO certification.

## Backend responsiveness — bounded module workload profile

The read-only harness now supports an optional complete module-report route sweep and explicit warmup:

- Set `API_RESPONSIVENESS_INCLUDE_ALL_MODULES=1` to add `GET /v1/module-reports/OQ-01` through `OQ-24` to the default health/readiness/aggregate-report profile.
- Set `API_RESPONSIVENESS_WARMUP_REQUESTS` to a bounded value from 0 to 1,000 (default 5) to separate initial connection/startup effects from measured requests.
- Each route reports measured HTTP/network/timeout failures, failure percentage, status counts, throughput, and p50/p95/p99/max response latency. Warmup failures are reported separately and fail the smoke run.
- The complete module sweep remains GET-only and route-allowlisted. It does not exercise authenticated mutations, provider writes, broker actions, streaming, or workers.

Example against an explicitly controlled local or preview deployment:

```bash
API_RESPONSIVENESS_URL=https://<controlled-preview-origin> \
API_RESPONSIVENESS_INCLUDE_ALL_MODULES=1 \
API_RESPONSIVENESS_REQUESTS=60 \
API_RESPONSIVENESS_WARMUP_REQUESTS=5 \
API_RESPONSIVENESS_CONCURRENCY=10 \
npm run api:responsiveness
```

A successful run is a reproducible read-only route baseline, not a production SLO certification. Preserve the generated JSON report with the tested commit, deployment, workload settings and environment classification. Do not run against production at elevated concurrency without an approved read-only observation window and explicit rate budget.

## Backend responsiveness — measurements required

The current package scripts and reviewed frontend acceptance register do not provide a reproducible API load/latency baseline. The following must be measured before declaring backend responsiveness accepted:

| Dimension | Required evidence |
|---|---|
| HTTP latency | p50, p95 and p99 by route and status class |
| Throughput | sustained and burst requests/second with workload description |
| Concurrency | bounded concurrent-user/request profiles and saturation point |
| Reliability | timeout, 4xx/5xx, retry, cancellation and partial-failure rates |
| MongoDB | connection-pool wait, checkout timeout, query latency, transaction conflicts and retry rates |
| Workers/queues | enqueue-to-start and end-to-end lag, lease expiry, retry backlog and dead-letter counts |
| Streaming | connection establishment, event delivery latency, reconnect and backpressure behavior |
| Resource behavior | CPU, memory, event-loop delay and graceful degradation |
| Production | same measurements with safe read-only/sandbox workloads and redacted telemetry |

## Required test design

1. Establish route inventory and classify endpoints as public read, authenticated read, mutation, streaming or worker operation.
2. Define workload profiles and service-level objectives per route class; do not invent universal thresholds.
3. Use synthetic tenant/workspace data and sandbox-only integrations. Never send live orders or mutate real financial records during load tests.
4. Capture warm/cold start, steady-state, burst, soak and dependency-failure behavior.
5. Verify bounded timeouts, cancellation propagation, idempotency, retry budgets and graceful overload responses.
6. Correlate request IDs with MongoDB query/transaction spans and worker job IDs without logging secrets or personal data.
7. Run tests against a controlled preview first; production probes must be read-only and explicitly rate-bounded.
8. Publish machine-readable results and compare regressions against the agreed SLOs.

## Release gate

Backend responsiveness is **not accepted** until repeatable measurements, explicit SLOs, regression thresholds, failure-mode evidence and a production-safe observation report are attached. A passing unit suite or Vite build is not a load test.

## Current release boundary

The canonical production alias currently points to deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` built from commit `9209dfa456653154ef69aba3bfb44a16529098b1`. PR #810 public mobile navigation and PR #811 documentation updates are merged on main but newer than this deployment. Promotion and post-deploy route/authenticated acceptance remain separate gates.


## Automated accessibility regression baseline

The browser workflow also runs axe-core WCAG 2.1 A/AA and WCAG 2.2 A/AA checks against the public homepage, dashboard shell, knowledge base and module detail at mobile and desktop widths. The axe suite runs in Chromium; responsive route/navigation behavior remains covered across Chromium, Firefox and WebKit.

A passing automated axe scan does not replace manual keyboard review, screen-reader testing, cognitive accessibility review, real-device touch-target checks or a formal accessibility conformance assessment. Record any excluded rule with its reason and an owner; do not suppress a violation solely to make CI green.


## Current-main and governance correction — 2 January 2027, after PR #851

- Main is now at `6730fbc9266d4855aba8f1214ff16a6292b20c24`; post-merge Vite CI, CodeQL and Browser E2E all passed for this exact commit.
- The latest repository governance audit records `main` as `protected: false` with no required status-check contexts. This supersedes any wording that branch protection is merely unverified. Issue #318 tracks owner-side configuration; the connected integration does not expose a ruleset mutation action.
- The most recent full production sweep remains tied to deployment `dpl_8MFkDrW1RVPSqT3ect2DQgf1Fcig`, source SHA `4f22fdacbe829e97709d602c3a88e4c2f47fb00e`. Do not describe that deployment as containing PR #851 unless a newer deployment is independently verified.
- Application readiness remains HTTP 503; authenticated production acceptance is outstanding.

### Backend responsiveness execution boundary

The existing smoke tests and browser E2E runs establish route behavior and responsive layout regressions, not backend throughput or production responsiveness. Do not invent p95/p99 targets. Establish route-class SLOs first, then collect bounded preview/sandbox measurements for latency percentiles, throughput, concurrency, error/timeout rates, MongoDB pool/transaction waits, worker lag, event-loop/resource behavior, cold starts, bursts, soak and dependency-failure recovery. Production observation must remain read-only and rate-bounded until an approved safe workload window exists. Store machine-readable results with commit, deployment, environment and workload metadata.

### Frontend acceptance still outstanding

The 320–1920px Chromium route matrix and selected cross-browser navigation checks do not replace authenticated workflow testing, real-device touch/keyboard review, 200% zoom, manual screen-reader testing, Firefox/WebKit full-route coverage, reduced-motion review, slow-network/offline recovery, or performance budgets. Record failures as reproducible defects with route, viewport, browser, console/network evidence and exact commit; do not suppress accessibility findings solely to pass CI.


## Current-main refresh — 2 January 2027

- PR #859 merged as `9150c55b266f5ccd89693a1ec79eedc60966c481`; its exact PR head passed Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL. On the merge commit, Vite CI, MongoDB replica-set integration and PostgreSQL migration tests passed; Browser E2E and CodeQL were still running at the time of this refresh.
- No production deployment of the merge commit was verified. The canonical production alias must be re-probed after any deployment; a merged commit or READY preview is not production evidence.
- The current automated responsive suites remain evidence of tested routes/viewports only. Manual real-device, touch-target, screen-reader, 200% zoom, reduced-motion, slow-network/offline and authenticated end-to-end acceptance remain open.
- The GET-only API responsiveness harness remains a smoke/profile tool. No representative production throughput, concurrency, soak, saturation, MongoDB pool/transaction latency, worker lag or route-class SLO acceptance is claimed.
- Do not use CI pass rates as a proxy for backend responsiveness or authenticated production readiness. Preserve workload, environment, commit and deployment metadata with every future measurement.


## Backend responsiveness contract correction — 2 January 2027

- The bounded API smoke harness now requires valid JSON object responses from every allowlisted health/readiness/module-report route. It rejects HTTP 200 SPA/HTML fallback responses, malformed/non-JSON bodies and JSON bodies larger than 1 MiB, and reports invalid response counts.
- It treats valid JSON HTTP 503 from `/v1/ready` as optional only when `API_RESPONSIVENESS_REQUIRE_READY` is disabled, including per-route warm-up. Strict readiness still fails on 503.
- Any failed or invalid non-readiness API route (aggregate or individual module report) now fails the overall smoke even if the health route passes. Regression tests cover each false-green/failure mode.
- This improves smoke-test correctness; it is not a production latency/load/SLO measurement.


## Production probe after API smoke-contract correction — 2 January 2027

- The deployed source remains PR #861 merge SHA `b245bfdc486d9746f869785b4dacd58967c0193a`; PR #864 is merged in main but not yet deployed because Vercel rejected the production deployment request with HTTP 402 `api-deployments-free-per-day` (24-hour retry window).
- Canonical production homepage, `/v1/health`, aggregate module reports and OQ-01 module report return HTTP 200. Health and report routes return JSON. `/v1/ready` remains HTTP 503 with MongoDB true and authentication/PostgreSQL/application false.
- The smoke-harness fix is merged and exact-head tested, but production does not yet contain it. Do not use the older deployed smoke behavior as evidence that HTML fallback responses are detected until the new main SHA is deployed.
- The 90-source main documentation manifest is not yet on production; production still serves 89 entries. The new lifecycle HTML path currently falls through to the SPA shell. Recheck after the Vercel quota window.


## Post-PR #869 verification — 2 January 2027

- Current main commit: `81d6ac317d04631281a7d54859bcc8ff9fd5d07d` (PR #869).
- Exact-main Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests all completed successfully.
- Vercel production deployment `dpl_2DRJDhjZMgmBXBb7NrwALNLo92io` is READY and identifies the same main commit.
- Vercel runtime-error aggregation returned no runtime errors for the selected 24-hour window. A 30-minute production error/fatal log query returned no matching records. This is not a substitute for request-level monitoring, load testing or SLO evidence.
- Existing 24-route × 12-viewport automated coverage and API JSON-contract smoke tests remain the verified automated responsiveness baseline. Manual device, screen-reader, zoom/touch-target, authenticated user journey, backend concurrency/saturation/soak, recovery and production SLO acceptance remain open.
- The current deployment being READY means the deployment completed; it does not mean application readiness or all OQ modules are operational. Preserve the fail-closed readiness gate until authentication, PostgreSQL-dependent workflows and application checks are resolved.


## Current-main API contract checkpoint — 2 January 2027, PR #871

- PR #871 merged as `a21447cd56f85b497c980ce4f895b2d00e8808fd`. Its exact PR head `a136b338706011a9cf3d563f7632b5e363f107f4` passed Vite CI, Browser E2E (Chromium job) and CodeQL before merge.
- The API responsiveness smoke harness now validates route-specific JSON contracts: `/v1/health` requires `status: "ok"`; `/v1/ready` accepts only `ready` or `not_ready` and validates an optional `checks` object; `/v1/module-reports` requires an object summary and modules array. Other module report routes continue to require a JSON object.
- Regression tests reject HTTP 200 malformed health JSON and aggregate module reports without the required modules array. This closes a false-green gap in the bounded GET-only smoke harness.
- Post-merge main Vite CI, Browser E2E and CodeQL were still running when this checkpoint was prepared; their completion must be recorded separately.
- The latest independently verified production deployment remains `dpl_2DRJDhjZMgmBXBb7NrwALNLo92io`, built from `81d6ac317d04631281a7d54859bcc8ff9fd5d07d` (PR #869). It does not include PR #871. Do not claim production contains this change until a deployment of the merge commit or a later descendant is verified.
- The existing responsive evidence remains the 24-module-route × 12-viewport automated matrix. Manual real-device, screen-reader, actual browser zoom, authenticated workflow, backend load/concurrency/soak/recovery and production SLO acceptance remain outstanding.
