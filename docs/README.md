# ODEI Quant documentation

## Interactive documentation library

Open the [ODEI Quant Documentation Library](index.html) in a browser for the searchable, category-filtered, mobile-first documentation hub. The library includes a collapsible icon sidebar, modular document cards, category tabs, live search, direct links to every indexed source and a print action on every document. Its catalogue is maintained in [library-manifest.json](library-manifest.json).

The current catalogue indexes **94 documentation source files** under `docs/`, including the `architecture/`, `external/`, `marketing/` and `operations/` subfolders. The four `external/` entries mirror the repository root README, contribution guide, security policy and WordPress plugin readme; the build verifies each mirror is byte-for-byte identical to its canonical source before generating the HTML edition. The manifest is checked against the source tree during the documentation-library build; `npm run build` copies the source library into `dist/docs` and generates one standalone HTML page per indexed Markdown/YAML document. The generated HTML pages are build outputs, while Markdown/YAML remain the canonical editable sources. Print actions create a clean print view from the source file.


This folder contains the source blueprint, requirement baselines and engineering records for ODEI Quant.

## Start here

- [Complete platform blueprint — searchable text edition](BLUEPRINT_SOURCE_TEXT.md) — complete extracted text and page boundaries of the 39-page Version 1.0 + Version 2.0 source blueprint. The original formatted DOCX remains the authoritative visual source.
- [Master requirements and acceptance traceability](REQUIREMENTS_TRACEABILITY_MASTER.md) — original platform scope, OQ-01–OQ-24 acceptance criteria, Version 2.0 MAC/MAD controls, security invariants and delivery gates.
- [Current implementation status](IMPLEMENTATION_STATUS.md)
- [Repository README mirror](external/ROOT_README.md) — exact mirror of the repository root `README.md`.
- [Contribution guide mirror](external/CONTRIBUTING.md) — exact mirror of the root `CONTRIBUTING.md`.
- [Security policy mirror](external/SECURITY.md) — exact mirror of the root `SECURITY.md`.
- [WordPress plugin readme mirror](external/WORDPRESS_PLUGIN_README.md) — exact mirror of the plugin's WordPress `readme.txt`.
- [Developer Platform MongoDB API-key lifecycle](DEVELOPER_PLATFORM_MONGODB_API_KEY_LIFECYCLE.md) — MongoDB digest-only credential persistence, transactional create/rotate/revoke audit, durable quota consumption and remaining acceptance gates.
- [Holistic ecosystem documentation audit — 1 January 2027](WHOLE_ECOSYSTEM_DOCUMENTATION_AUDIT_2027-01-01.md) — full documentation inventory, cross-document reconciliations, HTML-library coverage and parallel implementation boundaries.
- [Whole ecosystem global research and remediation](WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_AND_REMEDIATION.md) — global architecture, standards and open-source research, verified implementation snapshot, production gaps and prioritized acceptance gates.
- [Whole ecosystem research refresh — 24 December 2026](WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_REFRESH_2026-12-24.md) — updated ESMA algorithmic-trading controls, FIX lifecycle standards, NIST PQC transition roadmap, AI governance, Uganda CMA/BoU/PDPO research, current implementation evidence and parallel remediation priorities.
- [Open-source trading stack assessment](OPEN_SOURCE_TRADING_STACK_ASSESSMENT.md) — repository, licence, runtime and security review of the supplied AI research, data, backtesting, execution and agent projects. Includes the 20 additional references supplied on 8 December 2026, extracted capabilities, OQ mapping, and unresolved URL/licence verification.
- [Quant research capability implementation register](QUANT_RESEARCH_CAPABILITY_IMPLEMENTATION.md) — complete 13-group capability matrix, OQ mapping, acceptance contract, factor/forecast diagnostics and remaining production integrations.
- [Regime-aware autonomous trading controls](OQ_REGIME_AWARE_AUTONOMOUS_TRADING.md) — four-state regime routing, emergency risk policy, walk-forward and paper-trading acceptance gates.
- [Paper trading and live-release qualification](OQ14_PAPER_RELEASE_QUALIFICATION.md) — five-year walk-forward, buy-and-hold, 30-day paper and Telegram alert evidence gates; never enables live execution.
- [OQ-05 OHLCV batch integrity](OQ05_MARKET_DATA_BATCH_INTEGRITY.md) — exact-decimal normalization, provider provenance, ordered-batch validation and non-fabricating observation-gap diagnostics.
- [OQ-13 five-year walk-forward validation](OQ13_WALK_FORWARD_VALIDATION.md) — rolling out-of-sample folds, net-of-cost buy-and-hold comparison, causal-signal attestation, 15% drawdown review gate and immutable MongoDB experiment recording.
- [Advanced native strategy templates](OQ_ADVANCED_STRATEGY_TEMPLATES.md) — market making, grid/DCA and momentum rotation intent engines with strict bounds.
- [OQ-09 Nightly research review](OQ09_NIGHTLY_RESEARCH_REVIEW.md) — at most three reproducible backtest improvements, MFA and two-approval pull-request workflow; no auto-deploy.
- [OQ-09 Multi-model research council](OQ09_MULTI_MODEL_RESEARCH_COUNCIL.md) — provider-neutral advisory council, supported model identifiers and citation/review boundaries.
- [OQ-20 → OQ-19 supervised settlement ledger reconciliation worker](SETTLEMENT_LEDGER_RECONCILIATION_WORKER.md) — separately supervised, tenant/workspace-scoped retry process for provider-confirmed and approved settlements; explicit finance-approved account mappings; no payment execution.
- [OQ-23 persistent billing store](OQ23_PERSISTENT_BILLING_STORE.md) — tenant/workspace-scoped PostgreSQL subscription lifecycle and reconciled invoice persistence; no payment gateway or paid-state automation.
- [MAC Vault-to-Vercel environment sync worker](MAC_VERCEL_ENVIRONMENT_SYNC_WORKER.md) — supervised, approved, allowlisted development/preview sync with server-only Vault resolution and durable audit/reconciliation.
- [OQ-11–OQ-16 Trading and Execution implementation](OQ11_OQ16_TRADING_EXECUTION_IMPLEMENTATION.md) — active build scope, safety invariants, changes in this delivery pass and remaining integration work for algorithmic trading, arbitrage, backtesting, paper trading, OMS and broker gateway.
- [OQ-11–OQ-16 Cross-Module Execution Workflow](OQ11_OQ16_CROSS_MODULE_EXECUTION_WORKFLOW.md) — simulation-only orchestration connecting strategy intent, OQ-18 risk, idempotency, OQ-15 order lifecycle, OQ-14 paper fills and OQ-16 live-execution denial.
- [Post-Quantum Cryptography Programme](POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md) — global standards research, quantum-risk assessment, crypto-agility architecture, OQ-wide inventory, governance, migration roadmap and acceptance gates. This is a proposed programme baseline, not implemented PQC capability.
- [Solana Post-Quantum Assessment](SOLANA_POST_QUANTUM_ASSESSMENT.md) — global research on Solana's announced asset-recovery and Quantumglow roadmap, standards, ecosystem implementations, technical risks and ODEI Quant integration requirements. Research only; no Solana integration is claimed.
- [V2 requirements traceability](requirements-traceability.md) — concise control-plane implementation register.
- [Architecture](architecture.md) — frontend/server boundaries, MAC/MAD responsibilities, security controls and financial isolation.
- [Architecture decision records](architecture/README.md) — the binding index of every recorded architectural decision, superseded ones included, and of the one remaining blueprint deviation (Vite + React instead of Next.js). Read this before proposing an architecture change; a deviation must be recorded here, not applied silently.
- [MongoDB as the native datastore](architecture/MONGODB_NATIVE_DATASTORE.md) — MongoDB is the native datastore for the whole platform; the control plane's PostgreSQL layer is transitional implementation, not an accepted deviation.
- [Control-plane database platform (superseded)](architecture/DATABASE_PLATFORM_DECISION.md) — the withdrawn PostgreSQL substitution, retained for history.
- [Frontend framework](architecture/FRONTEND_FRAMEWORK_DECISION.md) — why the client is Vite + React rather than the blueprint's Next.js shell.
- [Server-side admin foundation](architecture/SERVER_SIDE_ADMIN_FOUNDATION.md) — trust boundaries, gates and the precise implemented/not-implemented boundary (§9).
- [PostgreSQL change request service](architecture/CHANGE_REQUEST_SERVICE.md) — transactional request/approval/cancellation adapter, immutable fingerprints, secret-reference-only payloads and audit guarantees.
- [Administrative API contract](admin-api.openapi.yaml) — OpenAPI contract for the current read/authentication foundation and future privileged mutation routes. Each operation carries `x-implementation-status`; `contract-only` operations answer `501`, not success.

## Operations

- [Administrator sign-in: public OIDC SPA settings](operations/OIDC_ADMIN_SIGNIN_SETUP.md) — how to register a public SPA client, which server variables must match it, and how to verify both with `npm run verify:oidc` before deploying.
- [Branch prune runbook](operations/BRANCH_PRUNE_RUNBOOK.md) — approval-gated procedure for reducing the remote branch count. It deletes nothing on its own; every destructive step needs two named people and a hash-bound approval record.
- [Branch prune record, 2026-12-07](operations/BRANCH_PRUNE_RECORD_2026-12-07.md) — the execution log for the first prune: 61 heads deleted with their tip SHAs, 19 kept and why, and the three runbook defects the run surfaced.
- [Security policy](../SECURITY.md) — private vulnerability reporting, scope and rules of engagement.
- [Contributing](../CONTRIBUTING.md) — quality gates, migration rules, API-route rules and review expectations.

## Source artefacts outside this folder

The parent folder holds the original deliverables: `ODEI_Quant_Complete_Platform_Blueprint.docx`,
`ODEI_Quant_Complete_Platform_Blueprint_v2.0.docx` and
`ODEI_Quant_Trading_Platform_Roadmap.png`. Only the two DOCX files are authoritative;
their text is preserved verbatim in
[BLUEPRINT_SOURCE_TEXT.md](BLUEPRINT_SOURCE_TEXT.md).

The roadmap PNG is a **non-authoritative AI-generated mockup**: its labels are not
machine-legible (text renders as garbled glyphs, e.g. `Roofnmodln H Ramdmo`) and it
contains no traceable identifiers. Do not cite it as a requirement, a schedule or
evidence of completion. Where it appears to conflict with the blueprint or with
`REQUIREMENTS_TRACEABILITY_MASTER.md`, the latter wins.

## Status rule

A UI surface, placeholder, route, API type, mock, documentation entry or passing frontend build does not by itself prove a backend capability or completed quant module. A module is Verified built only after working functionality, integration tests, security review and acceptance evidence pass. See the master traceability register and current implementation status.
- [OQ-22 Durable Webhook Inbox Worker](./OQ22_WEBHOOK_INBOX_WORKER.md) — supervised worker process, configuration and operational acceptance boundary.
- [Demo-data registry schema](./DEMO_DATA_REGISTRY_SCHEMA.md) — durable synthetic dataset metadata and idempotent operation tables; explicitly separate from fixture record generation.
- [WooCommerce Durable Webhook Provider](./WOOCOMMERCE_DURABLE_WEBHOOK_PROVIDER.md) — active-store resolution, Vault-backed signature verification and idempotent dispatcher contract.
- [WooCommerce REST read client](./WOOCOMMERCE_DURABLE_WEBHOOK_PROVIDER.md#scoped-woocommerce-rest-read-client) — tenant-scoped, allowlisted read-only product/order API access.
- [OQ-05 immutable market-data ledger](OQ05_MARKET_DATA_BATCH_INTEGRITY.md#durable-immutable-observation-ledger) — append-only MongoDB OHLCV persistence with unique source identity, replay/conflict detection and digest verification.
- [WooCommerce webhook runtime composition](./WOOCOMMERCE_DURABLE_WEBHOOK_PROVIDER.md#server-runtime-composition) — first-class runtime wiring into the durable inbox and supervised dispatcher worker.
- [OQ-14 durable paper portfolio state](./OQ14_DURABLE_PAPER_PORTFOLIO.md) — transactional, versioned and idempotent MongoDB paper portfolio fills.
- [MAC synthetic demo-data fixture providers](MAC_DEMO_DATA_FIXTURE_PROVIDERS.md) — transactional built-in six-year synthetic quant OHLCV fixtures, governed seed/reset/cleanup and scope-checked reads.
- [29 December 2026 parallel engineering checkpoint](./PARALLEL_ENGINEERING_CHECKPOINT_2026-12-29.md) — verified merges, capability classification, active workstreams, blockers and acceptance boundaries.


## HTML-only library presentation — complete coverage

The library contains one standalone HTML edition for every indexed source document. The production build generates one standalone HTML page in `dist/docs` for every manifest entry; `documentCount` in `library-manifest.json` is the source of truth for the current total. Generated pages are not maintained as duplicate hand-edited source files. The manifest, source tree and generated output must remain one-to-one.

Every documentation source in this folder is published as a standalone, printer-friendly HTML page by the production build. The generator recursively covers Markdown and YAML sources in the root and every nested documentation folder, preserving their relative folder structure. Each generated page has a return link to the library and its own print control. The interactive index links to the HTML edition for all catalogue entries. The original Markdown/YAML files remain as canonical editable source records so existing repository references, diffs and engineering workflows are not broken; the user-facing documentation library is HTML throughout.

## Public documentation

- [Public Documentation Handbook](PUBLIC_DOCUMENTATION_HANDBOOK.md) — customer, partner and developer-facing guide covering onboarding, workspaces, research, data provenance, backtesting, paper trading, risk, execution, integrations, APIs, billing, security, privacy, PQC readiness and troubleshooting. This document is generated as a standalone HTML edition during the Vite build.

## Private/internal documentation boundary

The GitHub repository is currently **public**. Do not place confidential architecture details, production runbooks, threat models, incident records, access-control matrices, environment values, credentials, private customer data or unreleased security findings in this repository. Private/internal documentation must be hosted in a separately access-controlled private repository or approved private document store. The internal documentation pack is delivered separately and is not committed here. Before treating this repository as a public release, perform a complete review of existing documentation and repository history for internal-only material and exposed secrets.
