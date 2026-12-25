# ODEI Quant Telegram Operating System — Global Research and Architecture

**Research baseline:** 25 December 2026  
**Status:** Research and architecture proposal; not a statement of deployed functionality.  
**Related tracker:** https://github.com/helloinnovators5/ODEIQuant-/issues/327  
**Related research PR:** https://github.com/helloinnovators5/ODEIQuant-/pull/326

## 1. Executive direction

Build Telegram as a first-class access, intelligence, monitoring and controlled-operations layer for ODEI Quant. It is not the trading engine, identity authority, risk authority, ledger or source of financial truth.

Three integrated surfaces:
1. **Official Bot:** private commands, alerts, approvals, account linking and scoped operational controls.
2. **ODEI Quant Mini App:** rich dashboard and workflows, reusing the existing Vite frontend where practical.
3. **Intelligence and Community:** public research, education, product announcements and moderated support through official channels.

The authoritative ODEI backend owns authentication, tenant authorization, strategy lifecycle, risk, order execution, broker reconciliation, portfolio accounting, billing entitlements and audit records. Trading workers and safety controls must continue when Telegram is unavailable.

## 2. Ten product workstreams

### 2.1 Multi-agent AI research and analyst debates
Use bounded roles: market analyst, fundamental analyst, technical analyst, macro/news analyst, bull, bear, skeptic, portfolio manager and independent risk reviewer. Agents work from the same timestamped, versioned research packet and produce structured theses, evidence, sources, assumptions, confidence, invalidation conditions and abstention reasons. A coordinator records consensus and unresolved disagreement.

Evaluate against single-agent and non-AI baselines; perform role ablations; measure calibration, decision stability, net performance, latency and cost. Agent consensus is not proof of correctness. AI outputs cannot authorize orders or override permissions/risk controls.

### 2.2 Strategy creation, optimization and deployment
Implement a controlled lifecycle: discover hypothesis; specify typed parameters; validate schema/data; test; compare; version; approve; deploy; monitor; retire. Prefer a constrained strategy DSL or typed configuration over arbitrary AI-generated code in the trading process. Preserve immutable strategy versions and experiment fingerprints. Optimize robustness and net risk-adjusted results, not best in-sample return.

### 2.3 Automated backtesting and walk-forward
Require point-in-time and survivorship-aware data; chronological train/validation/untouched holdout; walk-forward and regime-specific evaluation; realistic spread, fees, slippage, funding, borrow and market impact where relevant; corporate actions and symbol changes where relevant; no look-ahead leakage; buy-and-hold and simple strategy baselines; immutable experiment fingerprints; multiple-testing/selection-bias controls.

Report return, volatility, Sharpe/Sortino, drawdown, turnover, exposure, tail risk, trade outcomes and cost sensitivity. A strong backtest alone does not qualify a strategy for live deployment.

### 2.4 Paper and live trading
Maintain strict simulation, paper and live environment separation, including credentials, broker endpoints, state and audit. Progress from historical simulation to paper trading, restricted live pilot, then expanded live operation only after documented legal, provider, security, risk, reconciliation and operational gates. The backend rechecks permissions and trusted account-wide risk immediately before order submission.

### 2.5 Broker and exchange connectivity
Use provider-neutral adapters and normalized contracts for instruments, precision, balances, positions, order create/modify/cancel, acknowledgements, partial/full fills, rejects, expiries, fees, funding and provider events. Use stable client order identifiers and idempotent commands. Treat timeouts as unknown outcomes until reconciled; do not blindly retry uncertain order submissions. Keep provider-specific behavior out of Telegram handlers and strategy logic.

### 2.6 Portfolio, treasury and ledger
Expose balances, allocations, positions, realized/unrealized P&L, cash movements, fees, funding, liabilities and reconciliation exceptions. Use an immutable double-entry ledger with stable event IDs, balanced journal entries, explicit currencies/precision, correction/reversal entries rather than destructive edits, links from orders/fills to postings, statement reconciliation and owned exception queues. A broker balance display is not a ledger.

### 2.7 Risk monitoring and emergency controls
Risk is a separate backend authority. Include pre-trade exposure, leverage, liquidity and concentration checks; daily-loss/drawdown limits; order size, price-deviation and rate limits; position/strategy limits; stale market-data and broker-connectivity guards; durable pause/kill-switch state; reduce-only; scoped cancel/flatten workflows; alerts and independent monitoring.

Distinguish pause new entries, cancel open orders, reduce-only and flatten positions. Emergency enforcement must remain effective if Telegram, Mini App, AI or notifications are down.

### 2.8 Institutional accounts and team permissions
Model organization, legal entity/tenant, trading accounts, teams/users, roles, strategies/mandates, approval policies and audit. Suggested roles: owner, administrator, portfolio manager, trader, researcher, risk officer, finance officer, auditor and read-only observer. Permissions are action-specific: researchers may propose but not deploy; traders may submit orders but not alter risk limits; auditors inspect but do not modify. Enforce tenant/object/function authorization on every API request.

### 2.9 Billing, subscriptions and entitlements
Build plans, subscriptions, renewals, trials/grace periods, usage metering, invoices, refunds/cancellations, failed-payment handling and an entitlement service. Verify payment webhooks, deduplicate/replay-protect events and make processing idempotent. Payment success updates backend entitlement records; every protected API operation checks entitlements server-side. Billing never independently grants broker access or live-trading permission.

Telegram's current official digital-goods guidance requires Telegram Stars (XTR) for digital goods and services sold inside Telegram apps, even if the seller also has a website or another provider. Classify each ODEI offer and sales journey against current Telegram rules and applicable law before implementing checkout. Provide terms, support and payment dispute/refund handling. This rule must not be generalized to every possible ODEI service without classification.

### 2.10 MAC and MAD
**MAC:** bot identity and webhook configuration; secret references (never secret values in chat); Mini App domain/environment configuration; broker and AI secret references; environment separation and Vercel sync visibility; feature flags, allowlists, rollout and emergency disable; command catalogue and notification policies; integration health and credential rotation.

**MAD:** webhook ingress, processing lag, duplicates/rejections, retries, linked-account and authentication failures, Mini App errors, research/agent queues and costs, backtest/paper health, broker connectivity, order exceptions, reconciliation backlog, risk/pause/kill-switch state, billing webhook failures, entitlement mismatches and evidence-based module status.

Admin operations require privileged backend authorization. Telegram must never reveal secrets or bypass MAC/MAD access controls.

## 3. Telegram integration and identity security

### Bot API and webhooks
Use HTTPS webhooks in production. Configure and verify Telegram's `X-Telegram-Bot-Api-Secret-Token` header. Persist accepted updates before acknowledging; deduplicate updates; enqueue long-running work; implement retries/backoff, per-chat/user throttles, dead-letter handling and metrics. Keep handlers short and idempotent.

### Mini App identity
Telegram Mini Apps provide a JavaScript interface inside Telegram. Validate the raw `initData` on the server, verify signature and freshness, then exchange it for an ODEI-controlled session. Never trust `initDataUnsafe` or client-supplied user IDs for authorization.

### Account linking
Use a short-lived, single-use challenge created by a user already authenticated to ODEI. Bind the verified numeric Telegram user ID to the ODEI identity. Do not use usernames/display names as proof. Support revocation and audit.

### Untrusted inputs
Treat messages, commands, callback data, channel/group content, uploaded files, external links and AI outputs as untrusted. Callback payloads should contain opaque references to server-side intent records, not credentials or raw trade parameters.

### Immutable approvals
Bind each approval to a durable, immutable, expiring intent containing tenant/account, instrument, side, quantity, order type/price parameters, strategy version, risk calculation/account-state version, requester and approvers. Any material parameter or account-state change invalidates the approval and requires re-evaluation.

### Secrets and resilience
Bot token, webhook secret, broker keys and AI credentials remain server-side in an approved secret provider; never put them in Vite bundles, Telegram messages, logs or source control. Use least privilege, rotation and emergency revocation. Telegram outage must not stop protective orders, risk controls or reconciliation.

## 4. Suggested Telegram navigation

### Bot commands
`/start`, `/link`, `/help`, `/dashboard`, `/portfolio`, `/allocation`, `/positions`, `/orders`, `/markets`, `/strategies`, `/agents`, `/research`, `/signals`, `/backtest`, `/performance`, `/risk`, `/broker`, `/transactions`, `/approvals`, `/pause`, `/resume`, `/cancelorders`, `/stop`, `/emergency`, `/reconcile`, `/alerts`, `/account`, `/team`, `/billing`, `/security`, `/settings`, `/health`, `/support`, `/terms`, `/paysupport`.

Commands are entry points, not a replacement for contextual inline keyboards and Mini App navigation. Do not add unrestricted shell, force-buy or force-sell commands.

### Mini App navigation
Overview; Markets; Portfolio; Positions; Orders; Strategies; AI Intelligence; Research; Backtesting; Signals; Risk Centre; Broker Accounts; Transactions; Performance; Reports; Notifications; Team & Permissions; Billing; Security; Settings; Help.

### Sensitive action semantics
- Start: check account permission, environment, broker health and risk limits.
- Pause: persistently block new entries; does not liquidate.
- Resume: require authorized step-up/confirmation and healthy preconditions.
- Stop strategy: stop the selected strategy; specify treatment of existing orders/positions.
- Cancel orders: show exact scope and report each cancellation outcome.
- Reduce-only: reject any order increasing exposure.
- Emergency stop: block new entries and invoke configured emergency workflow; do not assume it automatically liquidates.
- Flatten: distinct high-impact action requiring explicit scope, authorization and safeguards.

## 5. Architecture

User surfaces (Bot, Mini App, Vite web app, public channel) -> identity/API gateway (OIDC/session, Telegram validation, tenant/role authorization, rate limits) -> domain services (intelligence, quant research, execution, risk, financial records, commercial entitlements) -> durable infrastructure (database, queues, audit, secrets, reconciliation, observability) -> external providers (brokers/exchanges, market data, AI, payments, Vercel).

MAC governs configuration and secrets references; MAD reports service/module evidence and health. Telegram never directly accesses broker credentials or financial databases.

## 6. Delivery sequence

A. Threat model, data-flow map, command/button map, role matrix, API contracts and acceptance tests.  
B. Secure read-only bot: webhook, durable ingress/dedup, account linking, help, health and read-only portfolio/status.  
C. Mini App: validated launch identity, session exchange, Vite integration and tenant isolation.  
D. AI research and strategy workflows: sourced reports, agent roles, strategy catalogue and experiment APIs.  
E. Backtesting: frozen datasets, walk-forward, cost model, baselines and reproducibility.  
F. Paper execution: persistent strategy controls, immutable intents, approvals, lifecycle and reconciliation.  
G. Live pilot: only after legal/provider/security/risk/operational gates and end-to-end testing.  
H. Institutional, billing, MAC/MAD administration, monitoring and incident runbooks.

## 7. Acceptance criteria

- Webhook authentication, replay/deduplication, rate limits and retry recovery tested.
- Telegram identity alone cannot grant tenant, account or broker access.
- Cross-tenant and role/function authorization tests pass.
- No secrets in client bundles, Telegram payloads, logs or source control.
- Mini App initData signature and freshness validated server-side.
- Approval confirms exact immutable intent; expired/changed intents cannot execute.
- Risk recomputed from trusted server-owned account state immediately before execution.
- Pause/kill-switch survives restart and is enforced by execution workers outside Telegram.
- Telegram outage does not interrupt worker-side risk, protective orders or reconciliation.
- Paper/live isolation tested.
- Partial fills, rejects, timeouts, duplicate updates, retries, crashes and recovery tested.
- Backtests are reproducible, cost-aware and protected against leakage/overfitting.
- Ledger postings balance and reconcile; exceptions are visible and actionable.
- Payment webhooks are authenticated, replay-safe and idempotent; entitlements are backend-enforced.
- Admin actions are privileged, audited and never expose secret values.
- Module status uses evidence-based states: Not started, In progress, Partially operational, Operational, Verified. Verification requires relevant tests and production evidence.

## 8. Regulatory and operational research notes

- Uganda: review the exact business model with qualified local counsel and relevant regulators. CMA materials distinguish licensed brokers/dealers, investment advisers and other approved capital-markets actors. Do not assume that being a software platform removes licensing considerations if the actual service performs regulated activities.
- Uganda data protection: assess PDPO registration and obligations, controller/processor roles, purposes, data minimization, retention, user rights and international transfers.
- EU benchmark: MiFID II Article 17 describes resilience, thresholds/limits, erroneous-order prevention, business continuity, testing and monitoring for covered investment firms. It is a useful engineering benchmark, not a universal statement of ODEI's legal obligations.
- Telegram digital goods: Stars/XTR applies to digital goods and services sold inside Telegram apps; classify the specific product and sales path before checkout implementation.

## 9. Research sources

### Telegram primary documentation
- Bot API and webhook secret token: https://core.telegram.org/bots/api
- Mini Apps and initData trust warning: https://core.telegram.org/bots/webapps
- Bot FAQ/webhooks: https://core.telegram.org/bots/faq
- Digital goods and services payments / Stars: https://core.telegram.org/bots/payments-stars
- Bot features and monetization: https://core.telegram.org/bots/features
- Bot platform developer terms: https://telegram.org/tos/bots

### AI and quantitative evaluation
- Toward Reliable Evaluation of LLM-Based Financial Multi-Agent Systems (2026): https://arxiv.org/abs/2603.27539
- Toward Expert Investment Teams: A Multi-Agent System with Fine-Grained Trading Tasks (2026): https://arxiv.org/abs/2602.23330
- When Agents Trade: Live Multi-Market Trading Benchmark for LLM Agents: https://arxiv.org/abs/2510.11695
- From Algorithms to Agents: A Survey of LLM-Based Trading Systems: https://papers.ssrn.com/sol3/papers.cfm?abstract_id=7610285
- The Probability of Backtest Overfitting: https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253

### Security and regulation
- OWASP API Security Top 10: https://owasp.org/API-Security/
- ESMA MiFID II Article 17: https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading
- Uganda CMA licensed firms: https://cmauganda.co.ug/cma-licensed-firms/
- Uganda CMA FAQs: https://cmauganda.co.ug/frequently-asked-questions/
- Uganda PDPO registration guidance: https://pdpo.go.ug/media//2022/01/20102021105143-Registration_Classification_and_Guidance_Notes.pdf

## 10. Current implementation status and scope boundary

This document is research and an architecture/acceptance specification. It does not claim that a Telegram bot, Mini App, broker integration, payment integration or live trading workflow has been deployed.

The implementation tracker is Issue #327. The earlier Telegram research blueprint is PR #326. Each capability must be reported separately as not started, in progress, partially operational, operational or verified, with evidence. Never infer production readiness from documentation or a passing unit test alone.
