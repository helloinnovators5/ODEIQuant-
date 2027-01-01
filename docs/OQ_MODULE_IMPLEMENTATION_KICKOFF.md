# ODEI Quant — OQ-01–OQ-24 implementation kickoff

**Status:** All 24 implementation workstreams opened; module delivery remains unverified.  
**Architecture:** Existing Vite + React + TypeScript client and Node.js server; MongoDB is the native datastore platform-wide. Existing PostgreSQL migrations/adapters are transitional implementation pending MongoDB control-plane parity and verified cutover.  
**Baseline:** This kickoff does not declare any module Verified built.

## Workstream semantics

The server module catalog records `workstreamState: active` for every canonical OQ module. It separately retains `deliveryStatus: Not started` until module-specific implementation, integration, security review and acceptance evidence meet the master traceability rules. This prevents the act of opening a workstream from inflating MAD completion.

The catalog validates:
- exactly 24 unique, sequential module IDs;
- named module scopes and minimum acceptance areas;
- known dependencies and an acyclic dependency graph;
- separation between workstream activation and delivery acceptance.

## Module workstreams

| ID | Module | Initial dependency set | First implementation boundary |
|---|---|---|---|
| OQ-01 | Quant Core | — | Tenant/workspace, module catalog, orchestration and event contracts |
| OQ-02 | Identity & Access | OQ-01 | ODEI ID trust, MFA, sessions, RBAC/ABAC and scoped credentials |
| OQ-03 | Quant Administration | OQ-01, OQ-02 | Governed users, accounts, providers, policies and audit |
| OQ-04 | Compliance & Governance | OQ-01–03 | Jurisdiction profiles, KYC/KYB references, AML reviews and incidents |
| OQ-05 | Market Data Engine | OQ-01–03 | Licensed adapters, normalized data, provenance, freshness and failover |
| OQ-06 | Market Intelligence | OQ-05 | Attributed news/events, classification, sentiment evaluation and alerts |
| OQ-07 | Technical Analysis | OQ-05 | Deterministic indicators and validated series calculations |
| OQ-08 | Quant Research Lab | OQ-05, OQ-07 | Reproducible statistics, experiments and numerical validation |
| OQ-09 | AI Quant Engine | OQ-05, OQ-06, OQ-08 | Evaluated AI assistance behind traceability and policy gates |
| OQ-10 | Strategy Studio | OQ-07–09 | Versioned visual/code strategies and sandbox validation |
| OQ-11 | Algorithmic Trading Engine | OQ-10, OQ-15, OQ-18 | Deterministic simulation orchestration behind independent risk gates |
| OQ-12 | Arbitrage Engine | OQ-05, OQ-16, OQ-18 | Synchronized cross-market observations and cost-aware simulation |
| OQ-13 | Backtesting Engine | OQ-05, OQ-07, OQ-10 | Point-in-time simulation, bias controls and reproducible metrics |
| OQ-14 | Paper Trading | OQ-13, OQ-15, OQ-18 | Isolated synthetic cash, virtual positions and simulated order lifecycle |
| OQ-15 | Order Management System | OQ-16, OQ-18 | Validated state machine, idempotency, partial fills and reconciliation |
| OQ-16 | Exchange & Broker Gateway | OQ-02–05, OQ-18 | Provider-neutral, read-only/sandbox adapters and credential scoping |
| OQ-17 | Portfolio Management | OQ-05, OQ-15, OQ-19, OQ-20 | Decimal-safe valuation, allocation, exposure and attribution |
| OQ-18 | Risk Management Engine | OQ-02, OQ-04, OQ-05 | Independent limits, stops, kill switch and bypass resistance |
| OQ-19 | Quant Ledger | OQ-15 | Append-only double-entry journals and reconciliation |
| OQ-20 | Treasury & Settlement | OQ-16, OQ-18, OQ-19 | Segregated cash/settlement tracking and approved workflows |
| OQ-21 | Strategy Marketplace | OQ-04, OQ-09, OQ-10, OQ-18 | Approved discovery, licensing, risk labels and suspension |
| OQ-22 | Developer Platform | OQ-01, OQ-02, OQ-04 | Versioned APIs, scoped keys, webhooks, sandbox and metering |
| OQ-23 | Subscription & Billing | OQ-03, OQ-19, OQ-22 | Subscription lifecycle, invoices and usage reconciliation |
| OQ-24 | Institutional & White Label | OQ-02–04, OQ-17, OQ-18, OQ-22, OQ-23 | Enterprise isolation, mandates, desk permissions and reporting |

## First executable vertical slice: OQ-07

The initial technical-analysis implementation is deliberately provider-independent and consumes caller-supplied finite positive price observations. It implements:
- simple moving average (SMA), with aligned null warm-up values;
- exponential moving average (EMA), seeded from the initial SMA window;
- Wilder relative strength index (RSI), including flat, gain-only and loss-only windows;
- moving average convergence/divergence (MACD), signal and histogram series.

Input periods and price values are validated. No future observations are read, no missing warm-up values are forward-filled, and no external market feed is assumed. The calculation package is not a trading signal recommendation and does not submit orders.

## Fourth executable vertical slice: OQ-01

The core-context package derives an immutable actor/tenant/workspace/correlation context only from a verified principal. It creates versioned, size-bounded domain-event envelopes with immutable nested payloads and rejects dispatch when tenant or workspace ownership differs. Tenant and workspace IDs are not accepted from request payloads. This is a reusable contract foundation; the current HTTP identity adapter does not yet supply tenant/workspace claims, so it is not wired into request middleware or persistence. Contexts and events are also tracked in module-private `WeakSet` registries: event creation rejects structurally copied contexts, and dispatch rejects copied/forged contexts or event envelopes before invoking a handler. This protects the in-process constructor boundary against accidental or untrusted structural objects; it is not a substitute for tenant/workspace membership resolution, durable event authorization, or HTTP integration. Migration `007_tenant_workspace_memberships` now defines tenant, workspace and administrator-membership records, active/suspended/revoked states, composite tenant/workspace referential integrity, and role-key constraints. The PostgreSQL resolver derives tenant identity from the active administrator's membership in an explicitly selected workspace; it rejects malformed principals/selectors and returns no context for inactive administrators, inactive tenants/workspaces, or absent/suspended/revoked/ambiguous memberships. PostgreSQL migration invariants and live adapter integration exercise the boundary. The resolver is not yet wired into authenticated HTTP middleware, session workspace selection, event persistence or request authorization.

## Fifth executable vertical slice: OQ-05

The market-data package normalizes provider-supplied OHLCV observations using exact decimal strings (up to 12 fractional digits), validates provider/instrument/interval metadata and OHLC ordering, preserves provider/source/receipt provenance, and classifies freshness with bounded age thresholds. It does not connect to a licensed provider, stream, historical database or failover service.

## Sixth executable vertical slice: OQ-18

The risk-engine package provides a deterministic fail-closed proposal evaluator for account/strategy enablement, kill-switch state, market-data freshness, absolute exposure, daily loss and drawdown limits. Invalid or missing policy inputs are rejected. It is not yet a separately deployed risk service, persistent kill switch, or mandatory authorization gate in any order path.

## Seventh executable vertical slice: OQ-10

The strategy-definition package accepts a bounded declarative AST rather than arbitrary source code. It allowlists comparison/boolean operators and indicator metrics, validates unique rule IDs and bounded tree complexity, requires explicit position/stop-loss/take-profit constraints, and deep-freezes the normalized versioned definition. It does not compile or execute strategy code, connect to an AI provider, or authorize deployment.

## Eighth executable vertical slice: OQ-15

The initial order-management foundation is an isolated simulation-only order aggregate and explicit state machine. It rejects live execution mode, validates tenant/workspace ownership fields and order terms, rechecks an injected independent risk authorizer before approval and simulated submission, and requires a simulation adapter for fill/cancel/expiry outcomes. It has no broker or exchange connector and does not itself route or submit an order.

## Second executable vertical slice: OQ-13

The initial backtesting core is a pure signal simulator. It applies each target exposure one period after the signal is observed, preventing same-period look-ahead. It models turnover-based fees and slippage, maintains an equity curve and reports total return, maximum drawdown, period volatility, annualized Sharpe (undefined for zero volatility), total costs and turnover events. Invalid inputs and non-positive equity paths are rejected. It has no broker, exchange, wallet or order-management integration.

## Third executable vertical slice: OQ-08

The research-statistics package adds deterministic arithmetic mean, sample/population variance, paired covariance, Pearson correlation and ordinary least-squares regression. It validates finite observations, paired sample lengths and regression predictor variance; undefined correlation for a zero-variance sample is represented as `null`. Tests cover exact reference cases and invalid inputs.

## Sequencing and safety

1. Integrate the OQ-01 trusted tenant/workspace context into verified identity, persistence and event middleware without accepting caller-supplied tenant IDs.
2. Build pure deterministic research primitives (OQ-07), reproducible statistics (OQ-08) and a lagged-signal simulation core (OQ-13), then the broader bias-aware historical engine.
3. Integrate OQ-18 as a mandatory independent pre-execution authorization service and persistent kill switch after OQ-02/OQ-04 policy identity is available.
4. Implement paper trading with synthetic-only storage and prove live connectors are unreachable (OQ-14).
5. Build order/gateway/ledger/treasury integrations only behind independent authorization, reconciliation and legal gates.
6. Continue OQ-03/04/05/06/09/10/11/12/15/16/17/19/20/21/22/23/24 in dependency order with isolated tests and evidence.

**Hard exclusions:** no live trading, broker order submission, custody, movement of customer funds, ODELPay ledger reuse, production provider credentials, or production Vercel changes are enabled by this kickoff. Demo data remains synthetic and OFF by default. PQC documents remain a research/design programme until a separately approved cryptographic implementation is built and independently reviewed.

## Acceptance rule

A workstream being active is not a module being built. Each module can move to `In progress` in the authoritative delivery registry only when module-specific implementation work is persisted there. `Verified built` still requires the six repository-defined evidence categories: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and runtime health.
