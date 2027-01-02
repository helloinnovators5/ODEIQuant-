# Current requirements status addendum — 2 January 2027

The master requirements baseline remains the authoritative product-scope source. The current delivery snapshot is maintained in `docs/IMPLEMENTATION_STATUS.md` and supersedes the historical 21 December baseline stated below.

- Current main: `56bdb1bd26bfc676d33ce0732e99ac18c2385b2e`.
- Current OQ catalog: 24 active workstreams; 24 In Progress; 0 Not Started; 0 Verified Built.
- Current documentation library: 94 Markdown/YAML sources, with 94 manifest entries and unique HTML destinations.
- Current exact-main Vite CI, Browser E2E and CodeQL checks passed.
- Production readiness remains closed: live `/v1/ready` returned HTTP 503 with MongoDB true and authentication, PostgreSQL and application false.
- MongoDB is the native datastore direction. PostgreSQL-backed transitional paths remain and require controlled migration, reconciliation and single-writer cutover.
- A UI, route, engine self-check, contract, merged PR or documentation page is not proof of full module acceptance.

Historical requirement descriptions and earlier checkpoint values below are retained for traceability, not as current delivery status.

---

# ODEI Quant — master requirements and acceptance traceability

**Authority:** [Complete blueprint searchable text edition](BLUEPRINT_SOURCE_TEXT.md), extracted from the 39-page Version 1.0 + mandatory Version 2.0 supplement.  
**Architecture constraint:** Vite + React + TypeScript frontend; dedicated server-side services for persistence, identity, quant workloads and integrations.  
**Status baseline:** requirements are target-state obligations, not claims of implementation.

## Evidence and status rules

A requirement is complete only when its implementation exists, automated tests pass, security review is recorded where relevant, and acceptance evidence is linked. A UI, static fixture, mock, API type, documentation entry or passing frontend build is not sufficient. As of the 21 December 2026 repository checkpoint, the authoritative server catalog classifies all 24 modules as active workstreams and In progress; 0 are Not started and 0 are Verified built. This catalog state means work has been initiated, not that the full acceptance scope is implemented. See `docs/IMPLEMENTATION_STATUS.md` for the module-by-module partial foundations, dependencies and outstanding operational gates.

Allowed module states: Not started, In progress, Blocked, In review, Verified built. MAD must calculate total, verified-built, remaining and completion from authoritative evidence-backed records. For acceptance reporting, remaining means modules not yet Verified built (currently 24), not modules whose workstream has not started. MAC/MAD are cross-cutting capabilities and do not replace the 24 OQ modules.

## Original platform scope — preserved

| Blueprint area | Mandatory scope retained | Required acceptance evidence | Repository status |
|---|---|---|---|
| Vision and product objectives | AI-powered quantitative finance, market intelligence, strategy development, simulation and portfolio technology | Product charter and approved MVP scope | Planned |
| Ecosystem boundaries | ODEI Quant remains distinct from ODELPay HUB, ODEI ID and ODEI CentCom; Quant Ledger is separate from payment/wallet ledger | Service-boundary tests, data-flow review and reconciliation evidence | Not yet accepted as complete; see implementation status for existing foundations |
| User segments | Individuals, professional traders, quantitative analysts, institutions, asset managers, financial institutions, developers, brokers, universities and enterprise | Role/permission matrix and user acceptance tests | Not yet accepted as complete; see implementation status for existing foundations |
| Core administration | Tenant/workspace management, module registry, orchestration, events, integrations, feature flags and environment separation | Tenant isolation tests, service health and configuration evidence | Not yet accepted as complete; see implementation status for existing foundations |
| Identity and access | Integrate ODEI ID; MFA/passkeys, device/session management, RBAC, ABAC, delegated permissions and scoped API credentials | Authentication, authorization, session, MFA and privilege-escalation tests | Not yet accepted as complete; see implementation status for existing foundations |
| Compliance and governance | KYC/KYB references, AML controls, jurisdiction rules, reviews, incident registers and audit | Compliance policy tests, auditable decisions and jurisdiction acceptance | Not yet accepted as complete; see implementation status for existing foundations |
| Market data | Licensed real-time/historical prices, OHLCV, ticks, order books, volume, volatility, economic data and provider adapters | Data provenance, freshness, quality, licensing and failover tests | Not yet accepted as complete; see implementation status for existing foundations |
| Market intelligence | News, events, sentiment, classification, monitoring and alerts | Source attribution, evaluation, latency and alert tests | Not yet accepted as complete; see implementation status for existing foundations |
| Technical analysis and research | Indicators, chart calculations, signals, statistical analysis, experiments and mathematical models | Deterministic calculations, reproducible research and benchmark tests | Not yet accepted as complete; see implementation status for existing foundations |
| AI intelligence | AI-assisted analysis, reporting, monitoring and research under deterministic policy controls | Model evaluation, traceability, prompt/data security and human/risk gate tests | Not yet accepted as complete; see implementation status for existing foundations |
| Strategy lifecycle | Visual/code/AI strategy authoring, versioning, validation, deployment and audit | Strategy version history, sandbox execution and reproducible results | Not yet accepted as complete; see implementation status for existing foundations |
| Trading and arbitrage | Signal processing, strategy orchestration and cross-market opportunity monitoring | Simulation tests, execution policy and independent risk validation | Not yet accepted as complete; see implementation status for existing foundations |
| Backtesting and paper trading | Historical simulation, reproducible metrics, simulated orders and virtual portfolios | Reproducible runs, realistic cost assumptions and proof no live orders can be sent | Not yet accepted as complete; see implementation status for existing foundations |
| Order management and gateways | Order lifecycle, fills, cancellations, provider adapters, read-only and sandbox connectivity | Adapter contract tests, idempotency, reconciliation and sandbox evidence | Not yet accepted as complete; see implementation status for existing foundations |
| Portfolio and risk | Allocation, valuation, P&L, exposure, attribution, pre/post-trade controls and emergency stop | Independent risk-engine tests, limit tests, kill-switch tests and monitoring | Not yet accepted as complete; see implementation status for existing foundations |
| Quant Ledger | Append-only double-entry accounting, precise decimals, correction/reversal entries and reconciliation | Journal invariants, balanced-entry tests, immutable history and reconciliation | Not yet accepted as complete; see implementation status for existing foundations |
| Treasury and settlement | Cash tracking, settlement and approved funding workflows | Independent provider settlement evidence and approval tests | Not yet accepted as complete; see implementation status for existing foundations |
| Marketplace and developer ecosystem | Strategy discovery/licensing, APIs, WebSockets, SDKs, webhooks, sandbox and metering | API contract tests, licensing controls, credential scope and usage accounting | Not yet accepted as complete; see implementation status for existing foundations |
| Billing and institutional | Plans, invoices, metering, enterprise workspaces, mandates, desk permissions and white-label | Billing reconciliation, tenant/role isolation and enterprise acceptance | Not yet accepted as complete; see implementation status for existing foundations |
| Architecture and operations | MongoDB operational store, specialist market-data store where justified, cache, event streaming, durable workers, containers, observability, backups and recovery | Architecture decision records, integration tests, load tests, recovery drills and SLO reports | Not implemented — MongoDB is the native datastore ([record](architecture/MONGODB_NATIVE_DATASTORE.md)); the control plane is currently implemented on PostgreSQL, which is transitional |
| Security and resilience | Zero trust, encryption, least privilege, secret rotation/KMS, restricted provider keys, independent emergency controls and monitoring | Threat model, penetration/security review, secret-leak tests, incident and recovery drills | Not yet accepted as complete; see implementation status for existing foundations |
| Jurisdiction and compliance | Uganda-first assessment and jurisdiction-aware expansion; legal classification before regulated services | Written qualified legal/regulatory assessment for each service and jurisdiction | Not yet accepted as complete; see implementation status for existing foundations |
| Commercial model and governance | Subscription, API, marketplace, institutional and enterprise models; defined project roles and oversight | Approved commercial model, ownership matrix and operational governance | Not yet accepted as complete; see implementation status for existing foundations |

## OQ-01 through OQ-24 — module acceptance register

| ID | Blueprint module | Minimum functional acceptance scope | Required evidence | Status |
|---|---|---|---|---|
| OQ-01 | Quant Core | Tenants/workspaces, module registry, orchestration, configuration, events, integrations, feature flags and environment separation | Tenant isolation, event/API contracts, orchestration and recovery tests | In progress |
| OQ-02 | Identity & Access | ODEI ID integration, MFA/passkeys, sessions/devices, RBAC/ABAC, delegated permissions and API credentials | Authentication/session tests, access matrix and privilege-escalation tests | In progress |
| OQ-03 | Quant Administration | Users, accounts, providers, policies, workspaces and operational administration | Role-scoped CRUD, approval and audit integration tests | In progress |
| OQ-04 | Compliance & Governance | KYC/KYB references, AML controls, jurisdiction profiles, reviews, incidents and audit | Policy tests, audit evidence and legal review | In progress |
| OQ-05 | Market Data Engine | Provider adapters, normalized market data, historical and real-time feeds, quality and distribution | Licensed source evidence, quality/freshness tests and adapter failover | In progress |
| OQ-06 | Market Intelligence | News, economic events, sentiment, event classification and alerts | Source attribution, model evaluation and alert delivery tests | In progress |
| OQ-07 | Technical Analysis | Indicators, chart calculations and technical signals | Deterministic reference tests and market-data edge-case tests | In progress |
| OQ-08 | Quant Research Lab | Statistical analysis, experiments and mathematical models | Reproducible notebooks/jobs, numerical validation and experiment lineage | In progress |
| OQ-09 | AI Quant Engine | AI-assisted research, analysis, reporting and monitoring | Model evaluation, traceability, safety and policy-gate tests | In progress |
| OQ-10 | Strategy Studio | Visual, code-based and AI-assisted strategy creation and versioning | Strategy validation, version history and sandbox acceptance | In progress |
| OQ-11 | Algorithmic Trading Engine | Signal processing and strategy execution orchestration | Simulation lifecycle, deterministic replay and independent risk approval | In progress |
| OQ-12 | Arbitrage Engine | Cross-market price/basis opportunity monitoring | Feed synchronization, cost/slippage assumptions and simulation evidence | In progress |
| OQ-13 | Backtesting Engine | Historical simulation and performance evaluation | Reproducible runs, look-ahead/bias controls and benchmark tests | In progress |
| OQ-14 | Paper Trading | Simulated orders and virtual portfolios | End-to-end simulated lifecycle and technical proof live connectors are unreachable | In progress |
| OQ-15 | Order Management System | Order lifecycle, fills, cancellations and status | State-machine, idempotency, partial-fill and reconciliation tests | In progress |
| OQ-16 | Exchange & Broker Gateway | Provider adapters and approved read-only/sandbox connectivity | Provider contract tests, credential-scope review and sandbox evidence | In progress |
| OQ-17 | Portfolio Management | Allocation, valuation, exposure, attribution and portfolio reporting | Valuation/P&L reconciliation and exposure tests | In progress |
| OQ-18 | Risk Management Engine | Independent pre/post-trade limits, monitoring, account/strategy/connector stops and global kill switch | Independent policy tests, bypass-resistance tests and tested emergency activation | In progress |
| OQ-19 | Quant Ledger | Append-only double-entry trading accounting, positions, fees and reconciliation | Decimal precision, balanced journal, immutable correction and reconciliation tests | In progress |
| OQ-20 | Treasury & Settlement | Cash tracking, broker settlement and approved funding workflows | Provider-confirmed settlement, approval and segregation tests | In progress |
| OQ-21 | Strategy Marketplace | Approved strategy discovery, risk labels, licensing, versioning and distribution | Strategy evidence disclosure, licensing and suspension tests | In progress |
| OQ-22 | Developer Platform | REST/WebSocket APIs, SDKs, webhooks, sandbox and metering | API compatibility, credential scope, webhook retry and metering tests | In progress |
| OQ-23 | Subscription & Billing | Plans, invoices, subscription lifecycle and usage metering | Invoice/usage reconciliation, proration and tenant billing tests | In progress |
| OQ-24 | Institutional & White Label | Enterprise workspaces, mandates, desk permissions, reporting and white-label | Organisation isolation, mandate/approval and enterprise acceptance tests | In progress |

## Version 2.0 mandatory control-plane requirements

| ID | Mandatory requirement | Acceptance evidence | Current repository state |
|---|---|---|---|
| V2-01 | Preserve the complete original blueprint and scope | Original source retained and every scope area mapped in this register | Source text now versioned; implementation mapping documented |
| V2-02 | MAC and MAD exist as distinct cross-cutting capabilities | MAC control-plane and MAD visibility flows with role separation | Frontend surfaces only |
| V2-03 | MAD shows total, verified-built, remaining, percentage and all 24 module statuses | Values sourced from authoritative module/evidence records and calculation tests | Local registry/calculation baseline |
| V2-04 | MAC is canonical inventory/control point for all environment variables | Owner, classification, scope, validation, version and secret-reference catalogue | Not operational |
| V2-05 | Autonomous Vercel sync | Non-production project/environment mapping, approval, retries, idempotency, redacted logs, drift, deployment verification and rollback | Contract only; no worker |
| V2-06 | Production sync is separately gated | Sensitive-variable approvals, least privilege, dual control and explicit release evidence | Not implemented; production remains disabled |
| V2-07 | Demo Data ON/OFF, Hide/Show, Seed, Reset and Remove | Scoped permissions, audit, dataset versions, deterministic jobs and cleanup evidence | UI/contract only; locked |
| V2-08 | Demo Data is isolated | Synthetic identities/data; isolation across APIs, database, jobs, cache, analytics and reporting; no live provider credentials | Not yet accepted as complete; see implementation status for existing foundations |
| V2-09 | Autonomous testing | Seed → test → verify → report → cleanup; evidence ingestion into MAD | CI foundation only |
| V2-10 | Evidence-driven status | Owners, status transitions, health, dependencies, tests, security review and acceptance evidence | Not yet accepted as complete; see implementation status for existing foundations |
| V2-11 | Independent risk/compliance controls | AI cannot override risk, compliance, permissions or emergency execution gates | Requirement only |
| V2-12 | Financial separation | Customer payment funds, customer trading assets, broker-held assets and company funds remain segregated; Quant Ledger is separate from ODELPay ledger | Requirement only |

## Non-negotiable security and financial invariants

1. All `VITE_*` values are public browser-bundle data. No secret, token, credential, signing key, database URL or broker key may be exposed to the frontend.
2. Secret values belong in a server-side secret manager/KMS. MAC stores metadata and opaque references; secret plaintext is never returned to browsers or ordinary logs.
3. Vercel sync is server-side, allowlisted, authenticated, audited, idempotent and tested in Development/Preview before any Production enablement.
4. Demo data is synthetic, OFF by default, visibly labelled and isolated from real users, customer records, financial ledgers, funds, broker credentials and live orders.
5. Risk and compliance controls operate independently of AI and cannot be overridden by configuration convenience or commercial pressure.
6. Live execution, custody, payment services and other potentially regulated activities remain disabled until the relevant legal classification, authorisation/partner model, risk controls and release approvals are documented.
7. ODELPay payment success is not proof of broker funding or trading settlement. Reconcile these independently.
8. Historical financial records are append-only; corrections use reversal/correction entries, not destructive edits.
9. Module status is evidence-derived. A screen, route, mock, scaffold, type definition or documentation page cannot satisfy Verified built.
10. Do not claim regulatory approval, production readiness, guaranteed returns or live trading capability from repository build evidence.

## V2 delivery gates

| Gate | Work package | Exit criteria |
|---|---|---|
| V2-0 | Requirements/control-plane design | Approved traceability, roles, threat model, configuration schema, module status model and demo policy |
| V2-1 | Module registry/MAD baseline | All 24 records, correct metrics, evidence-driven status and drill-down |
| V2-2 | Identity/administration | ODEI ID, MFA, RBAC/ABAC, approvals and privileged audit tests |
| V2-3 | Environment-variable registry | Complete inventory, ownership, classification, secret manager/KMS and environment mapping |
| V2-4 | Vercel non-production sync | Development/Preview sync, retry, redaction, drift and deployment verification |
| V2-5 | Demo Data manager | Isolated datasets and all lifecycle controls with audit evidence |
| V2-6 | Autonomous testing | Repeatable seed/test/verify/report/cleanup and MAD evidence |
| V2-7 | Production governance | Independent security review, approvals, recovery and rollback |
| V2-8 | Module integration | Every module publishes owner, status, health, dependencies and acceptance evidence |

## Current baseline and change control

The repository contains a Vite/React/TypeScript frontend, a server-side HTTP/control-plane foundation, PostgreSQL-backed administrative and session adapters, a MongoDB runtime foundation with injected driver lifecycle, 24 deterministic module workstream entries and multiple tested domain-service slices. It also contains browser-side administrative contracts, governed change-request routes, demo/configuration read boundaries, paper execution/risk foundations, ledger/settlement adapters and a MAC Vercel sync worker boundary. These code foundations do not prove a live deployment or fully operational ecosystem: production MongoDB driver/service provisioning, ODEI ID/OIDC production identity configuration, secret-manager integration, durable MAC worker composition and Vercel project binding, complete demo-data execution, external market-data and broker connectivity/certification, end-to-end production paper/live trading, and a live authenticated deployment remain unverified or outstanding. Consult `docs/IMPLEMENTATION_STATUS.md` for the authoritative dated implementation and blocker record.

Update this master register whenever a requirement is implemented. Each status change must include a code reference, automated test reference, security review where applicable and acceptance evidence. The implementation status report is a dated snapshot; this file is the enduring requirement baseline.
