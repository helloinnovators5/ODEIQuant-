# OQ-14/OQ-15 deterministic pending limit-order simulation

The native six-strategy templates can emit an RSI dip limit intent. This module
provides the missing deterministic pending-order lifecycle without connecting
to a broker, exchange, wallet, scheduler, or live execution path.

## Semantics

- Orders are explicitly synthetic and simulation-only.
- Prices are integer minor-price units; quantities are whole safe integers.
- A buy limit becomes eligible on the first completed bar after submission and
  is touched when that bar's low is at or below the limit. A sell limit is
  touched when the high is at or above the limit.
- Fills execute conservatively at the limit price. The caller supplies
  `maxFillQuantity`, making liquidity/partial-fill behavior explicit and
  deterministic.
- A buy order reserves quantity × limit price in virtual-cash minor units.
  Each partial fill reduces the reservation; fill, expiry and cancellation
  release the remaining reservation.
- `expiryBars` counts subsequent eligible completed bars. An order expires
  when advanced beyond its final eligible bar.
- Bars must be strictly increasing. A repeated or out-of-order bar is rejected.

## Integration boundary

This is a pure order aggregate. It does not mutate the portfolio, persist the
order, append a durable event, or perform atomic reservation/fill/portfolio
updates. Those operations must be transactionally integrated with the MongoDB
execution aggregate before this can be treated as production OMS behavior.
No live order route is exposed.
