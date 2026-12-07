# ODEI Quant — complete platform blueprint (searchable text edition)

> Source: ODEI_Quant_Complete_Platform_Blueprint_v2.0.docx, 39 pages. This repository copy preserves the complete extracted text and page boundaries for requirements traceability and search. The original DOCX remains the authoritative formatted source in the project Library; embedded illustrations and page layout are not represented in this text edition. Do not interpret this target-state specification as evidence of implementation or regulatory authorisation.
>
> One extraction artifact has been corrected. Word numbers lists at layout time, so the first extraction inherited the running sequence from earlier lists and began seven lists above 1: §22.1 ran 9–20, §24.1 21–30, §29 31–48, §30 49–51, §32.1 52–60, §36.1 61–69 and §39 70–78. Those lists now restart at 1 so that their item numbers match the blueprint and each other; not one word of item text changed, and the item order is unchanged. `npm run verify:blueprint` fails the build if this happens again.

<PARSED TEXT FOR PAGE: 1 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT



                           ODEI QUANT
          AI-POWERED ALGORITHMIC TRADING PLATFORM
    Complete Product Blueprint, System Architecture & Implementation Roadmap




                        Original generated concept infographic for the ODEI Quant platform



               Prepared for Open Innovations Platforms and Technologies (OIPTECH)
                                           ODEI Multi-Ecosystem

               Version 1.0 | 3 December 2026 | Strategic and technical planning document




    CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 2 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

Document control
    Field                                                    Description
    Document                                                 ODEI Quant Complete Platform Blueprint
    Owner                                                    Open Innovations Platforms and Technologies (OIPTECH)
    Ecosystem                                                ODEI Multi-Ecosystem
                                                             2.0 — Complete blueprint with mandatory MAC/MAD, Vercel
    Version
                                                             sync and demo-data governance supplement
    Date                                                     3 December 2026
                                                             Proposed architecture; not a statement of completed
    Status
                                                             implementation
    Initial market                                           Uganda, with jurisdiction-aware international expansion
    Initial release                                          MVP 1.0 — research, backtesting and paper trading
                                                             MongoDB-native operational platform with dedicated market-
    Technology principle
                                                             data and execution infrastructure




Executive summary
ODEI Quant is proposed as an independent OIPTECH product within the ODEI Multi-Ecosystem. It is an AI-
powered quantitative finance, algorithmic trading, market intelligence and portfolio technology platform. It is
designed to serve individual traders, quantitative researchers, developers, institutions and approved financial
partners.

The platform is not simply a trading bot. It separates market data, research, strategy development, simulation,
AI intelligence, risk authorisation, order management, execution, accounting, compliance and commercial
services. AI recommendations and strategy outputs remain subject to deterministic policy controls,
permissions and independent risk validation.

The recommended first release is a complete simulated trading lifecycle: market data → strategy → backtest →
paper trade → risk checks → simulated order → portfolio and ledger update → report and audit. Live execution
is a later, gated capability subject to provider approval, legal classification, licensing analysis, security testing
and operational readiness.


Strategic design principles
      Research and simulation before live execution.
      Independent risk and compliance controls that AI cannot override.
      MongoDB-native operational data architecture; specialised storage for high-volume market data.
      ODEI ID for identity; ODELPay HUB for authorised payment integration; separate Quant Ledger for trading
       accounting.
      Multi-tenant, API-first, modular and jurisdiction-aware design.
      Auditable, reproducible strategies and financial records.
      No assumption of guaranteed returns or risk-free automated trading.




           CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 3 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

1. Vision, mission and strategic objectives
Vision
Build a globally accessible, intelligent quantitative finance infrastructure that makes sophisticated financial
market analysis, algorithmic trading and portfolio technology available through a secure, interoperable and
appropriately regulated platform.


Mission
Combine artificial intelligence, quantitative mathematics, financial market data, automated execution and
institutional-grade risk management into one integrated platform.


Strategic objectives
1.   Build proprietary algorithmic trading technology and quantitative research tools.
2.   Support multiple asset classes and approved broker/exchange connectivity.
3.   Enable users to develop, validate, backtest and paper-trade strategies.
4.   Integrate AI into market research, strategy analysis and portfolio intelligence.
5.   Provide institutional portfolio, risk, reporting and governance capabilities.
6.   Create a controlled strategy marketplace and developer ecosystem.
7.   Integrate with ODELPay HUB only through approved payment and settlement arrangements.
8.   Establish a globally extensible, multi-jurisdictional product architecture.


2. Ecosystem positioning and product boundaries
ODEI Quant is an independent product with shared ODEI infrastructure where appropriate. It should not
duplicate or compete with ODELPay HUB's payment and wallet ledger.

 System                                                    Primary responsibility
 OIPTECH                                                   Product ownership, strategy and organisational oversight
                                                           Shared identity, governance, infrastructure and
 ODEI Multi-Ecosystem
                                                           interoperability
                                                           Market intelligence, research, strategies, orders, portfolios and
 ODEI Quant
                                                           trading records
                                                           Authorised payments, wallet services, payment execution and
 ODELPay HUB
                                                           settlement orchestration
 ODEI ID                                                   Identity, authentication and access management
 ODEI CentCom                                              Cross-ecosystem governance and coordination
 ODEI Quant Ledger                                         Trading accounting, positions, fees and reconciliation



A successful ODELPay payment is not proof that a broker has credited a trading account. Broker funding and
settlement must be confirmed independently. Customer payment funds, customer trading assets, broker-held
assets and OIPTECH corporate funds must remain clearly separated.


3. Target users and market segments
 Segment                                                   Primary capabilities
 Individual traders                                        Automated strategies, research and portfolio monitoring

      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 4 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
 Professional traders                                         Advanced execution, strategy development and analytics
 Quantitative analysts                                        Statistical research, modelling and backtesting
 Institutional investors                                      Portfolio governance and risk management
                                                              Mandate-based strategy and portfolio technology, subject to
 Asset managers and funds
                                                              authorisation
 Financial institutions                                       Market intelligence, risk analytics and approved APIs
 Developers                                                   Trading APIs, SDKs, webhooks and strategy deployment
 Brokers and exchanges                                        Connectivity and execution infrastructure
 Universities                                                 Quantitative finance education and simulation
 Enterprise clients                                           White-label and institutional workspaces




4. Master module architecture
The platform is organised into 24 modules across six functional divisions. Cross-cutting services include
notifications, observability, customer support, security, data governance and multilingual capabilities.

 Code                                  Module                                       Responsibilities
                                                                                    Orchestration, configuration, tenants,
 OQ-01                                 Quant Core
                                                                                    events and module registry
                                                                                    ODEI ID, MFA, roles, permissions, API
 OQ-02                                 Identity & Access
                                                                                    credentials
                                                                                    Users, accounts, providers, policies and
 OQ-03                                 Quant Administration
                                                                                    platform operations
                                                                                    KYC/KYB references, AML controls,
 OQ-04                                 Compliance & Governance
                                                                                    jurisdiction rules and audit
 OQ-05                                 Market Data Engine                           Real-time and historical market data
                                                                                    News, economic events, sentiment and
 OQ-06                                 Market Intelligence
                                                                                    event classification
                                                                                    Indicators, chart calculations and
 OQ-07                                 Technical Analysis
                                                                                    technical signals
                                                                                    Statistical analysis, experiments and
 OQ-08                                 Quant Research Lab
                                                                                    mathematical models
                                                                                    AI-assisted analysis, research, reporting
 OQ-09                                 AI Quant Engine
                                                                                    and monitoring
                                                                                    Visual, code-based and AI-assisted
 OQ-10                                 Strategy Studio
                                                                                    strategy creation
                                                                                    Signal processing and strategy execution
 OQ-11                                 Algorithmic Trading Engine
                                                                                    orchestration
                                                                                    Cross-market price and basis
 OQ-12                                 Arbitrage Engine
                                                                                    opportunity monitoring
                                                                                    Historical simulation and performance
 OQ-13                                 Backtesting Engine
                                                                                    evaluation
 OQ-14                                 Paper Trading                                Simulated orders and virtual portfolios
                                                                                    Order lifecycle, fills, cancellations and
 OQ-15                                 Order Management System
                                                                                    status
                                                                                    Provider adapters and execution
 OQ-16                                 Exchange & Broker Gateway
                                                                                    connectivity
                                                                                    Allocation, valuation, exposure and
 OQ-17                                 Portfolio Management
                                                                                    attribution
                                                                                    Pre-trade and post-trade limits, kill
 OQ-18                                 Risk Management Engine
                                                                                    switches and monitoring
                                                                                    Double-entry trading accounting and
 OQ-19                                 Quant Ledger
                                                                                    reconciliation
                                                                                    Cash tracking, settlement and approved
 OQ-20                                 Treasury & Settlement
                                                                                    funding workflows
 OQ-21                                 Strategy Marketplace                         Approved strategy discovery, licensing
      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 5 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                                                          and distribution
                                                                                          REST, WebSocket, SDKs, webhooks and
    OQ-22                                 Developer Platform
                                                                                          sandbox
                                                                                          Plans, invoices, metering and
    OQ-23                                 Subscription & Billing
                                                                                          commercial services
                                                                                          Enterprise workspaces, mandates and
    OQ-24                                 Institutional & White Label
                                                                                          partner deployment




5. Core platform and administration
5.1 Quant Core
      Tenant and workspace management; module registration; service orchestration; configuration and feature
       flags.
      Event processing, API management, integration registry and operational health.
      Separate development, research, backtesting, paper, restricted-live and institutional-live environments.
      Environment-specific credentials, data permissions, execution permissions and operational controls.


5.2 Identity and access
Integrate ODEI ID rather than creating a competing identity system. Support individuals, organisations,
workspaces, MFA/passkeys, device and session management, RBAC, ABAC, delegated permissions, institutional
approvals and scoped API credentials.

    Role                                                           Authority
    Platform Super Administrator                                   Platform governance and configuration
    Compliance Officer                                             Compliance review and escalation
    Risk Manager                                                   Risk policies, limits and controls
    Quant Researcher                                               Research and simulation
    Strategy Developer                                             Strategy creation and versioning
    Trader                                                         Permitted account and strategy operations
    Portfolio Manager                                              Approved portfolio management
    Auditor                                                        Read-only audit and evidence access
    Customer                                                       Own account, portfolio and permitted services




5.3 Administration and governance
      Manage users, institutions, trading accounts, strategies and integrations.
      Configure risk policies, provider connections, subscription plans and regulatory profiles.
      Maintain approvals, incident registers, operational reports and audit evidence.
      Classify every account, strategy, asset class, provider and environment against applicable permissions.




           CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 6 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

6. Market intelligence and data infrastructure
6.1 Market Data Engine
Collect, standardise, validate and distribute financial market information. Support price bars (OHLCV), ticks,
order books, volume, volatility, economic indicators, news, on-chain data and sentiment where licensed and
available.

    Data category                                                Examples
    Price data                                                   Open, high, low, close and volume
    Tick data                                                    Individual market updates
    Order books                                                  Bid/ask depth and liquidity
    Candles                                                      1-minute through monthly intervals
    Volatility                                                   Historical and, where available, implied measures
    Economic data                                                Rates, inflation, employment and macro releases
    News and events                                              Financial, corporate and economic developments
    On-chain data                                                Network activity and transaction indicators



Provider adapters should be replaceable. Potential providers for evaluation include Binance, Coinbase, Kraken,
Interactive Brokers, OANDA, MT5-compatible brokers and licensed institutional data vendors. Provider
availability, API rights, data licensing and geographic eligibility must be verified.

Architecture rule: do not store every high-volume tick in ordinary transactional MongoDB collections. Use a
specialised time-series or analytical store such as ClickHouse where justified; MongoDB remains the primary
operational database for users, configurations, strategies, orders, positions, audit and business records.


6.2 Market intelligence
         Analyse central bank announcements, inflation reports, employment releases, market news, exchange
          notices and corporate events.
         Classify events by asset relevance, potential impact, confidence and uncertainty.
         Separate verified facts from model interpretation, opinion and forecasts.


6.3 Technical analysis
    Indicator                                                    Typical application
    RSI                                                          Momentum and overbought/oversold conditions
    MACD                                                         Trend and momentum
    SMA / EMA                                                    Trend measurement
    Bollinger Bands                                              Volatility and relative price position
    ATR                                                          Volatility and risk sizing
    VWAP                                                         Volume-weighted price reference
    Stochastic                                                   Momentum
    ADX                                                          Trend strength
    Fibonacci tools                                              Technical price analysis




6.4 Quant Research Lab
         Statistical analysis, correlation, regression and time-series research.
         Monte Carlo simulations, factor modelling, volatility models and market-regime detection.

           CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 7 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
      Portfolio optimisation and research notebooks.
      Python ecosystem: NumPy, pandas, SciPy, scikit-learn and PyTorch, subject to validation and licensing.


7. AI Quant and algorithmic strategy architecture
7.1 Specialised AI services
    AI service                                                  Responsibility
    Market Analysis Agent                                       Market conditions and contextual analysis
    Technical Analysis Agent                                    Indicator interpretation and chart context
    Fundamental Analysis Agent                                  Economic and company fundamentals
    Sentiment Analysis Agent                                    News and market sentiment
    Strategy Research Agent                                     Candidate strategy ideas and specifications
    Strategy Evaluation Agent                                   Performance and robustness evaluation
    Risk Intelligence Agent                                     Risk signals and anomaly identification
    Portfolio Intelligence Agent                                Allocation, concentration and diversification
    Execution Monitoring Agent                                  Order and provider monitoring
    Compliance Intelligence Agent                               Policy and compliance flags
    Reporting Agent                                             Performance and operational reporting
    Quant Assistant                                             Natural-language interface and explanations




7.2 AI autonomy levels
    Level                                 Capability                                  Control boundary
    0 — Observe                           Read permitted data and report              No trade actions
    1 — Analyse                           Generate analysis and signals               No trade actions
    2 — Recommend                         Suggest strategies and portfolio changes    Human review
    3 — Simulate                          Run backtests and paper trades              Simulation only
    4 — Controlled execution              Execute pre-authorised strategies           Hard limits and delegated authority
                                                                                      Continuous oversight, escalation and
    5 — Institutional automation          Operate within approved mandates
                                                                                      independent controls



AI must never override risk limits, account permissions, compliance restrictions, emergency controls or
execution policy. AI-generated strategies must be validated and versioned before use.


7.3 Strategy Studio
      Visual strategy builder using configurable conditions and indicators.
      Code-based strategy development through an isolated Python SDK.
      AI-assisted natural-language drafting that produces a candidate specification, tests and implementation
       proposal.
      Strategy records must include owner, tenant, version, source/configuration, instruments, timeframe,
       entry/exit logic, sizing, risk profile, test evidence, approval and deployment history.


7.4 Initial proprietary research strategies
    Strategy ID                           Name                                        Research objective
                                                                                      Trend identification and strength
    OQ Alpha 01                           Trend Intelligence
                                                                                      measurement
    OQ Alpha 02                           Momentum Intelligence                       Price/volume momentum conditions

         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 8 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                                                          Statistical deviation and reversion
    OQ Alpha 03                           Mean Reversion
                                                                                          hypotheses
                                                                                          Volatility estimation and adaptive sizing
    OQ Alpha 04                           Volatility Intelligence
                                                                                          research
                                                                                          Correlation, diversification and exposure
    OQ Alpha 05                           Multi-Asset Portfolio Intelligence
                                                                                          analysis



These are research initiatives, not claims of profitable performance or investment recommendations.


8. Trading strategies and asset classes
    Strategy                              Potential markets                               Complexity
    Moving Average Crossover              Forex, crypto, equities                         Beginner
    RSI Reversal                          Forex, crypto                                   Beginner
    MACD Momentum                         Multiple                                        Beginner
    Bollinger Band Strategy               Multiple                                        Intermediate
    Trend Following                       Multiple                                        Intermediate
    Breakout Trading                      Multiple                                        Intermediate
    Mean Reversion                        Multiple                                        Intermediate
    Pairs Trading                         Equities, crypto                                Advanced
    Statistical Arbitrage                 Multiple                                        Advanced
    Market Making                         Exchange markets                                Advanced
    Triangular Arbitrage                  Forex, crypto                                   Advanced
    Cross-Exchange Arbitrage              Crypto                                          Advanced
    Volatility Modelling                  Options and markets                             Advanced
    Portfolio Optimisation                Multi-asset                                     Advanced
    Machine Learning Models               Multiple                                        Advanced



Potential asset classes include forex, cryptocurrency, equities, commodities, bonds and derivatives. Availability
and permissions depend on provider access, customer jurisdiction and applicable regulation.


9. Simulation, order management and execution
9.1 Backtesting Engine
      Historical candle and tick replay; multi-asset and portfolio testing.
      Commission, spread, slippage, funding, financing and liquidity assumptions.
      Walk-forward validation, out-of-sample testing and Monte Carlo analysis.
      Prevent look-ahead bias, survivorship bias, overfitting and unrealistic fills.
    Metric                                                          Purpose
    Net return                                                      Return after modelled costs
    Maximum drawdown                                                Largest peak-to-trough decline
    Sharpe ratio                                                    Risk-adjusted return measure
    Sortino ratio                                                   Downside-risk-adjusted return measure
    Profit factor                                                   Gross profits divided by gross losses
    Win rate                                                        Share of profitable trades
    Average trade                                                   Average trade outcome
    Exposure                                                        Capital or risk deployed
    Turnover                                                        Trading activity
    Recovery factor                                                 Return relative to drawdown


         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 9 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

9.2 Paper Trading
Paper trading must use live or replayed market data and simulate submissions, acknowledgements, partial
fills, fees, slippage, rejects, positions, portfolio changes and risk-limit breaches. It is a mandatory release stage
before any live-trading approval.


9.3 Order lifecycle




                          Order requests pass permission, risk and compliance gates before reaching a provider.

Each order requires a unique order ID, client idempotency key, account and strategy references, instrument,
quantity, price instructions, state, provider, timestamps, execution reports and audit history. A request is not
proof of execution. Partial fills, rejects, timeouts, stale prices and uncertain provider outcomes must be
reconciled before retry.


9.4 Exchange and broker gateway
    Provider class                                                   Potential initial use
    Crypto exchanges                                                 Market data, sandbox and approved trading APIs
    Forex brokers                                                    Market data and broker-specific sandbox connectivity
    Multi-asset brokers                                              Approved multi-asset connectivity
    MT5-compatible brokers                                           Integration through a reviewed and approved bridge



Build provider adapters behind a common connector contract. Begin with read-only market data, then
sandbox execution, and only later approved live execution. Do not assume a provider accepts Ugandan
residents or offers every product in every jurisdiction.


10. Portfolio, risk, ledger and treasury
10.1 Portfolio management
      Multiple personal, research, strategy and institutional portfolios.
      Asset allocation, valuation, realised/unrealised P&L, currency exposure and concentration.
      Benchmarking, rebalancing, strategy attribution and portfolio-level risk.


10.2 Independent Risk Management Engine
The risk engine is a critical, independently enforced subsystem. It must sit outside the AI decision path and
validate every proposed order before execution.

         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 10 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
    Control group                                            Controls
                                                             Maximum order size, account/asset exposure, leverage,
    Pre-trade                                                concurrent positions, daily loss, drawdown, liquidity and
                                                             price-deviation checks
                                                             Position, margin, drawdown, loss-limit, exposure and
    Post-trade
                                                             execution-quality monitoring
                                                             Cancel open orders, disable strategy/account/connector, global
    Emergency
                                                             live-trading stop and credential revocation



Illustrative simulation-only configuration: 0.5% risk per trade, 2% daily loss limit, 10% drawdown threshold,
20% single-asset exposure, five concurrent strategies and leverage disabled. These are engineering examples,
not recommended investment settings.


10.3 Quant Ledger
      Append-only double-entry journal for cash, positions, fills, commissions, financing, funding,
       realised/unrealised P&L and reconciliation.
      Use precise decimal arithmetic and correction/reversal entries rather than editing historical financial
       records.
      Keep the Quant Ledger separate from ODELPay's authoritative payment/wallet ledger.


10.4 Treasury and settlement
      Track broker/exchange cash balances, settlement status, liquidity and approved funding records.
      Withdrawal and transfer workflows require appropriate approvals and legally authorised providers.
      Do not assume custody of customer assets; custody requires separate legal, operational and security
       assessment.


11. Marketplace, developer and institutional services
11.1 Strategy Marketplace
      Discovery, descriptions, developer profiles, risk labels, backtest and paper-trading evidence.
      Versioning, licensing, subscriptions, revenue sharing, reviews and suspension.
      Clearly distinguish educational, research, simulation, personal-account and institution-approved strategies.
      Performance disclosures must be evidence-based and explain material limitations, costs and risks.


11.2 Developer Platform
      Versioned REST APIs and WebSocket feeds; Python and TypeScript SDKs.
      Strategy SDK, webhooks, API credentials, sandbox, documentation, integration tests and usage metering.


11.3 Institutional and white-label
      Branded workspaces, multiple desks, organisation permissions and approval hierarchies.
      Portfolio mandates, institutional risk policies, reporting, API access and custom integrations.
      White-label arrangements must not be used to bypass licensing obligations.




         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 11 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

12. Technical architecture and deployment
 Layer                                                               Recommended technology
 Frontend                                                            Next.js, React, TypeScript
 UI                                                                  Tailwind CSS and reusable design system
 Charts                                                              TradingView Lightweight Charts or equivalent
 Main API                                                            Node.js and TypeScript
 Quant services                                                      Python and FastAPI
 Strategy execution                                                  Isolated Python workers/containers
 AI/ML                                                               Model-provider abstraction, PyTorch and scikit-learn
 Primary operational database                                        MongoDB
 Cache                                                               Redis
 Event streaming                                                     Redpanda or Kafka
 Market-data analytics store                                         ClickHouse or suitable time-series store
 Real-time updates                                                   WebSockets
 Jobs                                                                Durable queues and workers
 Containerisation                                                    Docker
                                                                     Vercel for frontend; dedicated backend containers for
 Deployment
                                                                     persistent services
 Source control                                                      GitHub
 Monitoring                                                          OpenTelemetry, Prometheus and Grafana
 Secrets                                                             Dedicated secret manager and KMS




           Logical platform architecture. Service-to-service access should use documented APIs and approved event contracts.

Do not place the entire persistent trading engine in short-lived serverless functions. Use dedicated backend
services for persistent connections, execution workers, market-data pipelines and durable queues. Vercel can
host the frontend and suitable application APIs.



        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 12 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

12.1 MongoDB logical database design
    Database                                                 Main collections
    oq_identity                                              users, tenants, memberships
    oq_accounts                                              trading_accounts, permissions
    oq_market                                                instruments, providers, market_metadata
    oq_research                                              research_jobs, models, experiments
    oq_strategies                                            strategies, versions, deployments
    oq_backtests                                             test_runs, metrics, reports
    oq_orders                                                orders, fills, execution_reports
    oq_positions                                             positions, balances, exposures
    oq_risk                                                  policies, limits, risk_events
    oq_ledger                                                journal_entries, accounts, reconciliations
    oq_compliance                                            reviews, alerts, compliance_references
    oq_audit                                                 audit_events
    oq_billing                                               plans, invoices, usage
    oq_integrations                                          connectors, credential_references, webhooks



      Tenant scope on every tenant-owned record; enforce tenant isolation.
      Precise decimal arithmetic for money and quantities.
      Idempotency for critical operations and unique provider references.
      Append-only financial journals and durable audit events.
      Indexes on tenant, account, order and timestamp fields.
      Secrets stored outside ordinary application documents.
      Backups, retention, archival and tested recovery procedures.


13. Security and operational resilience
      Zero-trust service access, MFA/passkeys, least privilege and short-lived credentials.
      Encryption in transit and at rest; signed service requests; secret rotation and KMS.
      Never expose exchange private keys in browsers or client bundles.
      Use trading-only API permissions; disable withdrawals where supported; use IP allowlists where available.
      Monitor abnormal API usage and revoke compromised credentials.
      Keep emergency controls independent of AI and capable of operating during AI outages.
      Blockchain extensions require reviewed contracts, key controls, transaction simulation, finality monitoring
       and allowlists.


13.1 Service objectives
    Service                                                  Proposed mature-platform target
    Application availability                                 99.9%
    Core API availability                                    99.9%
    Order audit completeness                                 100%
    Financial journal consistency                            100%
    Critical security event recording                        100%
    Kill-switch activation                                   Under 5 seconds in tested conditions
    Market data freshness                                    Provider-specific SLA
    Disaster recovery                                        Documented and tested RPO/RTO



These are proposed engineering targets, not current service-performance claims.

         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 13 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

14. Uganda regulatory and compliance framework
Regulatory classifications depend on the exact service, customer, asset, provider and jurisdiction. Software
research and simulation differ from brokerage, dealing, investment advice, portfolio management, custody,
exchange operation and payment services. Obtain current Ugandan legal advice and written regulatory
classification before enabling regulated commercial or live-trading services.

    Authority / framework                    Potential relevance                          ODEI Quant action
                                             Securities, brokerage/dealing,               Obtain activity-by-activity legal
    Capital Markets Authority (CMA)          investment advice, fund management           classification; assess licensing or
                                             and collective investment activities         authorised partner model
                                                                                          Use properly authorised payment
                                             Payment systems, payment services,           arrangements; do not independently
    Bank of Uganda (BoU)
                                             electronic money and settlement              issue wallets or operate payment
                                                                                          services without required permissions
                                             AML/CFT, accountable-person                  Assess AML status, registration,
    Financial Intelligence Authority (FIA)   obligations and virtual asset service        customer due diligence, monitoring and
                                             provider matters                             reporting obligations
                                                                                          Assess registration, lawful basis, notices,
                                             Personal data processing,
    Personal Data Protection Office (PDPO)                                                retention, transfer and breach
                                             controller/processor/collector obligations
                                                                                          requirements
                                             Corporate tax, VAT, withholding and          Obtain current tax advice and configure
    Uganda Revenue Authority (URA)
                                             trading/tax treatment                        tax records and reporting




14.1 Regulatory source register
      Capital Markets Authority Uganda: https://cmauganda.co.ug/ and its regulations portal:
       https://cmauganda.co.ug/regulations/
      Bank of Uganda: https://www.bou.or.ug/
      Financial Intelligence Authority: https://fia.go.ug/
      Personal Data Protection Office: https://pdpo.go.ug/
      Uganda Revenue Authority: https://ura.go.ug/
The earlier planning research identified the Capital Markets Authority Act and 2025 capital markets
regulations, the National Payment Systems Act 2020, AML amendments and FIA virtual-asset notices/risk
assessment published around February 2026, the Data Protection and Privacy framework, and the Income Tax
Amendment Act 2026. The precise applicability, commencement, transitional provisions and latest
amendments must be verified against official instruments and Ugandan counsel before launch. FIA
accountable-person registration should not be treated as equivalent to a full prudential operating licence.


14.2 Preliminary service classification
    Service                                                        Initial approach
    Education and simulation                                       Technology service assessment; no live execution
    Market data and analytics                                      Confirm data licensing and redistribution rights
    Backtesting and paper trading                                  Simulation-only product controls
    Personal automated trading                                     Broker terms, jurisdiction and licensing assessment
    Investment recommendations                                     CMA legal assessment
    Portfolio management                                           Appropriate authorisation or licensed partner
    Customer asset custody                                         Do not launch without appropriate authorisation
    Crypto exchange/VASP services                                  Assess FIA/AML and all applicable legal requirements
    Payments and funding                                           Authorised ODELPay or third-party arrangement
    Collective investment products                                 Applicable CMA approvals and fund requirements
         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 14 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT




14.3 International expansion
Research Uganda first, then Kenya, Tanzania, Rwanda, UAE, UK, EU and US. Each jurisdiction requires a policy
profile covering customer eligibility, permitted assets, broker eligibility, advice/management restrictions,
custody, AML/KYC, tax, privacy, marketing and solicitation. A working API connection does not authorise
market entry.


15. Business model and revenue architecture
 Revenue stream                                              Commercial model
 Subscriptions                                               Free, Starter, Pro, Expert, Institutional and Enterprise plans
                                                             Metered market intelligence, backtesting, portfolio and risk
 API usage
                                                             APIs
                                                             Strategy subscriptions, licensing and marketplace commissions
 Strategy marketplace
                                                             where permitted
 Institutional software                                      Research, execution, portfolio and risk software licensing
 White-label                                                 Branded enterprise infrastructure and deployment
 Research and analytics                                      Licensed data analytics and specialised reports
 Education                                                   Quantitative finance courses and training
 Enterprise support                                          Integration, dedicated deployment, SLAs and support



Avoid business models dependent on customer losses, hidden spreads or undisclosed execution incentives.
Keep platform revenue separate from customer balances and assets.


15.1 Commercial packages
 Package                               Target                                         Indicative scope
                                                                                      Education, limited research and paper
 Quant Free                            Beginners
                                                                                      trading
 Quant Starter                         Individual traders                             Basic strategies and analytics
 Quant Pro                             Experienced traders                            Advanced research and backtesting
 Quant Expert                          Quant developers                               API and strategy development
 Quant Institutional                   Institutions                                   Multi-user workspaces and governance
                                                                                      White-label and enterprise
 Quant Enterprise                      Partners
                                                                                      infrastructure



Pricing should be determined by market research, infrastructure cost, support obligations, data licensing and
regulatory scope.


15.2 Business KPIs
 Metric                                                      Purpose
 MRR / ARR                                                   Recurring revenue and growth
 Customer acquisition cost                                   Marketing efficiency
 Customer lifetime value                                     Customer economics
 Churn                                                       Retention
 API revenue                                                 Developer ecosystem performance
 Enterprise revenue                                          Institutional growth
 Infrastructure cost                                         Technical efficiency
 Gross margin                                                Business profitability
      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 15 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
 Compliance cost                                           Regulatory sustainability




16. User experience and application design
Use a professional, futuristic and modular interface with dark/light modes, navy, gold, cyan and blue accents,
responsive layouts, customisable cards, real-time updates, AI assistant, audit visibility, multilingual and multi-
currency support.

 Navigation area                                           Primary contents
 Overview                                                  Portfolio and system dashboard
 Markets                                                   Market watch, instruments and charts
 AI Quant                                                  AI assistant, analysis and insights
 Research Lab                                              Models, experiments and notebooks
 Strategy Studio                                           Visual and code-based strategy builder
 Trading Bots                                              Strategy status and deployment controls
 Backtesting                                               Historical tests and performance reports
 Portfolio                                                 Positions, valuation and allocation
 Risk Centre                                               Limits, exposure, alerts and emergency controls
 Orders & Execution                                        Order lifecycle, fills and provider status
 Strategy Marketplace                                      Approved strategy catalogue
 Developer Hub                                             APIs, SDKs and webhooks
 Institutional                                             Desks, mandates and enterprise settings
 Reports                                                   Performance, accounting and compliance reports
 Settings                                                  Identity, security, preferences and integrations



Provide separate Personal Trader, Quant Research, Strategy Developer, Institutional Trading, Platform
Administration and Compliance/Risk workspaces. Mobile should prioritise monitoring, alerts, approvals, risk
status and emergency controls; advanced research can remain desktop-first.


17. API and integration design
Use versioned APIs beginning with /api/v1. Apply authentication, tenant scopes, idempotency, rate limits,
schema validation, audit logging and OpenAPI 3.1 documentation.

 Endpoint                                                  Function
 /api/v1/markets                                           Market instruments
 /api/v1/market-data                                       Price and market information
 /api/v1/indicators                                        Technical indicators
 /api/v1/research                                          Quantitative research
 /api/v1/strategies                                        Strategy management
 /api/v1/backtests                                         Backtesting
 /api/v1/paper-trading                                     Simulation
 /api/v1/accounts                                          Trading accounts
 /api/v1/orders                                            Order management
 /api/v1/positions                                         Positions
 /api/v1/portfolios                                        Portfolio management
 /api/v1/risk                                              Risk evaluation
 /api/v1/exchanges                                         Provider connections
 /api/v1/ledger                                            Trading accounting
 /api/v1/reports                                           Reporting
 /api/v1/ai                                                AI intelligence
 /api/v1/compliance                                        Compliance operations
      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 16 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT




17.1 Example strategy configuration
{
    "strategy_id": "OQ-ALPHA-001",
    "name": "Trend Intelligence",
    "version": "1.0.0",
    "asset_class": "crypto_spot",
    "environment": "paper",
    "instrument": "BTC-USDT",
    "timeframe": "1h",
    "entry_conditions": {
     "ema_fast": 20,
     "ema_slow": 50,
     "rsi_confirmation": true
    },
    "exit_conditions": {
     "stop_loss_enabled": true,
     "take_profit_enabled": true
    },
    "risk_policy": {
     "policy_id": "OQ-RISK-DEFAULT",
     "max_leverage": 1,
     "human_approval_required": true
    },
    "status": "draft"
}




17.2 Webhook event catalogue
      market.price.updated; strategy.created; strategy.approved; strategy.deployed; backtest.completed.
      order.submitted; order.accepted; order.rejected; order.partially_filled; order.filled.
      position.updated; risk.limit_breached; trading.emergency_stopped; reconciliation.completed.
Webhooks must be signed, timestamped, retryable and idempotent. ODELPay integration should initially
support approved funding references and reconciliation, not unrestricted movement of funds.


18. Implementation roadmap
Recommended planning horizon: 18 months, with a functional MVP target around 90 days. These are planning
targets, not guarantees. Regulatory approvals, data rights, provider onboarding and infrastructure budgets
may change the live-trading schedule.




         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 17 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT




                                   Proposed phased delivery programme.

Phase / timing                    Workstream                             Key deliverables
                                                                         Charter, requirements, architecture,
                                  Product definition and regulatory      regulatory assessment, data/provider
Phase 0 — Weeks 1–2
                                  discovery                              register, UX wireframes and risk
                                                                         specification.
                                                                         Next.js shell, ODEI ID, self-hosted auth,
Phase 1 — Weeks 3–6               Core platform foundation               tenancy, RBAC/ABAC, MongoDB, audit,
                                                                         API gateway, admin, Docker and CI/CD.
                                                                         Provider registry, adapters, WebSocket
                                                                         ingestion, normalisation, historical data,
Phase 2 — Weeks 5–9               Market data infrastructure
                                                                         candles, caching and data-quality
                                                                         monitoring.
                                                                         Indicators, research environment,
Phase 3 — Weeks 7–12              Research and strategy development      Strategy Studio, Python SDK, versioning
                                                                         and validation.
                                                                         Historical simulation, fees/slippage,
Phase 4 — Weeks 10–14             Backtesting and paper trading          portfolio simulation, paper accounts,
                                                                         simulated OMS and analytics.
                                                                         Assistant, market analysis, strategy
Phase 5 — Weeks 13–18             AI Quant intelligence                  research, risk intelligence, reporting,
                                                                         model evaluation and AI audit.
                                                                         Independent risk engine, exposure,
Phase 6 — Months 4–6              Risk and portfolio infrastructure      drawdown, alerts, Quant Ledger, double-
                                                                         entry journals and reconciliation.
                                                                         Connector SDK, sandbox, order
Phase 7 — Months 6–9              Broker and exchange integration        management, fill reconciliation, API
                                                                         vault and execution monitoring.
                                                                         Marketplace, billing, metering,
                                  Marketplace and commercial
Phase 8 — Months 8–11                                                    developer accounts, licensing and
                                  infrastructure
                                                                         institutional workspace foundations.
                                                                         Trading desks, mandates, enterprise
Phase 9 — Months 10–15            Institutional and global expansion     reporting, jurisdiction policies and
                                                                         partner integrations.
                                                                         Regime detection, volatility models,
Phase 10 — Months 15–18           Advanced AI and optimisation           portfolio optimisation, multi-agent
                                                                         research and execution analytics.


    CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 18 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

19. Milestone register and acceptance evidence
 Milestone                            Expected result                                Acceptance evidence
 M0                                   Product approved                               Approved product charter
                                                                                     Working application, authentication and
 M1                                   Core platform
                                                                                     tests
 M2                                   Market data                                    Verified feeds and data-quality evidence
                                                                                     Executable research strategies and
 M3                                   Strategy Studio
                                                                                     version history
 M4                                   Backtesting                                    Reproducible test results
 M5                                   Paper trading                                  End-to-end simulation
 M6                                   AI intelligence                                Evaluated and traceable AI services
 M7                                   Risk and ledger                                Tested controls and reconciliation
 M8                                   Provider integration                           Verified sandbox tests
 M9                                   Commercial services                            Approved commercial model
 M10                                  Institutional services                         Enterprise acceptance tests
 M11                                  Advanced intelligence                          Model validation reports



Do not mark a milestone complete merely because a user interface exists. Acceptance requires working
integration, test evidence, security review and operational documentation.


20. Team and project governance
 Role                                                          Responsibility
 Product Director                                              Product vision, prioritisation and delivery
 Technical Architect                                           System architecture and engineering standards
 Backend Engineers                                             APIs, core services and integrations
 Frontend Engineers                                            Application and workspace experience
 Quantitative Developer                                        Trading algorithms and simulation
 Quantitative Researcher                                       Mathematical models and research
 AI/ML Engineer                                                AI and machine learning services
 Data Engineer                                                 Market data pipelines and storage
 DevSecOps Engineer                                            Infrastructure, deployment and security
 QA Engineer                                                   Functional, automated and financial testing
 Compliance Specialist                                         Regulatory requirements and controls
 Risk Specialist                                               Risk policy and independent oversight




        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement

<PARSED TEXT FOR PAGE: 19 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT




                                Proposed hybrid governance and independent risk/compliance oversight.

Governance should follow OIPTECH's hybrid model: central governance and coordination with distributed
ecosystem ownership and execution. Risk and compliance must have sufficient independence to stop unsafe
activity even where commercially inconvenient.


21. GitHub and repository structure
Recommended implementation location: the existing OIPTECH ODEI Multi-Ecosystem repository, with an
independent ODEI Quant application root and deployment configuration. Preserve existing ODELPay HUB
production routes, credentials and behaviour.
ODEI-Multi-Ecosystem/
├── apps/
│ └── odel-quant/
│    ├── web/
│    ├── admin/
│    └── institutional/
├── services/
│ └── odel-quant/
│    ├── quant-core/
│    ├── market-data/
│    ├── market-intelligence/
│    ├── ai-quant/
│    ├── research/
│    ├── strategy-engine/
│    ├── backtesting/
│    ├── paper-trading/
│    ├── order-management/
│    ├── execution-gateway/
│    ├── risk-engine/
│    ├── portfolio/
│    ├── quant-ledger/
│    ├── reconciliation/
│    └── compliance/

      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 20 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
├── packages/odel-quant/
│ ├── ui/
│ ├── types/
│ ├── contracts/
│ ├── sdk-typescript/
│ ├── sdk-python/
│ ├── validation/
│ └── security/
├── infrastructure/odel-quant/
│ ├── docker/
│ ├── deployment/
│ ├── monitoring/
│ └── database/
└── docs/odel-quant/
  ├── architecture/
  ├── api/
  ├── compliance/
  ├── security/
  ├── testing/
  └── operations/



      Keep the repository private during MVP development.
      Use feature branches, reviewed pull requests and protected production branches.
      Require automated checks and separate development, preview and production environments.
      Never commit exchange API keys; use environment-specific provider credentials and a secrets manager.
      Deploy ODEI Quant independently and preserve existing ODELPay production behaviour.


22. Testing and quality assurance
    Test category                                          Required scope
    Unit tests                                             Calculations, indicators, validation and state transitions
    Integration tests                                      APIs, databases, queues and provider adapters
    Strategy tests                                         Entry/exit logic, deterministic replay and versioning
    Backtesting tests                                      Simulation correctness and cost assumptions
    Risk tests                                             Limits, denials, emergency controls
    Ledger tests                                           Double-entry integrity and reconciliation
    Execution tests                                        Order lifecycle, partial fills, rejects and timeouts
    Idempotency tests                                      Duplicate prevention and retry safety
    Security tests                                         Tenant isolation, permissions, secrets and penetration testing
    Load tests                                             High-volume market events and concurrent workloads
    Resilience tests                                       Provider, database and event-stream failure
    Disaster recovery                                      Backup restoration and RPO/RTO
    AI evaluation                                          Hallucinations, drift, reliability and evidence traceability
    Compliance tests                                       Jurisdiction and customer eligibility gates




22.1 Critical failure scenarios
1.     Provider accepts an order but the connection fails before confirmation.
2. Order is partially filled.
3. Client submits the same order twice.
4. Market price becomes stale.
5. Provider balance differs from platform balance.
6. Risk limit is breached while a position is open.
         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 21 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
7. Broker rejects an order.
8. Strategy generates repeated signals.
9. AI service becomes unavailable.
10. Database or event stream is unavailable.
11. User loses account access.
12. Emergency trading shutdown is activated.
Acceptance standard: no silent financial discrepancies, uncontrolled duplicate execution or unauthorised live
orders.


23. Risk register and customer protection
 Risk                                                       Mitigation
 Market losses                                              Independent limits, position sizing and disclosures
 Model overfitting                                          Out-of-sample and walk-forward validation
 Exchange/provider failure                                  Connector isolation, retries and reconciliation
 Cyberattack                                                Zero-trust, monitoring, secrets controls and incident response
 API credential theft                                       Vault, least privilege, rotation and revocation
 Market manipulation                                        Surveillance and anomaly detection
 Liquidity problems                                         Liquidity, spread and slippage controls
 Regulatory breach                                          Jurisdiction policy and legal release gates
 Ledger discrepancy                                         Independent reconciliation and append-only journal
 AI hallucination                                           Evidence-grounded AI and human review
 Data provider failure                                      Provider health checks and fallback policies
 Operational error                                          Approvals, segregation of duties and incident management



Maintain strict separation between OIPTECH corporate money, customer payment funds, customer trading
assets, broker/exchange-held assets, developer revenue, platform revenue and institutional treasury. Do not
pool, lend, rehypothecate or use customer assets as company working capital without an expressly lawful and
authorised structure.


24. MVP 1.0 scope and delivery acceptance
The first release should be a complete but controlled research and simulation product. It should not activate
live-money trading by default.

 Code                                 Module                                       MVP scope
 OQ-01                                Quant Core                                   Full foundation
 OQ-02                                Identity and Access                          Full foundation
 OQ-03                                Administration                               Essential controls
 OQ-05                                Market Data                                  Live data integration where licensed
 OQ-06                                Market Intelligence                          Basic intelligence
 OQ-07                                Technical Analysis                           Initial indicators
 OQ-08                                Quant Research                               Initial research tools
 OQ-09                                AI Quant                                     Assistant and analysis
 OQ-10                                Strategy Studio                              Visual and code-based
 OQ-11                                Trading Engine                               Simulation execution
 OQ-12                                Arbitrage Engine                             Opportunity monitoring
 OQ-13                                Backtesting                                  Historical testing
 OQ-14                                Paper Trading                                Simulated lifecycle
 OQ-15                                Order Management                             Simulation orders
 OQ-16                                Exchange Gateway                             Read-only and sandbox

        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 22 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
 OQ-17                                 Portfolio                                  Simulated portfolio
 OQ-18                                 Risk Engine                                Mandatory independent controls
 OQ-19                                 Quant Ledger                               Simulation accounting
 OQ-20                                 Treasury                                   Funding records only
 OQ-04                                 Compliance                                 Foundational controls
 OQ-21                                 Marketplace                                Initial catalogue
 OQ-22                                 Developer Hub                              API foundation
 OQ-23                                 Billing                                    Subscription foundation
 OQ-24                                 Institutional                              Initial multi-tenant support




24.1 End-to-end MVP acceptance demonstration
1. User signs in through ODEI ID and creates a Quant workspace.
2. User selects a supported instrument and views historical/live market information.
3. User builds a moving-average strategy or creates one using the Python SDK.
4. AI explains the strategy and produces a proposed test specification.
5. User backtests the strategy using historical data, fees and slippage.
6. Strategy runs against market data using simulated execution.
7. Independent risk engine evaluates all simulated orders.
8. Positions, balances, realised/unrealised P&L and ledger are updated.
9. User generates a performance report with reproducible evidence.
10. Administrators trace strategy, decisions, orders and financial records through audit.
All ten stages must work together. A collection of disconnected screens is not an accepted MVP.


25. Product family and future expansion
 Product                                                   Future scope
 ODEI Quant Forex                                          Currency analytics, research and approved broker execution
                                                           Digital asset analytics, testing and authorised exchange
 ODEI Quant Crypto
                                                           connectivity
                                                           Equity research, portfolio construction and approved
 ODEI Quant Equities
                                                           brokerage
                                                           Market research, predictive modelling and quantitative
 ODEI Quant AI
                                                           assistance
 ODEI Quant Institutional                                  Enterprise portfolio, risk and trading technology
 ODEI Quant Developer                                      Trading APIs, SDKs and partner infrastructure



Long-term opportunities include institutional quantitative research, proprietary trading technology,
authorised asset-management integrations, treasury analytics, multi-exchange execution, digital-asset
intelligence, strategy licensing, white-label infrastructure and quantitative finance education.


26. Success measurement
 Area                                                      Success measures
 Platform                                                  Availability, reliability and incident recovery
                                                           Critical vulnerabilities, incidents and access-control
 Security
                                                           effectiveness
 Market data                                               Accuracy, completeness and freshness
 Strategies                                                Reproducibility, validation and robustness


      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 23 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
 Backtesting                                                  Simulation accuracy and cost realism
 Paper trading                                                Execution and accounting consistency
 Risk                                                         Limit enforcement and escalation effectiveness
 Accounting                                                   Reconciliation and journal integrity
 AI                                                           Analytical quality, reliability and model drift
 Developers                                                   API adoption and integration quality
 Commercial                                                   Recurring revenue, margins and retention
 Institutions                                                 Enterprise adoption and service-level performance



Trading performance must not be judged solely by win rate. Evaluate net risk-adjusted returns, drawdown,
volatility, tail losses, execution costs, liquidity, capacity, strategy degradation, out-of-sample results and
operational reliability.


27. Foundational implementation decisions
 Decision                                                     Proposed standard
 Product                                                      ODEI Quant
 Owner                                                        OIPTECH
 Ecosystem                                                    ODEI Multi-Ecosystem
 Deployment                                                   Independent product within ODEI
 Initial market                                               Uganda
 Expansion                                                    Multi-country, jurisdiction-gated
 Database                                                     MongoDB-native operational platform
 Frontend                                                     Next.js, React and TypeScript
 Backend                                                      Node.js and Python
 AI                                                           Multi-model, agent-based and governed
 Authentication                                               ODEI ID and self-hosted identity
 Permissions                                                  RBAC and ABAC
 Accounting                                                   Double-entry Quant Ledger
 Payments                                                     ODELPay HUB through authorised arrangements
 Blockchain                                                   Pluggable, subject to legal and security approval
 Infrastructure                                               Docker, Vercel and dedicated backend services
 Source control                                               Existing OIPTECH GitHub monorepo
 MVP mode                                                     No-cost-first development
 Initial execution                                            Backtesting and paper trading
 Live execution                                               Regulatory, security and operational approval required
 Governance                                                   Hybrid central governance and distributed execution




28. Immediate execution register
 Sequence                               Immediate task                               Completion evidence
                                        Approve ODEI Quant product charter           Verified implementation, tests and
 1
                                        and foundational architecture                review evidence
                                        Create ODEI Quant repository structure       Verified implementation, tests and
 2
                                        and documentation                            review evidence
                                        Create Next.js application shell and         Verified implementation, tests and
 3
                                        design system                                review evidence
                                        Implement ODEI ID, authentication,           Verified implementation, tests and
 4
                                        tenancy and permissions                      review evidence
                                        Implement MongoDB schemas and audit          Verified implementation, tests and
 5
                                        infrastructure                               review evidence
 6                                      Implement API gateway and service            Verified implementation, tests and

        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 24 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                       contracts                                review evidence
                                       Implement market data gateway and        Verified implementation, tests and
 7
                                       provider registry                        review evidence
                                       Implement market charts and technical    Verified implementation, tests and
 8
                                       indicators                               review evidence
                                       Implement Quant Research Lab and         Verified implementation, tests and
 9
                                       Strategy Studio                          review evidence
                                       Implement backtesting and paper          Verified implementation, tests and
 10
                                       trading                                  review evidence
                                       Implement AI Quant services and          Verified implementation, tests and
 11
                                       governance                               review evidence
                                       Implement independent risk engine and    Verified implementation, tests and
 12
                                       Quant Ledger                             review evidence
                                       Implement order management and           Verified implementation, tests and
 13
                                       sandbox connectors                       review evidence
                                       Implement compliance, security and       Verified implementation, tests and
 14
                                       acceptance testing                       review evidence
                                       Prepare regulated live-trading release   Verified implementation, tests and
 15
                                       assessment                               review evidence




29. Foundational project documents
1. ODEI Quant Master Product Charter.
2. Business Requirements Document.
3. System Requirements Specification.
4. Software Architecture Document.
5. Database Schema and Data Dictionary.
6. API Specification — OpenAPI 3.1.
7. AI Governance Framework.
8. Algorithmic Trading Policy.
9. Risk Management Framework.
10. Security Architecture.
11. Regulatory Compliance Register.
12. Data Protection and Privacy Framework.
13. Exchange and Broker Integration Specifications.
14. Testing and Quality Assurance Plan.
15. Deployment and DevSecOps Manual.
16. Business Continuity and Disaster Recovery Plan.
17. Institutional Operations Manual.
18. Product Roadmap and Release Register.


30. Final strategic recommendation
ODEI Quant should become OIPTECH's independent quantitative finance and algorithmic trading
infrastructure, connected to the wider ODEI ecosystem.

1. Build intelligence before execution: reliable data, research, backtesting, paper trading and risk controls
      precede live-money trading.
2. Preserve financial boundaries: ODEI Quant manages trading intelligence and trading records; ODELPay
      HUB handles authorised payment and financial execution services.
       CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 25 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
3. Build for institutions from the beginning: tenancy, governance, auditability, APIs, compliance and
    operational resilience are foundational.
The first delivery target is ODEI Quant MVP 1.0: a complete working simulated trading lifecycle. Development
should follow a no-cost-first approach where practical, without assuming additional paid infrastructure or live-
trading capital is available. Regulatory advice, data-provider costs and eventual production infrastructure
must be budgeted separately.


Important disclaimer
This document is a product, business and technical planning blueprint. It is not legal, investment, tax or
financial advice, does not establish regulatory authorisation, and does not promise trading returns. All live
financial services require current legal review, provider approval, appropriate permissions, independent risk
controls and operational readiness.


Appendix A — Official regulatory and institutional resources
 Institution                                              Official resource
 Capital Markets Authority Uganda                         https://cmauganda.co.ug/
 CMA regulations                                          https://cmauganda.co.ug/regulations/
 Bank of Uganda                                           https://www.bou.or.ug/
 Financial Intelligence Authority                         https://fia.go.ug/
 Personal Data Protection Office                          https://pdpo.go.ug/
 Uganda Revenue Authority                                 https://ura.go.ug/



Regulatory information in this blueprint is a preliminary planning summary. Confirm the current text,
commencement, amendments, transitional arrangements and applicability of all instruments with official
sources and qualified Ugandan counsel before offering regulated services.




      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 26 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT


                                         ODEI QUANT
     VERSION 2.0 — MANDATORY PLATFORM-WIDE ENHANCEMENTS
   Master Admin Console (MAC) • Master Admin Dashboard (MAD) • Autonomous Vercel Configuration Sync •
                                                Governed Demo Data

This supplement extends the complete Version 1.0 blueprint. All original sections, module definitions, product
 boundaries, roadmap content, regulatory cautions and appendices remain in force unless explicitly extended
                                                         here.


V2.0 Document control and precedence
 Field                                                       Version 2.0 requirement
 Project name                                                ODEI Quant
 Product owner                                               Open Innovations Platforms and Technologies (OIPTECH)
 Ecosystem                                                   ODEI Multi-Ecosystem
                                                             Complete original 25-page ODEI Quant blueprint, retained
 Baseline
                                                             in full
                                                             2.0 — mandatory architecture and governance
 Version
                                                             enhancement
                                                             Proposed target-state specification; not evidence that
 Status
                                                             implementation is complete
 Core module baseline                                        24 modules, OQ-01 through OQ-24
                                                             MAC and MAD; cross-cutting control-plane capabilities, not
 Additional platform-wide capabilities
                                                             replacements for OQ-01 to OQ-24
                                                             Research, backtesting and paper trading first; live
 Initial release principle
                                                             execution remains separately gated



Precedence rule: this Version 2.0 supplement adds mandatory requirements to the original blueprint. It does
not silently remove or weaken any original functional, technical, security, financial-boundary, regulatory or
acceptance requirement. Where an original section is silent on MAC, MAD, environment-variable
synchronization or demo-data governance, this supplement is authoritative.


31. Mandatory ecosystem administration architecture
ODEI Quant shall include two first-class, integrated administration capabilities: the Master Admin Console
(MAC) and the Master Admin Dashboard (MAD). They are cross-cutting platform capabilities spanning all six
functional divisions and all 24 OQ modules.

 Capability                              Primary purpose                          System-of-record responsibility
                                         Control plane for platform               Authoritative management interface
                                         configuration, secrets references,       and policy-controlled configuration
                                         environment settings, deployment         service. Secrets remain in an
 Master Admin Console (MAC)
                                         integrations, module registry, demo-     approved secret manager/KMS; MAC
                                         data lifecycle and privileged            stores references and metadata, not
                                         administration.                          plaintext secret values.
                                         Operational command view for
                                                                                  Read-optimised operational view
                                         module delivery, runtime health,
 Master Admin Dashboard (MAD)                                                     derived from authoritative module
                                         environment sync, demo-data state,
                                                                                  registry, CI/CD, deployment,
                                         incidents, test evidence and overall
      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 27 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                          platform readiness.                         observability, test and audit events.




31.1 MAC functional domains
      Platform configuration: global settings, tenant policies, feature flags, environment profiles, approved
       integration settings and configuration versioning.
      Environment-variable registry: canonical variable definitions, ownership, scope, required/optional status,
       secret classification, validation rules, target environments, version and rotation metadata.
      Vercel integration: authenticated project/environment mapping, autonomous synchronization,
       deployment-aware status, drift detection, retries, failure alerts and reconciliation.
      Module administration: module catalogue, owners, dependencies, release channels, feature activation,
       health policies and acceptance evidence references.
      Demo-data control: enable/disable, hide/show, seed, reset, retention, scoped removal, generation schedules
       and run history.
      Identity and privileged access: ODEI ID integration, MFA/passkeys, RBAC/ABAC, approval workflows, break-
       glass access and separation of duties.
      Audit and change management: immutable change events, actor, timestamp, reason, before/after
       metadata, approval, correlation ID and outcome.
      Operations: integration health, incidents, maintenance windows, backup/restore status and deployment
       controls.


31.2 MAD operational views
    Dashboard view                                              Required information
                                                                Total core modules, built and verified, in progress,
    Platform overview                                           remaining, blocked, failed, not started, completion
                                                                percentage and last-updated timestamp.
                                                                One row per OQ-01 to OQ-24 with module name, owner,
                                                                dependencies, lifecycle status, build status, test status,
    Module register
                                                                security status, deployment status, progress, blockers and
                                                                evidence links.
                                                                Development, Preview and Production sync state; last
    Environment synchronization                                 successful sync; pending changes; drift; errors; retry state;
                                                                deployment association.
                                                                Global and per-environment enablement, visibility, dataset
    Demo data                                                   count, last seed/reset, active test runs, retention and
                                                                cleanup state.
                                                                API, workers, queues, databases, market-data feeds,
    Service health                                              connectors, latency, error rates and availability against
                                                                proposed SLOs.
                                                                Build pipeline, unit/integration/e2e results, coverage,
    Quality and release                                         security scans, acceptance gates, release readiness and
                                                                rollback status.
                                                                Open critical findings, policy violations, jurisdiction gates,
    Risk and compliance
                                                                approvals, audit exceptions and incident escalation.



MAD must distinguish implementation state from runtime state. A module can be built but not deployed,
deployed but unhealthy, or healthy but not accepted. The dashboard must not collapse these separate
dimensions into a misleading single status.


         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 28 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT

31.3 Mandatory module status model and calculations
 Status                                 Definition                               Counts as built?
 Not Started                            No implementation work evidenced.        No
                                        Implementation is underway but
 In Progress                                                                     No
                                        acceptance criteria are incomplete.
                                        Implementation exists, but required
 Built — Pending Verification                                                    No
                                        tests/reviews/evidence are incomplete.
                                        Required functionality, integration,
 Built — Verified                       tests, security review and acceptance    Yes
                                        evidence have passed.
                                        Work cannot proceed due to a
 Blocked                                documented dependency, decision,         No
                                        access or external constraint.
                                        A required build, test, security or
 Failed                                                                          No
                                        acceptance gate has failed.
                                        Explicitly moved out of the current
 Deferred                               release with owner, reason and           No
                                        approval.



Canonical calculations: Total Modules = 24. Built Modules = count of modules in Built — Verified. Remaining
Modules = Total Modules − Built Modules. Completion % = (Built Modules ÷ Total Modules) × 100. In-progress,
blocked, failed, deferred and pending-verification counts must be displayed separately and must not be added
to the verified-built count. MAD must show the numerator and denominator, not percentage alone.

At initial blueprint handover, all 24 modules are defined but no implementation evidence is supplied by the
blueprint itself. Therefore, the initial truthful status is 0 verified built, 24 remaining, 0% verified completion,
and implementation status unverified/not yet evidenced. This is a planning baseline, not a claim about any
external repository state.


31.4 Module registry — complete OQ-01 to OQ-24 inventory
 Code                                   Module                                   Required MAD tracking
                                                                                 Orchestration, configuration, tenants,
                                                                                 events and module registry; status, owner,
 OQ-01                                  Quant Core
                                                                                 dependencies, tests, security, deployment
                                                                                 and evidence tracked individually.
                                                                                 ODEI ID, MFA, roles, permissions and API
                                                                                 credentials; status, owner, dependencies,
 OQ-02                                  Identity & Access
                                                                                 tests, security, deployment and evidence
                                                                                 tracked individually.
                                                                                 Users, accounts, providers, policies and
                                                                                 platform operations; status, owner,
 OQ-03                                  Quant Administration
                                                                                 dependencies, tests, security, deployment
                                                                                 and evidence tracked individually.
                                                                                 KYC/KYB references, AML controls,
                                                                                 jurisdiction rules and audit; status, owner,
 OQ-04                                  Compliance & Governance
                                                                                 dependencies, tests, security, deployment
                                                                                 and evidence tracked individually.
                                                                                 Real-time and historical market data;
                                                                                 status, owner, dependencies, tests, security,
 OQ-05                                  Market Data Engine
                                                                                 deployment and evidence tracked
                                                                                 individually.
                                                                                 News, economic events, sentiment and
                                                                                 event classification; status, owner,
 OQ-06                                  Market Intelligence
                                                                                 dependencies, tests, security, deployment
                                                                                 and evidence tracked individually.

        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 29 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                                    Indicators, chart calculations and technical
                                                                    signals; status, owner, dependencies, tests,
OQ-07                             Technical Analysis
                                                                    security, deployment and evidence tracked
                                                                    individually.
                                                                    Statistical analysis, experiments and
                                                                    mathematical models; status, owner,
OQ-08                             Quant Research Lab
                                                                    dependencies, tests, security, deployment
                                                                    and evidence tracked individually.
                                                                    AI-assisted analysis, research, reporting
                                                                    and monitoring; status, owner,
OQ-09                             AI Quant Engine
                                                                    dependencies, tests, security, deployment
                                                                    and evidence tracked individually.
                                                                    Visual, code-based and AI-assisted strategy
                                                                    creation; status, owner, dependencies, tests,
OQ-10                             Strategy Studio
                                                                    security, deployment and evidence tracked
                                                                    individually.
                                                                    Signal processing and strategy execution
                                                                    orchestration; status, owner, dependencies,
OQ-11                             Algorithmic Trading Engine
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    Cross-market price and basis opportunity
                                                                    monitoring; status, owner, dependencies,
OQ-12                             Arbitrage Engine
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    Historical simulation and performance
                                                                    evaluation; status, owner, dependencies,
OQ-13                             Backtesting Engine
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    Simulated orders and virtual portfolios;
                                                                    status, owner, dependencies, tests, security,
OQ-14                             Paper Trading
                                                                    deployment and evidence tracked
                                                                    individually.
                                                                    Order lifecycle, fills, cancellations and
                                                                    status; status, owner, dependencies, tests,
OQ-15                             Order Management System
                                                                    security, deployment and evidence tracked
                                                                    individually.
                                                                    Provider adapters and execution
                                                                    connectivity; status, owner, dependencies,
OQ-16                             Exchange & Broker Gateway
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    Allocation, valuation, exposure and
                                                                    attribution; status, owner, dependencies,
OQ-17                             Portfolio Management
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    Pre-trade and post-trade limits, kill
                                                                    switches and monitoring; status, owner,
OQ-18                             Risk Management Engine
                                                                    dependencies, tests, security, deployment
                                                                    and evidence tracked individually.
                                                                    Double-entry trading accounting and
                                                                    reconciliation; status, owner, dependencies,
OQ-19                             Quant Ledger
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    Cash tracking, settlement and approved
                                                                    funding workflows; status, owner,
OQ-20                             Treasury & Settlement
                                                                    dependencies, tests, security, deployment
                                                                    and evidence tracked individually.
                                                                    Approved strategy discovery, licensing and
                                                                    distribution; status, owner, dependencies,
OQ-21                             Strategy Marketplace
                                                                    tests, security, deployment and evidence
                                                                    tracked individually.
                                                                    REST, WebSocket, SDKs, webhooks and
                                                                    sandbox; status, owner, dependencies, tests,
OQ-22                             Developer Platform
                                                                    security, deployment and evidence tracked
                                                                    individually.
OQ-23                             Subscription & Billing            Plans, invoices, metering and commercial
    CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 30 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                                            services; status, owner, dependencies, tests,
                                                                            security, deployment and evidence tracked
                                                                            individually.
                                                                            Enterprise workspaces, mandates and
                                                                            partner deployment; status, owner,
 OQ-24                                 Institutional & White Label
                                                                            dependencies, tests, security, deployment
                                                                            and evidence tracked individually.



MAC/MAD are cross-cutting administration capabilities and are tracked in a separate platform-capability
register. They do not increase the original 24-module denominator unless OIPTECH formally approves a
revised module taxonomy. For delivery visibility, MAD must nevertheless report MAC and MAD readiness as
mandatory platform-wide capabilities.


31.5 Platform-wide capability register
 Capability ID                         Capability                           Mandatory acceptance evidence
                                                                            Privileged access controls,
                                                                            configuration registry, module
 OQ-ADM-01                             Master Admin Console (MAC)
                                                                            administration, audit trail, approvals
                                                                            and operational runbooks.
                                                                            Live 24-module register, verified-
                                                                            built/remaining calculations, multi-
 OQ-ADM-02                             Master Admin Dashboard (MAD)
                                                                            dimensional status and evidence drill-
                                                                            down.
                                                                            Development/Preview/Production
                                                                            mapping, secure API integration,
 OQ-OPS-01                             Autonomous Vercel Environment Sync
                                                                            successful sync logs, drift detection,
                                                                            retries and deployment verification.
                                                                            MAC controls for enable/disable,
                                                                            hide/show, seed/reset and audited
 OQ-TEST-01                            Governed Demo Data
                                                                            removal; isolation tests proving no
                                                                            production/customer contamination.




32. Environment-variable governance and autonomous Vercel
synchronization
All ODEI Quant environment variables shall be centrally inventoried and administered through MAC. MAC is
the authoritative configuration control plane. Approved values and secret references shall synchronize
autonomously to the mapped Vercel project and environment without requiring an administrator to manually
copy variables into the Vercel dashboard for routine operations.


32.1 Configuration lifecycle
1. Discover and register each required variable in a version-controlled configuration schema, including
   key/name, description, service/module owner, type, required flag, environment scope, validation rule,
   sensitivity classification and rotation policy.
2. Enter or rotate secret values through a protected MAC workflow. Store secret values in an approved secret
   manager/KMS or protected secret store; do not store plaintext secrets in application database documents,
   logs, Git, browser storage or source control.


     CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 31 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
3. Validate the proposed configuration before release: schema, format, required dependencies, environment
    scope, duplicate names, policy restrictions and secret presence.
4. Resolve the target Vercel project and environment using an explicit, reviewed mapping. Keep
    Development, Preview and Production isolated; never copy Production secrets into Preview or
    Development by default.
5. Synchronize changes through an authenticated, least-privilege Vercel integration. Use idempotent
    operations, rate-limit handling, retries with backoff and safe reconciliation.
6. Record sync intent, configuration version, target, actor/automation identity, timestamp, result, deployment
    reference and redacted error details in an append-only audit trail.
7. Verify the target configuration state and trigger or associate the required deployment/redeployment where
    Vercel requires it for changes to take effect.
8. Detect drift between MAC's approved desired state and Vercel's observed state. Alert and reconcile only
    under the approved policy; never silently overwrite an unapproved change.
9. Provide rollback to a prior approved configuration version. Secret rollback must respect revocation and
    rotation policy; a revoked credential must not be restored merely because it existed in an older version.


32.2 Required environment registry fields
 Field                                                    Requirement
                                                          Canonical variable name; no secret value in the visible
 Variable key
                                                          inventory.
                                                          Purpose, owning service/module and accountable technical
 Description and owner
                                                          owner.
                                                          Development, Preview, Production or explicitly approved
 Scope
                                                          shared non-secret configuration.
 Classification                                           Public, internal configuration, sensitive or secret.
                                                          Secret manager/KMS reference or approved configuration
 Source of truth
                                                          source.
                                                          Type, allowed format, required/optional, allowed values
 Validation
                                                          and dependency checks.
                                                          Vercel project ID and mapped target environment; no
 Sync target
                                                          ambiguous environment mapping.
                                                          Version, created/updated time, rotation due date, expiry
 Version and lifecycle
                                                          and deprecation state.
                                                          Pending, syncing, synced, failed, drifted or awaiting
 Sync state
                                                          approval.
                                                          Initiator, approver where required, reason, correlation ID
 Audit metadata
                                                          and result.




32.3 Autonomous sync states and failure handling
 State                                                    Meaning and required response
                                                          Approved configuration change is awaiting
 Queued
                                                          synchronization.
 Syncing                                                  MAC automation is applying the approved desired state.
                                                          Target state has been verified against the approved
 Synced
                                                          configuration version.
                                                          Target update failed; capture redacted error, alert owner
 Failed
                                                          and retry according to policy.
                                                          Observed target differs from approved MAC state; flag for
 Drifted
                                                          reconciliation and preserve evidence.
      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 32 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                               Sensitive production change requires designated approval
 Approval Required
                                                               before sync.
                                                               A prior approved configuration version has been restored
 Rolled Back
                                                               and verified.



Security boundaries: never display secret values after entry; show masked values or secret references only. Do
not log request bodies containing secrets. Do not expose Vercel management tokens to the frontend. Execute
synchronization from a protected server-side worker/service. Use a dedicated least-privilege integration
credential, rotation, revocation and audit. A Vercel environment variable is configuration for deployment, not
a replacement for runtime secret-management controls.

Autonomous does not mean uncontrolled: non-production changes may follow approved policy-based
automation; Production secrets, execution credentials, risk policy changes and other high-impact settings must
use explicit approval gates and segregation of duties. MAC must never bypass independent risk, compliance or
emergency controls.


32.4 Suggested MAC API surface
 Endpoint                                                      Purpose
                                                               List variable metadata and sync status; never return secret
 GET /api/v1/admin/config/variables
                                                               values.
 POST /api/v1/admin/config/variables                           Register a variable definition and scope.
 POST /api/v1/admin/config/variables/{key}/versions            Create a protected configuration/secret version.
 POST /api/v1/admin/config/sync                                Queue an approved synchronization operation.
 GET /api/v1/admin/config/sync-runs                            View sync history, target, result and redacted errors.
 POST /api/v1/admin/config/reconcile                           Run policy-controlled drift detection/reconciliation.
 POST /api/v1/admin/config/rollback                            Request rollback to an approved version, subject to policy.
 GET /api/v1/admin/modules                                     Read module registry and status metadata.
 GET /api/v1/admin/demo-data                                   Read demo-data configuration and lifecycle status.



These are proposed interface contracts, not claims that the endpoints already exist. All administrative
endpoints require authentication, strong authorization, tenant/environment scope checks, input validation,
rate limits, idempotency for mutation requests, audit events and OpenAPI documentation.


33. Demo data and autonomous testing governance
ODEI Quant shall include deterministic, synthetic and clearly labelled demo datasets to enable autonomous
development, integration, regression, end-to-end and demonstration testing. Demo data is managed exclusively
through MAC policies and controls. The default production posture is demo data disabled and not visible.


33.1 MAC demo-data controls
 Control                                 Required behaviour                          Safety condition
                                         Enable demo-data generation and/or use      Must never enable demo data in
 Turn ON / Enable                        for an explicitly selected non-production   production customer/trading records by
                                         environment or approved demo tenant.        default.
                                         Stop scheduled generation and prevent       Must not delete existing datasets; report
 Turn OFF / Disable
                                         new demo-data injection/use.                retained data and active jobs.
                                         Hide demo-labelled records from
                                                                                     Hiding is a presentation/access filter, not
 Hide / Show                             ordinary product views or make them
                                                                                     deletion or an authorization bypass.
                                         visible in authorised demo mode.

      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 33 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                             Create a known versioned baseline               Deterministic seed version, dataset
    Seed
                                             dataset for a test suite or demo tenant.        manifest and idempotent execution.
                                             Restore the selected demo
                                                                                             Require scope preview and protect non-
    Reset                                    tenant/environment to a known
                                                                                             demo records.
                                             baseline.
                                             Permanently remove selected demo                Preview affected records, approval
    Remove                                   datasets and dependent records under a          where appropriate, retention checks,
                                             controlled cleanup workflow.                    audit log and post-delete verification.
                                             Run recurring synthetic-data generation         Environment allowlist, rate limits, job
    Schedule
                                             or cleanup.                                     history and kill switch.




33.2 Demo dataset catalogue
    Dataset                                  Example synthetic content                       Test coverage
                                                                                             Registration, ODEI ID integration
                                             Demo users, organisations, workspaces,
    Identity and tenancy                                                                     boundaries, RBAC/ABAC and tenant
                                             roles and permissions.
                                                                                             isolation.
                                             Synthetic OHLCV candles, ticks, order-book      Charts, indicators, freshness, validation,
    Market data
                                             snapshots and instrument metadata.              missing/out-of-order events.
                                             Synthetic news, economic events, sentiment      Classification, relevance, source traceability
    Market intelligence
                                             labels and event timestamps.                    and AI analysis.
                                             Sample experiments, notebooks, strategy         Research workflows, strategy validation,
    Research and strategies
                                             specifications and version history.             reproducibility and versioning.
                                             Known historical-like synthetic price paths     Metrics, fees, slippage, walk-forward and
    Backtesting
                                             and cost assumptions.                           deterministic result checks.
                                             Simulated orders, acknowledgements,             Complete order lifecycle, idempotency,
    Paper trading and OMS
                                             partial fills, rejects, cancels and timeouts.   retries and reconciliation.
                                             Virtual balances, positions, exposures,         Valuation, P&L, concentration, drawdown,
    Portfolio and risk
                                             limits and risk events.                         limit enforcement and kill switch.
                                             Synthetic double-entry journals, fees,          Journal balancing, precision, append-only
    Quant Ledger
                                             funding and reversal examples.                  corrections and reconciliation.
                                             Simulated funding references, settlement        Status transitions and separation from
    Treasury and settlement
                                             states and exception records.                   ODELPay real money flows.
                                             Demo listings, plans, invoices, usage, desks    Catalogue, metering, role hierarchy and
    Marketplace, billing and institutional
                                             and mandates.                                   institutional workflows.
                                             Synthetic review cases, alerts, audit trails    Jurisdiction gates, traceability, reporting
    Compliance, audit and reporting
                                             and report inputs.                              and audit evidence.




33.3 Data isolation and labelling
      Every demo record must carry explicit provenance metadata, including is_demo=true, dataset_id,
       dataset_version, seed_run_id, environment_id, created_at and owning demo tenant.
      Demo data must be tenant-isolated and environment-isolated. Enforce isolation at API, database query,
       background job, analytics, cache and reporting layers.
      Demo data must never be treated as customer money, actual market execution, verified investment
       performance, real KYC evidence, real payment settlement or live broker fills.
      Use synthetic identities, synthetic contact details and synthetic instruments/market events. Do not copy
       production personal data, credentials, API keys, account numbers or customer financial records into demo
       datasets.
      Demo paper trading must be technically incapable of sending real orders. Use separate simulated
       connectors and deny live provider credentials to demo workers.
      Reports and charts must visibly disclose demo/simulated status and prevent demo results from being
       represented as actual customer performance.

            CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement

<PARSED TEXT FOR PAGE: 34 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
      Removal must cover related generated data, indexes, caches, search documents, object storage and derived
       test artifacts where applicable; preserve legally required audit evidence without retaining unnecessary
       personal or secret data.


33.4 Autonomous testing orchestration
The test orchestrator shall request demo-data setup from MAC, create or select an isolated test tenant, run
deterministic test suites, collect evidence, report results to MAD, and invoke cleanup according to policy. MAC
must provide an emergency stop for generation and cleanup jobs.
    Stage                                Automated action                           Evidence reported to MAD
                                         Confirm environment allowlist, demo
                                                                                    Environment, dataset manifest, seed ID
    Prepare                              mode enabled, dataset version and clean
                                                                                    and isolation checks.
                                         test tenant.
                                         Create baseline synthetic data             Seed result, record counts and
    Seed
                                         idempotently.                              checksum/manifest.
                                         Run unit, integration, contract, end-to-   Test suite, pass/fail counts, duration, logs
    Execute
                                         end, regression, risk and ledger tests.    and trace IDs.
                                         Check expected states, accounting          Assertions, ledger balance, tenant
    Verify                               invariants, isolation and no-live-         boundary and simulated connector
                                         execution assertions.                      evidence.
                                         Publish result and module-level evidence   Module status, test status, blockers and
    Report
                                         to MAD.                                    evidence references.
                                         Disable generators, remove ephemeral
                                                                                    Cleanup outcome, residual record scan
    Cleanup                              records or retain approved reusable
                                                                                    and audit reference.
                                         fixtures.




34. Revised architecture and repository integration
The original technical architecture remains: Next.js/React/TypeScript frontend; Node.js/TypeScript main API;
Python/FastAPI quant services; isolated Python workers; MongoDB operational database; Redis; event
streaming; specialised market-data analytics storage; Docker; Vercel for frontend and suitable application APIs;
dedicated backend containers for persistent services; GitHub; observability stack; and a dedicated secret
manager/KMS. The new MAC/MAD requirements extend this architecture.

    Layer                                                      Version 2.0 extension
                                                               Dedicated MAC and MAD workspaces within the ODEI
    Admin frontend                                             Quant administration experience; privileged routes
                                                               isolated from customer-facing navigation.
                                                               Configuration registry, module registry, demo-data policy
    Admin API/control plane                                    service, approval workflow, audit events and Vercel sync
                                                               orchestration.
                                                               Secret manager/KMS as secret value store; MAC as control
    Secret/configuration                                       plane and metadata registry; no plaintext secrets in
                                                               MongoDB application documents.
                                                               Durable workers for Vercel sync, drift checks, demo-data
    Automation workers
                                                               seeding, test orchestration, cleanup and notification.
                                                               Explicit project/environment mapping and server-side
    Vercel
                                                               integration; sync results verified and visible in MAD.
                                                               Structured, redacted logs; metrics and traces for sync,
    Observability
                                                               demo-data jobs, module health and tests.
                                                               Add administrative metadata collections and demo-data
    Database                                                   metadata; preserve original operational collections and
                                                               financial ledger rules.
           CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 35 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT




34.1 Suggested repository additions
    apps/odel-quant/
     web/
     admin/
      mac/                 # Master Admin Console UI
      mad/                 # Master Admin Dashboard UI
     institutional/


    services/odel-quant/
     admin-control-plane/
     config-registry/
     vercel-sync-worker/
     demo-data-manager/
     test-orchestrator/
     module-registry/
     audit-service/


    packages/odel-quant/
     admin-contracts/
     config-schema/
     demo-fixtures/
     test-utilities/


    infrastructure/odel-quant/
     vercel/
     secrets/
     demo-environments/
     test-environments/
     monitoring/


    docs/odel-quant/
     administration/
     environment-governance/
     demo-data/
     module-acceptance/
     operations/

These are proposed additions to the repository structure already specified in the original blueprint. They must
be integrated without changing existing ODELPay HUB production routes, credentials or behaviour.


34.2 Administrative data model additions
 Logical collection                                      Key records
                                                         Variable metadata, environment scopes, schema versions,
 oq_admin_config_registry
                                                         secret references, approvals and configuration versions.
                                                         Vercel target, desired version, observed state, status,
 oq_admin_sync_runs
                                                         timestamps, redacted errors and deployment reference.
                                                         Module code, owner, dependencies, lifecycle status,
 oq_admin_module_registry                                build/test/security/deployment status and evidence
                                                         references.
      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 36 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                              Append-only administrative events, actor, action, scope,
    oq_admin_audit
                                                              reason, correlation ID and result.
                                                              Dataset ID, version, environment, tenant, provenance,
    oq_demo_datasets
                                                              manifest, status and retention.
                                                              Seed/reset/remove/test job state, schedule, initiator, result
    oq_demo_jobs
                                                              and cleanup verification.
                                                              Test suite, target module, dataset version, build SHA,
    oq_test_runs
                                                              results, evidence references and timestamps.



All tenant-owned and environment-owned records must carry enforceable scope fields. Administrative records
require strict access controls. Financial journals remain append-only and separate from demo dataset
management; demo cleanup must not rewrite real financial history.


35. Security, access and operational safeguards for MAC/MAD
      Integrate ODEI ID; require MFA/passkeys for privileged users and step-up authentication for sensitive
       production operations.
      Apply RBAC and ABAC with least privilege. Separate platform super-administrator, configuration operator,
       secret custodian, production approver, demo-data operator, auditor and read-only observer duties.
      Require dual approval for designated production secret changes, production environment mapping
       changes, live execution configuration, global demo-data policy changes and destructive data removal.
      Use server-side Vercel integration credentials with minimum required permissions; store and rotate them
       through the approved secret manager.
      Use signed, authenticated service-to-service requests, short-lived credentials, encryption in transit/at rest,
       network controls and rate limiting.
      Never render secret values in MAD; display masked metadata, references, version, rotation age and sync
       state only.
      Log all privileged reads and writes where appropriate; redact secrets, tokens, personal data and sensitive
       provider responses.
      Keep emergency stop controls independent of AI services and able to stop demo generation, Vercel sync
       automation and simulated execution workers.
      Require backup, recovery and tested restore procedures for module registry, configuration metadata, audit
       evidence and demo-data manifests.
      Do not allow MAC configuration to override independent risk, compliance, customer permission or
       emergency execution gates.


36. Revised testing and acceptance requirements
    Test group                                                Mandatory acceptance checks
                                                              ODEI ID, MFA, RBAC/ABAC, approval gates, segregation of
    MAC access tests
                                                              duties and privileged session controls.
                                                              Schema validation, environment scope, required-variable
    Configuration registry tests
                                                              checks, versioning and secret masking.
                                                              Development/Preview/Production mapping,
    Vercel sync tests                                         create/update/remove semantics, retries, idempotency, rate
                                                              limits, drift detection and rollback.
                                                              No secret leakage in frontend bundles, API responses, logs,
    Secret safety tests
                                                              telemetry, source control or error messages.
                                                              24-module denominator; verified-built count; remaining count;
    MAD calculation tests
                                                              percentage; blocked/failed/in-progress counts; no false
         CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 37 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                                          completion.
                                                          All OQ-01 to OQ-24 present exactly once; status transitions and
 Module registry tests
                                                          evidence links enforced.
                                                          Enable/disable, hide/show, seed, reset, removal, scheduling, kill
 Demo-data lifecycle tests
                                                          switch and cleanup verification.
                                                          Demo records cannot leak into real customer views,
 Data isolation tests                                     production accounts, live execution, real ledger or real
                                                          settlement.
                                                          Seed → execute → verify → report → cleanup with deterministic
 Autonomous test pipeline
                                                          dataset versions and traceable evidence.
                                                          Vercel API unavailable, expired token, partial sync, drift
 Failure and recovery
                                                          conflict, failed seed, interrupted cleanup and worker restart.




36.1 Mandatory release acceptance gates
1. No module may be marked Built — Verified until its documented functional scope, integration tests,
    security review and acceptance evidence pass.
2. MAD must display all 24 original modules, plus separate MAC/MAD and platform-wide capability readiness.
3. MAC must be the approved central registry and control point for all ODEI Quant environment variables.
4. Autonomous Vercel synchronization must be demonstrated in a non-production project/environment
    before Production is enabled.
5. Production sync must use approval policy for sensitive/high-impact variables and must never expose secret
    values.
6. Demo-data ON/OFF, Hide/Show, Seed, Reset and Remove controls must be demonstrated from MAC with
    audit evidence.
7. Autonomous testing must complete using demo data and prove that no real customer data, real funds or
    live orders are affected.
8. MAD must show accurate test and module statuses sourced from evidence, not manually asserted
    completion labels.
9. All original MVP acceptance stages and original risk, compliance, ledger and security acceptance criteria
    remain mandatory.


37. Revised implementation roadmap and delivery sequencing
MAC, MAD, module registry, configuration governance and demo-data controls are foundational. They must be
delivered early enough to govern the remaining modules, not deferred until the end of the project.
 Sequence                             Work package                              Exit evidence
                                                                                Approved MAC/MAD requirements, role
 V2-0                                 Requirements and control-plane design     matrix, configuration schema, module
                                                                                status model and demo-data policy.
                                                                                All 24 OQ modules registered; accurate
 V2-1                                 Module registry and MAD baseline          built/remaining/status calculations;
                                                                                evidence-driven updates.
                                      MAC identity and administration           ODEI ID, MFA, RBAC/ABAC, privileged
 V2-2
                                      foundation                                audit and approval workflow.
                                                                                All required variables inventoried;
                                      Environment-variable registry and
 V2-3                                                                           secret manager/KMS integration;
                                      secret integration
                                                                                environment mapping and validation.
                                                                                Development/Preview sync, retries,
                                      Vercel autonomous sync — non-
 V2-4                                                                           redacted logs, drift detection and
                                      production
                                                                                deployment verification.

        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 38 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
                                       Demo-data manager and synthetic              MAC lifecycle controls, isolated datasets
 V2-5
                                       fixtures                                     and deterministic seed/reset/removal.
                                                                                    Automated seed → test → verify → report
 V2-6                                  Autonomous test orchestration                → cleanup pipeline; MAD evidence
                                                                                    ingestion.
                                                                                    Approval gates, least-privilege
 V2-7                                  Production governance hardening              production sync, recovery/rollback and
                                                                                    independent security review.
                                                                                    Each module publishes owner, status,
 V2-8                                  Integration with all OQ modules              health, test evidence, dependencies and
                                                                                    release state to MAD.



The original 18-month planning horizon and approximately 90-day functional MVP target remain planning
targets only. This supplement reorders foundational work where necessary; it does not promise delivery dates
or imply existing implementation.


38. Revised immediate execution register
 No.                                   Task                                         Completion evidence
                                       Approve Version 2.0 requirements and         Approved change record and requirements
 1
                                       retain the complete original blueprint.      traceability.
                                       Define MAC/MAD architecture, roles,          Architecture decision record and threat
 2
                                       approval matrix and security boundaries.     model.
                                                                                    24 unique module records and baseline
 3                                     Create module registry for OQ-01 to OQ-24.
                                                                                    status report.
                                       Implement MAD overview and module            Verified calculations and status/evidence
 4
                                       drill-down.                                  views.
                                       Implement MAC identity, privileged access    ODEI ID/MFA/RBAC/ABAC and audit test
 5
                                       and audit foundations.                       results.
                                       Inventory every environment variable and
 6                                                                                  Approved environment-variable catalogue.
                                       assign owner, scope and classification.
                                       Integrate secret manager/KMS and Vercel      Secret references and reviewed target map;
 7
                                       project/environment mappings.                no plaintext leakage.
                                       Build autonomous Vercel sync worker and      Successful Development/Preview sync,
 8
                                       non-production verification.                 failure recovery and drift test evidence.
                                       Build demo-data manager and synthetic        MAC enable/disable, hide/show,
 9
                                       dataset catalogue.                           seed/reset/remove demonstration.
                                       Build autonomous test orchestrator and       Repeatable end-to-end test pipeline and
 10
                                       MAD evidence integration.                    cleanup proof.
                                       Integrate all modules with status, health    Module-by-module evidence and honest
 11
                                       and evidence publishing.                     readiness reporting.
                                       Complete security, resilience, regulatory    Signed acceptance records; no live trading
 12
                                       and MVP acceptance reviews.                  enabled by default.




39. Final Version 2.0 non-negotiable requirements
1. The project name is ODEI Quant throughout the product, documentation, repository naming, dashboards
      and deployment configuration.
2. The ecosystem includes both Master Admin Console (MAC) and Master Admin Dashboard (MAD).
3. All ODEI Quant environment variables are centrally inventoried and managed through MAC, with secure
      autonomous synchronization to mapped Vercel environments.
4. MAC is the configuration control plane; MAD is the operational visibility and module-status dashboard.
5. MAD displays the total number of modules, verified-built modules, remaining modules, completion
      percentage and full status of every OQ-01 through OQ-24 module.
        CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
<PARSED TEXT FOR PAGE: 39 / 39>
OIPTECH | ODEI QUANT | MASTER PLATFORM BLUEPRINT
6. MAC controls demo data: Turn ON, Turn OFF, Hide, Show, Seed, Reset and Remove, with scoped
    permissions and auditability.
7. Demo data supports autonomous testing but is isolated from real users, production financial records,
    customer funds and live execution.
8. No module is considered built merely because a screen, placeholder, route or scaffold exists. Verified
    completion requires working functionality and acceptance evidence.
9. All original ODEI Quant blueprint requirements remain in force, including independent risk controls,
    compliance gates, financial separation, auditability, security, jurisdiction-aware release and simulation-
    first delivery.


40. Version 2.0 acceptance statement
Version 2.0 is accepted as the target-state specification only when OIPTECH verifies the MAC and MAD
capabilities, the 24-module registry, autonomous Vercel environment synchronization, governed demo-data
lifecycle and autonomous testing workflow against the evidence defined above. Until such evidence exists,
these capabilities must be reported as planned, in progress or unverified — never as completed.

This document remains a strategic and technical planning blueprint. It does not establish regulatory
authorisation, guarantee trading outcomes or approve live-money execution. All original legal, financial,
security and risk disclaimers remain applicable.




      CONFIDENTIAL WORKING BLUEPRINT • OIPTECH • December 2026 | Version 2.0 enhancement supplement
