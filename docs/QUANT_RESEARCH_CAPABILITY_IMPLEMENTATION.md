# ODEI Quant — Quant research capability implementation register

**Scope:** All 13 capability groups supplied for ODEI Quant. This register is the delivery contract for research, forecasting, signal quality, strategy discovery, simulation, paper trading, connectivity and governance. It supplements the original blueprint and does not reduce any OQ-01–OQ-24 acceptance criteria.

## Architecture invariants

1. ODEI Quant remains the source of truth for tenant/workspace identity, strategy versions, experiment lineage, risk decisions, orders, fills, portfolios and audit.
2. Research is a reproducible pipeline: immutable source references, frozen dataset identity, code/configuration version, seeded run, costs, metrics, artifacts and reviewer decision.
3. Forecasts, factor scores, indicators, agent opinions and reinforcement-learning policies are evidence/features, never trade authorizations.
4. OQ-18 independently authorizes every order and every fill against refreshed durable account state. A model, strategy, broker adapter or paper simulator cannot bypass it.
5. No third-party connector receives unrestricted signing keys or unrestricted LLM tool access. Adapters are isolated, least-privilege, observable and reconciled.
6. Live trading remains disabled until separately approved, legally cleared, operationally tested and explicitly authorized by humans. No profit or risk-free outcome is promised.

## Capability matrix and acceptance contract

| Capability group | What ODEI Quant must learn and implement | Main OQ destinations | Acceptance evidence |
|---|---|---|---|
| Multi-agent research | Independent analyst, bull, bear, skeptic and risk perspectives; source citations; recorded disagreement; confidence, invalidation and risk flags; no model voting shortcut | OQ-09 | Provider contract tests, citation/provenance checks, preserved dissent, prompt-injection isolation and proof no agent can authorize or submit orders |
| Autonomous strategy discovery | Generate hypotheses; freeze dataset and universe; preregister search space; evaluate candidates; rank with costs/risk/complexity; preserve rejected and accepted experiment history; correct for multiple testing | OQ-09, OQ-10, OQ-13 | Reproducible rerun from experiment ID; immutable input/code/config hashes; untouched holdout; FDR or equivalent selection-bias control; human-reviewed promotion |
| Time-series forecasting | Benchmark foundation models against naive/seasonal baselines; measure MAE/RMSE/bias/directional accuracy, calibration, drift and out-of-sample usefulness | OQ-05, OQ-10, OQ-13 | Frozen temporal splits; same horizon/target; rolling-origin evaluation; baseline comparison; drift alerts; no future leakage |
| Technical analysis | Standardized indicator/candlestick calculations, explicit warm-up/null semantics, input validation and independent numerical parity tests | OQ-07 | Reference vectors, TA-Lib parity where definitions match, edge cases for flat/short/missing data, no-look-ahead tests and versioned formula definitions |
| Fundamental analysis | SEC filings, amendments, financial statements, accession IDs, filing/publication timestamps and point-in-time fundamentals; extend only to licensed regional sources | OQ-05, OQ-08, OQ-10 | Restatement/amendment tests, point-in-time reconstruction, source licensing, issuer/security mapping and historical universe tests |
| Structured signals | Versioned JSON contracts with instrument, venue, timeframe, event timestamp, observation/receipt time, strategy/version, provenance, confidence and schema validation | OQ-05, OQ-07, OQ-10 | Schema compatibility tests, stale/future timestamp rejection, duplicate/idempotency tests, provenance completeness and contract version migration |
| Factor research | Information coefficient, rank IC, quantile returns, decay, turnover, capacity/liquidity and multiple-testing controls | OQ-08, OQ-10, OQ-13 | Cross-sectional rank/quantile reference vectors, FDR adjustment, non-overlapping horizons or dependence-aware inference, capacity and cost sensitivity |
| Backtesting | Event-driven simulation, deterministic fills, realistic fees/spread/slippage/funding/borrow/market impact, point-in-time data, walk-forward evaluation and independent engine comparison | OQ-13 | Reproducible frozen-data run; sequential train/test windows; no same-bar lookahead; benchmark reconciliation; independent engine parity; full cost ledger |
| Performance analytics | Sharpe, Sortino, drawdown, exposure, turnover, tail loss, benchmark comparison, fee reconciliation and immutable reports | OQ-13, OQ-17 | Metric definitions/version, daily/period return vectors, benchmark and cost reconciliation, tail/stress tests, immutable report hash and portfolio reconciliation |
| Reinforcement learning | Offline experiments, constrained action/state spaces, safe simulator, baselines, reward decomposition and strict separation from production execution | OQ-09, OQ-10, OQ-13 | Reproducible seeds, baseline superiority on untouched data, reward-hacking tests, action-boundary tests and proof no broker credentials or production order route |
| Paper trading | Realistic order lifecycle, partial fills, fees, funding, cash/position accounting, reconciliation, persistent snapshots and alert delivery | OQ-14, OQ-15 | Durable order/fill/ledger replay, per-fill risk checks, duplicate prevention, restart recovery, 30 healthy sessions and verified alert delivery |
| Exchange and broker connectivity | Isolated venue adapters, scoped permissions, reconciliation, precision/nonce controls, rate limits, bounded retries, cancel/replace and venue-specific circuit breakers | OQ-15, OQ-16 | Contract/sandbox certification per venue, least-privilege credentials, retry/idempotency, disconnect/replay, partial-fill and broker-vs-OMS reconciliation tests |
| Governance and audit | Versioned strategies/datasets/models, approvals, provenance, immutable events, evidence, access controls, controlled releases, incident and rollback records | OQ-01–OQ-04, OQ-09, OQ-18–OQ-24; MAC/MAD | Tenant isolation, immutable append-only event evidence, dual control, signed release record, complete audit trail, independent risk controls and MAD evidence-derived status |

## Implementation delivered in this change

### OQ-09/OQ-10/OQ-13 — durable experiment history adapter

A MongoDB experiment-ledger adapter now records immutable, tenant/workspace-scoped experiment lineage. It requires a frozen dataset, dataset/code/configuration SHA-256 fingerprints, deterministic seed, strategy/version identity, source references and finite result metrics. A unique compound index prevents duplicate experiment IDs within a workspace; identical replays are idempotent and attempts to reuse an ID with changed lineage return a conflict. Reads are workspace-scoped and bounded. The adapter is deliberately injected with a MongoDB collection: it is unit-tested but is not yet wired to the server runtime or a configured MongoDB deployment, and does not itself run experiments or validate point-in-time data.

### OQ-08 — factor and forecast diagnostics

The research statistics engine now includes:
- Cross-sectional factor evaluation by date and instrument.
- Spearman rank information coefficient with average ranks for ties.
- Per-period quantile returns and top-minus-bottom spread.
- Extreme-bucket turnover between consecutive valid periods.
- Benjamini-Hochberg false-discovery-rate adjustment for a declared family of p-values.
- Forecast MAE, RMSE, bias and directional accuracy against a supplied naive baseline.

These functions validate row identity, finite values, duplicate instrument/date observations, sample bounds and quantile configuration. The separate MongoDB experiment-ledger adapter preserves the frozen inputs and result lineage needed to make discovery runs reproducible. They deliberately do not claim capacity or decay estimates: those require explicit liquidity data and a defined forward horizon. Point-in-time universe construction, label alignment and overlapping-horizon inference remain caller responsibilities and are surfaced as caveats.

### OQ-13 — existing backtest boundary

The existing signal backtest applies target positions one full period later and charges fee/slippage on turnover. It now reports Sharpe, Sortino, annualized return, Calmar, 95% historical VaR/expected shortfall (positive loss convention), mean/maximum absolute exposure and buy-and-hold/excess-return comparisons. It remains a deterministic signal-level engine, not yet a complete event-driven venue simulator or rolling walk-forward runner. These descriptive metrics do not establish a statistically significant edge.

## Required end-to-end workflow

1. Ingest licensed, timestamped data through OQ-05; validate source, venue, instrument, interval, receipt time, freshness and corrections.
2. Build point-in-time fundamentals and universes; freeze a dataset manifest and immutable hash.
3. Generate structured candidate hypotheses through OQ-09 and OQ-10; preserve all prompts, model/version metadata, dissent and source citations.
4. Validate signals and indicators through OQ-07; benchmark forecasts and factors in OQ-08.
5. Execute preregistered rolling-origin/walk-forward experiments in OQ-13 with realistic costs and independent benchmark engines.
6. Persist experiment artifacts, results, rejection reasons and approvals. Do not overwrite a prior run.
7. Paper trade only approved candidates through OQ-14/OQ-15; refresh OQ-18 risk authorization before every eligible order/fill.
8. Reconcile OQ-15 broker state, OQ-17 portfolio, OQ-19 ledger and OQ-20 settlement independently.
9. Release only after human review, complete security/legal review, sustained paper evidence, tested emergency controls and explicit authorization.

## Unfinished production integrations — explicitly not represented as complete

- Durable MongoDB runtime/client lifecycle and migration of authoritative control-plane, experiment, approval, order, fill, portfolio, session and audit records.
- Licensed market data and point-in-time fundamental feeds; regional source coverage and data redistribution rights.
- Production model-provider adapters, MAC-managed server-side credentials, budget/rate limits, prompt/data isolation and observability.
- Persistent experiment store, candidate generator, scheduler and full rolling walk-forward runner.
- Independent indicator parity suite and full factor decay/capacity/liquidity model.
- Event-driven venue fill simulator and independently reconciled backtest engine comparison.
- Durable paper portfolio/OMS accounting, per-fill risk authorization and alert outbox/Telegram adapter.
- Hyperliquid, Interactive Brokers or other broker adapters, sandbox certification, permissions and reconciliation.
- Complete audit/evidence workflow and authoritative MAD module acceptance records.

## Delivery status policy

A function or test fixture is a partial implementation, not a complete capability group. A group is complete only when its integration, persistence, security, operational and acceptance evidence are present. OQ module statuses remain unchanged until all original acceptance criteria are satisfied. No live execution is enabled by this register or by research outputs.
