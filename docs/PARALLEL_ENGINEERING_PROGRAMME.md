# ODEI Quant — Parallel Engineering Programme

**Baseline:** `main` at `0c2672c6e26493a2be8fcd68fcfe2d1ff4d11318`  
**Date:** 28 December 2026  
**Delivery rule:** run the tracks concurrently where their dependencies permit. A merged code change is an implementation milestone, not an operational acceptance claim.

## Portfolio-level acceptance

- Keep all 24 OQ modules in the delivery register; report each as fully operational, partially operational, blocked, or not started using evidence, not screen presence.
- A module is not Verified Built until its implementation, unit tests, integration tests, security review, acceptance sign-off and runtime health evidence are present and independently checkable.
- Autonomous trading requires an end-to-end research, signal, risk, order, position-monitoring and reconciliation loop. Profitability additionally requires repeatable positive risk-adjusted net returns after costs on unseen data and forward evidence.
- Keep production deployment, external provider credentials, broker certification and live-money readiness explicitly separate from deterministic calculations and simulation.

## Parallel workstreams

| Track | Current foundation | Next engineering outcomes | Acceptance boundary |
|---|---|---|---|
| OQ-01–OQ-04 identity, governance and access | OIDC/session contracts, workspace membership, approval and governance foundations | Finish production identity-provider wiring, workspace-scoped authorization reconciliation, lifecycle and audit integration; exercise forbidden paths | Live issuer/session/tenant isolation tests and security review |
| OQ-05–OQ-08 data, intelligence and analytics | OHLCV batch integrity, deterministic event normalization and technical/statistical foundations | Licensed provider adapters, point-in-time immutable data, calendar-aware gaps, provider failover and source provenance | Real provider integration and replayable data lineage |
| OQ-09–OQ-10 research and strategy discovery | Research snapshots/council and strict strategy parsing foundations | Candidate generation, frozen-dataset experiment orchestration, reproducible ranking and promotion review | Independent provenance, no-look-ahead evidence and out-of-sample validation |
| OQ-11–OQ-16 trading and execution | Regime/risk gates, paper workflow, walk-forward review gate, arbitrage boundary hardening, durable simulation-order foundations and broker-gateway validation | Connect durable orders to workflow, add account-wide reservations and portfolio/ledger reconciliation, implement broker adapters, idempotent multi-venue execution and real-time position monitoring | Provider certification, realistic forward tests, kill/cancel controls and end-to-end reconciliation; never infer profitability from backtests alone |
| OQ-17–OQ-20 portfolio, ledger and settlement | Portfolio snapshots, ledger aggregation, settlement posting/reconciliation and distributed worker leases | Persist portfolio/account projections, enforce atomic reservation-to-ledger invariants, reconcile external fills and settlement exceptions | Tenant/account isolation, crash recovery, concurrency and independent accounting reconciliation |
| OQ-21–OQ-24 entitlements, webhooks, billing and ecosystem services | Entitlement checks, webhook ingress/replay controls, durable billing foundation and commerce store registry | Complete provider delivery/retry/reconciliation, payment/tax boundaries, entitlement lifecycle, commerce synchronization and operational runbooks | Live provider contracts, audited failure recovery and end-to-end acceptance |
| MAC / MAD and platform control plane | Authenticated console foundations, approval lifecycle, module status/evidence, demo metadata lifecycle and Vault-to-Vercel worker | Deploy and observe worker; finish fixture seed/reset provider; make dashboard totals evidence-backed; complete secret drift/recovery visibility | Live authenticated deployment and operational runbooks |
| Developer Platform / WooCommerce | Workspace-scoped API-key lifecycle and store registry UI | Scope catalogue, SDK/API documentation, usage analytics, product/order sync, webhook delivery/retry and reconciliation | Live client and provider acceptance; no raw credential exposure |
| Frontend and quality | Seven primary destinations, all 24 module screens/workbenches, permission-gated admin surfaces and component/cross-layer tests | Close end-to-end gaps, responsive and accessibility QA, error/empty/loading states, direct-route authorization, browser coverage and deployment smoke tests | WCAG review, authenticated browser suite, real service integration and deployed runtime health |
| Deployment / operations | Vite project and worker code; deployment target documented as `https://odeiquant.vercel.app` | Establish Vercel GitHub Login Connection, link/create ODEI project, configure approved server-only credentials and databases, deploy web and supervised workers | Verified project linkage, deployment SHA, live health checks and rollback evidence |

## Immediate dependency order

1. Establish the Vercel GitHub Login Connection and link the repository to the intended ODEI project; do not claim a deployment until the project and deployment SHA are verified.
2. In parallel, continue code-level work that does not require external credentials: OQ-11–OQ-16 durable execution integration, OQ-17–OQ-20 portfolio/ledger invariants, OQ-22 webhook delivery recovery, OQ-23/OQ-24 lifecycle completion, and demo fixture provider.
3. Keep provider adapters behind explicit tenant/workspace scope, secret-manager references, idempotency, rate limits, audit records and fail-closed behavior.
4. Update the implementation and frontend registers in the same delivery cycle as every material change; preserve exact PR head, CI and merge evidence.
5. Promote a module to Verified Built only after all six acceptance-evidence categories are satisfied and the deployed capability has been exercised.

## Current blockers and non-claims

- Vercel project linking was previously rejected because no GitHub Login Connection was configured. The intended URL is not evidence that a project or deployment exists.
- The MAC Vault KV v2 worker is implemented for Development/Preview but is not deployed/configured against a linked ODEI project; production and KMS references remain unsupported.
- WooCommerce store registration is not product/order synchronization or certified provider integration.
- Developer API-key lifecycle UI is not a complete SDK, scope catalogue or usage analytics platform.
- OQ-13's walk-forward evaluator assesses supplied target positions and produces review eligibility; it does not independently prove causal signal generation or profitable live execution.
- Simulation-order concurrency tests may skip without the replica-set integration URI; report whether the integration case actually ran.
- Synthetic demo-data seed/reset must use an isolated fixture provider and must never mutate tenant/customer production data.

## Reporting format

For each continuation checkpoint, report:
- **Fully operational:** only capabilities with deployed, end-to-end evidence.
- **Partially operational:** merged foundations with named remaining dependencies.
- **Blocked:** exact external permission, credential, provider or infrastructure dependency.
- **Verification:** exact commit/PR head and required workflow outcomes.
- **Acceptance:** module counts and six-evidence coverage; do not equate passing CI with module completion.
