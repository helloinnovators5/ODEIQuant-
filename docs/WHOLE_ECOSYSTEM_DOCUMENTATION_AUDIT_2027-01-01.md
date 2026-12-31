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


### Vite + Nitro preview and MongoDB control-plane checkpoint — 31 December 2026

- Root cause of the earlier Nitro build error: the repository's existing `server/` tree is an ODEI domain-code root and must not be used as Nitro's module-discovery root. Nitro now scans the isolated `nitro-server/` tree; the bridge remains in `server/nitro/` and the API route delegates to the existing hardened Node HTTP handler.
- Vercel preview deployment `dpl_fDHWEsJH2adZxdn8C6PSSLruE1Hg` reached READY and emitted `.vercel/output/functions/__server.func` with the Nitro route bundle and MongoDB/PostgreSQL runtime dependencies. The preview returned `application/json` from `/v1/health` (HTTP 200, `{"status":"ok"}`) rather than the SPA HTML. This is the first verified serverless API route deployment.
- The same preview returned `/v1/ready` as HTTP 503 JSON `{"status":"not_ready"}`, `/v1/auth/session` as `loginAvailable:false`, and `/v1/auth/workspaces` as HTTP 503 `SESSION_SECURITY_UNAVAILABLE`. This is expected fail-closed behavior while the server environment is unconfigured; it is not production readiness.
- A Vercel project environment-variable inventory returned zero configured variables (including no hidden production variables). Consequently there is no configured MongoDB URI, OIDC provider/client configuration, or remaining transitional PostgreSQL connection. The project needs secure provider integrations/configuration before readiness can pass. Do not invent credentials, use browser scraping for account secrets, or put credentials in source control/chat.
- A MongoDB Atlas connector is available to connect and inspect the user's existing Atlas account/cluster. Connection is a user action; no cluster or database credential has been created or connected by this code change.
- The Nitro Web Request → Node HTTP bridge now enforces the existing maximum 1 MiB raw webhook body limit before dispatch and forwards the platform socket metadata rather than trusting client-supplied forwarding headers. Oversized requests receive a 413 JSON response.
- MongoDB-native opaque browser sessions and CSRF hashes, session revocation, transaction-bound audit and workspace selection are now wired into the Mongo runtime. Production control-plane services select MongoDB when configured; PostgreSQL session/workspace/RBAC fallback is limited to non-production without MongoDB. Full OIDC login transaction/state migration, invitations, identity provisioning and remaining domain repository migration are still open.
- Latest exact-head CI is pending. The initial Vite CI attempt on this branch found formatting-only differences in six new/updated files; the branch-specific bootstrap job now runs the repository formatter and pushes those corrections before the strict validation job. Do not claim CI success until the updated exact-head run completes.

### Autonomous trading / real-money execution checkpoint — 31 December 2026

- The execution gateway still has no provider-certified adapter. Its structural contract requires `describe`, `getBalance`, `getOrder`, `placeOrder`, `cancelOrder` and `reconcile`; structural method presence is not broker certification.
- Public VT Connect material describes institutional FIX connectivity and onboarding. It does not establish that the user's retail account has a self-service FIX/REST API. The official VT Markets EU FAQ describes MT4/MT5 automation via Expert Advisors. Obtain the actual contracting entity, written API eligibility, FIX/MT5 specifications, sandbox environment, account permissions and credentials from the broker before implementing a production adapter.
- The paper workflow remains synthetic and does not call broker order methods. Buy-entry reservations exist; authoritative per-instrument position inventory and exit reservations remain missing, so sell/close/reduce cannot be promoted.
- The 15% drawdown, 3% daily loss, three-position ceiling and attached-stop requirements remain the intended hard limits. No independently reproducible unseen-data profitability evidence or broker reconciliation evidence is accepted at this checkpoint.
- Live execution remains disabled. No real-money order submission, repeatable net profitability or autonomous trading completion is claimed.

### Latest exact-head validation and invitation UI checkpoint — 31 December 2026

- Current feature branch head: `89309bb19e2f962bcdf974bdbf56928d044b4020`.
- Vite CI passed on this exact head: **146 test files / 1,517 tests**, lint, format, blueprint verification, type-check, Vite + Nitro production build and dependency audit (**0 vulnerabilities**).
- Browser E2E passed **9/9 Chromium tests** on this exact head, including JSON health/readiness route behavior, 1 MiB request body limit, desktop navigation, 320px/mobile and tablet overflow, all 24 module deep links, keyboard navigation, and invitation-token fragment cleanup/body-only transmission.
- MongoDB replica-set integration tests passed on this exact head.
- PostgreSQL migration tests passed on this exact head.
- CodeQL was still running at the last status check; do not mark it complete until the workflow reports success.
- Workspace invitation APIs now include authenticated list/create/revoke routes, requiring an authenticated session, selected workspace, workspace_admin role and CSRF validation for mutations. The Members tab has a create-invitation form, pending-invitation list, one-time link display/copy and revocation. An invite acceptance page moves the token from the URL fragment into the POST body, clears it from browser history, and initiates OIDC without placing the token in the provider URL.
- Invitation delivery is **not configured**. The UI provides a one-time link for an administrator to send through an approved secure channel; no email is sent. The invite acceptance callback, Mongo OIDC transaction store and membership provisioning code are present, but require a configured MongoDB Atlas cluster, KMS key, OIDC provider and authenticated production smoke tests before acceptance can be considered operational.
- Atlas infrastructure discovery found one organization, no existing projects in that organization, and no clusters. A project named **ODEI Quant** was created (`6b35c886d3f52bde82ebca9b`). No cluster was created because the cloud provider and desired region have not been selected. No database user or network allowlist has been created.
- Vercel deployment API reached its free daily deployment quota (HTTP 402) during the latest preview attempt. The earlier preview checkpoint still proves Nitro can emit a serverless API function and serve JSON health/readiness routes, but the newest invitation UI and latest runtime changes have not been redeployed to preview. Do not claim latest-head live preview or production promotion.
- The Vercel project previously had zero environment variables. Production MongoDB and OIDC configuration remain unconnected until the Atlas cluster, database user, restricted network path, and OIDC/KMS secrets are provisioned.


## Latest implementation and verification checkpoint — 31 December 2026

### Documentation-library reconciliation

The current feature branch contains **87 Markdown/YAML documentation sources and 87 HTML manifest entries**, with zero missing source entries and zero orphan manifest entries. This includes the MongoDB-native control-plane migration and workspace-member-management documents added after the 85-document mainline audit snapshot above. The existing generator produces a standalone HTML edition for each manifest entry and checks source/manifest/output consistency during build.

### Vite + Nitro backend

- `vite.config.ts` now registers the Nitro Vite plugin.
- `nitro.config.ts` explicitly sets `serverDir: "./nitro-server"`; the existing ODEI `server/` domain tree is not scanned as Nitro modules.
- `nitro-server/routes/v1/[...path].ts` delegates `/v1/*` to the hardened existing Node HTTP server through a bounded Web Request/Node bridge.
- The API smoke suite verifies that `/v1/health` and `/v1/ready` return JSON rather than the SPA shell, and checks the 1 MiB request-body boundary.
- The invite-flow E2E test verifies that the token stays in the browser fragment, is removed from the visible URL, and is sent only in the POST body before redirecting to the OIDC provider.

### MongoDB-native OIDC and invitation flow

- MongoDB runtime now exposes the OIDC transaction collection and indexes.
- Browser sessions and workspace resolution are bound to exact OIDC issuer + subject; CSRF state is stored as digests, and session operations are audited.
- OIDC transaction state is encrypted with AES-256-GCM and context-bound AAD. The OIDC client secret and encryption key are read only from server environment variables.
- The verified OIDC callback can accept an invitation digest from the consumed encrypted transaction, require a verified email and matching issuer, atomically provision the identity/membership, consume the token and write audit evidence.
- Authenticated workspace-admin endpoints now list, create and revoke pending invitations. The UI offers one-day invitation links and an acceptance page.
- Email delivery/resend, active-member listing and suspension UI, session invalidation on membership changes, and legacy administrator issuer backfill remain outstanding.

### Trading and real-money execution

- The paper-qualification module now supports independent Ed25519 evidence verification over canonical walk-forward and paper-session evidence. The private key remains outside ODEI.
- It enforces 5-year walk-forward evidence, 30-day forward testing, transaction-cost accounting, four regimes, 15% drawdown, 3% daily loss, at most three positions, attached stops, reconciliation and recovery evidence.
- A live-review request requires independent approvers, MFA, a scoped live credential, broker sandbox certification, account ownership, authoritative inventory, reconciliation, recovery and kill-switch evidence.
- `liveExecutionAuthorized` remains hard-coded false. The signed-evidence verifier is not yet connected to a production signing pipeline/evidence store; no independently signed profitable result is supplied. No provider-certified live adapter, funded account or real-money order submission is available.
- VT Connect's public API offering is institutional FIX connectivity; general permission to use MT4/MT5 Expert Advisors is not proof of retail API entitlement. The VT Markets programme document records the provider-channel boundaries and required written onboarding.

### Exact-head automated verification

At branch commit `89309bb19e2f962bcdf974bdbf56928d044b4020`:

- Vite CI passed: **146 test files / 1,517 tests**; lint, format, blueprint verification, type-check, Nitro production build and dependency audit passed (zero vulnerabilities).
- Browser E2E passed **9/9 Chromium tests**, including API health/readiness JSON, responsive viewports, all 24 module routes and the invite-token POST flow.
- MongoDB replica-set integration passed.
- PostgreSQL control-plane migration tests passed.
- CodeQL passed on the exact documentation-updated head `20742b67be77e6e1b4f617a242a6b5328fd6e96f`.

### Deployment and production boundary

The latest preview deployment attempt was rejected by the Vercel deployment API with HTTP 402 rate/quota exhaustion (100 deployments/day). No Vercel CLI is installed in the execution environment, so no alternate deployment was attempted. The Vercel project framework setting remains Vite.

A previous preview checkpoint verified that Nitro emitted a real function: `/v1/health` returned JSON 200, while `/v1/ready` returned JSON 503/not-ready. That is an older checkpoint, not a deployment of the latest branch code.

The production custom domain remains on the older `main` deployment. The last production probes showed `/v1/health`, `/v1/ready`, `/api/v1/health` and `/api/v1/ready` returning SPA HTML instead of JSON. Vercel currently has zero environment variables configured, so MongoDB, OIDC and other production integrations are not connected. Do not claim production backend health or authenticated member access.

### Whole-ecosystem status remains unchanged

The authoritative OQ register remains **24 In Progress / 0 Verified Built**. The latest branch improvements do not change acceptance status for all modules. Remaining parallel lanes include MongoDB canonical cutover and operations, MAC/MAD and Vercel sync, Notice Board delivery, market-data licensing/freshness, research orchestration, execution/risk/settlement, Developer Platform, WooCommerce/WordPress, Telegram, PQC/Solana, billing/institutional workflows, security and production deployment.

Do not infer autonomous profitability, production member onboarding, live broker connectivity or real-money readiness from passing tests or a preview checkpoint.


## Owner reaffirmation — MAC multi-provider hosting/deployment control plane and autonomous trading

The owner has explicitly reaffirmed that the MAC requirement includes all environment-variable management, hosting management across providers (including Vercel, Namecheap, Bluehost and Hostinger), and all supported deployment types. This supersedes any narrow interpretation of MAC as a Vercel-only environment-variable synchronizer. The complete provider-neutral architecture, security invariants, current gaps and acceptance gates are recorded at the top of `docs/IMPLEMENTATION_STATUS.md` on the engineering branch. Current Vercel worker foundations do not constitute multi-provider support; Namecheap, Bluehost and Hostinger adapters remain unverified/unimplemented.

The owner has also reaffirmed autonomous profitable trading and real-money execution as an active priority. The complete evidence requirements are recorded in the same implementation-status section. Existing synthetic paper execution, buy-entry reservations and broker-certification scaffolding do not establish profitability or live readiness. Sell/close/reduce remains blocked pending authoritative inventory; no certified live adapter, repeatable net risk-adjusted return evidence or production broker reconciliation is established. Live order submission remains disabled until every stated legal, provider, risk, data, reconciliation, independent-evidence and release gate passes.
