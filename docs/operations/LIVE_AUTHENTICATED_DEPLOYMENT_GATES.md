# Production authentication and deployment recheck — 2 January 2027, after PR #867

This is the newest live operational snapshot. Older checkpoints below are historical and must not be used as current state where they conflict.

## Verified source and CI

- Main is now `f81974abf763baede947403a951e3e7dbf502781` (PR #867 merged).
- PR #867 exact-head Vite CI, Browser E2E and CodeQL all passed before merge.
- New main-commit Vite CI, Browser E2E and CodeQL were still running at the time of this snapshot. Do not mark post-merge CI complete until their exact-SHA results are read back.
- Repository source inventory and manifest are 94 Markdown/YAML entries, 94 paths and 94 unique HTML destinations. The current production deployment still serves the earlier 89-entry manifest.

## Live production and deployment

- Canonical origin: `https://odeiquant.vercel.app`.
- Latest inspected READY production deployment: `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL`, source SHA `b245bfdc486d9746f869785b4dacd58967c0193a`.
- Current main is newer than the deployed production SHA. No production deployment of PR #867's main commit is verified.
- Homepage and `/v1/health`: HTTP 200.
- `/v1/ready`: HTTP 503; `mongodb=true`, `authentication=false`, `postgres=false`, `application=false`.
- `/v1/module-reports` is an informational capability/self-check endpoint, not production readiness or module acceptance.
- Vercel runtime error aggregation for the prior 24 hours returned no errors; recent 30-minute error/fatal logs returned no records. This does not establish performance or reliability SLOs.

## Production environment metadata (names only; no secret values)

A Vercel project environment listing with decryption disabled returned exactly four production variables:

- `MONGODB_URI` (sensitive; value not retrieved)
- `MONGODB_DATABASE`
- `ADMIN_ALLOWED_ORIGINS`
- `VERCEL_ALLOWED_PROJECT_IDS`

The inventory reported no hidden production environment variables. No `DATABASE_URL` and no OIDC provider variables were present.

The current MongoDB browser-login path requires a complete provider configuration including `OIDC_ISSUER`, `OIDC_CLIENT_ID`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL`, `OIDC_CLIENT_SECRET`, `OIDC_AUTHORIZATION_ENDPOINT`, `OIDC_TOKEN_ENDPOINT`, `OIDC_JWKS_URI`, `OIDC_REDIRECT_URI`, `OIDC_STATE_ENCRYPTION_KEY`, `OIDC_STATE_ENCRYPTION_KEY_ID`, and an explicit `OIDC_REQUIRED_ACR` or `OIDC_REQUIRED_AMR` MFA policy. Optional endpoint-origin and timeout controls are documented in runtime code.

These values are issuer-specific and security-sensitive. They cannot be safely invented or replaced with a development identity provider. No credentials were decrypted, generated, changed or committed. Authentication must remain unavailable until the operator provisions a real trusted issuer/client and its secret/key material through an approved secret-management path.

## Why production readiness remains closed

- MongoDB connectivity is healthy.
- PostgreSQL is not configured in production, but current runtime still composes PostgreSQL-backed control-plane services for some workflows (including Notice Board lifecycle and MAC Vercel sync). This is an architectural migration blocker, not a reason to add an arbitrary PostgreSQL URL or silently bypass required stores.
- OIDC is not configured, so authentication readiness is false.
- The application readiness aggregator correctly remains false.

Do not force readiness to true, remove authentication checks, silently fall back to in-memory storage, or change the fail-closed gate. Complete the MongoDB-native control-plane store migrations with transaction, audit, authorization, idempotency and recovery parity; separately provision the real OIDC trust configuration; then validate authenticated browser journeys and promote a fully tested release.

## Remaining independent acceptance

- Deploy the current-main 94-page HTML library and verify every manifest destination in production.
- Complete MongoDB-native Notice Board and MAC request/approval/configuration/sync runtime cutovers without losing existing data or audit history.
- Complete authenticated OIDC/session/workspace lifecycle and role-based API acceptance.
- Complete frontend manual device/screen-reader/zoom and authenticated-flow checks.
- Complete authenticated backend concurrency, load, soak, recovery and latency SLO testing.
- Keep OQ-01–OQ-24 at their evidence-based status; passing engine self-checks do not satisfy module-level acceptance.
- Keep live-money trading disabled until broker, risk, ledger, reconciliation and independent forward-performance acceptance is complete.

---

## Latest main and production deployment reconciliation — 2 January 2027

- Current main: `c9885fc8b99021e448ef8f4cebe8a7733aca44cc` after PR #853 and PR #854.
- Post-merge Vite CI, CodeQL and Browser E2E: all passed.
- Latest verified production deployment remains `dpl_7VoMh3ze6uUyn1ayUaDdg9s2xkNx`, source SHA `7df68dce86d9a030b3bf07b5fd81ebd46adbf997`. No production deployment for current main has been verified; PR #854 preview attempts were rejected by Vercel's free daily deployment cap. Do not equate merged main with deployed production.
- Production homepage, `/v1/health`, and `/v1/module-reports` return HTTP 200. `/v1/ready` returns HTTP 503 with checks: MongoDB true, authentication false, PostgreSQL false, application false.
- The documentation manifest has 89 sources and 89 unique HTML destinations. The current production manifest and the two docs updated by PR #852 were fetched successfully; the prior full deployed sweep remains 89/89 HTTP 200 on the earlier verified deployment.
- Main branch protection is disabled (`protected: false`); issue #318 remains owner-side.
- No production credentials were decrypted or changed, no paid plan/quota was changed, and no live trading control was enabled.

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

# Current production/authentication gate checkpoint — 2 January 2027, after PR #847

This is the newest operational snapshot in this document. It supersedes earlier main/deployment/readiness observations below where they conflict; older checkpoints remain historical.

- **Main:** PR #846 merged as `3d4142b8799f5395f5d1daaa11b289a33346b9e2`; PR #847 merged as `5db9418a3c975151c0edd7745cf9743298b48985`.
- **Production:** Vercel READY deployment `dpl_7ksaYXU1LBbHDQvJdd4u7gHj4eXQ`, built from exact main SHA `5db9418a3c975151c0edd7745cf9743298b48985`, alias `https://odeiquant.vercel.app`.
- **Live probes:** `/v1/health` HTTP 200; `/v1/module-reports` HTTP 200; `/v1/ready` HTTP 503 with `authentication=false`, `postgres=false`, `mongodb=true`, `application=false`.
- **MongoDB:** PR #847 fixed the tenant membership index-name conflict; production readiness now confirms MongoDB initialization. This is not full replica-set, failover, backup/restore or domain acceptance.
- **Authentication:** the production environment inventory has no `DATABASE_URL` or OIDC provider configuration. Secret values were not decrypted. A real authenticated production browser lifecycle remains unverified.
- **Module acceptance:** 24 OQ modules remain In Progress / 0 Verified Built. Live trading and profitability are not established.
- **Safety:** keep readiness fail-closed and live trading disabled until all real identity, data, provider, risk and operational gates pass.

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

# Current production/authentication gate recheck — 2 January 2027

This checkpoint supersedes the older production inventory/deployment observations below where they conflict. Historical records remain.

- Canonical production alias `https://odeiquant.vercel.app` is on READY deployment `dpl_7DcWLuUoDdPs5snqaFNWRUkptv2r`, built from `5f50ecf717903fceb6c25df71829f032eaaa7232`. Current main is `4a11cce526629baa6621a46b155afd74a023c930`; the newer code is not deployed.
- Latest production observations: `/v1/health` HTTP 200; `/v1/ready` HTTP 503 `not_ready`. The deployed code predates PR #835 readiness diagnostics.
- Vercel production env inventory (names/types only): `MONGODB_URI` (sensitive), `MONGODB_DATABASE`, `ADMIN_ALLOWED_ORIGINS`, `VERCEL_ALLOWED_PROJECT_IDS`. No values were decrypted. Atlas principal `odei_quant_runtime` has `readWrite` on `odei_quant`; app-to-Atlas connection remains unverified. PostgreSQL `DATABASE_URL` and OIDC provider config are not present.
- Vercel blocked the previous production deployment request with HTTP 402 due to the rolling daily deployment allowance. No billing or security change was made.
- Frontend evidence: 24 OQ routes × 12 widths across Chromium, Firefox and WebKit; axe-core WCAG 2.1/2.2 A/AA automated scans at 320px and 1440px for homepage, dashboard shell, knowledge base and module detail. Manual screen-reader, real-device and formal conformance remain open.
- Backend evidence: bounded read-only health/readiness/module-report profile only. No authenticated production load/SLO certification.
- Authentication remains unverified. Do not mark the lifecycle accepted until owner-controlled OIDC/KMS/DB/trusted-origin dependencies are configured, readiness returns 200, and real test-IdP browser plus negative security tests pass.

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

# ODEI Quant — live authenticated deployment gates

**Status: blocked before first live deployment.** This document is an evidence-based checklist, not a claim that deployment or provider configuration has occurred.

## Verified current state

- The Vite frontend and Node API runtime exist in the repository.
- The runtime includes PostgreSQL-backed opaque browser sessions, CSRF enforcement, workspace selection, RBAC, OIDC authorization-code client/callback abstractions and session bootstrap.
- Production readiness now fails closed unless PostgreSQL, trusted browser-session security and a complete injected browser OIDC login adapter are present (PR #225).
- The default server entrypoint starts \`createServerRuntime()\` without injecting the OIDC login factory.
- The OIDC runtime factory requires injected KMS encryption/decryption and confidential-client secret-provider capabilities.
- The Vercel team has no Git-linked project, no Git origin connection and no ODEI Quant deployment records.
- Creating the Git-linked Vercel project failed because the Vercel account must first add a GitHub Login Connection.
- The repository now contains a Vercel project configuration and Node.js API function entrypoint (merged PR #227), but the Vercel team still has no linked ODEI Quant project or deployment. A static Vite deployment by itself cannot run the authenticated Node API.

## Frontend environment label

The Vite build maps Vercel's built-in `VERCEL_ENV` (`development`, `preview`, or `production`) into the public shell label automatically. Outside Vercel, the optional `VITE_APP_ENV` value is the fallback. A non-development build with no valid label displays `UNVERIFIED`; it must not default to `DEVELOPMENT`. This value is display metadata only and must never contain a credential or other secret.

## Deployment sequence

1. **Connect GitHub to Vercel.** In the Vercel account, add the GitHub Login Connection and authorize access to helloinnovators5/ODEIQuant-. Recheck team Git deployment context before creating the project.
2. **Link the project.** Create the Vercel Git-linked project for the repository, confirm Vite framework/build/output settings, and verify preview deployment before promoting a production release.
3. **Deploy and verify the API runtime.** The Vercel Node.js Function entrypoint and \`/v1/*\` rewrite are already implemented in merged PR #227. Verify them in a linked preview deployment, including request body limits, timeouts, cookies, origin handling and cold-start/database connection behavior.
4. **Provision server-side dependencies.** Supply production PostgreSQL and migrations, approved KMS encryption/decryption, a confidential-client secret provider, exact OIDC issuer/client/authorization/token/JWKS endpoints, exact HTTPS callback URI, trusted browser origins, allowed endpoint origins, and explicit ACR/AMR MFA policy. Do not expose any of these credentials in \`VITE_*\` variables or source control.
5. **Compose browser OIDC.** Inject \`createAdminOidcRuntimeLogin\` into the runtime through the deployment's trusted server-only composition. Verify the OIDC transaction migration is applied and KMS AAD/key-reference handling works against the real provider.
6. **Prove readiness.** \`/v1/ready\` must return not-ready until all required services are configured and healthy. Verify it returns ready only after PostgreSQL and required provider dependencies pass health checks.
7. **Run real browser acceptance.** Test MFA login, state/nonce/PKCE, callback, Secure HttpOnly session cookie, CSRF, reload restoration, workspace membership and role isolation, revoked membership, session expiry, logout/revocation, unauthenticated denial, and tenant boundary tests.
8. **Prove ecosystem lifecycle.** Exercise each OQ module with its actual providers and required evidence; MAC approval to execution and audit; actual Vercel env sync and drift recovery; demo fixture seed/reset in isolated non-production workspaces; monitoring, incident response, rollback and post-deploy smoke tests.

## Explicit blockers and safety rules

- **Vercel GitHub Login Connection:** requires account owner action; do not retry Git project creation until connected.
- **KMS and client-secret provider:** deployment owner must provide approved implementations and credentials through server-only secret management. Do not invent keys, client secrets, OIDC values or production URLs.
- **API hosting adapter:** implemented and unit-tested in PR #227; deployment-level routing, cookies, request streaming, runtime health and cold-start behavior remain unverified until the Vercel Git connection is restored and a preview is deployed.
- **Provider acceptance:** unit tests and deterministic workbench fixtures are not proof of live provider integration.
- Keep live trading disabled throughout preview and production acceptance. Do not promote or enable order execution until a separately approved, fully tested release gate is satisfied.


## Vercel API adapter implementation update (14 December 2026)

Merged PR #227 adds \`api/[...path].mjs\`, the Vercel Node.js Function adapter, \`vercel.json\` API rewrites and request-path regression tests. The production API client now defaults to same-origin requests when no separate API URL is configured. This closes the repository's initial API-entrypoint gap but does not itself deploy the service or configure browser authentication.

The remaining external blocker is the Vercel GitHub Login Connection. Once linked, deploy a preview and verify \`/v1/health\` and fail-closed \`/v1/ready\`. Do not promote until the server-side PostgreSQL/KMS/OIDC composition and real browser acceptance pass.


## SPA routing implementation update — PR #230

Merged PR #230 adds a Vercel SPA fallback rewrite to `/index.html` after the API rewrite for `/v1/*`. This preserves the Node API route and supports direct browser navigation/refresh on Vite client-side routes. A regression test protects the rewrite ordering. PR Vite CI, PostgreSQL migration tests and CodeQL passed (91 test files / 768 tests, production build, zero dependency vulnerabilities).

The Vercel project is still not linked because the GitHub Login Connection is absent. Deployment-level route, cookie, authentication, readiness and browser smoke tests remain outstanding.


## Continuation checkpoint — main ab103300c7e1900574b21e57981ea8abc246ea27

- Current main was re-inspected against the repository at this commit. The Vite CI, PostgreSQL control-plane migration tests, and CodeQL workflows for this exact push commit all completed successfully.
- The connected Vercel team `helloinnovators5-9220` still reports zero Git origin connections and zero linked projects. A fresh project search returned zero ODEI projects, and the deployment list returned zero deployment records. This is an account/deployment blocker, not a CI failure.
- The Vercel function entrypoint `api/[...path].mjs` still composes `createServerRuntime()` without injecting `createAdminOidcRuntimeLogin`. The OIDC factory requires approved server-side KMS encrypt/decrypt and confidential-client secret-provider capabilities, plus exact issuer/client/endpoint/origin/MFA configuration. These must not be guessed or moved into public Vite variables. Readiness must remain fail-closed until the trusted composition is configured.
- Historical module snapshot (superseded by the current checkpoint above): the register then reported **24 total; 12 In Progress; 12 Not Started; 0 Verified built**. The current production module-report API now reports all 24 delivery statuses as In progress; none is Verified built. Deterministic calculations, UI coverage and CI success are not substitutes for provider-backed and deployed acceptance evidence.
- MAC Vercel sync execution/secret resolver, synthetic demo fixture seed/reset, real OIDC/browser and tenant-isolation acceptance, provider-backed acceptance for each applicable module, and deployment smoke/security/accessibility/performance/rollback evidence remain open. Live trading remains disabled pending its separate qualification and authorization gates.
- No open pull requests were returned by the repository's current open-PR search at this checkpoint.

**Next execution:** reconnect GitHub in Vercel Account Settings → Login Connections and authorize `helloinnovators5/ODEIQuant-`; then re-check the team context, create/link the Vercel project, deploy a preview, inject the approved server-only production dependencies, and run the real-browser and provider acceptance gates. Do not claim a live deployment before those steps are evidenced.
