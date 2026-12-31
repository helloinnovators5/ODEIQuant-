# OQ-11–OQ-16 Trading and Execution Implementation

**Workstream:** Trading and execution  
**Modules:** OQ-11 Algorithmic Trading Engine; OQ-12 Arbitrage Engine; OQ-13 Backtesting Engine; OQ-14 Paper Trading; OQ-15 Order Management System; OQ-16 Exchange & Broker Gateway  
**Branch:** work/trading-execution-oq11-oq16  
**Implementation approach:** Build all six modules in parallel with verification. Passing acceptance verification is not a prerequisite to continuing implementation.

## Delivery status

All six modules are active workstreams in the module catalog. Existing domain engines and module-specific tests are retained. This implementation pass adds arithmetic safety and execution-readiness controls where identified below. It does not claim production readiness or live trading capability.

| Module | Existing foundation | Changes in this workstream | Remaining implementation |
|---|---|---|---|
| OQ-11 | Declarative strategy-to-intent processing, risk decision input, simulation default, separate live approval, replay helper | Reject unsafe integer notional; replay detects same-key/different-payload conflicts when expected intent is supplied | Bind risk decision cryptographically or through trusted server-side request context; persistent intent/idempotency store; signal stream and scheduler; durable emergency-stop integration |
| OQ-12 | Cross-venue buy/sell basis comparison; fees, two-sided slippage, quote age, latency and depth rejection | Reject notional overflow instead of returning an imprecise integer | Synchronized licensed venue feeds, per-venue health/failover, robust fee tiers and market impact, durable opportunity/replay records, independent risk handoff |
| OQ-13 | Deterministic lagged-position backtest; one-period signal lag; fee/slippage turnover costs; five-year rolling OOS validation | PR #597 adds the five-year/two-fold walk-forward review gate; PR #598 persists computed candle/position fingerprints, fold metrics and provenance in the MongoDB experiment ledger | Licensed point-in-time datasets, independently certified causal provenance and code/config fingerprints, OQ-10 candidate-review integration, real multi-asset holdout testing and 30-day forward paper evidence |
| OQ-14 | Immutable virtual portfolio, integer minor-unit cash/fills, average cost, realized/unrealized P&L, deterministic reset, simulation connector isolation | Guard notional, position, cost basis, cash, P&L, market value and equity arithmetic against unsafe integer overflow | Durable isolated paper accounts, fill/order event linkage, deterministic event replay, reconciliation and multi-currency valuation |
| OQ-15 | Tenant/workspace-scoped synthetic order aggregate; explicit lifecycle; independent risk callback before approval and submission; injected simulation outcomes | Existing engine retained; no new code in this pass | Durable order repository, command idempotency and optimistic concurrency, cumulative partial-fill accounting, cancel/replace semantics, broker reconciliation and outbox/event delivery |
| OQ-16 | Provider-neutral adapter contract, read-only/sandbox/live modes, bounded retry schedule and credential-scope catalogue | Live mode now also requires explicit server-side enablement, validated adapter and live:execute credential scope, in addition to an unexpired approval | Concrete provider adapters, server-side credential vault and rotation, signed/attested approval, provider health, rate limits, circuit breakers, idempotent submission and reconciliation |

## Safety invariants

1. Algorithmic intent generation and arbitrage detection do not themselves submit orders.
2. Backtesting is a pure simulation and must not call broker, exchange, wallet or order-management adapters.
3. Paper trading uses synthetic balances and positions and rejects connectors outside the simulation environment.
4. OQ-15 simulation orders require an independent risk decision at both risk approval and submission boundaries.
5. OQ-16 live mode is denied unless all four conditions hold: unexpired live:execute approval, explicit server-side live enablement, validated adapter, and credential scope containing live:execute.
6. No credentials, provider identities, live approvals or production configuration are fabricated by this work.
7. Safe-integer checks protect minor-unit financial arithmetic from silently rounded or overflowing JavaScript numbers. Decimal quantities and external provider decimal formats still require a dedicated decimal representation at integration boundaries.

## Test additions

- OQ-11: notional overflow and same-idempotency-key/different-payload conflict.
- OQ-12: arbitrage notional overflow.
- OQ-14: paper fill notional overflow.
- OQ-16: live mode denied when operational readiness is incomplete; allowed by the pure gate only when each required readiness input is explicitly present.

The repository CI must execute the full test suite, typecheck and production build for this branch. This document does not assert those checks have passed until a run reports success.

## Operational boundary

This branch does not activate live trading, connect to an exchange or broker, provision credentials, change Vercel, or move customer funds. Sandbox and read-only provider integration can be added behind server-side configuration. Live deployment remains separately controlled by operational authorization and security review.

## Next implementation steps

1. Wire OQ-11 signals to a trusted OQ-18 risk decision and durable idempotent execution-intent storage.
2. Connect OQ-12 to OQ-05 normalized, timestamped market data and explicit per-venue execution-cost models.
3. Add OQ-13 point-in-time data and reproducible run/dataset persistence.
4. Add OQ-14 event-sourced paper account state and reconciliation against OQ-15 simulated fills.
5. Add OQ-15 persistent order commands, version checks, partial-fill quantities and broker reconciliation.
6. Implement OQ-16 provider adapters in read-only/sandbox mode first, with server-only credentials, health checks and bounded retries.
7. Integrate all six modules through the common execution workflow and publish operational evidence to MAD.

## OQ-12 synchronized cross-venue observations

The arbitrage detector accepts optional `quoteTimestampMs` values on venue legs
and a shared `observedAtMs`. When timestamps are supplied, quote age is derived
from the shared observation time rather than trusting a separately reported age.
Future-dated quotes are rejected. The selected buy and sell observations must
both carry timestamps; incomplete pairs are rejected, and their timestamp skew
must not exceed `maxObservationSkewMs` (which defaults to `maxQuoteAgeMs`).
Existing adapters may continue supplying `quoteAgeMs` until they migrate to
timestamped observations.

This is a deterministic quality gate, not a synchronized exchange feed. Actual
clock synchronization, feed sequence validation, provider provenance, and
licensed market-data connectivity remain integration work. OQ-12 remains
simulation-only.


## Native six-strategy template incorporation

The separate OQ-10/OQ-11 native strategy evaluator is documented in
`docs/OQ_CLASSIC_STRATEGY_TEMPLATES.md` and implemented in
`server/modules/classic-strategy-templates.mjs`. It provides six built-in
templates: SMA crossover, RSI reversion, RSI dip limit, trend pullback,
20/10 breakout, and 5% trailing-stop trend.

The evaluator accepts completed OHLCV candles, validates ordering and OHLC
consistency, calculates its required SMA/RSI windows without future data, and
emits immutable state-transition signals. The breakout uses only prior bars;
signals are emitted after a completed candle and cannot be filled on that
same candle. RSI Dip produces an expiring limit-order intent, not an assumed
fill. The stop-loss template is explicitly close-based; intrabar gap and fill
semantics belong to OQ-15 simulation.

The catalog now records the corresponding implementation requirements under
OQ-07, OQ-10, OQ-11, OQ-13, OQ-14, OQ-15 and OQ-18. This is a native
strategy-evaluation slice, not proof that the scheduler, persistent strategy
registry, historical data adapters, risk integration, pending-order simulator,
or production execution lifecycle are complete. No third-party bot code is
embedded and no live order is placed.


## OQ-13 follow-up — PRs #597 and #598

The walk-forward evaluator and durable experiment-recording wrapper are merged. The evaluator requires five calendar years of OHLC history and at least two complete out-of-sample folds; compares the strategy and buy-and-hold under the same fee/spread/slippage assumptions; and returns `eligible_for_review` only when the explicit causal-signal attestation is present, net OOS return is positive, buy-and-hold is beaten and drawdown stays within 15%. The result is not strategy promotion or trading authorization.

The recording wrapper computes SHA-256 fingerprints from the exact OHLC candle and target-position payloads and persists fold metrics and run provenance in the tenant/workspace-scoped MongoDB experiment ledger. It requires the caller to provide a frozen-dataset assertion, dataset identifier, code/configuration fingerprints, seed and source references. Those caller assertions and fingerprints are not independently certified. Licensed data, real multi-asset frozen datasets, independently verified signal lineage, OQ-10 candidate review, survivorship/corporate-action controls and forward paper evidence remain acceptance work.


## OQ-16 provider-neutral gateway input hardening — 28 December 2026

The gateway contract validator now inspects own/prototype property descriptors instead of reading adapter methods. It supports ordinary class prototype methods but rejects accessor-backed methods and hostile proxies without invoking getters. The live-mode gate snapshots approval data descriptors and validates timestamps and dense credential-scope arrays before checking the required `live:execute` scope. Malformed or accessor-backed inputs fail closed.

This hardening reduces the risk of untrusted JavaScript objects executing code during adapter/approval validation. It does **not** implement a concrete broker adapter, authenticate a provider, establish provider API compatibility, validate exchange-specific order semantics, or enable live execution. A production adapter still needs sandbox certification, provider-specific integration tests, credential vault/rotation, rate-limit and health handling, idempotent submission, reconciliation and independent operational approval.


## OQ-15/OQ-16 parallel continuation — 28 December 2026

- **OQ-15 PR #601 is merged** as `0643b6b3e4ef48711139f89d4c8391760b334353`. It adds MongoDB replica-set integration coverage for concurrent duplicate fill submissions, idempotent replay, cumulative partial-fill completion, optimistic-version conflicts and tenant isolation. The test is conditional on `MONGODB_REPLICA_SET_TEST_URI`; verify the test actually ran before claiming replica-set coverage.
- **OQ-16 PR #600 is merged** as `e53a0ffe95b211bd1c3f3eba3d5efe41c7c37025`, hardening provider-neutral gateway contract and live-gate inputs against accessor execution and hostile proxies. It is not a concrete provider integration or proof of live readiness.
- **OQ-12 PR #604 is merged** as `86787494cad6b1974466ec7660c57bce283ebcce`, adding plain own-data-record validation and rejecting accessors, inherited properties, symbols, unsupported fields and sparse/extended venue-leg arrays. It remains a deterministic simulation-only basis detector.
- **OQ-13 PRs #597/#598 are merged**: five-year/two-fold walk-forward review gating and durable experiment recording with computed fingerprints and provenance requirements. These do not independently prove causal signal lineage or profitable live trading.


## OQ-12 untrusted input boundary hardening — 29 December 2026

The arbitrage detector now validates the top-level options record and each venue leg as plain own-data records before reading fields. Accessors, inherited properties, symbols, unsupported option/leg fields, sparse or extended leg arrays and oversized leg batches are rejected. This prevents provider-supplied getters from executing during validation and keeps the accepted input shape explicit. New regression tests cover getter non-execution and malformed record/array structures.

This remains a deterministic simulation-only basis detector. It does not provide synchronized licensed venue feeds, executable order-book depth, market-impact modelling, fee-tier discovery, atomic multi-venue execution, or settlement/reconciliation. PR #604 is merged and its exact-head CI passed; that does not make production arbitrage execution operational.


## Reconciled parallel checkpoint — 29 December 2026

PR #608 merged the cross-portfolio parallel engineering programme. OQ-11–OQ-16 remain partially operational: durable simulation-order persistence and concurrency coverage exist, but atomic portfolio/ledger projection, concrete broker adapters, provider reconciliation, live certification and end-to-end execution acceptance remain outstanding. PR #601 is merged; its replica-set case remains conditional on `MONGODB_REPLICA_SET_TEST_URI`. The current OQ-12 input hardening in PR #604 is merged and simulation-only. No production broker or exchange connectivity is claimed.



## Engineering checkpoint — 31 December 2026

### Platform and MongoDB control-plane progress

- A Vite + Nitro integration branch now adds Nitro 3 to the Vite plugin chain, sets `serverDir: ./server`, exposes the existing hardened Node HTTP application through a `/v1/*` Nitro route, and removes the incorrect Vercel rewrite that sent API requests into the SPA. The adapter bridge and unit tests are committed in draft PR #761. This is not yet a verified production fix: exact-head Vite CI, browser tests and the Vercel preview's JSON health/readiness responses must pass before merge or promotion.
- MongoDB-native opaque browser session, CSRF digest, revocation, transaction-bound audit and session-bound workspace-selection adapters have been added to the same branch and composed into the MongoDB runtime. Production session/RBAC/audit resolution now selects MongoDB when `MONGODB_URI` is configured; PostgreSQL control-plane fallback is limited to non-production environments without MongoDB. Remaining domain repositories and OIDC login transaction wiring still have PostgreSQL dependencies, so the complete native-database migration is not finished.
- New session and workspace-selection tests are present. Their latest exact-head full CI result is pending; do not mark the adapters production-accepted until all tests, migration and deployment checks pass.

### Broker access research and implementation boundary

- VT Connect publicly advertises institutional FIX API connectivity and onboarding for hedge funds, family offices, asset managers, brokers and proprietary trading firms. This is an institutional connectivity offer, not evidence that a standard VT Markets EU retail account has a self-service FIX/REST API. Official overview: https://connect.vtmarkets.com/ .
- VT Markets' EU FAQ describes MT4/MT5 platform access and Expert Advisor automation: https://www.vtmarkets.com/en-eu/faq/a-complete-faq-on-vt-markets-metatrader-4-and-metatrader-5/ .
- VT Markets' execution FAQ states that market execution fills at the available market price and the fill may differ from the displayed price; slippage must therefore be measured and included in the net performance model: https://get.vtmarkets.help/hc/en-us/articles/58454432716185-How-are-my-trading-orders-executed .
- No institutional FIX onboarding confirmation, FIX specification, sandbox endpoint, account permission, credentials, or live provider certification is present in the repository evidence. The OQ-16 provider remains unverified. Do not fabricate an endpoint, connect to a retail portal using browser automation, or enable order submission.

### Live execution and profitability status

- The only integrated workflow remains `executePaperWorkflow`; it always creates synthetic orders and explicitly does not call broker order methods.
- MongoDB account reservations still support buy-entry reservations only. Sell, close and reduce remain blocked because the current account snapshot does not contain authoritative per-instrument position inventory and reserved quantities.
- No independently verified 5+ year point-in-time dataset package, three-fold walk-forward reproduction, 30 consecutive reconciled paper sessions, or 30+ day unseen forward-test evidence has been submitted.
- No approved broker sandbox certification or live execution credentials have been verified. Live execution remains disabled and no profitability claim is made.

### Next engineering gates

1. Verify Nitro's generated Vercel function routes and JSON responses for `/v1/health` and `/v1/ready`; add authenticated API smoke tests.
2. Complete MongoDB OIDC login transaction/state persistence, session invalidation on membership changes, invitation token/email delivery/acceptance, and tenant-scoped API authorization; migrate the remaining authoritative control-plane repositories and reconcile/retire PostgreSQL only after verified cutover.
3. Add transaction-safe per-instrument position inventory and exit reservations before allowing sell/close/reduce in paper mode.
4. Add fill aggregation, provider event idempotency, position/cash/ledger projection, reconciliation queues and crash/restart/failover tests.
5. Obtain VT Connect institutional API eligibility, written FIX protocol/sandbox documentation, test credentials and account-specific permissions; only then implement and certify a sandbox adapter.
6. Produce signed, immutable, independently reproducible research and forward-test evidence. Keep live execution disabled until every legal, provider, risk, security, operations and independent authorization gate is satisfied.
