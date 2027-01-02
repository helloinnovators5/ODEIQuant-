# Current-main and whole-docs recheck — 2 January 2027, after PR #868

This is the latest checkpoint and supersedes earlier current-status statements below wherever they conflict. Earlier dates and counts are retained as historical evidence.

- **Main:** `171847489583c1c2910857b3721153e0aa161563`. PR #868 merged. Exact-main Vite CI, Browser E2E and CodeQL passed.
- **Documentation:** all 94 manifest-listed Markdown/YAML source files were fetched and scanned. The manifest contains 94 entries and 94 unique HTML destinations; no missing or stale manifest paths were found. The content scan looked for TODO/FIXME/XXX markers, potentially overstated production/live-trading language and outdated 85/87/88/89 inventory counts. Older count matches occur in historical snapshots and require dated-context interpretation; they are not current inventory.
- **Production:** canonical origin `https://odeiquant.vercel.app`; latest inspected deployment remains `dpl_2AhxL947cwKMmLJS5CTEDGN1M3uL` built from `b245bfdc486d9746f869785b4dacd58967c0193a`, behind main. The production manifest still has 89 entries. Homepage and health return 200; readiness returns 503 (MongoDB true, authentication/PostgreSQL/application false).
- **Frontend:** the automated responsive matrix covers OQ-01–OQ-24 at 12 widths (320–1920px), with browser and keyboard/focus coverage. Complete manual device, screen-reader, touch-target and authenticated production acceptance remains outstanding.
- **Backend:** bounded GET-only API smoke checks validate JSON contracts. Authenticated concurrency, throughput/latency baselines, saturation, database pool/worker contention, soak, recovery and production SLO acceptance remain outstanding.
- **Developer Platform correction:** `/v1/developer/workbench/*` is already Bearer API-key protected with the `workbench:read` scope and durable quota consumption through `authorizeAndConsume`. Tests exist in `server/app.test.mjs` and `server/modules/developer-api-keys.test.mjs`. Earlier documentation/issue text claiming there was no public Developer API-key middleware was incorrect. Remaining work concerns broader API coverage, entitlements, billing-grade metering, portal/SDK/OAuth/service-account features, webhook lifecycle and production acceptance.
- **Module acceptance:** OQ-01–OQ-24 remain 24 In Progress / 0 Verified Built. No live execution or profitable autonomous trading claim is made.

---

# Current frontend/backend acceptance checkpoint — 2 January 2027, after PR #847

- Production Vercel deployment READY: `dpl_7ksaYXU1LBbHDQvJdd4u7gHj4eXQ`, exact main SHA `5db9418a3c975151c0edd7745cf9743298b48985`, canonical alias `https://odeiquant.vercel.app`.
- Live health and module-report endpoints return HTTP 200. Readiness remains HTTP 503 with MongoDB true, but authentication, transitional PostgreSQL and application checks false.
- Merged responsive browser coverage includes the homepage and all 24 OQ routes across Chromium, Firefox and WebKit at 12 viewport widths. Automated axe-core WCAG 2.1/2.2 A/AA checks cover homepage, dashboard shell, knowledge base and module detail at 320px and 1440px.
- PR #846 fixes the API responsiveness warm-up integer parser and verifies successful HTTP 200 responses for each warmed route.
- Outstanding frontend acceptance: real authenticated journeys, manual screen-reader and real-device checks, representative authenticated load/concurrency, soak/failure testing and production SLO certification.
- All 24 OQ modules remain In Progress / 0 Verified Built. Route coverage, self-checks and CI are not end-to-end module acceptance.

This checkpoint supersedes older deployment and responsiveness observations below where they conflict.

---

# Current-main frontend/backend responsiveness checkpoint — 2 January 2027, main 4a11cce

This checkpoint supersedes earlier responsiveness and production statements below where they conflict.

- PR #829 merged bounded backend route profiling: warmup, optional all-24-module GET route sweep, throughput and latency percentiles, HTTP/network/timeout failures and per-route failure rates. This is a read-only smoke profile, not authenticated representative load testing or SLO certification.
- PR #830 merged responsive browser coverage across Chromium, Firefox and WebKit for all 24 OQ module routes at 12 viewport widths (320–1920 CSS px).
- PR #834 merged automated axe-core WCAG 2.1/2.2 A/AA scans for homepage, dashboard shell, knowledge base and module detail at 320px and 1440px, plus fixes for muted-text contrast, public brand-link accessible name and keyboard-focusable/labelled scrollable table regions.
- Outstanding frontend acceptance: manual screen-reader testing, real devices/touch targets, full authenticated workflow coverage and formal conformance review.
- Outstanding backend acceptance: authenticated representative workloads, sustained/concurrent load, queue/worker and database-pool behavior, production latency percentiles and defined SLO verification.
- Production is still on older commit `5f50ecf`; `/v1/health` returned 200 and `/v1/ready` returned 503. Newer main is not deployed because the Vercel daily deployment API allowance previously rejected a production deployment request with HTTP 402.
- Do not interpret the browser matrix or smoke harness as proof that all frontend/backend responsiveness defects have been eliminated.

# Current-main responsive acceptance checkpoint — 1 January 2027, commit 79bdbad3

- Exact-main Vite CI, Browser E2E and CodeQL passed.
- Existing Chromium route matrix covers OQ-01–OQ-24 at 12 widths from 320px to 1920px, plus mobile sidebar keyboard focus trapping/restoration and 200%-zoom-equivalent CSS widths.
- Public homepage checks cover overflow and navigation at 10 widths from 320px to 1440px, including keyboard-open and close-after-navigation behavior.
- Coverage remains partial: no full axe/WCAG audit, screen-reader run, Firefox/WebKit suite, physical-device/touch-target audit, actual browser zoom run, slow-network/offline acceptance or complete authenticated production journey is evidenced.
- Backend smoke on main checks health/readiness only. PR #823 is open and extends it to safe module-report GET routes; its exact-head checks are not yet accepted. No production latency/throughput/SLO measurement is claimed.
- Production canonical alias is on deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` (commit `9209dfa456653154ef69aba3bfb44a16529098b1`), behind main. The Vercel project currently has no environment variables, so production readiness remains correctly fail-closed.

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

# Frontend and backend responsiveness checkpoint — 1 January 2027, main 9209dfa

- Exact-main Browser E2E passed on commit `9209dfa456653154ef69aba3bfb44a16529098b1`.
- `e2e/responsive-layout.spec.mjs` covers OQ-01 through OQ-24 at 12 widths (320, 360, 390, 414, 600, 680, 768, 900, 1024, 1280, 1440 and 1920 CSS px), checks document/body horizontal overflow, validates mobile navigation visibility and keyboard reachability at 320px, desktop navigation at 1440px, 200%-zoom-equivalent widths 640/960px and mobile sidebar focus trapping/focus restoration.
- `src/styles.css` includes responsive shell/sidebar/navigation/table/form layout rules; `src/components/PublicHome.css` supplies the public homepage responsive layout. The current E2E responsive matrix is strongest on the authenticated module routes and navigation.
- **Not yet fully accepted:** public-homepage responsive assertions at every breakpoint, all authenticated screens beyond the module route matrix, actual browser zoom rather than CSS-width approximation, multiple browser engines/real devices, automated WCAG/axe coverage, full keyboard/screen-reader acceptance, API latency under load, backend throughput, websocket/stream responsiveness, and production-authenticated cross-layer journeys.
- Current production Vercel deployment `dpl_7fdcADZ9LW2PTYhc9rurpJfoBXax` is READY on main and has canonical alias `odeiquant.vercel.app`; route-level production probes and authenticated journey are not verified here.

# Current frontend and backend acceptance checkpoint — 31 December 2026

This checkpoint supersedes the older dated summaries below; they remain as historical evidence.

- The documentation library currently indexes **87 Markdown/YAML source documents**, not 85. `docs/library-manifest.json` and `docs/README.md` agree; `npm run build` recursively checks exact source/manifest parity and verifies every standalone HTML output.
- PR #767 corrected Nitro API routing. The last direct production probe recorded in issue #329 returned JSON `/v1/health` HTTP 200 and JSON `/v1/ready` HTTP 503 (`not_ready`). Do not treat process liveness as dependency readiness.
- PR #773 merged as `f2a78a4cef008816b583eba71131cc4a43ac413f`. Production readiness now requires the transitional PostgreSQL services, composed browser OIDC/session lifecycle, initialized native MongoDB runtime and successful MongoDB ping. Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL all passed post-merge.
- PR #769 merged the Chromium responsive matrix: all 24 module routes at 12 viewport widths (320–1920px), root/body horizontal-overflow assertions, mobile navigation keyboard reachability and desktop navigation checks. It fixed a 1px OQ-12 overflow at 320px.
- Responsive acceptance is **partial**, not complete: full WCAG/axe and screen-reader testing, comprehensive keyboard/focus review, touch-target audit, Firefox/WebKit and performance/slow-network checks remain open. PR #780 now adds 200%-zoom-equivalent widths and mobile focus-trap/keyboard-dismissal assertions. The Workspace Members UI and scoped responsive CSS are still on divergent PR #761 and are not part of the merged matrix.
- **PR #780 merged** as `2b8507c9222e805c3aeaa4cc7324af6f6d0d32f6`: adds all-24-route Chromium checks at 640px and 960px CSS widths (200%-zoom-equivalent layouts) plus mobile sidebar focus trapping, keyboard wrap, Escape dismissal and focus restoration. Exact-head Vite CI, Browser E2E and CodeQL passed. Post-merge Vite CI passed; Browser E2E and CodeQL were running at the last checkpoint.
- **PR #781 merged** as `a773c6df92509d40ccf93f634b25103b6ccc6f2b`: MongoDB-native transactional workspace invitation store and runtime composition. Exact-head Vite, Browser E2E, MongoDB replica-set, PostgreSQL migration and CodeQL all passed. This is a persistence foundation only, not a complete authenticated invitation workflow.

- PR #774 reconciled the implementation register, whole-ecosystem documentation audit and MongoDB migration record with current-main evidence. Its exact-head Vite CI, Browser E2E and CodeQL passed before merge; post-merge verification is tracked in issue #329.
- Vercel confirms the latest production alias is READY on main commit `a773c6df92509d40ccf93f634b25103b6ccc6f2b` (PR #781). Fresh probes: `/v1/health` 200 JSON; `/v1/ready` 503 `not_ready`; `/v1/auth/session` unauthenticated with login unavailable; `/v1/auth/oidc/start` 503 `OIDC_LOGIN_UNAVAILABLE`. The latest MongoDB invitation-store runtime foundation is deployed, but authenticated production acceptance remains blocked.

## Production deployment recheck — 31 December 2026, 11:02 UTC

Vercel now reports the production alias READY on main commit `a773c6df92509d40ccf93f634b25103b6ccc6f2b` (deployment `dpl_FFLCZdiu4Uw9sTcJyhwKvGfDwGa7`), which includes PR #781's MongoDB invitation-store runtime composition. Fresh probes against `https://odeiquant.vercel.app` after that deployment returned:
- `/v1/health`: HTTP 200 JSON `{"status":"ok"}`.
- `/v1/ready`: HTTP 503 JSON `{"status":"not_ready"}`.
- `/v1/auth/session`: HTTP 200 JSON `authenticated:false, loginAvailable:false, selectedWorkspaceId:null`.
- `/v1/auth/oidc/start`: HTTP 503 `OIDC_LOGIN_UNAVAILABLE`.
- `/v1/module-reports`: HTTP 200; 24 engines and 24 passing self-checks, with all module delivery statuses still `In progress`.

This confirms the latest merged source is deployed and the API remains live. It does not mean MongoDB runtime connectivity, OIDC login, invitation delivery, authenticated membership management or readiness is operational. Preserve the 503 fail-closed gate.

- The module catalogue remains **24 In Progress / 0 Verified Built**. Frontend route coverage and isolated adapter tests do not establish whole-module operation, profitable autonomous trading or live-order readiness.

See [the current implementation register](IMPLEMENTATION_STATUS.md) and [holistic documentation audit](WHOLE_ECOSYSTEM_DOCUMENTATION_AUDIT_2027-01-01.md) for the full parallel programme and evidence boundaries.

---

# Latest cross-layer checkpoint — 1 January 2027

This checkpoint supersedes the older dated snapshots below; they remain as historical evidence.

- The repository contains a Vite/React/TypeScript frontend, module screens/workbenches, permission-gated MAC workflows, registry-backed MAD surfaces, and production-build Chromium coverage.
- PR #747 and #751 have now merged after rebase and all four applicable exact-head workflows passed for each. PR #749 and #750 also merged with all five relevant exact-head workflows passed.
- The documentation library now contains 85 source entries, with build-time HTML generation and exact manifest/source/output coverage validation.
- Frontend and authenticated production acceptance remain incomplete: Vercel GitHub Login Connection and ODEI project binding are missing; configured production OIDC/KMS/database dependencies, tenant isolation, accessibility, performance, rollback and runtime health evidence remain outstanding.
- The module catalogue remains 24 In Progress / 0 Verified Built. Frontend coverage is not module acceptance.

See [the current implementation register](IMPLEMENTATION_STATUS.md) and [holistic documentation audit](WHOLE_ECOSYSTEM_DOCUMENTATION_AUDIT_2027-01-01.md) for authoritative current status.

---

# Latest cross-layer checkpoint — 29 December 2026

PR #606 is merged as `9c8e89a022c2e226044a124292001ca2994b5b8a`. It adds a first-class, permission-gated Developer Platform & Commerce workspace, connected to the existing workspace-scoped Developer API-key lifecycle and WooCommerce store-registry endpoints. The final PR head passed Vite CI (format, lint, type-check, all tests and production build), Browser E2E and CodeQL. The new frontend supports API-key listing, issue, rotate and revoke; one-time secret display; WooCommerce store registration using opaque secret-manager references; store inventory and active/suspended controls. It does not implement product/order synchronization, webhook delivery/retry operations, reconciliation, live provider certification or complete commerce acceptance.

PR #607 is merged as `4e49b292a570c66f6edd8e8934aad94ffece3ff7`. MAC now displays configured Vercel target IDs, sync state and last-synced timestamps, while continuing to hide opaque secret references. Its exact-head Vite CI, Browser E2E and CodeQL all passed. Helper text now accurately describes the existing Vault KV v2 sync worker as implemented but not deployed/configured against a linked ODEI project.

The application shell now has seven primary destinations. This is incremental frontend integration, not whole-ecosystem completion. The OQ catalog remains 24 workstreams in progress / 0 Verified Built; authenticated production deployment remains unverified.

# Latest cross-layer checkpoint — 28 December 2026

PR #599 is merged with OQ-05 OHLCV batch integrity and non-fabricating gap diagnostics; Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed on the exact PR head. PR #598 is merged with durable OQ-13 walk-forward experiment recording; all four exact-head and all four post-merge workflows passed. PR #597 is merged with the five-year walk-forward review gate; all four exact-head and post-merge workflows passed. PR #596 adds the supervised MAC Vault-to-Vercel sync worker; production targets and KMS references remain unsupported. The 24 OQ workstreams remain in progress / 0 Verified Built; authenticated production deployment is not verified.

# ODEI Quant — Whole-Frontend Completion Register

**Baseline:** `main` at `0c2672c6e26493a2be8fcd68fcfe2d1ff4d11318` (28 December 2026)  
**Scope:** the complete Vite/React/TypeScript frontend, including every OQ-01–OQ-24 screen and the MAC/MAD control-plane surfaces.  
**Purpose:** an evidence-based work register. This document does not mark a feature complete merely because a screen, route, button, mock, or API contract exists.

## Current verified frontend foundations

| Surface | Verified repository evidence | State |
|---|---|---|
| Application shell | Vite, React and TypeScript app; seven primary destinations | Implemented |
| Responsive navigation | Sidebar rail/drawer, mobile bottom navigation, persisted collapse preference | Implemented; browser/device QA still required |
| Routing | Validated hash routes, direct module links, history and role-aware redirects | Implemented |
| Module registry | All 24 OQ entries, filtering/status views and module drill-down | Implemented as frontend surface |
| Module screens | OQ-01 through OQ-24 share evidence and workbench presentation; authenticated detail screens show server-persisted status, owner, runtime health and acceptance evidence references, linking only safe HTTPS references (PRs #185, #188) | Screens implemented; module acceptance remains separate; evidence provenance and the contents of external references still require independent verification |
| Workbenches | Deterministic read-only request interface, validation, abort-on-unmount and stale-result protection; UI explicitly states that no provider is called (PR #186); all 24 UI default payloads are now executed against their matching server calculation engines in integration tests (PR #195) | Frontend forms and server calculation contracts are verified together; external provider capability remains separate and must be evidenced per module |
| MAD | Delivery overview, evidence-backed totals, five-state overall module distribution and health surface | UI implemented; status distribution uses authenticated registry data when connected and is explicitly labelled local baseline otherwise (PR #191); authoritative totals require authenticated API |
| MAC | Approval queue, configuration inventory and demo-data controls | Approval submission/decision/cancellation, synthetic dataset enable/disable/show/hide/remove, MAC variable metadata approval and Vercel sync-approval requests are connected to audited server operations (merged PR #173); sync-state visibility is now surfaced; deployed Vercel worker execution and fixture seeding/reset remain outstanding |\n| Developer Platform | Permission-gated API-key inventory, issue, rotate and revoke controls; one-time secret display, tenant/workspace-scoped APIs (merged PR #606) | Frontend lifecycle connected to existing audited endpoints; server scope allowlists, external SDK/docs, usage analytics and live client acceptance remain separate work |\n| WooCommerce | Workspace-scoped store inventory, registration using opaque secret-manager references, active/suspended controls (merged PR #606) | Store-registry frontend integrated; product/order sync, webhook dispatch/retry, reconciliation, and provider certification remain outstanding |
| OIDC | Server-managed authorization-code start/callback, opaque HttpOnly session and CSRF cookie contract, session restoration and logout UI | Frontend/session contract integrated (merged PR #175); deployment remains gated on PostgreSQL session storage, trusted origins, OIDC adapter, KMS and client-secret providers plus live issuer acceptance |
| Role/workspace UI | Authenticated navigation and role summary consume `/v1/admin/permissions`; MAC actions are independently gated by server grants, and page access checks require the relevant queue/inventory prerequisites. Local role preview is available only before authentication. Workspace discovery/selection uses session-bound PostgreSQL memberships | Global MAC permission snapshot and per-action gates integrated (merged PRs #171, #180, #181); selected workspace membership role now drives module/dashboard access and workbench capability (merged PR #183). Deployed forbidden-route acceptance and deeper tenant-scoped MAC grant resolution remain outstanding |
| Demo-data preview | Local bundle is explicitly labelled preview-only when no server snapshot exists; authenticated inventory and governed lifecycle controls are used when available | Implemented safeguard |
| Tests | Vitest/component tests for shell, routes, role menus, navigation, workbench lifecycle, acceptance-evidence summaries and evidence-cell states; parameterized matrix covers all 24 module detail screens and all 24 workbench forms (PR #193); a cross-layer test runs every frontend default payload through its corresponding real server engine (PR #195) | 87 test files / 732 tests passed on PR #195; PostgreSQL migration/integration workflow, CodeQL, lint, format, typecheck, build and dependency audit passed; full real-browser, accessibility and deployed acceptance remains outstanding |

## End-to-end integration gates

The following are not to be represented as operational until the corresponding server behavior exists, is reachable from the deployed frontend, and passes end-to-end tests.

| ID | Frontend capability | Current evidence / limitation | Completion gate |
|---|---|---|---|
| FE-01 | OIDC sign-in and callback | SPA uses server-managed authorization-code start/callback, HttpOnly session/CSRF cookies, session restoration and logout (PR #175) | Configure the server OIDC adapter, PostgreSQL session store, trusted origins, KMS and client-secret providers; then run live issuer sign-in, callback, expiry, refresh and logout browser tests |
| FE-02 | Server-authoritative identity, workspace roles and permissions | GET `/v1/admin/permissions` returns distinct database role-assignment grants; authenticated app navigation and role summary use that snapshot, while local preview is hidden (merged PR #171); individual MAC actions are gated by their dedicated server grants (merged PR #180), and unusable action-only pages are blocked (merged PR #181) | Bind grants to the selected tenant/workspace membership (not only global role assignments); reconcile UI permission vocabulary with backend RBAC and test forbidden routes/API calls against live accounts |
| FE-03 | Workspace/tenant selection | The SPA uses the server-managed session API; workspace discovery provides UUID keyset pagination (100 per page), and the selector loads additional pages using the same HttpOnly session cookie (merged PR #175). The discovery route now returns the selected membership role required by the selector (merged PR #197). OIDC sign-in remains disabled until the server injects its approved KMS and client-secret providers and trusted issuer configuration | Verify deployed OIDC issuer/client/redirect configuration, cookie attributes, multi-page discovery, revoked-membership handling, selection persistence and tenant isolation in browser/integration tests |
| FE-04 | MAD authoritative dashboard | Frontend validates API totals and the 24-module registry; dashboard shows counts for Not started, In progress, Blocked, In review and Verified built, labelling local baseline data when the authenticated registry is unavailable (PR #191) | Verify all displayed totals/statuses against persisted registry and ensure unavailable data never falls back to a misleading success state in deployed browser tests |
| FE-05 | Module evidence | Read-only module reports and per-module self-checks exist; authenticated module detail displays authoritative registry status, owner, runtime health and safe HTTPS evidence links (PRs #185, #188); the authenticated registry shows distinct required evidence coverage from 0/6 to 6/6 (PR #189) | Verify provenance and resolvability of evidence references; confirm referenced build/test/provider results; distinguish local deterministic checks from production integration |
| FE-06 | Module workbench | Shared UI calls the stateless deterministic API and is explicitly labelled provider-free/read-only (PR #186) | Verify each of 24 request/response schemas, loading/error/empty states, cancellation and numerical correctness; integrate and test real provider-backed capabilities separately for modules that require them |
| FE-07 | MAC environment inventory and metadata management | Metadata reads are masked; `environment_variable.set` requests use independent approval and transactionally upsert the metadata registry with an opaque secret reference, increment version and reset sync state | Verify RBAC grants, deployed create/update/versioning, secret-reference masking and no-plaintext behavior; actual secret values remain in the external secret manager and Vercel execution remains separate |
| FE-08 | Vercel environment sync | Audited approval requests use opaque secret references, CSRF, idempotency and the project allowlist (PR #169). A supervised worker now claims approved requests with renewable leases, resolves Vault KV v2 references and applies Development/Preview environment updates through the Vercel API (merged PR #596) | Worker code and tests exist, but no linked ODEI project or live credentials are configured; production targeting and KMS references are unsupported. Deploy and observe the worker, verify drift/reconciliation and rollback, then test approved sync end to end. Project linking is blocked because the Vercel account has no GitHub Login Connection; connect GitHub under Vercel account Login Connections before retrying. Approval submission alone is not a Vercel sync |
| FE-09 | MAC approval lifecycle | Queue read, server-side create/decision/cancel routes, PostgreSQL service and MAC create/approve/reject/cancel UX are integrated (PR #166) | Verify two-person separation of duties, permissions and audit outcomes against the configured identity provider and deployed PostgreSQL service; add request-detail UX if required by operator acceptance |
| FE-10 | Demo-data lifecycle | PostgreSQL-backed enable/disable/show/hide and confirmed soft-removal are implemented with dedicated permissions, CSRF, idempotency and transactional audit (merged PR #168); seed/reset are deliberately unavailable because no synthetic fixture provider is configured | Connect a real isolated fixture provider for seed/reset; verify operations and removal in deployed integration tests; ensure no tenant/customer/production data is touched |
| FE-11 | Health/readiness | Public liveness and readiness probes are displayed | Validate real deployment probes, dependency degradation, timeout, retry and recovery states |
| FE-12 | Accessibility | Semantic roles and accessible labels are covered in component tests | Run axe/WCAG review, keyboard-only workflows, focus management, contrast and screen-reader checks |
| FE-13 | Responsive/browser QA | Responsive styles and mobile navigation tests exist | Run real-browser tests at supported breakpoints and browsers; verify overflow, dialogs, tables, forms and touch targets |
| FE-14 | Security UX | Client avoids plaintext secrets and role UI is labelled preview | Verify no token/secret leakage, safe error messages, CSRF behavior, permission-denied states and session cleanup |
| FE-15 | Performance/reliability | Request cancellation and stale-response guards exist in workbench | Measure production bundle, route load, API latency, repeated navigation, offline/reconnect and long-running request behavior |
| FE-16 | Deployment configuration | OIDC issuer, client-secret and KMS configuration are server-side; the SPA no longer requires public `VITE_OIDC_*` settings | Verify server-only secret provisioning, trusted-origin/redirect allowlists, CSP, asset paths and deployed smoke tests. Git-backed Vercel project creation remains blocked until the Vercel account has a GitHub Login Connection |
| FE-17 | Developer Platform | Merged PR #606 adds a first-class, permission-gated workspace for API-key inventory, issue, rotate and revoke; one-time secret display; server-scoped API access | Complete scope catalog/documentation and SDK onboarding, usage/quota analytics, key audit timeline, production client acceptance and deployed permission tests; server allowlists remain authoritative |
| FE-18 | WooCommerce ecosystem | Merged PR #606 adds tenant/workspace-scoped store inventory, registration with opaque secret-manager references, and active/suspended controls | Implement and verify product/catalog and order sync, webhook ingress/delivery/retry, event reconciliation, idempotent imports, provider error handling, secret rotation and live store certification; store registration is not a complete WooCommerce integration |

## Whole-frontend acceptance checklist

- [ ] Every primary destination works by mouse, keyboard and direct URL.
- [ ] Every OQ-01–OQ-24 screen renders correct module identity, status, evidence, workbench fields and access state.
- [ ] Every tab has a useful empty, loading, error and populated state where applicable.
- [ ] Every interactive control either performs its documented action or is explicitly unavailable with a reason; no decorative/fake controls.
- [ ] OIDC sign-in, callback, sign-out, expired session and unauthorized API response are tested against the real configured identity provider.
- [ ] Server membership and tenant/workspace scope—not local role preview—control access.
- [ ] MAD totals reconcile exactly with the authoritative module registry.
- [ ] MAC inventory, approvals, environment sync and demo-data lifecycle reflect real server state and operation outcomes.
- [ ] Secret values never enter browser responses, logs, URLs, analytics or rendered error messages.
- [ ] All 24 workbench contracts have deterministic tests and provider-backed integration tests where providers are required.
- [ ] Responsive, accessibility, cross-browser, security and performance acceptance suites pass.
- [ ] Production deployment smoke tests pass and rollback behavior is documented.

## Evidence and status rules

1. A route or screen is **frontend implemented**, not an accepted module.
2. A deterministic/local calculation is **local test evidence**, not live market/provider integration.
3. A documented OpenAPI operation marked `contract-only` is **not implemented**; a frontend caller cannot make it operational.
4. An unavailable API source must remain visibly unavailable; it must not be replaced with invented zeroes or a success state.
5. A feature becomes **verified** only after implementation, automated tests, integration tests and recorded acceptance evidence all pass.
6. Do not place secret values in Vite `VITE_*` variables; they are bundled into client assets.

## Immediate execution sequence

1. Connect the GitHub Login Connection in Vercel, then create/link the `odeiquant` Git project, configure server-only secrets and deploy the verified `main` release to the intended `odeiquant.vercel.app` domain. No project was created because Vercel currently reports no GitHub namespace/login connection.
2. Deploy and operate the existing Vault-to-Vercel environment-sync worker for Development/Preview, verify drift/reconciliation, and document unsupported production/KMS paths (FE-08).
3. Connect the isolated synthetic fixture provider for demo seed/reset and verify tenant-safe enable/disable/show/hide/remove lifecycle (FE-10).
4. Complete WooCommerce product/catalog and order synchronization, webhook delivery/retry and reconciliation, and provider certification (FE-18).
5. Complete Developer Platform scope discovery/documentation, SDK onboarding, usage/quota analytics and production-client acceptance (FE-17).
6. Complete deeper tenant/workspace grant resolution and deployed forbidden-route/API tests (FE-02), then run the 24-module screen/workbench matrix against an authenticated deployed browser session.
7. Run accessibility, security, performance, cross-browser and recovery/rollback acceptance; reconcile MAD and this register against evidence.
8. Update this register with exact PRs, test runs and deployment evidence; remove no gate without evidence.

**Current conclusion:** the repository contains a substantial frontend foundation, but the whole frontend is not yet operationally complete. This register deliberately separates implemented presentation from outstanding end-to-end behavior so completion can be measured without omissions or false positives.


## Continuation checkpoint — 13 December 2026

This checkpoint supersedes earlier baseline dates or CI evidence where they differ.

### Current main and CI evidence
- Main commit inspected: `6809b7a8aee08565f7647ed78a456f5bd0440a53`.
- Vite CI: [run 49150554341](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49150554341) — completed successfully on this commit.
- CodeQL: [run 49150554442](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49150554442) — completed successfully on this commit.
- Latest recorded broad frontend test count remains PR #195 evidence of 87 test files / 732 tests. Do not present that count as a fresh run on this checkpoint unless CI evidence confirms it.
- The inspected repository has Vitest/jsdom component and app-shell tests, including parameterized coverage for every workbench spec. Its package manifest has no browser automation script or Playwright dependency/configuration, and no root `playwright.config.ts` exists. Real-browser acceptance remains open; jsdom tests are not a substitute.

### Current Vercel account observation
- Read-only Vercel deployment-context inspection returned one Hobby team, `helloinnovators5-9220`, with zero linked Git projects and zero Git origin connections.
- A project search for `ODEI` returned no projects in that team.
- The inspected Vercel account therefore cannot currently be treated as linked to an ODEI Quant Git project. Establish the GitHub Login Connection in Vercel before creating or reusing a Git-linked project. No project was created and no deployment was attempted in this checkpoint.
- Do not place credentials in Vite variables or repository files. Vercel environment values and the MAC secret-reference workflow must remain server-side and separately governed.

### Immediate execution queue
1. Establish the Vercel account's GitHub Login Connection, then re-check linked projects and create/reuse the ODEI Quant Git project only after repository identity and target team are confirmed.
2. Add and run real-browser acceptance against preview deployments: auth/session lifecycle, workspace switching, route/history access, all 24 module screens/workbenches, MAC approvals/configuration/demo controls, mobile breakpoints, keyboard/focus and accessibility.
3. Complete deployed OIDC + PostgreSQL session configuration and tenant/workspace-scoped authorization tests.
4. Implement and verify the approved Vercel sync worker and synthetic-only fixture provider; MAC sync requests and demo lifecycle metadata must not be described as execution or seed/reset.
5. Reconcile the authoritative 24-module server registry and acceptance evidence before changing module completion counts.

### Evidence rule
The successful CI checks above validate the repository's configured automated checks only. They do not establish production identity configuration, live tenant isolation, provider connectivity, Vercel project linkage, browser accessibility, Vercel sync execution, demo fixture seeding, or production readiness. Keep those gates open until independently verified.


## Continuation checkpoint — PR #206 merged

- Main now includes PR #206 at merge commit `4b71793adf391631a62c412b548cd906bd10e6b0`: protected deep links are preserved while the server-managed session identity and authoritative permission snapshot restore.
- PR Vite CI [run 49155982263](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49155982263) passed.
- PR CodeQL [run 49155982261](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49155982261) passed.
- Post-merge main Vite CI [run 49156579762](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49156579762) and CodeQL [run 49156579812](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49156579812) were started and were still in progress at the time of this checkpoint. Their outcomes must be recorded after completion.
- This route-restoration fix does not close FE-01/FE-02: live OIDC deployment, workspace-scoped grant resolution, revoked-membership handling and tenant-isolation acceptance remain open.
- The frontend remains not fully accepted: real-browser, accessibility, responsive, deployed identity, provider integration, Vercel execution and isolated demo-fixture gates remain open as listed above.


## Continuation checkpoint — PR #210 merged (13 December 2026)

**Current main baseline:** `8a771b1394fe84e133ef7d9f1168cef3e3cc8d9b` (PR #210 merge commit `8a771b1394fe84e133ef7d9f1168cef3e3cc8d9b`).

- PR #210 merged: [bound asynchronous identity token lookup](https://github.com/helloinnovators5/ODEIQuant-/pull/210).
- Identity token acquisition now has a 15-second timeout before API request execution; caller abort is preserved; token-provider errors remain generic and non-sensitive.
- Regression coverage added for stalled token lookup and caller cancellation.
- PR Vite CI: [49164404960](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49164404960) — passed; 89 test files / 747 tests, production build passed, dependency audit zero vulnerabilities.
- PR CodeQL: [49164404953](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49164404953) — passed.
- Post-merge main Vite CI: [49164947152](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49164947152) — passed.
- Post-merge main CodeQL: [49164947209](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49164947209) — passed.
- `package.json` still has no Playwright/browser automation dependency or browser-test script, and `playwright.config.ts` is absent. Real-browser route, identity, workspace, module, accessibility and responsive acceptance therefore remains an open gate.
- No production OIDC provider, Vercel sync worker, linked ODEI Quant Vercel project, or synthetic fixture seed/reset provider is proven by these checks. Keep these release gates open.

This is a reliability improvement to the frontend identity/API boundary; it does not constitute whole-frontend operational acceptance.


## Continuation checkpoint — PRs #214 and #215 merged (14 December 2026)

**Current main baseline:** `1f14c79a8988334dfb4c0f186dfa6d3f1682a76f`.

### Verified frontend changes and CI
- PR #214 merged: [reset workbench state when changing modules](https://github.com/helloinnovators5/ODEIQuant-/pull/214). The workbench is keyed by module identity, so module-specific input state does not leak across direct navigation. PR Vite CI [49211233798](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49211233798) and CodeQL [49211233827](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49211233827) passed.
- PR #215 merged: [accurately disclose workbench API requests](https://github.com/helloinnovators5/ODEIQuant-/pull/215). The UI now states that calculations are sent to the stateless ODEI Quant API; it no longer claims they run without network access. PR Vite CI [49212306211](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49212306211) passed with 89 test files / 750 tests, production build passed, and dependency audit reported zero vulnerabilities. PR CodeQL [49212306244](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49212306244) passed.
- Post-merge main Vite CI [49212448379](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49212448379) and CodeQL [49212448422](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49212448422) both passed.

### Current integration status — supersedes older statements in this register
- The authoritative module catalog still defines 24 modules: 12 In progress, 12 Not started, and 0 Verified built. The frontend's module screens, workbench forms and deterministic contract tests do not change module acceptance status.
- MAC configuration-variable metadata and governed sync-request submission exist. A submitted sync request is not a Vercel environment update: the approved execution worker, server-side secret resolver, project allowlist/deployment verification and linked ODEI Quant Vercel project remain unverified.
- Demo-data inventory and enable/disable/show/hide/remove metadata operations are backed by the PostgreSQL registry when the configured runtime has a database. These operations do not create/reset fixture records. A synthetic-only seed/reset provider and end-to-end isolation verification remain outstanding. Do not represent lifecycle metadata changes as fixture seeding.
- Approval request creation and independent decisions are server-backed through the configured PostgreSQL service; deployed OIDC/session and production tenant/workspace authorization still require environment-level acceptance.
- The default `server/index.mjs` calls `createServerRuntime()` without injecting a trusted OIDC login adapter. Production browser sign-in therefore still requires deployment identity configuration and a trusted adapter/factory.
- The repository's current package manifest has no Playwright/browser automation dependency or browser-test script. Real-browser acceptance, cross-browser checks, mobile breakpoints and accessibility/focus testing remain open.
- No live-trading activation is implied or authorized by these frontend checks. Keep live execution disabled pending the separate risk, provider, account, compliance and release gates.

### Remaining frontend completion gates
1. Establish a real OIDC deployment and verify callback, session restoration, expiry, logout, CSRF and revoked membership with deployed PostgreSQL-backed identity.
2. Verify selected-workspace permission resolution and tenant isolation using multiple real tenant/workspace identities.
3. Add and run browser-level route, module, workbench, approval, MAC/MAD and mobile/accessibility suites against a preview deployment.
4. Complete the Vercel GitHub project connection and the server-side approved sync worker/secret resolver; prove drift detection, retry, audit and rollback without exposing secrets.
5. Implement synthetic fixture seed/reset with strict synthetic-only tenant/workspace isolation and verify it end to end.
6. Reconcile provider-backed integration and six-category acceptance evidence for each OQ module; do not mark a module Verified built without all required evidence.
7. Run deployed smoke, security, performance and rollback acceptance and record exact evidence here.

This checkpoint corrects older descriptions in this document where later merged server work changed the integration state. It does not declare the whole frontend complete.


## Verification checkpoint — PRs #218 and #219 (14 December 2026)

The current main baseline is `36c669c4b59c9f2b3a5f51575e6056d79840a99f`. PR #218 closes a sign-out race in authenticated admin snapshot reads: a response started before sign-out is invalidated before privileged snapshots are cleared. PR #219 closes the corresponding workspace-selection race: a delayed selection response cannot restore the selected workspace role or trigger a privileged refresh after a session change.

- PR #218: [merged](https://github.com/helloinnovators5/ODEIQuant-/pull/218); Vite CI [49215005765](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215005765) passed (89 test files / 756 tests, production build, zero dependency vulnerabilities); CodeQL [49215005746](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215005746) passed; both post-merge main checks passed.
- PR #219: [merged](https://github.com/helloinnovators5/ODEIQuant-/pull/219); Vite CI [49215305815](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215305815) passed (89 test files / 757 tests, production build, zero dependency vulnerabilities); CodeQL [49215305791](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215305791) passed. Post-merge main Vite CI [49215507282](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215507282) and CodeQL [49215507246](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49215507246) both passed.

The authoritative module catalog remains 24 total, 12 In progress, 12 Not started and 0 Verified built. These auth race fixes improve frontend session isolation; they do not satisfy module provider integration or acceptance. Production OIDC deployment, tenant/workspace isolation acceptance, browser/mobile/accessibility suites, Vercel sync execution, synthetic fixture seed/reset, provider-backed module acceptance and deployed release verification remain open.


## Verification checkpoint — PR #220 (14 December 2026)

The main baseline now includes PR #220 merge commit `03e0f7784347f92eb162d29faee7079ced146fda`. The sign-out handler now invalidates pending admin requests, immediately clears authenticated permission/workspace state and privileged snapshots, switches the local presentation to the least-privileged workspace-viewer role, and restricts navigation to the dashboard only during the explicit pending sign-out transition. Generic initial identity checks retain their normal navigation behavior.

- PR #220: [merged](https://github.com/helloinnovators5/ODEIQuant-/pull/220).
- PR Vite CI [49218848864](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218848864): 89 test files / 758 tests passed; production build passed; dependency audit reported zero vulnerabilities.
- PR CodeQL [49218848870](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218848870): passed.
- Post-merge main Vite CI [49218993532](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218993532) and CodeQL [49218993558](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49218993558): passed.

The authoritative module catalog remains 24 total, 12 In progress, 12 Not started and 0 Verified built. PR #220 improves frontend session isolation only; it does not complete provider-backed module acceptance or the remaining production integration gates.


## Verification checkpoint — PR #223 (14 December 2026)

PR #223 is merged as `bd4b7a8c76faed74bd9bbf8c45a4fc68a6e48ee6`. Failed server-managed logout now clears the previous administrator identity label and keeps privileged navigation locked. This is deliberate: if the logout request fails, the server session may still be active, so the SPA must not restore privileges from the locally persisted role-preview setting. An explicit subsequent sign-in starts a new transition.

- PR Vite CI [49219467449](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219467449): 89 test files / 759 tests passed; production build passed; zero dependency vulnerabilities.
- PR CodeQL [49219467480](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219467480): passed.
- Post-merge main Vite CI [49219605183](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219605183) and CodeQL [49219605188](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49219605188): pending verification at checkpoint time.

Module acceptance remains 24 total, 12 In Progress, 12 Not Started and 0 Verified built. No provider-backed module acceptance is implied by this session-state fix.


## Live authenticated deployment gate — 14 December 2026

PR #225 is merged as \`9443334767a0ece665a4132aa46f69fa17edb851\`. Production readiness now remains closed unless PostgreSQL, trusted browser-session/CSRF security and the composed server-side OIDC authorization-code login/callback adapter are all present. This prevents a bearer-token-only API configuration from advertising the browser-admin ecosystem as ready.

- PR #225 Vite CI [49220030113](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030113): passed.
- PR #225 PostgreSQL control-plane migration tests [49220030072](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030072): passed.
- PR #225 CodeQL [49220030161](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220030161): passed.
- Post-merge main Vite CI, PostgreSQL migration tests and CodeQL: pending verification at checkpoint preparation.

### Live deployment is not yet available

Vercel team \`helloinnovators5-9220\` currently has no linked Git projects, no Git origin connections, and no ODEI Quant deployments. Attempting to create the Git-linked project returned Vercel error \`400 bad_request\`: the GitHub account must first add a Vercel Login Connection. No deployment was created. The repository now contains a Vercel project configuration and Node.js API function entrypoint (merged PR #227), but the Vercel team still has no linked ODEI Quant project or deployment. A Vite build alone cannot provide the authenticated server lifecycle.

The user action required to unblock Vercel linking is to add/authorize the GitHub Login Connection in the Vercel account, then retry creation of the Git-linked ODEI Quant project. Do not create an unlinked placeholder project and call it deployed.

### Remaining production acceptance gates

1. Add the Vercel GitHub Login Connection and link the intended production branch.
2. Implement and verify the Vercel-compatible API/server deployment entrypoint and route \`/v1/*\` to the API without exposing server-only settings to Vite.
3. Supply the approved production PostgreSQL, KMS and confidential-client secret-provider capabilities, trusted browser origins, OIDC issuer/client/endpoints/callback, and required MFA policy through server-only configuration. The repository intentionally does not invent these values or secrets.
4. Inject the complete \`createAdminOidcRuntimeLogin\` factory into the deployed runtime and verify readiness returns healthy only after dependencies are actually reachable.
5. Complete real identity-provider browser acceptance: login, MFA, callback, HttpOnly session and CSRF cookies, reload/session restoration, workspace membership isolation, revoked membership, logout and expired-session behavior.
6. Verify all OQ module provider integrations and acceptance evidence, MAC approval/execution lifecycle, Vercel environment sync worker, demo fixture seed/reset, monitoring, rollback and production smoke tests.

Module acceptance remains 24 total, 12 In Progress, 12 Not Started and 0 Verified built. No live deployment or provider-backed module acceptance is implied. Live trading remains disabled.


## Vercel API entrypoint implementation update — 14 December 2026

PR #227 is merged as \`0c1dd4e75cb408ed524f49f522be8f6a2073eb1d\`. The repository now includes \`api/[...path].mjs\`, a Node.js Function adapter, \`vercel.json\` rewrites from \`/v1/*\` to the function, request-body streaming configuration, and tests for rewritten and source-preserved paths. The production frontend API client now defaults to same-origin requests when \`VITE_API_BASE_URL\` is unset in production.

PR #227 checks passed on its final head: Vite CI [49220834478](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220834478) — 90 test files / 767 tests, production build and zero dependency vulnerabilities; PostgreSQL migration tests [49220834606](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220834606); CodeQL [49220834525](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49220834525).

**This is an implementation, not a deployment.** Vercel GitHub Login Connection is still missing, no linked project/deployment exists, and the default runtime still needs approved production OIDC/KMS/client-secret composition. Verify post-merge main checks and deploy only after those prerequisites are satisfied.


## Vercel SPA routing checkpoint — PR #230

Merged PR #230 (`4b9684ddd3fb15edebd72debf0f7372ba31dd0be`) adds the Vercel SPA fallback after the `/v1/*` API rewrite. API requests route to the Node.js Function before unmatched frontend routes fall back to `/index.html`, preserving client-side navigation and direct deep-link refreshes. A regression test asserts rewrite ordering.

PR checks passed: Vite CI [49222084287](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49222084287) (91 test files / 768 tests, production build, zero dependency vulnerabilities), PostgreSQL migration tests [49222084217](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49222084217), and CodeQL [49222084251](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49222084251).

This is repository-level routing implementation, not live deployment verification. Vercel GitHub Login Connection, project linking, preview deployment, real browser authentication and provider acceptance remain outstanding.


## Accessibility announcement checkpoint — PR #232 and PR #233 (14 December 2026)

- PR #232 merged at `ef8cfa6b05bb5d7d110bcc5953b5277080999c55`: workbench idle/running prompt status uses a polite atomic live region. Post-merge main Vite CI [49237481154](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237481154) and CodeQL [49237480993](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237480993) passed.
- PR #233 merged at `710b64b723ad11844e25e0d96613d40339f4eef7`: completed workbench results use a polite atomic live region with a regression assertion. PR Vite CI [49237649636](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237649636) and CodeQL [49237649593](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49237649593) both passed before merge.
- These changes improve screen-reader announcements; they do not replace full keyboard, focus, axe/WCAG, cross-browser or deployed accessibility acceptance.
- The Vercel GitHub Login Connection, live project/deployment, production PostgreSQL/KMS/OIDC composition, provider-backed module evidence, actual Vercel sync worker and demo fixture seed/reset remain outstanding. Module acceptance counts are unchanged until evidence is independently verified.


## Mobile navigation accessibility checkpoint — PR #235 (14 December 2026)

Merged PR #235 (`32e33475e78f9d6094766027c639ccedfd9e7287`) makes the expanded phone sidebar a labelled modal dialog. Focus moves into the drawer on open, Tab/Shift+Tab remain within it, Escape closes it, focus returns to the toggle, and the page plus bottom navigation are inert while open. Regression tests cover modal semantics, focus containment and restoration.

PR Vite CI [49242177521](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242177521) and CodeQL [49242177553](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242177553) passed. Post-merge main Vite CI [49242397813](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242397813) passed. Post-merge main CodeQL [49242397758](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/49242397758) is pending at the time of this documentation update.

This improves mobile keyboard interaction but does not replace real-device/browser testing, full WCAG/axe review, contrast checks or deployed authenticated acceptance. No module acceptance status changes.


## Deployment environment indicator checkpoint — PRs #237 and #238 (14 December 2026)

- PR #237 merged at `4167654e0c3fce2b9faa3cc38bf2d98ee6d217e0`: removed the hard-coded DEVELOPMENT badge; validated `VITE_APP_ENV` values are development/preview/production, and unlabeled non-development builds display UNVERIFIED.
- PR #238 merged at `1fa8a1402d759503594a4ed1b25f46bc8436894a`: Vite maps Vercel's built-in `VERCEL_ENV` to the public frontend label, with `VITE_APP_ENV` as a fallback outside Vercel. Tests cover precedence and unknown/missing values.
- PR Vite CI and CodeQL passed for both changes. Post-merge main checks for PR #238 are running at the time of this checkpoint.
- This makes the label deployment-aware; it does not mean a Vercel project exists or that a deployment has occurred. Vercel account GitHub connection, project linking, live authenticated acceptance and provider-backed ecosystem gates remain outstanding.


## Continuation checkpoint — main ab103300c7e1900574b21e57981ea8abc246ea27

- Current main was re-inspected against the repository at this commit. The Vite CI, PostgreSQL control-plane migration tests, and CodeQL workflows for this exact push commit all completed successfully.
- The connected Vercel team `helloinnovators5-9220` still reports zero Git origin connections and zero linked projects. A fresh project search returned zero ODEI projects, and the deployment list returned zero deployment records. This is an account/deployment blocker, not a CI failure.
- The Vercel function entrypoint `api/[...path].mjs` still composes `createServerRuntime()` without injecting `createAdminOidcRuntimeLogin`. The OIDC factory requires approved server-side KMS encrypt/decrypt and confidential-client secret-provider capabilities, plus exact issuer/client/endpoint/origin/MFA configuration. These must not be guessed or moved into public Vite variables. Readiness must remain fail-closed until the trusted composition is configured.
- The last authoritative module acceptance register remains **24 total; 12 In Progress; 12 Not Started; 0 Verified built**. No module status is promoted by this checkpoint. Deterministic calculations, UI coverage and CI success are not substitutes for provider-backed and deployed acceptance evidence.
- MAC Vercel sync execution/secret resolver, synthetic demo fixture seed/reset, real OIDC/browser and tenant-isolation acceptance, provider-backed acceptance for each applicable module, and deployment smoke/security/accessibility/performance/rollback evidence remain open. Live trading remains disabled pending its separate qualification and authorization gates.
- No open pull requests were returned by the repository's current open-PR search at this checkpoint.

**Next execution:** reconnect GitHub in Vercel Account Settings → Login Connections and authorize `helloinnovators5/ODEIQuant-`; then re-check the team context, create/link the Vercel project, deploy a preview, inject the approved server-only production dependencies, and run the real-browser and provider acceptance gates. Do not claim a live deployment before those steps are evidenced.


## Browser acceptance checkpoint — PRs #243–#245 (20 December 2026)

- PR #243 merged at `341cc13e9cacd7ca2dcad6a6336019bdab4be4fe`: production readiness accepts the composed browser OIDC/session lifecycle without requiring a separate bearer authenticator. This is a readiness predicate correction, not a production OIDC deployment.
- PR #244 merged at `1022cddd3baf55c48e12fd50c774666428cddc6d`: added Playwright Chromium smoke coverage for desktop navigation/sidebar behavior and a 390px narrow viewport, plus a dedicated browser workflow. PR Browser E2E [run 50599547554](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547554), Vite CI [run 50599547493](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547493), and CodeQL [run 50599547459](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599547459) passed.
- PR #245 merged at `719f3e6784461a82f5a36541f6eaa13ead31a1fd`: added real Chromium route coverage for all OQ-01–OQ-24 module detail URLs and keyboard interaction coverage for the overview tabs. PR Browser E2E [run 50599716366](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716366), Vite CI [run 50599716324](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716324), and CodeQL [run 50599716322](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599716322) passed.
- Post-merge main Vite CI [run 50599648073](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599648073) and Browser E2E [run 50599648100](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599648100) passed for PR #244's merge commit. Main CodeQL [run 50599648181](https://github.com/helloinnovators5/ODEIQuant-/actions/runs/50599648181) passed. PR #245's post-merge main checks must be recorded after they complete.
- The browser tests verify the unauthenticated SPA shell and route rendering. They do not verify OIDC callback/session lifecycle, workspace/tenant authorization, MAC write workflows, connected providers, production deployment, or accessibility conformance.

The live frontend remains not fully accepted. Vercel GitHub connection/project linking, approved server-side production OIDC/KMS/secret-provider composition, deployed tenant isolation, Vercel sync execution/secret resolution, isolated synthetic fixture seed/reset, provider-backed module workflows, full WCAG/accessibility and production smoke/rollback acceptance remain open. Do not mark a module Verified built or enable live trading based on these browser checks.


## Production-build browser acceptance checkpoint — 20 December 2026

**Verified main:** `cbc7602640bfe3d143b0330d05583b2507e3d1bc` (PR #247).

- Post-merge `validate`, `chromium` and `Analyze TypeScript and JavaScript` checks all completed successfully on this exact commit.
- Playwright now executes `npm run build` and launches `vite preview`; the browser acceptance target is the built production asset output, not the Vite development server.
- Chromium acceptance covers desktop navigation/sidebar behavior, a narrow 390px viewport, all 24 module deep links, module identity and heading assertions, return-to-registry navigation, and keyboard operation of Overview tabs (ArrowRight, End, Home).
- These checks verify frontend behavior against a local production build. They do not substitute for live authenticated deployment, real identity-provider callback/session tests, tenant-isolation acceptance, accessibility audit, provider integrations, or operational module evidence.
- The MAC Vercel sync execution worker and secure secret resolver, live deployment OIDC/KMS/client-secret composition, and demo fixture seed/reset provider remain outstanding. Existing demo lifecycle controls and Vercel sync approval requests must not be represented as those missing execution capabilities.


## Post-merge verification — PR #248 (20 December 2026)

- PR #248 merged at `ea0fb53f4aa29869a888fdec66220153fe86dded`.
- Post-merge Vite CI `50600871320`, production-build Chromium E2E `50600871325`, and CodeQL `50600871324` all completed successfully.
- This checkpoint records documentation reconciliation and verification only. It does not change the 24-module acceptance totals or close the live authenticated deployment gates.


## Authorization hardening checkpoint — PR #253 (20 December 2026)

- PR #253 merged to `main` as `953b6dd655ca74d6f210effa9e566df2769c14dd`.
- OQ-03 workspace transition planning now rejects unknown membership roles; role assignment rejects unknown actor/target roles and malformed target-user identifiers; account-policy validation rejects unsupported fields instead of silently accepting them.
- Regression tests cover unknown roles, control characters in identities and unrecognized policy keys.
- PR-level Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration checks all passed on head `881da8722421f4a32831e82955f8c0ac49fa7014`.
- Post-merge main validation was triggered for commit `953b6dd655ca74d6f210effa9e566df2769c14dd`; Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks were still running at this checkpoint.
- This hardening improves the server authorization boundary. It does not close live OIDC, tenant-isolation, accessibility, provider-integration or deployment acceptance gates.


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



## Whole-ecosystem audit checkpoint — 20 December 2026

- Added [Whole Ecosystem Global Research and Remediation](WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_AND_REMEDIATION.md), consolidating architecture, global standards, open-source benchmarks, implementation evidence, external blockers and prioritized acceptance gates.
- PR #256's emergency-stop recovery validation is merged. Its PR-head Vite validation, Chromium browser acceptance, CodeQL and PostgreSQL migration checks passed; the post-merge main checks were queued at this checkpoint.
- The latest inspected Vercel account context still returns zero ODEI Quant projects and zero deployment records. A live authenticated deployment therefore remains unverified and externally blocked pending the GitHub/Vercel connection and approved production infrastructure.
- No module acceptance status changes: **24 total / 12 In Progress / 12 Not Started / 0 Verified built**. Browser tests and deterministic engines do not establish provider-backed or deployed module acceptance.


## Continuation checkpoint — 21 December 2026

- The frontend baseline remains the Vite/React/TypeScript application shell, responsive navigation, all 24 module screens, module evidence drill-downs, deterministic read-only workbenches, MAC approval/configuration/demo-data surfaces and MAD evidence-backed dashboard UI described above.
- Backend delivery advanced after the previous frontend snapshot: OQ-09 PR #272 and OQ-15 PR #273 are merged; OQ-22 bounded provider webhook HTTP ingress is under review in PR #274. These backend changes do not by themselves complete the frontend-to-production lifecycle.
- **Fully operational in repository/CI scope:** frontend shell and navigation contracts, 24 module screen/form coverage, read-only workbench contracts and authenticated server API integration tests as recorded above.
- **Partially operational:** MAC approval/configuration metadata and demo-data control interfaces, MAD registry-backed reporting, OIDC/session UI contracts, and backend workflow foundations.
- **Not yet production accepted:** deployed authenticated OIDC login and selected-workspace browser flow; live Vercel deployment; production database/driver/KMS and provider provisioning; MAC secret resolution and Vercel sync worker; demo fixture seed/reset; real provider-backed market data/AI/broker operations; full OMS/risk/ledger reconciliation; deployed cross-browser/accessibility and operational recovery acceptance.
- Vercel project creation remains blocked on the user's GitHub Login Connection authorization in Vercel account settings. No live authenticated deployment is claimed.


## Verified OQ-22 webhook ingress merge — 21 December 2026

PR #274 merged to main at `164e598e9702684a0dddbf0012b852a8dc56a025`. Its corrected PR head `ea58536ea7caf055187a1fc5dcd088bb2b921be3` passed all four required checks: Vite CI, Browser E2E, CodeQL and PostgreSQL control-plane migration tests. The merged change adds the POST-only bounded raw-body webhook HTTP ingress, provider-keyed verifier/dispatcher injection and MongoDB durable replay-guard composition. The immediate post-merge main checks were queued at the latest observation and still require verification.

The OQ-22 webhook path is **partially operational as a generic server ingress foundation**, not a production provider integration. Provider-specific signature algorithms/configuration, durable inbox/outbox, retries and reconciliation after dispatch failure remain outstanding. MongoDB driver/service provisioning remains a deployment dependency. Do not claim any provider is certified or connected.


# Mainline source and responsive evidence refresh — 30 December 2026

This addendum supersedes the older 85-source count in the dated historical checkpoint above.

- The current `docs/library-manifest.json` declares **87** documentation sources (`documentCount=87`, `documents.length=87`), matching the current `docs/README.md`. The two additional mainline documents are the MongoDB-native control-plane migration and workspace member management records. The library generator's build step recursively compares the complete Markdown/YAML source tree with the manifest, verifies unique source and HTML destinations, and checks that every generated HTML page exists. Vite CI/build is the release-level evidence for this one-to-one generated-page contract.
- The full frontend remains incomplete. Existing responsive CSS covers mobile navigation and several breakpoints, but responsive acceptance is not exhaustive. Current evidence includes Chromium Browser E2E at 320–768px for navigation/history and module deep links; this does not prove all screens, tables, dialogs, zoom, keyboard/focus, touch-target accessibility, desktop ultrawide layouts, Firefox/WebKit or performance.
- PR #761 adds a Workspace Members form and invitation table. Source review found that its reused configuration form/action classes were scoped to unrelated MAC configuration forms. A dedicated `.workspace-members` layout was added on that branch in commit `b4e4515bc2dec6a28fd3f91b9ec83ad2bb39e510`: two-column desktop form, one-column mobile form, bounded inputs, wrapped 40px-minimum actions, horizontally scrollable table and narrow-screen wrapping. This branch is divergent/not mergeable against current main and the new CSS has not received fresh exact-head browser validation; do not describe it as shipped.
- The mainline documentation manifest and current source review were checked. No source count or generated HTML coverage claim should be inferred from the number of files alone; the full build-time generator must pass.
- Main branch protection is currently reported by the governance tracker as disabled (`protected: false`, no required checks), superseding the older “unverified” statement below. See issue #318 and the whole-ecosystem audit for the owner configuration requirement.

## Remaining responsive acceptance

1. Test 320, 360, 375, 390, 414, 480, 600, 680, 768, 900, 1024, 1280, 1440, 1920 and ultrawide viewports against all primary routes and all 24 module detail/workbench screens.
2. Assert no unintended document-level horizontal overflow; explicitly allow contained horizontal scrolling for data tables and wide code/data surfaces.
3. Test dialogs, popovers, tables, forms, charts, navigation drawer/bottom bar, sticky headers, safe-area insets and long translated/identifier strings.
4. Test 200% zoom, keyboard-only navigation, visible focus, screen-reader names, WCAG contrast and minimum touch target dimensions.
5. Run Chromium, Firefox and WebKit where supported, plus slow-network, offline/reconnect, API error and long-running request states.
6. Record measured bundle/route load, layout shift and API latency; fix regressions before production acceptance.

The responsive workspace-members patch is a targeted correction only. These acceptance items remain open until automated and manual evidence is recorded.


# Responsive acceptance and API runtime merge — 31 December 2026

- **PR #769 merged** as `243d32b21276687e0d8217fdad097798bff12ad7`. Its Chromium matrix passed 22 Browser E2E tests: all 24 OQ module detail routes at 12 viewport widths (320, 360, 390, 414, 600, 680, 768, 900, 1024, 1280, 1440 and 1920px), root/body horizontal-overflow assertions, mobile primary-navigation keyboard reachability and desktop navigation visibility.
- The matrix found and fixed a 1px OQ-12 overflow at 320px. The cause was an unbroken workbench helper hint (`venue:side:price:feeBps:latencyMs:depth:quoteAgeMs`) forcing its form grid beyond the available width. Workbench labels and helper hints now wrap; grid/field/input min/max-width constraints prevent intrinsic sizing from widening the document.
- PR #769 exact-head Vite CI, Browser E2E and CodeQL all passed before merge. Post-merge Vite CI, Browser E2E and CodeQL are running at this checkpoint.
- **Acceptance boundary:** this verifies Chromium viewport overflow and the stated navigation checks. It does not certify WCAG/axe, screen-reader workflows, 200% zoom, all touch-target dimensions, Firefox/WebKit, offline/slow-network or performance. These remain open.
- **PR #767 merged** as `b23a0db2bc7c94238e5ced75ee2b767450380e49`, adding Nitro Vercel API routing and a bounded Node HTTP bridge around the existing server runtime. Its exact-head Vite CI, Browser E2E, MongoDB replica-set, PostgreSQL migration and CodeQL checks passed; all five post-merge workflows subsequently passed.
- The API fix is **merged source code, not yet deployed/production-accepted**. Vercel continues to reject preview builds under the free daily deployment quota. Direct checks of the canonical production domain are still required to prove `/v1/health` and `/v1/ready` return JSON.
- PR #761 remains a divergent, unmergeable branch. Its Workspace Members CSS remains branch-only and is not included in the mainline responsive fix.
