# OQ-14 paper trading and live-release qualification

## Walk-forward evidence

The qualification evaluator requires at least five years of historical data, at least three walk-forward test windows, point-in-time data, survivorship controls, a passed leakage audit, and comparable buy-and-hold benchmarking. Fees, spread, slippage, funding and borrow costs must all be included.

Out-of-sample net return must be positive and exceed buy-and-hold net return. Out-of-sample Sharpe must exceed the benchmark Sharpe. Maximum walk-forward drawdown must not exceed 15%. The evidence must separately cover calm, ranging, nervous and free-fall regimes; each regime must beat its comparable net-return and risk-adjusted benchmark, remain within the 15% drawdown ceiling, and carry an independently reproduced evidence identifier. Missing regimes or a failed regime denies qualification.

## Realistic forward-testing evidence

Historical walk-forward results alone are insufficient. The evaluator also requires at least 30 days of forward evidence using unseen data and a paper or live execution mode. Net return must be positive, risk-adjusted performance must beat its matched benchmark, drawdown must remain within 15%, and fees, spreads, slippage, funding and borrow costs must be included. The forward record must attest to realistic execution, reconciled fills, independent reproduction and a stable evidence identifier.

The evaluator validates the shape and declared properties of submitted evidence; it does not itself fetch provider records, independently reproduce results, authenticate evidence IDs or certify that an attestation is true. Production acceptance still requires a trusted, immutable evidence store and independent audit.

## Paper trading evidence

The evaluator requires at least 30 consecutive UTC calendar days. Every day must have healthy market data, paper execution, reconciled ledger, successful kill-switch test, healthy notifications and a configured Telegram channel. Every paper trade must have a corresponding delivered trade alert. All required risk checks must pass and there must be no unresolved safety incidents.

## Human live-review request

After paper qualification, a separate request must contain the exact phrase `go live`, an identified human actor, MFA verification, at least two independent approval IDs, a risk-policy version, scoped live credentials and a passed live kill-switch test.

Even when all evidence is present, this evaluator returns only `liveReviewEligible`. It always returns `liveExecutionAuthorized: false`. A separate, audited release and provider activation process remains mandatory; a chat phrase alone never turns on live trading.

## Input-boundary hardening

PR #291 adds plain-data validation for the qualification request, walk-forward evidence, paper-session records and live approval ID arrays. It rejects accessor-backed records, sparse arrays, symbols and custom array properties before reading evidence. This is a safety hardening of the deterministic evaluator; it does not add the five-year backtest runner, paper-trading scheduler or live-release service.

## Current implementation boundary

This is a deterministic evidence evaluator and module self-check, not a five-year backtest runner, regime-labelled data pipeline, paper-trading scheduler, Telegram bot or production live-release service. The required datasets, 30-day production paper records, Telegram transport, persistent evidence store, MFA/approval workflow and live credential manager are not connected yet.