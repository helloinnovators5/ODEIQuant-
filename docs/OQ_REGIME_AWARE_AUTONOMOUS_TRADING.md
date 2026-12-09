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