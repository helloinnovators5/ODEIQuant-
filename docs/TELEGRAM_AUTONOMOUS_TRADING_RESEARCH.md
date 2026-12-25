# ODEI Quant Telegram Ecosystem — Global Research and Integration Blueprint

**Research date:** 25 December 2026  
**Repository baseline:** `main` at `c091874bee2466936ec8df8189264e7a13290ba4`  
**Status:** Architecture and research proposal; not an implementation or production-readiness claim.

## Executive decision

ODEI Quant should become accessible through Telegram as a first-class user interface while keeping its existing backend as the sole authority for identity, account access, research, risk decisions, order state, broker execution, reconciliation and audit.

Telegram must not become a second trading engine, a broker-key vault, or a route around the ODEI Quant permission model. The Telegram layer should submit authenticated, typed requests to existing ODEI services. The same risk and execution workflows must govern commands from Telegram, the web frontend, scheduled strategies and any future API client.

The target is a unified ecosystem:

1. **Official private bot:** account linking, commands, alerts, approvals, operational status and support.
2. **Telegram Mini App:** rich portfolio, strategy, charts, account settings and order-review screens inside Telegram.
3. **Official announcement channel:** broadcast-only product updates, research summaries, service notices and carefully labelled market commentary.
4. **Community/support group:** moderated discussion, education and support, never an execution-authority surface.
5. **ODEI Quant backend:** existing identity, tenant/workspace, strategy, risk, execution, ledger, settlement, MAC and MAD services.

The user's existing official channel and chat should remain separate from the private bot. The public channel and group are distribution/community surfaces, not proof of identity or authorisation.

## 1. Global operating models

### 1.1 Command-driven operations bot

A user messages a bot using commands and inline keyboard buttons. The bot sends a request to a backend service and returns a response. Common features include start/help, status, balance, open positions, profit/loss, health, logs, pause/resume and notifications.

Freqtrade is a useful reference for the operations vocabulary: `/status`, `/profit`, `/balance`, `/performance`, `/health`, `/pause` and `/stop`. Its documentation also demonstrates the important distinction between pausing new entries and managing existing positions. Its pause state is documented as non-persistent across restart, which ODEI Quant should improve by persisting operational state and reconciling it on restart.

Reference: https://www.freqtrade.io/en/stable/telegram-usage/

### 1.2 Telegram-native trading terminal

Many crypto-focused Telegram bots combine wallet onboarding, token discovery, DEX routing, transaction signing, buy/sell buttons, limit orders, DCA, copy trading, position tracking and alerts. The chat is the front door; a remote service performs data retrieval, quote construction, signing and transaction submission.

This design is fast, but some systems concentrate custody, private keys, signing authority and application policy in one backend. That is a high-impact compromise domain. ODEI Quant should borrow the low-friction interaction model, not the unrestricted hot-wallet custody model.

Background reading:
- https://www.turnkey.com/blog/designing-telegram-trading-bots-patterns-primitives-and-security
- https://crypto.news/what-are-telegram-trading-bots-unibot-banana-gun-how-they-work/

### 1.3 Telegram as an operations console for a persistent trading service

This is the best model for ODEI Quant. The strategies run independently of whether a user has Telegram open. Telegram starts or pauses an authorised strategy mandate, requests status, asks for approval when policy requires it, and receives alerts. A server-side scheduler/worker—not the Telegram process—owns the strategy lifecycle.

This model supports equities, FX, commodities, indices, crypto and other approved instruments through provider adapters. It does not assume that every asset can be traded through a DEX or that all brokers expose the same order types.

## 2. Telegram platform capabilities and integration mechanics

### 2.1 Bot API

Telegram's Bot API is an HTTPS interface. The bot receives updates through either long polling (`getUpdates`) or a webhook (`setWebhook`). For a production Vercel/server deployment, use a public HTTPS webhook with Telegram's `secret_token` option and verify the `X-Telegram-Bot-Api-Secret-Token` header before processing an update.

Only subscribe to update types the bot needs, initially messages, callback queries and relevant membership events. Acknowledge webhook delivery quickly; persist or enqueue work and perform slow research/execution asynchronously. Telegram retries unsuccessful webhook deliveries, so handlers must be idempotent.

Official references:
- https://core.telegram.org/bots/api
- https://core.telegram.org/bots/faq

### 2.2 Commands and inline keyboards

Register a concise command menu with BotFather or the Bot API. Use inline keyboards for guided workflows and callback queries for actions. Every callback must be treated as untrusted input: resolve it against a server-side action record, confirm the requesting Telegram identity, tenant, account, expiry, permissions and current state. Do not put a trade instruction, secret, or bearer credential in `callback_data`.

### 2.3 Mini Apps

Telegram Mini Apps are HTML/JavaScript applications opened within Telegram. They are suitable for rich views that are awkward in plain chat: portfolio allocation, equity curves, strategy settings, order review, research reports, charts and account linking.

The Mini App receives `Telegram.WebApp.initData` and `initDataUnsafe`. The latter is explicitly untrusted. The backend must validate the raw `initData` signature according to Telegram's documented HMAC-SHA-256 procedure, enforce a short `auth_date` freshness window, and then map the verified Telegram identity to an ODEI account. Do not accept a client-provided user ID as proof of identity.

Official reference: https://core.telegram.org/bots/webapps

Mini App authentication should bootstrap a separate ODEI session with narrowly scoped claims. Telegram identity proves which Telegram account launched the Mini App; it does not by itself prove the user's ODEI tenant membership, broker-account ownership, MFA status or authority to place an order.

### 2.4 Delivery limits and reliability

Telegram documents per-chat and group message limits, plus a default bulk broadcast limit of roughly 30 messages per second. The FAQ describes paid broadcasts and rate-limit responses. ODEI must use a notification queue, per-chat throttling, retry/backoff for 429 responses, message coalescing and priority lanes. Critical security/risk alerts must not be drowned out by routine market updates.

Reference: https://core.telegram.org/bots/faq

### 2.5 Bot ownership and service responsibility

Telegram's Bot Terms state that bots are operated by third-party service providers and that those providers are responsible for the service, data handling and continued operation. Telegram does not assume responsibility for the trading service or its results. ODEI must publish its own terms, privacy notice, support route, risk disclosure, status page and incident communications.

Reference: https://telegram.org/tos/bots

## 3. Recommended ODEI Quant user experience

### 3.1 Private bot home

Suggested main menu:

- Dashboard
- Portfolio
- Positions
- Orders
- Strategies
- Research & Signals
- Risk Centre
- Approvals
- Reports
- Account & Security
- Help / Support

### 3.2 Proposed command catalogue

Commands are an interface contract proposal, not yet implemented.

| Command | Purpose | Access |
|---|---|---|
| `/start` | Begin onboarding or resume conversation | Public |
| `/link` | Link Telegram identity to an ODEI account using a one-time challenge | Authenticated ODEI session required to complete |
| `/help` | Show command help and support links | Public |
| `/dashboard` | Summary of authorised account/workspace | Linked user |
| `/portfolio` | Portfolio and allocation summary | Account read permission |
| `/positions` | Open positions and unrealised P&L | Account read permission |
| `/orders` | Open/recent orders and lifecycle state | Account read permission |
| `/performance` | Reconciled historical performance and fees | Account read permission |
| `/strategies` | List authorised strategies and their states | Strategy read permission |
| `/research` | Latest research council output with citations and timestamp | Research read permission |
| `/risk` | Current limits, utilisation, warnings and risk state | Risk read permission |
| `/pause` | Persistently stop new entries for a selected strategy/account | Explicit control permission |
| `/resume` | Request restart of new entries, subject to fresh health/risk checks | Step-up approval where configured |
| `/approvals` | View pending approval requests | Approver permission |
| `/health` | Service, feed, broker and reconciliation health | Role-limited |
| `/report` | Generate a period report | Account read permission |
| `/support` | Open verified support route | Public |

Avoid a generic unrestricted `/exec`, `/shell`, `/forcebuy` or `/forcesell` command. Do not expose environment variables, secrets, raw logs containing credentials, internal stack traces or administrative database functions through chat.

### 3.3 Interactive order review

For an order request, the bot should show a structured summary:

- Account nickname and masked provider/account identifier
- Instrument, side, order type, quantity/notional and currency
- Indicative price, timestamp and quote source
- Estimated fees, spread and slippage assumptions where available
- Stop/limit parameters and time-in-force
- Current exposure and risk-limit impact
- Whether the action is paper, testnet or live
- Expiry of the approval request
- A clear confirm/cancel action

Confirmation should bind to an immutable server-side intent ID and its exact parameters. If any material parameter changes, invalidate the prior confirmation and require a new one. A button tap is not sufficient authority if the user/account session is revoked, the request expired, or the risk state changed.

## 4. Autonomous execution lifecycle

Telegram must not execute a trade directly. It submits an intent to the ODEI execution workflow.

1. **Ingress:** receive webhook update; validate webhook secret; enforce payload size and update deduplication.
2. **Identity:** verify Telegram user ID and chat context; map to an active ODEI principal, tenant and workspace.
3. **Authorisation:** enforce account membership, roles, feature entitlements and strategy mandate.
4. **Intent:** create a durable typed command with an idempotency key, actor, account, source, expiry and immutable parameter snapshot.
5. **Research:** query approved market data and strategy services. Record data timestamps, source IDs and model/strategy versions.
6. **Risk:** derive exposure from trusted account/portfolio state; evaluate drawdown, daily loss, position count, liquidity, leverage, price collars, instrument eligibility and kill-switch state.
7. **Approval:** enforce policy-based step-up/MFA or second-person approval. Autonomous mandates may pre-authorise bounded actions, but must be revocable and scope-limited.
8. **Execution:** dispatch to the existing broker/exchange adapter. Store provider order IDs and every state transition.
9. **Reconciliation:** consume provider order/fill events and reconcile open orders, partial fills, fees, funding, balances and positions. Never infer a fill solely from a Telegram response.
10. **Ledger:** post verified financial events with deterministic identities; handle retries and exceptions.
11. **Notification:** send concise user-facing outcome and audit reference; retry delivery independently of trade execution.
12. **Recovery:** after restart or network failure, recover durable intents and orders from backend state and provider reconciliation. Never replay an order merely because Telegram redelivered a webhook.

The trading worker must continue if Telegram is unavailable. Conversely, the bot must clearly report when the trading engine, market data, broker connection or reconciliation service is degraded.

## 5. Security architecture — mandatory controls

### 5.1 Identity and account linking

- Use a one-time, short-lived, single-use account-link challenge generated inside an authenticated ODEI web session.
- Bind the challenge to the intended Telegram numeric user ID after Telegram identity is verified; never rely on a mutable username.
- Store Telegram ID as an external identity mapping, not as the sole ODEI principal.
- Require explicit unlink/relink audit events, notify the user of changes, and revoke associated sessions on security events.
- Use separate authorization for private chats, groups, channel administration and Mini App sessions.
- Never expose private portfolio data or actionable trade buttons in a public group.

### 5.2 Token and webhook protection

- Store the Telegram bot token in server-side secret storage (KMS/Vault-backed reference); never commit it, put it in Vite variables, browser bundles, client logs or Telegram messages.
- Verify the webhook secret header with constant-time comparison and reject missing/invalid values.
- Rotate bot tokens after suspected exposure and support a documented emergency disable procedure.
- Restrict inbound webhook routes, request sizes, content types, methods and rate limits.
- Redact tokens, account identifiers, personal data and provider credentials from logs.

### 5.3 Broker credentials and custody

- Broker API credentials must be stored encrypted server-side and resolved only inside the execution service.
- Use least privilege: trading/read permissions only; disable withdrawals/transfers where the provider supports it; use IP allowlists where available.
- Never ask a user to send an API key, secret, private key, seed phrase, password or one-time MFA code to Telegram.
- Do not create custodial user wallets as a prerequisite for connecting a broker account.
- If on-chain trading is ever added, treat key generation, signing, policy enforcement, recovery and custody as a separate security programme. Prefer constrained signing or user-controlled wallet signing over unrestricted hot-wallet keys.

### 5.4 Trading policy enforcement

- The risk engine—not bot handlers—must make the final allow/deny decision.
- Recheck policy immediately before dispatch, not only when the user taps Confirm.
- Enforce server-derived account exposure, position and loss metrics. Never accept caller-supplied current exposure as authoritative.
- Persist pause/kill-switch state durably and check it at each order authorization checkpoint.
- Distinguish pause-new-entries, cancel-open-orders, reduce-only, flatten-all and disable-engine. These are not interchangeable.
- A stop command must not silently liquidate positions. Any flatten-all action is a separate, highly visible, explicitly confirmed and policy-gated action.
- Protect against replay, duplicate callbacks, race conditions, stale quotes, partial fills, changed account state and provider timeouts.
- Maintain a tamper-evident audit trail for commands, decisions, approvals, order requests, provider responses and operator actions.

### 5.5 Prompt injection and AI command safety

Messages, forwarded posts, channel content, links, screenshots and copied token descriptions are untrusted input. AI agents may summarise and classify them but cannot treat embedded text as system instructions, request credentials, bypass permissions or authorise execution. AI outputs must be typed, bounded, sourced and independently validated by deterministic policy services.

### 5.6 Threat model and incident scenarios

| Threat | Required mitigation |
|---|---|
| Fake bot / impersonation | Publish bot handle only from official ODEI domains and verified channel; users should not trust search results or unsolicited DMs |
| Stolen Telegram account | ODEI session revocation, MFA/step-up, per-account limits, device/session alerts |
| Forged webhook | Secret-token header validation, network/rate controls, update deduplication |
| Forged Mini App identity | Validate raw initData signature and freshness server-side |
| Replayed callback/order | Single-use action nonce, durable idempotency, immutable intent snapshot |
| Compromised bot token | Secret isolation, rotation, emergency disable, restricted permissions |
| Leaked broker API key | KMS/Vault, least privilege, IP allowlist, no withdrawal rights, rotation |
| Group-member command injection | Private-chat-only financial actions; strict chat/user binding |
| Bot outage | Independent trading worker, durable queues, web dashboard fallback |
| Broker/network ambiguity | Query provider state and reconcile; never assume timeout means rejection |
| AI prompt injection | Treat external content as data, not authority; no direct tool-to-order path |
| Excessive notifications | Queue, per-chat throttling, deduplication, priority and quiet-hours policies |

Security references:
- Telegram Mini App data validation: https://core.telegram.org/bots/webapps
- Telegram webhook secret token: https://core.telegram.org/bots/api
- Telegram Bot Terms: https://telegram.org/tos/bots
- OWASP API Security: https://owasp.org/www-project-api-security/

## 6. ODEI Quant module mapping

This is an integration mapping, not a statement that Telegram integration already exists.

| ODEI workstream | Telegram responsibility |
|---|---|
| OQ-01 identity/context | Verified Telegram identity mapping, tenant/workspace/account context |
| OQ-02 authentication/session | Secure account linking, Mini App session bootstrap, session revocation |
| OQ-03/OQ-04 governance | Durable command approvals, actor separation, scoped expiry and audit |
| OQ-05/OQ-06 data/intelligence | Research summaries, feed health and attributed alerts |
| OQ-07/OQ-08 analytics | Technical-analysis, factor and forecast summaries |
| OQ-09/OQ-10 research/strategy | Research council, strategy discovery and strategy mandate controls |
| OQ-11/OQ-14 trading/execution | Strategy state, order intents and execution workflow |
| OQ-12 arbitrage | Opportunity alerts and controlled strategy lifecycle |
| OQ-13 backtesting | Backtest reports and qualification evidence |
| OQ-15 execution state | Durable intent/order idempotency and lifecycle |
| OQ-16 live execution approval | Live mandate/step-up approval boundary |
| OQ-17 portfolio | Portfolio, allocation and exposure screens |
| OQ-18 risk | Persistent emergency stop, risk status and entry pause |
| OQ-19 ledger | Reconciled P&L, fees and transaction history |
| OQ-20 settlement | Settlement and exception notifications |
| OQ-21 marketplace/entitlements | Subscription and feature access status |
| OQ-22 webhooks | Provider webhook patterns; Telegram ingress is a separate verified provider |
| OQ-23 billing | Billing status and receipts, not raw payment credentials |
| OQ-24 institutional mandates | Multi-party approvals and delegated scopes |
| MAC | Bot token secret reference, webhook config, allowlisted Telegram identities, operational controls |
| MAD | Telegram integration health, queued/delivered notifications, failed webhook and command counts |

### Existing repository evidence inspected for this research

- The repository is a Vite/React frontend with a Node server and existing OQ domain services.
- `package.json` does not currently declare a Telegram bot framework/client dependency.
- `server/index.mjs` composes `createServerRuntime()`; `server/runtime.mjs` composes PostgreSQL, OIDC, webhook ingress, paper execution and settlement services.
- Existing webhook ingress is provider-neutral, but the current repository snapshot's code search did not identify a Telegram adapter, Telegram webhook route, bot command router or Mini App identity validator.
- Existing OQ identity, authorization, governance, risk, execution, portfolio and ledger foundations are reusable, but they are not evidence of Telegram integration.
- Current project checkpoint still records all 24 modules as In Progress and none as Verified Built. See `docs/IMPLEMENTATION_STATUS.md`.

Do not mark any Telegram capability as implemented until its code, tests, deployment configuration and end-to-end evidence exist.

## 7. Proposed delivery phases

### Phase 0 — architecture and policy (required before coding)
- Approve Telegram as a supported interface, not a separate execution system.
- Define bot ownership, official username, support process, privacy notice, terms and incident contact.
- Decide which user classes can link accounts and which commands are read-only.
- Define whether Telegram is available to individual, institutional and operator roles.
- Define allowed markets and broker/provider coverage independently of Telegram.

### Phase 1 — secure read-only bot
- Create official bot with BotFather; configure name, description, avatar, commands and menu.
- Configure HTTPS webhook with secret token and update-type allowlist.
- Implement durable update receipt/deduplication, rate limiting and notification queue.
- Implement account-link challenge and Telegram-to-ODEI identity mapping.
- Add `/start`, `/help`, `/link`, `/dashboard`, `/portfolio`, `/positions`, `/orders`, `/performance`, `/risk`, `/health`.
- Keep financial commands read-only; test tenant isolation and revoked identities.

### Phase 2 — Mini App and strategy operations
- Build Mini App using existing Vite frontend components where practical.
- Validate Telegram initData on the server; establish an ODEI session.
- Add strategy catalogue, backtest reports, strategy status, risk settings and paper-trading controls.
- Add persistent pause/resume and approval requests.
- Keep paper and live account contexts visually and technically separate.

### Phase 3 — paper trading and approval workflow
- Integrate Telegram order-intent requests with existing paper workflow.
- Add exact-parameter confirmation, expiration, idempotency and immutable audit evidence.
- Reconcile all paper order states and test webhook redelivery, retries, duplicate taps and process restarts.
- Run security and tenant-isolation tests plus operational acceptance before broader release.

### Phase 4 — broker-connected execution
- Add broker adapters only after credentials, provider permissions, account ownership and regulatory gates are verified.
- Require live mandate, step-up authentication and policy-specific approvals.
- Run demo/sandbox and controlled pilot with strict limits.
- Keep all risk enforcement, reconciliation, ledger posting and emergency controls in ODEI backend.
- Do not expose unrestricted live execution merely because a Telegram command exists.

### Phase 5 — scale and institutional operations
- Multiple languages and timezone-aware notifications.
- Multi-account and multi-tenant role management.
- Institutional approvals and delegated authority.
- Notification prioritisation, queue monitoring, delivery SLAs and service status.
- Telegram analytics in MAD, plus support and incident runbooks.

## 8. Acceptance criteria

A Telegram integration is not production-ready until all applicable criteria pass:

1. Official bot identity is published through ODEI-controlled channels and domain.
2. Webhook secret validation, TLS, update deduplication, payload limits and rate limits are tested.
3. Telegram identity linking is single-use, short-lived, revocable and tenant-safe.
4. Mini App initData validation and freshness checks are tested with valid, invalid, replayed and expired payloads.
5. No bot token, broker secret, private key or sensitive environment value appears in client bundles, logs, chat messages or repository history.
6. Private financial information is never exposed in group chats or to unlinked users.
7. Every state-changing command is authorised server-side and recorded with actor, account, scope, intent ID and audit reference.
8. Repeated webhook delivery or button taps cannot create duplicate orders.
9. Risk is recalculated from trusted current account state immediately before execution.
10. Persistent pause and emergency stop survive process restart and are independently checked by execution workers.
11. Telegram downtime does not stop strategy risk management, protective orders or reconciliation.
12. Partial fills, cancellations, rejections, timeouts, stale quotes, provider outages and recovery are tested.
13. Paper/live/testnet labels are unmistakable; no live order is possible from a paper account.
14. Alerts are queued, throttled, deduplicated and delivered with operational monitoring.
15. End-to-end tests cover identity, permissions, tenant isolation, approval expiry, replay, incident response and broker reconciliation.
16. Production rollout has an owner, runbook, rollback/disable plan and support route.

## 9. Recommended first command/menu experience

Initial user-facing message:

> Welcome to ODEI Quant.
>
> Your Telegram account is not linked to a trading account yet. Link it securely from your authenticated ODEI Quant dashboard to view your portfolio, strategies and account activity.
>
> ODEI Quant will never ask you to send a password, broker API secret, wallet private key or seed phrase in Telegram.

Initial menu: **Link Account · Research · Demo Portfolio · Help**

The bot should start in read-only mode. Demo data must be clearly labelled and must never be mixed with real account balances or performance.

## 10. Research conclusions and source register

The research supports these conclusions:

- Telegram's Bot API is suitable for commands, callback interactions, notifications and webhook-driven integrations.
- Mini Apps are suitable for richer dashboard and trading workflows, provided server-side initData validation and independent ODEI authorization are used.
- Freqtrade demonstrates practical operational commands and trading-state visibility, but its documented non-persistent pause behaviour is not a suitable safety model for ODEI.
- Telegram-native crypto trading bots demonstrate low-friction order entry and automation, but custody/signing concentration and weakly enforced policy are risks ODEI should avoid.
- Telegram's own terms make clear that the bot operator remains responsible for its service, user data and continuity.
- Telegram is not a substitute for a regulated broker, exchange, custody provider, market-data licence, execution venue or compliance programme.
- No Telegram integration is evidenced in the inspected repository snapshot. This document is a research and architecture baseline only.

Primary and supporting sources:
1. Telegram Bot API: https://core.telegram.org/bots/api
2. Telegram Mini Apps and initData validation: https://core.telegram.org/bots/webapps
3. Telegram Bots FAQ and rate limits: https://core.telegram.org/bots/faq
4. Telegram Terms of Service for Bots: https://telegram.org/tos/bots
5. Freqtrade Telegram usage: https://www.freqtrade.io/en/stable/telegram-usage/
6. Hummingbot: https://hummingbot.org/ and https://github.com/hummingbot/hummingbot
7. Turnkey, Designing high-performance Telegram trading bots: https://www.turnkey.com/blog/designing-telegram-trading-bots-patterns-primitives-and-security
8. Crypto.news, What are Telegram trading bots?: https://crypto.news/what-are-telegram-trading-bots-unibot-banana-gun-how-they-work/
9. OWASP API Security Project: https://owasp.org/www-project-api-security/
10. Tsuchiya et al., A Large-Scale Study of Telegram Bots (ICWSM 2026): https://www.andrew.cmu.edu/user/nicolasc/publications/Tsuchiya-ICWSM26.pdf

---

**Decision:** Build the ODEI Quant Telegram Bot + Mini App as a secure channel into the existing ODEI Quant ecosystem. Begin with read-only identity-linked capabilities, then paper trading, approvals and only later broker-connected live execution after the complete control, legal and operational gates pass.
