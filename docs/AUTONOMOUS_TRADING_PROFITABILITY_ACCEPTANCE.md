# Profitable Autonomous Trading — Evidence and Acceptance Programme

**Status as of 28 December 2026: NOT VERIFIED.** This document distinguishes implemented foundations from the evidence required before ODEI Quant may be described as autonomously trading profitably.

## 1. Acceptance is conjunctive, not a feature checklist

ODEI Quant may claim **autonomous execution capability** only after an end-to-end, independently observable workflow completes market research, signal generation, risk evaluation, order submission, fill/partial-fill handling, position monitoring, cancellation/recovery and execution reconciliation without constant manual intervention.

ODEI Quant may claim **profitable autonomous trading** only after autonomous execution capability is established and the same strategy/system demonstrates repeatable positive net returns, after all relevant costs and losses, on genuinely unseen data and in realistic forward testing. A backtest, a green CI run, a paper fill, a broker adapter interface, or a favorable sample metric is not sufficient.

## 2. Current implementation evidence

| Area | Evidence currently present | State |
|---|---|---|
| OQ-11 signal/intent foundation | Algorithmic intent generation and strategy foundations | Partial |
| OQ-13 backtesting | Candle backtest with strict input validation and deterministic execution semantics | Partial |
| OQ-14 paper trading | Synthetic portfolio and fill application | Partial |
| OQ-15 order management | Simulation-only order state machine, durable order/idempotency foundations, buy-entry account reservation | Partial |
| OQ-16 broker gateway | Provider-neutral adapter contract, execution modes, approval/scope gate and retry schedule | Contract/gate only; no verified live provider |
| OQ-17 portfolio | Valuation, exposure, attribution and concentration calculations | Partial |
| OQ-18 risk | Fail-closed risk proposal and autonomous gate; policy ceilings of 15% drawdown, 3% daily loss and at most 3 open positions | Partial; production-authoritative state not established |
| Paper qualification | Evaluator requires at least 5 years of data, at least 3 walk-forward windows, benchmark outperformance, cost flags, four market regimes, 30 consecutive paper sessions and at least 30 days of forward-test evidence | Evaluator exists; no qualifying evidence set supplied or independently verified |

The integrated `executePaperWorkflow` is intentionally simulation-only. It uses durable account-scoped buy-entry reservation when configured and explicitly blocks sell-side execution through that reservation path. It does not call broker order methods. The portfolio snapshot is still caller-supplied rather than an atomically projected durable account state. The MongoDB replica-set test harness exists, but a real replica-set run is not verified because its required test URI has not been configured.

## 3. Blocking engineering work

### A. Complete the order and position lifecycle
- Implement authoritative sell, close and reduce-position reservations against current positions and already-reserved quantities.
- Define short-sale and reversal policy explicitly; reject unsupported instruments and position directions.
- Add cumulative partial-fill accounting with monotonic fill identifiers and idempotent event handling.
- Resolve cancel/replace races, late fills, duplicate provider events and rejected/corrected fills.
- Persist order, fill, reservation, position, cash and ledger transitions transactionally or through a recoverable outbox/projection design.
- Reconcile provider orders and fills against internal positions, cash, exposure, fees and ledger postings after restarts and outages.
- Prove multi-process concurrency, duplicate replay, crash recovery and replica-set failover with real integration tests.

### B. Establish broker execution readiness
- Implement at least one approved provider adapter in read-only and sandbox modes first.
- Validate provider identity, account permissions, instrument precision, order types, rate limits, idempotency behavior, clock skew and reconciliation semantics.
- Use server-side secret resolution and rotation; never put broker credentials in browser code or repository files.
- Add provider health, circuit breakers, bounded retries and operator-visible execution state.
- Keep live execution disabled until legal, provider, security, risk, operational and explicit live-money authorization gates are independently satisfied.

### C. Establish strategy and data validity
- Use licensed, point-in-time market data with source provenance and immutable dataset identifiers.
- Freeze training, validation and test windows; prevent look-ahead, survivorship and leakage.
- Compare each candidate against simple baselines and a comparable buy-and-hold benchmark.
- Include fees, spread, slippage, funding, borrow costs, market impact and realistic fill constraints.
- Evaluate across calm, ranging, nervous and free-fall regimes; report per-regime return, Sharpe, drawdown, trade count and confidence/uncertainty.
- Record strategy version, source data hashes, parameter set, code revision, execution model and experiment history.
- Independently reproduce every result from the frozen evidence package.

### D. Demonstrate forward operation
- Complete at least 30 consecutive paper-trading days with healthy market data and execution.
- Reconcile every order and fill to the portfolio and ledger each session.
- Exercise kill-switch, stale-data, daily-loss, drawdown, worker restart and provider outage scenarios.
- Complete at least 30 days of realistic forward testing with unseen data and cost-aware execution.
- Preserve daily equity, exposure, risk decisions, orders, fills, fees, slippage, reconciliation and incident records.

## 4. Required evidence package

Each qualification run must reference immutable evidence, not free-form claims:

1. Run ID and source-control revision.
2. Strategy/version and full configuration hash.
3. Dataset IDs, source provenance and content hashes.
4. Walk-forward split definitions and at least three test windows.
5. Gross and net returns, benchmark returns, Sharpe, drawdown, volatility, turnover and trade counts.
6. Cost model and realized cost breakdown.
7. Regime-specific results for all four required regimes.
8. Leakage/survivorship audit and independent reproduction record.
9. Forward-test session records, order/fill reconciliation and paper ledger evidence.
10. Risk incidents, kill-switch tests, outages and recovery evidence.

Evidence must be stored durably, be attributable to a trusted execution environment, and be independently reproducible. A caller-supplied `evidenceId` or boolean such as `feesIncluded: true` is not itself proof that the underlying evidence is genuine.

**Current evaluator limitation:** `evaluatePaperTradingQualification` currently screens supplied metrics and consistency flags; it does not authenticate an immutable evidence package against a trusted registry. It therefore reports `metricsQualified` separately and keeps `paperQualified` and `liveReviewEligible` false until a trusted evidence-verification service is integrated. Passing synthetic fixtures or caller-supplied flags can no longer be mistaken for qualification.

## 5. Release gates

| Gate | Required result | Current result |
|---|---|---|
| G1 — Research validity | Frozen data, leakage audit, 5+ years, 3+ walk-forward windows, cost-aware benchmark outperformance | Not evidenced |
| G2 — Execution lifecycle | Orders through fills, positions, cash and ledger reconciled under retries/crashes | Incomplete |
| G3 — Risk operations | Authoritative refreshed risk state, persistent emergency stop, tested limits and alerting | Partial |
| G4 — Paper operation | 30 consecutive healthy, reconciled paper sessions | Not evidenced |
| G5 — Forward performance | 30+ days unseen realistic forward test, positive net return and benchmark-adjusted risk performance | Not evidenced |
| G6 — Broker readiness | Approved provider sandbox integration, credentials, health, idempotency and reconciliation | Not verified |
| G7 — Live authorization | Legal/provider/security/risk/operational review and independent explicit live-money approval | Not satisfied |
| G8 — Profitability claim | All prior evidence reviewed and independently reproduced | Not satisfied |

## 6. Reporting rules

- Report **implemented**, **partially operational**, **incomplete**, **not configured**, and **not verified** separately.
- Never translate a merged PR or passing CI into a claim of profitability.
- Never mark an OQ module Verified Built without its complete acceptance evidence.
- Never enable live-money execution merely because paper tests or backtests pass.
- Report net performance with the benchmark, costs, drawdown, sample size, period, and reproduction status together.

## 7. Immediate engineering priorities

1. Complete transaction-safe sell/close/reduce-position reservations.
2. Build durable fill aggregation and fill-to-position/ledger reconciliation.
3. Run the MongoDB replica-set harness against a real configured replica set and test crash/restart/concurrency.
4. Add an immutable, independently reproducible research-evidence manifest to the paper qualification path.
5. Complete one broker sandbox adapter and prove provider reconciliation.
6. Produce the first fully reconciled 30-day paper run, then a 30+ day realistic forward-test evidence package.

**Conclusion:** ODEI Quant has real foundations for autonomous trading research, paper execution, risk evaluation and broker-gateway design. It does not yet have verified end-to-end autonomous live execution or independently demonstrated profitable autonomous trading.
