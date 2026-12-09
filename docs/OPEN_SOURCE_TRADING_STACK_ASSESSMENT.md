# ODEI Quant — Open-source trading and research stack assessment

**Review date:** 9 December 2026  
**Decision:** reuse validated ideas and compatible adapter contracts; do not wholesale import bots or expose third-party order tools to autonomous LLMs.

## Executive architecture decision

ODEI Quant remains the system of record and control plane. The existing Vite/Node domain engines remain authoritative for strategy definitions, risk, OMS, paper accounting and audit. External projects are candidates for isolated adapters, benchmark baselines or research-only experiments—not replacement sources of truth.

## Research and agent frameworks

| Project | Observed repository/license state | ODEI Quant decision |
|---|---|---|
| [TradingAgents](https://github.com/TauricResearch/TradingAgents) | Active; Apache-2.0 | Reuse analyst/bull/bear/research-role patterns. Do not let its trader agent place orders. |
| [ai-hedge-fund](https://github.com/virattt/ai-hedge-fund) | Active; MIT | Use investment-philosophy diversity as research hypotheses and test fixtures. Not a production hedge fund or verified alpha source. |
| [Vibe-Trading](https://github.com/HKUDS/Vibe-Trading) | Active; MIT | Study agent-driven research/backtest workflow; isolate Python runtime if later adopted. |
| [Microsoft RD-Agent](https://github.com/microsoft/RD-Agent) | Active; MIT | Candidate for controlled experiment generation, not autonomous strategy deployment. |
| [FinGPT](https://github.com/AI4Finance-Foundation/FinGPT) | Active; MIT | Optional finance-language/sentiment benchmark; require dated, source-grounded data and leakage tests. |
| [Kronos](https://github.com/shiyu-coder/Kronos) | Active; MIT | Candidate candle representation/forecast feature for offline comparison only; no forecast is an order signal without out-of-sample validation. |
| [HyperGrok](https://github.com/galleonlabs/hypergrok) | Supplied repository could not be verified through the public GitHub API | No adoption until a valid source, ownership, licence and security review are available. |

## Market data and quant research

| Project | Observed repository/license state | ODEI Quant decision |
|---|---|---|
| [OpenBB](https://github.com/openbq-org/OpenBB) | New repository active; GitHub reports NOASSERTION. The older OpenBB-finance workspace repositories are archived and the organisation announced a wind-down. | Do not make it a platform dependency until the exact current licence and product roadmap are cleared. Evaluate only as a data/research adapter. |
| [yfinance](https://github.com/ranaroussi/yfinance) | Active; Apache-2.0 client | Research/prototype only. Client code licensing does not grant redistribution or commercial rights to Yahoo Finance data. |
| [ArcticDB](https://github.com/man-group/ArcticDB) | Active; GitHub reports NOASSERTION | Strong time-series architecture candidate, but verify exact source and commercial licence before use. MongoDB remains the accepted native platform datastore. |
| [gs-quant](https://github.com/goldmansachs/gs-quant) | Active; Apache-2.0 | Research/calculation reference; do not imply Goldman data, models or services are included. |
| [Qlib](https://github.com/microsoft/qlib) | Active; MIT | Strong candidate for offline experiment methodology and ML evaluation; keep separate from production order routing. |
| [vectorbt](https://github.com/polakowo/vectorbt) | Active; GitHub reports NOASSERTION | Benchmark candidate only after exact licence, point-in-time correctness and fill assumptions are reviewed. |

## Backtesting and execution engines

| Project | Observed repository/license state | ODEI Quant decision |
|---|---|---|
| [NautilusTrader](https://github.com/nautechsystems/nautilus_trader) | Active; LGPL-3.0; Rust-native event-driven engine | Highest-value external engine to benchmark for deterministic event/replay semantics. Prefer a separate service/adapter over replacing OQ-15; legal review required. |
| [LEAN](https://github.com/QuantConnect/Lean) | Active; Apache-2.0; C# | Reference for multi-asset backtesting and brokerage adapter patterns; isolated service if adopted. |
| [Freqtrade](https://github.com/freqtrade/freqtrade) | Active; GPL-3.0 | Use as crypto dry-run/backtest comparison; do not vendor into a proprietary distribution without legal review. |
| [Hummingbot](https://github.com/hummingbot/hummingbot) | Active; Apache-2.0 | Candidate isolated market-making and connector service. OQ-18 must remain the independent authorization authority. |
| [Hummingbot MCP](https://github.com/hummingbot/mcp) | Archived; Apache-2.0 | Do not adopt as a maintained runtime dependency. |
| [Jesse](https://github.com/jesse-ai/jesse) | Active; MIT | Strategy/backtest comparison and educational reference; no direct production order access. |
| [backtesting.py](https://github.com/kernc/backtesting.py) | Active; AGPL-3.0 | Useful independent benchmark; licence review before code reuse or network deployment. |
| [vn.py](https://github.com/vnpy/vnpy) | Active; MIT | Adapter and multi-broker workflow reference; isolate Python connector processes. |
| [CCXT](https://github.com/ccxt/ccxt) | Active; MIT | Preferred candidate for a provider-neutral crypto exchange adapter, subject to per-venue certification, precision, rate-limit, idempotency and reconciliation tests. |
| [OctoBot](https://github.com/Drakkar-Software/OctoBot) | Active; GPL-3.0 | Grid/DCA and exchange workflow research only; no wholesale embedding without licence review. |
| [NOFX](https://github.com/NoFxAiOS/nofx) | Active; AGPL-3.0 | Study its safety-mode and multi-asset workflow; do not import its live execution path into ODEI. |
| [Alpaca MCP Server](https://github.com/alpacahq/alpaca-mcp-server) | Official repository active; MIT | High-risk connector candidate. If evaluated, expose read-only/sandbox tools only; do not grant an LLM an unrestricted trade tool. |
| [Polymarket Agents](https://github.com/Polymarket/agents) | Archived; MIT | Prediction-market-specific research reference only; not a general crypto execution framework. |

## Other supplied references

- Jane Street Agent Skills and IMC Prosperity strategy links were not verified as public repositories at the supplied names during this scan. Do not copy code or claim affiliation. Reassess only against exact source URLs and licences.
- The supplied HyperGrok repository was not accessible through the public GitHub API at scan time.
- Several repositories are Python, Rust or C# while ODEI Quant is Vite/Node. Avoid introducing a second runtime into the trusted execution path merely to reuse a strategy example.

## Priority integration order

1. Keep ODEI's native six classic strategy templates and add market-regime routing, independent risk authorization and paper OMS integration.
2. Build the OQ-05 licensed market-data adapter framework first; evaluate CCXT for exchange connectivity, not as a data-licensing substitute.
3. Benchmark OQ-13 against NautilusTrader, LEAN, Qlib and vectorbt on the same frozen datasets and assumptions. Keep the current OQ-13 implementation as the reproducible reference until comparative evidence is available.
4. Evaluate Hummingbot as a separate market-making service only after OQ-18 and OQ-15 enforce risk and durable state across the adapter boundary.
5. Use TradingAgents/ai-hedge-fund/RD-Agent patterns through the OQ-09 advisory council. Model agents do not own credentials, signing keys, kill-switch reset or order submission.
6. Reject any strategy that fails pre-registered walk-forward, benchmark, fee/slippage/funding and paper-trading acceptance. Do not tune against the final holdout.

## Licensing and supply-chain controls

GitHub's SPDX metadata is not a substitute for reading the complete licence, notices, transitive dependencies, model/data licences and distribution obligations. GPL-3.0, AGPL-3.0 and LGPL-3.0 projects require particular review before embedding, modifying, distributing or exposing network services. Recheck the licence at the exact commit being considered and record a software bill of materials.

## Explicit non-goals

This assessment does not claim any external repository has been installed, forked, deployed, security-audited or proven profitable. It does not authorize live trading, connect API credentials, import external user data, or enable a third-party LLM to submit orders.