# OQ-13 — five-year walk-forward validation gate

**Status:** deterministic evaluator and MongoDB-backed immutable experiment recording are implemented; production strategy/data integration remains open.

## Implemented

`evaluateWalkForwardBacktest(input)` evaluates a precomputed exposure series using the canonical OHLC backtest engine:

- Requires at least five calendar years of strictly ordered OHLC history.
- Uses a rolling three-year training window and one-year out-of-sample test windows by default; requires at least two out-of-sample folds.
- Includes one pre-test candle per fold to preserve the canonical close-signal / next-open execution semantics.
- Applies the same fee, spread and slippage assumptions to the strategy and buy-and-hold benchmark.
- Compounds out-of-sample fold returns and records fold-level returns, drawdown and costs.
- Marks a strategy `eligible_for_review` only when the caller attests causal signal generation, the strategy has positive net out-of-sample return after costs, beats buy-and-hold and keeps out-of-sample drawdown within 15%.
- Exposes the evaluator through the server runtime. It does not automatically approve, deploy or trade a strategy.

## Durable experiment recording

`evaluateAndRecordWalkForwardBacktest({ evaluationInput, provenance })` is exposed by the server runtime when the MongoDB research-experiment store is configured. It evaluates the same deterministic gate, computes a SHA-256 fingerprint from the exact OHLC candle payload and a separate fingerprint for the supplied target-position series, then records the result in the tenant/workspace-scoped immutable research experiment ledger.

The caller must supply a frozen-dataset assertion, dataset identifier, code and configuration SHA-256 fingerprints, deterministic seed and immutable source references. Missing or malformed provenance fails closed. Identical experiment identity and content is a replay; reusing the identity with different content returns a conflict. The persisted metrics include net out-of-sample return, buy-and-hold comparison, drawdown, fold count and review eligibility, with fold details and provenance metadata retained. The module does not claim that caller-supplied code/configuration fingerprints or the frozen-dataset assertion were independently certified.

## Interpretation and limits

This is a validation gate for supplied `targetPositions`; it is **not** a strategy trainer, optimizer, model fit or proof that signals are causal. `causalSignalsAttested` is an explicit caller attestation, not independently verified evidence. A caller could still supply look-ahead-contaminated positions. Real promotion requires immutable dataset snapshots and fingerprints, reproducible signal-generation provenance, independent review, realistic order/partial-fill simulation, and forward paper results.

The benchmark is a 100%-long buy-and-hold exposure over the same out-of-sample candles and cost assumptions. The underlying OHLC engine is a fractional-exposure model, not an order-book simulator. This evaluator does not prove live execution quality or profitability.

## Acceptance still required

- Bind persisted experiments to the OQ-10 candidate registry and approval/review lifecycle.
- Independently verify source dataset immutability, code/configuration fingerprints and signal-generation provenance; the current recording API requires these inputs but cannot independently attest them.
- Add independent tests using real, frozen, multi-asset datasets of at least five years, with fees, spread and slippage.
- Verify walk-forward boundaries, no-look-ahead signal provenance, survivorship-bias controls and benchmark parity.
- Require at least 30 days of forward paper evidence before any live-release review; live trading remains separately gated by OQ-18 risk and OQ-16 broker execution controls.
