# Native Classic Strategy Templates (OQ-07 / OQ-10 / OQ-11 / OQ-13 / OQ-14 / OQ-15 / OQ-18)

ODEI Quant implements six native templates in `server/modules/classic-strategy-templates.mjs`. The templates are declarative identifiers with bounded parameters; they do not import, execute, or embed third-party bot code.

## Included rules

| ID | Rule | Defaults |
|---|---|---|
| `sma_crossover` | Enter when SMA-20 crosses above SMA-50; exit on reverse cross | Fast 20, slow 50 |
| `rsi_reversion` | Enter when RSI-14 is below 35; exit above 60 | RSI 14, entry 35, exit 60 |
| `rsi_dip_limit` | RSI weakness emits a limit-buy intent 1% below the completed close | RSI 14, weakness 35, discount 1%, expiry 3 bars |
| `trend_pullback` | In an SMA-20 > SMA-50 uptrend, enter after a 1% close-to-close pullback; exit when close loses SMA-50 | 20/50, 1% |
| `breakout` | Enter when close exceeds the prior 20 completed bars' high; exit below prior 10 bars' low | Entry 20, exit 10 |
| `stop_loss_trend` | Enter above SMA-50; exit when close reaches 5% below the highest close since entry | Trend 50, trailing stop 5% |

## Runtime contract and safety

- Input is ordered, completed OHLCV candles with strictly increasing timestamps and internally consistent OHLC values.
- Indicator windows exclude future bars. Breakout levels use only bars preceding the signal candle.
- Signals are emitted after the candle is complete. The earliest eligible execution is a subsequent event; this module never fills an order on the signal candle.
- Entry/exit events are emitted only on state transitions, preventing repeated entry signals while a strategy is already long.
- RSI uses a simple rolling average of gains and losses over the configured period (not Wilder's smoothed RSI); this is explicit for reproducibility.
- RSI Dip emits a limit-order intent with an expiry, not a fill. OQ-15 paper OMS must simulate subsequent touch, queue, expiry, cancellation and partial-fill semantics.
- Trend Pullback's uptrend is fast SMA above slow SMA and close above slow SMA; pullback is a close at least the configured fraction below the preceding close.
- Stop-Loss Trend uses a close-based trailing stop. Intrabar stop execution, gaps and slippage belong to the execution simulator, not this signal evaluator.
- This evaluator has no network, exchange, broker, wallet, persistence, scheduler or live execution capability. Signals must pass OQ-18 risk checks and OQ-14 paper execution first.
- All strategy parameters are bounded and validated. Arbitrary code is not accepted.

## Historical validation limitations

This implementation does not establish a 25-year performance claim. It requires point-in-time, licensed historical candles and realistic corporate-action/asset-universe handling, fees, spread, slippage, liquidity, funding/borrow costs where relevant, and out-of-sample walk-forward evaluation. Do not infer profitability from these templates.

## Integration work remaining

The signal evaluator is a native reusable slice, not an assertion that the entire OQ-07/10/11/13/14/15/18 workflows are complete. Remaining work includes scheduled strategy runs, persisted versioned strategy instances, instrument/provider data adapters, candle-driven order/fill simulation, portfolio-aware sizing, durable idempotency, risk-policy integration, monitoring and operator controls.
