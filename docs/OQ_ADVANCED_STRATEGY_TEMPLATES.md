# ODEI Quant advanced native strategy templates

## Market making

`calculateMarketMakingQuotes` produces two-sided post-only quote intents from a validated best bid/ask, inventory, maximum inventory, spread and inventory-skew settings. It moves quotes against excessive inventory and suppresses the side that would increase exposure beyond the inventory cap. It never submits or cancels orders.

Production requirements still outstanding: timestamped order-book depth, queue position, adverse-selection controls, latency, fee tiers, cancel/replace rate limits, venue-specific post-only semantics, inventory hedge routing, OQ-18 authorization and durable OQ-15 order state. A spread capture estimate is not a profit guarantee.

## Grid / DCA

`buildGridDcaPlan` creates a bounded long-only buy ladder using integer minor-unit prices, whole-unit quantities, a total budget and an explicit protective stop below every grid level. Each intent has a bounded expiry and the aggregate planned notional cannot exceed the supplied budget.

Production requirements still outstanding: account-wide cash reservation, exposure aggregation across all strategies, fee/funding assumptions, gap risk, exchange minimums, cancel/replace, fill reconciliation and mandatory OQ-18 authorization. Grid/DCA can accumulate inventory into a falling market; no martingale or unbounded averaging-down is allowed.

## Momentum rotation

`rankMomentumUniverse` ranks instruments using trailing momentum divided by realised volatility, requires a common as-of timestamp and excludes non-positive momentum or excessive volatility. The selection is capped at three instruments with equal target weights.

Production requirements still outstanding: point-in-time survivorship-aware universe membership, delisted assets, corporate actions, liquidity/capacity filters, market impact, turnover constraints, rebalance bands, missing-data policy and walk-forward validation. The score is a ranking feature, not a price forecast.

## Shared controls

All three engines return advisory intent/ranking data with execution authorization explicitly false. Route every resulting entry/exit through the confirmed regime router, independent OQ-18 risk gate, idempotent OQ-15 OMS and isolated OQ-16 adapter. Do not grant a model direct order submission, credential access or emergency-stop reset.