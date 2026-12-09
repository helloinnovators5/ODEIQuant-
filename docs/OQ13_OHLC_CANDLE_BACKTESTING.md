# OQ-13 OHLC candle backtesting

`runCandleBacktest` adds an OHLC-aware fractional-exposure simulation alongside
the existing period-return backtester.

## Event timing and accounting

- A target exposure emitted at candle close i is applied at candle i+1 open.
- The exposure held into the next open earns the close-to-open gap return.
- The newly applied exposure earns only the next open-to-close return.
- Fees, spread and slippage are charged against absolute exposure turnover at
  the execution open.
- Exposures are bounded to [-1, 1]; capital must remain positive.
- Input candles must have strictly increasing timestamps and internally
  consistent OHLC values.

This is a deterministic fractional-exposure engine. It does not claim
point-in-time provider ingestion, queue position, order-book depth, partial
fills, market impact, funding, borrow costs, or portfolio transaction
persistence. Pending limit-order touch and partial-fill simulation is provided
separately by the OQ-14/OQ-15 pending limit-order aggregate.
