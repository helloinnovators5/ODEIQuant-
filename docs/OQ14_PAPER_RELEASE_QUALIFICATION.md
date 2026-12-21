# OQ-14 paper trading and live-release qualification

## Walk-forward evidence

The qualification evaluator requires at least five years of historical data, at least three walk-forward test windows, point-in-time data, survivorship controls, a passed leakage audit, and comparable buy-and-hold benchmarking. Fees, spread, slippage, funding and borrow costs must all be included.

Out-of-sample net return must be positive and exceed buy-and-hold net return. Out-of-sample Sharpe must exceed the benchmark Sharpe. Maximum walk-forward drawdown must not exceed 15%. Missing evidence or a failed condition denies qualification.

## Paper trading evidence

The evaluator requires at least 30 consecutive UTC calendar days. Every day must have healthy market data, paper execution, reconciled ledger, successful kill-switch test, healthy notifications and a configured Telegram channel. Every paper trade must have a corresponding delivered trade alert. All required risk checks must pass and there must be no unresolved safety incidents.

## Human live-review request

After paper qualification, a separate request must contain the exact phrase `go live`, an identified human actor, MFA verification, at least two independent approval IDs, a risk-policy version, scoped live credentials and a passed live kill-switch test.

Even when all evidence is present, this evaluator returns only `liveReviewEligible`. It always returns `liveExecutionAuthorized: false`. A separate, audited release and provider activation process remains mandatory; a chat phrase alone never turns on live trading.

## Input-boundary hardening

PR #291 adds plain-data validation for the qualification request, walk-forward evidence, paper-session records and live approval ID arrays. It rejects accessor-backed records, sparse arrays, symbols and custom array properties before reading evidence. This is a safety hardening of the deterministic evaluator; it does not add the five-year backtest runner, paper-trading scheduler or live-release service.

## Current implementation boundary

This is a deterministic evidence evaluator and module self-check, not a five-year backtest runner, paper-trading scheduler, Telegram bot or production live-release service. The required datasets, 30-day production paper records, Telegram transport, persistent evidence store, MFA/approval workflow and live credential manager are not connected yet.