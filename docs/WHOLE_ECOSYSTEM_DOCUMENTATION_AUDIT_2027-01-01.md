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
