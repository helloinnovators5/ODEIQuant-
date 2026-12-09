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

## Additional user-supplied repository set — 8 December 2026

This section records the additional twenty references supplied by the project owner on 8 December 2026. The supplied message contains several truncated GitHub paths and t.co redirects. The literal fragments and redirects are preserved below; a truncated fragment is **not** treated as a verified canonical repository URL. The capability notes below are extracted from the owner's descriptions and project-level architectural analysis. They are not claims that every repository's current code, licence, maintenance status, API, or performance has been independently audited.

| # | Supplied project | GitHub reference as supplied | Capability lesson | ODEI Quant treatment |
|---:|---|---|---|---|
| 1 | TradingAgents | `github.com/TauricResearch`; [supplied redirect](https://t.co/fEgW0NN9uk) | Separate analyst, bull, bear, trader and risk perspectives; adversarial debate | Reinforces OQ-09's multi-role advisory council. Keep risk authorization and execution outside model agents. |
| 2 | ai-hedge-fund | `github.com/virattt/ai-hed`; [supplied redirect](https://t.co/N7VIBJGcPr) | Diverse investor philosophies and explicit investment theses | Use as hypothesis diversity and research fixtures; test each thesis as a strategy, never treat persona imitation as evidence of alpha. |
| 3 | Vibe-Trading | `github.com/HKUDS/Vibe-Tra`; [supplied redirect](https://t.co/U0LTbgGkrc) | One workflow coordinating data, backtests and specialist agents | Inform an auditable research pipeline with reproducible inputs, isolated workers and reviewable outputs. |
| 4 | ai-trading-strategy-agents | `github.com/roan-maverick/`; [supplied redirect](https://t.co/qppUIuEAj0) | Continuous strategy generation and high-Sharpe candidate screening | Extend OQ-09 experiment generation only behind preregistered walk-forward tests, costs, multiple-testing controls and human-reviewed PRs. |
| 5 | FinRobot | `github.com/AI4Finance-Fou`; [supplied redirect](https://t.co/uv6Lro8XRB) | Finance-specific agent workflows for equity research, quant and risk | Candidate research adapter and workflow reference; do not duplicate OQ-18's independent risk authority. |
| 6 | dexter | [virattt/dexter](https://github.com/virattt/dexter); [supplied redirect](https://t.co/nbqXMk6ztY) | Financial-domain autonomous research and evidence gathering | Research-only tool boundary; source citations, provenance, bounded tool permissions and reproducible answers. |
| 7 | machine-learning-for-trading | `github.com/stefan-jansen/`; [supplied redirect](https://t.co/UMArXfHh0q) | End-to-end ML-for-trading curriculum: data, features, labels, validation and execution | Use as a methodology checklist for leakage-safe feature engineering, time-series validation and reproducible research. |
| 8 | TimesFM | `github.com/google-researc`; [supplied redirect](https://t.co/9V3VaZ0IWh) | Time-series foundation-model forecasting | Offline forecast benchmark only; compare against simple baselines and test calibration, drift and out-of-sample utility before any strategy use. |
| 9 | MIT-trader-skill | `github.com/roan-maverick/`; [supplied redirect](https://t.co/BTlBuGNOx8) | Structured quant-finance course material packaged as an agent skill | Convert educational material into reviewed internal research playbooks; not production code or investment authority. |
| 10 | AI Agent Lens | `github.com/roan-maverick/`; [supplied redirect](https://t.co/TOSPTMihpA) | TradingView indicator observations serialized into machine-readable JSON | Adopt a versioned, schema-validated signal-ingestion contract with timestamps, symbol/timeframe, source and missing-data handling. |
| 11 | edgartools | [dgunning/edgar](https://github.com/dgunning/edgar); [supplied redirect](https://t.co/T5gyCUKQox) | Structured access to SEC filing data | Candidate US-equity fundamentals adapter; preserve filing/accession timestamps, amendments, point-in-time availability and data-use constraints. |
| 12 | ta-lib-python | `github.com/TA-Lib/ta-lib-`; [supplied redirect](https://t.co/z9bPvcpNJy) | Broad technical-indicator and candlestick-pattern library | Cross-check OQ-07 indicator outputs against an independent implementation; enforce warm-up, NaN, look-ahead and version-parity tests. |
| 13 | Mathematical Indicator | `github.com/roan-maverick/`; [supplied redirect](https://t.co/IQMdx8AxXV) | Session strategy with step-by-step machine-readable events | Adopt event-sourced signal traces and explicit session/timezone boundaries; never accept opaque indicator output as an order. |
| 14 | backtesting.py | `github.com/kernc/backtest`; [supplied redirect](https://t.co/f33F5VWUZ1) | Concise independent strategy backtesting | Add a cross-engine benchmark for OQ-13; reconcile fill timing, spread, slippage, fees, corporate actions and order semantics. |
| 15 | alphalens-reloaded | `github.com/stefan-jansen/`; [supplied redirect](https://t.co/O9RZccb1ck) | Factor forward-return and predictive-power analysis | Add factor IC/rank-IC, quantile returns, turnover and decay diagnostics; use point-in-time universes and leakage-safe horizons. |
| 16 | quantstats | `github.com/ranaroussi/qua`; [supplied redirect](https://t.co/x5F2rRZo2d) | Performance analytics, Sharpe, drawdown and tear sheets | Independently reconcile OQ-13/OQ-17 metrics and generate immutable experiment reports; metric parity does not prove profitability. |
| 17 | FinRL-X | `github.com/AI4Finance-Fou`; [supplied redirect](https://t.co/yXVpanMdAR) | Integrated reinforcement-learning research, backtesting and broker workflow | Research benchmark in an isolated environment; no direct production execution path and no RL policy bypass of OQ-18. |
| 18 | QuantConnect MCP | `github.com/QuantConnect/m`; [supplied redirect](https://t.co/9ZzbijEv1t) | MCP-mediated access to hosted quant research/backtesting services | Potential sandbox research connector; enforce tenant isolation, data rights, quotas, provenance and read-only defaults. |
| 19 | hyperliquid-python-sdk | `github.com/hyperliquid-de`; [supplied redirect](https://t.co/8DcUmQ4uN4) | Hyperliquid venue API and order connectivity | Candidate isolated OQ-16 adapter only after venue-specific signing, precision, nonce, rate-limit, cancel/replace, reconciliation and kill-switch tests. |
| 20 | ib_async | `github.com/ib-api-reloade`; [supplied redirect](https://t.co/Tr6V961M6F) | Interactive Brokers API connectivity | Candidate isolated OQ-16 adapter; validate account permissions, order states, reconnect/replay, pacing limits, partial fills and reconciliation. |

### Cross-cutting capabilities extracted from this set

1. **Research should be a pipeline, not a chat loop.** Every idea needs source provenance, a frozen dataset, versioned code/configuration, reproducible execution and a reviewable experiment record.
2. **Use multiple independent research roles, not model voting as truth.** Preserve dissent, citations, uncertainty and invalidation conditions. No model can authorize an order or reset a kill switch.
3. **Forecasts and indicators are features, not proof.** TimesFM, technical indicators and TradingView-derived signals must be compared with naive baselines, checked for data leakage and evaluated out of sample.
4. **Factor research needs dedicated diagnostics.** Add information coefficient, rank IC, quantile spreads, turnover, decay, capacity and multiple-testing controls before factor promotion.
5. **Backtests require independent reconciliation.** Cross-check OQ-13 against independent engines and analytics. Standardize candle availability, order timing, corporate actions, spread, fees, slippage, funding, borrow, partial fills and market impact.
6. **Fundamentals must be point-in-time.** SEC filings and amendments must be timestamped by when the market could actually know the information; never backfill current classifications into historical universes.
7. **Execution connectors are untrusted boundaries.** Hyperliquid, Interactive Brokers and hosted quant platforms belong behind isolated, least-privilege adapters. Reconcile broker state against ODEI's durable OMS; never give an LLM unrestricted credentials or order tools.
8. **Educational material is not a deployable strategy.** Skills, courses and agent prompts need code review, data validation, tests and acceptance evidence before they can influence production decisions.
9. **A high Sharpe screen alone is unsafe.** Account for selection bias, survivorship, regime dependence, turnover, capacity, tail loss, parameter instability and realistic costs. Require holdout periods untouched by tuning.
10. **Do not import dependencies on reputation or star counts.** Confirm exact repository, commit, licence, transitive dependencies, maintenance and security posture before adopting code.

### Implementation mapping and current status

| ODEI area | Capability to incorporate | Current repository position |
|---|---|---|
| OQ-05 Market data | Point-in-time fundamentals, structured signal ingestion, source provenance, freshness and feed quality | Deterministic normalization/contract foundations exist; licensed live feeds and production adapters remain outstanding. |
| OQ-07 Technical analysis | Independent TA-Lib parity suite and indicator edge-case validation | Native deterministic indicators exist; independent parity suite is not evidenced by this review. |
| OQ-09 Research council | Multi-agent research, financial research tools, bounded experiment proposals | Advisory council and bounded nightly-review selector exist; provider adapters, scheduled execution, persistent experiment store and actual model-generated proposals remain disconnected. |
| OQ-10 Strategy research | Factor diagnostics, ML forecasts, session-event traces and strategy candidate generation | Existing strategy templates and research engines are partial; factor-analysis and forecast adapters are not evidenced as integrated. |
| OQ-13 Backtesting | Independent-engine parity, point-in-time datasets, walk-forward and full trading costs | Backtest engine and qualification evaluator exist; a complete five-year walk-forward runner and validated dataset remain outstanding. |
| OQ-14 Paper trading | Realistic broker simulation, paper evidence, reconciled alerts | Paper workflow and release evaluator exist; durable production paper ledger, 30-day evidence and Telegram delivery remain outstanding. |
| OQ-15 OMS | Durable order lifecycle, partial fills, replay and broker reconciliation | Deterministic pending-limit OMS exists; durable account-wide atomic reservations and persistent order/fill state remain outstanding. |
| OQ-16 Broker gateway | Isolated venue adapters for each approved broker/exchange | Adapter boundary and live-mode denial exist; no production Hyperliquid or Interactive Brokers adapter is claimed. |
| OQ-18 Risk | Independent pre-trade and per-fill authorization, hard loss limits, kill switch | Strict deterministic gate exists; risk snapshots/latch are not yet a durable independently refreshed production control plane. |
| MAC/MAD | Secrets, connector credentials, audit, evidence and operational status | MAC/MAD foundations exist; production secret management, Vercel sync and governed demo-data mutations remain incomplete. |

### Adoption and licensing gate

No new third-party repository is declared installed or incorporated as executable code by this documentation update. The newly supplied URLs are incomplete for several projects, and this pass has not established exact commits, licences, dependency trees, security advisories, data rights or compatibility. Before any code adoption, resolve the canonical repository from the supplied redirect, pin a commit, inspect the full licence and notices, produce an SBOM, review dependency and model/data licences, run static/security checks in isolation, and record an explicit ADR. In particular, do not assume a Python SDK, MCP server or hosted platform is safe to expose to an autonomous agent.

### Release principle

The business objective is durable, risk-adjusted performance—not a claim of risk-free profit. ODEI Quant must remain fail-closed: no strategy graduates based only on in-sample returns, no model consensus overrides risk, no broker adapter bypasses OQ-18, and no live trading starts without the project's separate human authorization and operational release gates.
