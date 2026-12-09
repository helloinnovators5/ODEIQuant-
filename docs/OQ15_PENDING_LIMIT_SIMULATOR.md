# OQ-15 Pending Limit Paper Simulator

The OQ-15 pending-limit simulator provides a deterministic, simulation-only lifecycle for limit intents such as the native RSI Dip strategy.

## Behaviour

- Immutable, versioned order aggregates are scoped by tenant and workspace and marked synthetic/simulation.
- The creation bar is not executable. A buy limit is touched when a later completed candle low is at or below its limit; a sell limit is touched when the high is at or above its limit.
- A touched order fills at its limit price, capped by the configured fraction of reported bar volume. Missing volume produces no fill; partial fills accumulate.
- Expiry permits the configured number of subsequent bars inclusively. The next bar expires remaining quantity. Active orders can be cancelled without erasing prior fills.
- Duplicate or out-of-order bar processing is rejected through a monotonic bar index.

## Deliberate boundaries

This is a pure simulator, not yet a durable OMS service. It does not reserve portfolio cash or inventory, persist orders/fills, guarantee atomic state transitions across processes, model queue position, intrabar sequencing, gaps, spread, fees, slippage or market impact, or route to a broker. Production integration must atomically persist order versions and fill ledger entries, reserve/release buying power and inventory, run OQ-18 risk authorization before submission and each fill, and reconcile portfolio state through OQ-14. Live execution remains outside this module and disabled.

The accompanying test file covers creation, subsequent-bar eligibility, limit touch, volume-capped partial fills, completion, expiry, cancellation, replay/order checks and malformed inputs.
