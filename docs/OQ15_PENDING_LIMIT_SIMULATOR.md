# OQ-15 Pending Limit Order Management

The native OQ-15 pending-limit aggregate in server/modules/pending-limit-orders.mjs is the single simulation-only lifecycle used for limit intents such as the RSI Dip strategy.

## Behaviour

- Immutable, versioned orders are tenant/workspace scoped and marked synthetic/simulation.
- Buy orders reserve the full limit notional against available virtual cash at creation; sell orders do not reserve cash. Remaining buy reservation decreases with each partial fill and is released on fill, expiry or cancellation.
- The submission bar is never eligible. Later completed OHLC candles determine touch: a buy limit touches at or below its limit; a sell limit touches at or above its limit. Fill price is the limit price.
- Fill quantity can be supplied explicitly by a deterministic liquidity adapter, or derived from completed-bar volume and a bounded participation rate. Partial fills accumulate as immutable fill events.
- The expiry window counts subsequent bars inclusively. Replayed or out-of-order bars are rejected.
- Every transition increments the order version. The module is pure and has no broker, exchange, wallet, network or live execution capability.

## Production boundaries

The aggregate is currently in-memory and does not itself persist orders/fills or atomically reserve shared portfolio cash across concurrent orders. Its cash reservation is local to one order and is not a substitute for an account-level reservation ledger. Production integration must persist order versions and fill ledger entries transactionally, enforce account-wide cash/inventory reservations, apply OQ-18 risk authorization before submission and every fill, and reconcile positions through OQ-14. It does not model queue priority, intrabar ordering, gaps, fees, spread, slippage or market impact. Live execution remains disabled.
