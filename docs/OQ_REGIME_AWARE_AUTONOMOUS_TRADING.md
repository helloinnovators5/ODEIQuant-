# ODEI Quant — Regime-aware autonomous trading controls

## Implemented deterministic foundation

- Four market regimes: calm, ranging, nervous and free fall.
- Completed OHLC candles only; a candidate regime must persist for three consecutive observations before it becomes active.
- Calm routing: SMA crossover, trend pullback and breakout.
- Ranging routing: RSI reversion and RSI dip limit.
- Nervous routing: stop-management / risk-reduction only; no fresh risk-increasing strategy entries.
- Free-fall routing: exit-only; no new strategy entries.
- Routing is advisory. Every eligible order and order transition still requires independent OQ-18 authorization.

## Hard risk defaults

The new autonomous risk gate caps drawdown at 15%, daily loss at 3% of session-start equity, and concurrent positions at three. An increasing exposure must carry a protective stop. A breached emergency latch stays active until a human explicitly confirms restart after both loss measures return below their limits.

The emergency latch added in this change is in-memory for deterministic domain tests and paper simulation only. It is not a production kill switch. Production requires durable, tenant/workspace-scoped state, atomic persistence, authenticated restart approval, audit evidence, and mandatory enforcement before every submit, cancel/replace, fill, reconciliation and live gateway transition.

## Research, model and execution boundaries

AI agents may provide cited research, challenge assumptions and propose paper-trade intents. They cannot approve their own proposals, set risk limits, reset the emergency latch or call a live broker. The system must keep market-data, risk, execution and signing trust domains separate.

A future model council may use independently configured providers for analyst, adversarial reviewer and summarizer roles. Model names are configuration, not capability guarantees; use provider capability discovery and evaluation rather than hard-coded marketing labels. No specific model is treated as the smartest or as a source of execution authority.

## Validation programme before any live release

- At least five years of point-in-time, survivorship-aware data where available; document gaps and instrument coverage.
- Walk-forward train/validation/test windows with purging/embargo where labels overlap; never tune on the final holdout.
- Fees, spread, slippage, market impact, funding, borrow, exchange outages and partial-fill assumptions.
- Compare against buy-and-hold and cash benchmarks on the same dates and investable universe.
- Report net return, CAGR, volatility, Sharpe/Sortino, max drawdown, turnover, exposure, tail loss, capacity, benchmark-relative return and confidence intervals.
- Require positive out-of-sample net performance after costs and risk-adjusted benchmark superiority under pre-registered acceptance thresholds. A weak or unstable strategy is disabled, not optimized against the holdout.
- Minimum 30 consecutive days of paper trading is a release gate, not evidence of guaranteed future returns.
- Telegram notifications, if enabled, are informational delivery only; they never approve or submit trades.

## Not yet implemented by this change

No production scheduler, daily 02:00 review worker, persistent experiment store, autonomous code mutation, model-provider integration, Telegram connector, durable kill switch, portfolio-wide reservation service or live signer is added. Proposed improvements require reproducible before/after backtests, human review and explicit merge/deployment approval. A chat phrase alone cannot deploy strategy code or enable live execution.

## Two independent acceptance gates: autonomous execution and demonstrated profitability

ODEI Quant must not collapse these into one claim.

### Gate A — autonomous trading capability

The system must be able to perform the complete operating loop without constant manual intervention:

1. Research markets using traceable, sufficiently fresh data.
2. Generate strategy signals and preserve their inputs and provenance.
3. Evaluate independent portfolio, account and order-level risk constraints.
4. Place orders through an explicitly authorized execution adapter.
5. Monitor open orders, fills, positions, protective stops and account state.
6. Reconcile provider events, internal order state, positions, cash, fees and ledger entries, including retries, partial fills, cancels and recovery after crashes.

A scheduled job or signal generator alone does not pass this gate. Paper-only operation may demonstrate portions of the loop but is not proof of broker-connected autonomous execution.

### Gate B — demonstrated profitability

Profitability is a separate empirical gate. It requires positive, repeatable, risk-adjusted net performance after fees, spreads, slippage, funding/borrow costs and realized losses, demonstrated on genuinely unseen data and through live or sufficiently realistic forward testing.

Required evidence includes reproducible point-in-time datasets, pre-registered walk-forward and holdout methodology, realistic execution-cost assumptions, benchmark comparisons on identical dates/universes, risk and tail metrics, and forward paper/live evidence. The final holdout must not be used for tuning. Results must be independently reproducible and include failed strategies and drawdowns, not only selected winners.

### Release rule

- Gate A passing does not imply Gate B passing.
- Gate B backtest results do not imply Gate A is operational.
- No simulated return, in-sample backtest, model forecast, paper result or marketing claim is proof of profitable live autonomous trading.
- ODEI Quant may be described as profitably autonomous only after both gates pass with documented evidence and all legal, provider, security and operational controls are satisfied.
- Live-money activation remains separately gated; documentation of these criteria does not authorize live orders.

