# VT Markets Production Execution Programme

**Status:** Proposed implementation specification  
**Scope:** Production-capable broker connectivity, including a real-money live execution path.  
**Safety state:** Live order transmission remains disabled by default until the release gates in this document are evidenced and explicitly authorised.

## 1. Decision

ODEI Quant will implement VT Markets as a broker integration with three distinct execution modes:

- `read-only`: account and market observation; no order mutations.
- `demo`: orders routed only to a verified broker demo environment.
- `live`: orders routed to a funded broker account through a production adapter, but only when all server-side release, legal, credential, risk and account gates pass.

Live mode is a first-class product capability, not a demo-only placeholder. Implementing and testing the live code path does not itself authorise sending real-money orders. No development, CI, demo, or paper workflow may contact a funded account or place live orders.

## 2. Current repository baseline

The repository currently contains:

- `server/modules/broker-gateway.mjs`: provider-neutral adapter contract and a live-mode resolver requiring an unexpired `live:execute` approval, server-side enablement, validated adapter and scoped credential.
- `server/modules/execution-workflow.mjs`: simulation-only workflow; it intentionally never calls provider order methods.
- `server/modules/order-state-machine.mjs`: synthetic simulation orders only.
- `server/modules/risk-engine.mjs`: deterministic risk checks, with an in-memory emergency latch.
- MongoDB execution-idempotency and runtime foundations, but not yet wired into all production order workflows.
- No verified VT Markets production adapter, provider credentials, confirmed programmatic API entitlement, funded account, or end-to-end broker reconciliation.

These foundations are not evidence of a production-ready or enabled live execution system.

## 3. Broker and legal onboarding gate

Before any funded-account connection is enabled, record and independently verify:

1. Exact VT Markets contracting entity for the account and the client's residence.
2. Regulator, licence number, current register entry, authorised activities and applicable client classification.
3. Written confirmation that the intended resident and account type are accepted.
4. Executable client agreement, risk disclosure, order execution policy, client-money terms, negative-balance provisions and complaints/compensation terms.
5. Written confirmation of MT5/MT4 connectivity method and permitted automated/programmatic trading.
6. API/FIX availability, if claimed, including entitlement, technical documentation, rate limits, order semantics and support SLA.
7. Supported symbols, contract specifications, trading hours, volume increments, minimum/maximum size, margin, leverage, stop distance, commissions, swaps and financing.
8. Market-data source, redistribution/use rights, historical depth and timestamp semantics.
9. Deposit and withdrawal routes for the client's jurisdiction, including settlement and name-matching restrictions.

Store evidence, source URLs, document hashes, verification date, verifier identity and expiry/review date in the broker registry. Do not infer a licence or permission from the group brand or from another affiliate entity.

## 4. Adapter boundary and capabilities

Implement a versioned provider adapter with explicit capability discovery. The adapter must not be considered valid merely because it implements a small set of methods.

Required capability groups:

- Connection: connect, disconnect, health, server identity, account identity and environment identity.
- Account: balance, equity, margin, free margin, leverage and account currency.
- Instruments: symbol metadata, precision, contract size, min/max/step volume, trading sessions, order constraints and trading status.
- Market data: bid/ask, timestamp, source, freshness, sequence/quality indicators and subscription lifecycle.
- Orders: submit, modify, cancel, query by broker/client ID, and enumerate open orders.
- Executions: immutable fill events, partial fills, commissions, swaps, rejection codes and broker timestamps.
- Reconciliation: positions, pending orders, balances, fills and transaction history.
- Recovery: reconnect, replay/cursor handling, duplicate event handling and gap detection.

Every adapter response must be schema-validated, bounded, timestamped and tagged with broker/account/environment identity. Unknown or unsupported order types must fail closed. No generic REST/FIX capability is to be claimed until VT Markets confirms and documents it.

## 5. Live order lifecycle

The production lifecycle is:

1. Authenticated principal selects an explicitly linked broker account.
2. Server verifies tenant/workspace ownership and account permissions.
3. Strategy emits an intent; it cannot submit directly.
4. Order normalization checks symbol, side, quantity precision, order type, price, trading session and broker limits.
5. A fresh server-side account/portfolio snapshot and market quote are obtained.
6. OQ-18 risk service evaluates the proposed exposure and all account-wide limits.
7. Durable idempotency reservation and cash/margin/exposure reservation occur atomically.
8. Live approval and account-level execution policy are checked.
9. Outbox worker submits to the broker using a stable client order reference where supported.
10. Acknowledgement, rejection, partial fill and fill events are ingested idempotently.
11. Each fill is re-authorised against fresh risk and account state before it is applied to internal accounting; if broker execution has already occurred, the system records it and initiates the configured protective remediation rather than discarding the event.
12. Internal order, positions, cash, fees, equity and broker statements are reconciled.
13. Audit events and user notifications are persisted.

A network timeout after submission is an ambiguous outcome, not permission to retry blindly. Query by client reference and reconcile before any retry.

## 6. Durable state and MongoDB

Use MongoDB as the native operational datastore. Implement tenant/workspace/account-scoped collections and unique indexes for:

- broker_connections (secret references only; never raw credentials),
- broker_accounts,
- broker_instruments and capability snapshots,
- execution_intents,
- order_idempotency,
- orders,
- broker_order_events / fill_events,
- account_reservations,
- portfolio_snapshots,
- reconciliation_runs and discrepancies,
- risk_decisions and kill_switch_state,
- execution_outbox / inbox,
- immutable audit events.

Use transactions where supported for reservation and internal state transitions. Where broker-side operations cannot participate in a database transaction, use a durable outbox/inbox, idempotent client references, explicit pending/unknown states and reconciliation. Never claim distributed atomicity across MongoDB and a broker.

## 7. Risk, controls and kill switch

Live mode must require independent server-side controls, not strategy or browser assertions:

- Account explicitly enabled for live execution.
- Tenant/workspace membership and account ownership verified.
- Separate, unexpired, scoped live approval with independent approver(s).
- Live adapter validated against the exact broker server, account and environment.
- Secret reference resolves to a least-privilege credential with required scope.
- Fresh quote and account state within configured age bounds.
- Spread, slippage, volatility, margin, concentration, leverage, position and order-rate limits.
- OQ-18 policy approval before submission and policy checks for every pending/partial fill and material order modification.
- Durable account-wide kill switch and emergency stop state.
- Daily loss and drawdown thresholds; default policy may be stricter than the current 3% daily loss / 15% drawdown / three-position caps, never looser without governed review.
- Reject-on-unknown semantics for missing data, unavailable risk service, clock drift, stale prices, unknown broker state and reconciliation gaps.

AI/model output must never override these controls. A kill switch must block new orders immediately, stop queued submissions, and invoke the configured cancel/flatten policy only where separately authorised and safe. The system must not assume that a cancel request guarantees cancellation.

## 8. MAC, secrets and operations

MAC is the control plane for broker connection metadata, environment selection, secret references, credential rotation state, live enablement and synchronisation visibility. Raw credentials must be stored in a suitable secret manager/KMS-backed store, not browser storage, logs, repository files or ordinary database fields.

Production operations require:

- least-privilege service identities and network restrictions,
- secret rotation and revocation procedures,
- encrypted transport and storage,
- tamper-evident audit logs,
- monitoring for rejected/unknown orders, stale data, margin calls, slippage, broker disconnects and reconciliation differences,
- on-call escalation and incident runbooks,
- backups, recovery tests and disaster-recovery objectives,
- per-account and per-tenant isolation.

Vercel deployment configuration must not expose broker secrets to the Vite client bundle. Any server-side execution worker must run in a supported persistent runtime with reliable scheduling and network connectivity; do not assume a short-lived serverless function is suitable for a streaming MT terminal connection.

## 9. Test and qualification strategy

Testing layers:

1. Pure contract and schema tests.
2. Deterministic fake-broker tests for all order and event states.
3. Property/fuzz tests for precision, quantities, timestamps, replay and malformed broker messages.
4. Fault injection: timeouts, disconnects, delayed acknowledgements, duplicate/out-of-order fills, partial fills, rejected cancels, broker restarts and database failover.
5. Concurrency tests: duplicate submissions, simultaneous reservations and multi-strategy account-wide exposure.
6. Broker demo account integration, if VT Markets provides access and permissions.
7. Sustained demo/paper qualification with all nine ODEI Quant strategies, realistic fees/swaps/spreads/slippage and per-fill risk.
8. Production shadow/read-only verification and reconciliation before any live activation.
9. Security review, penetration testing, recovery drills and independent sign-off.

CI must use fake/sandbox adapters only. No production credentials or funded accounts may be available to CI.

## 10. Release states and live activation

Track these states separately in MAD:

- `implemented`: code exists.
- `verified`: acceptance tests and evidence pass.
- `production_ready`: operational, legal, security, data, persistence and recovery gates pass.
- `live_enabled`: explicit audited release approval enables the live route.
- `live_connected`: authenticated connection to the intended funded account is confirmed.
- `live_trading_active`: a human-authorised live session is active and monitored.

Live mode defaults to disabled. Activation requires all evidence, two-person approval where configured, MFA, a specific account and environment binding, a time-bounded approval, a successful kill-switch test and an explicit human confirmation. No setting, AI agent, deployment, merge, demo test or generic standing engineering authority may silently enable funded-account order transmission.

## 11. Acceptance criteria

- Provider-specific adapter and exact capability manifest are implemented and contract-tested.
- Broker legal/entity evidence is attached and current for the intended jurisdiction.
- Demo and fake-broker tests cover all order lifecycle and recovery states.
- Durable MongoDB order, event, idempotency, reservation, audit and reconciliation paths are integrated.
- Account-wide risk and kill-switch state are durable and independently enforced.
- Every outbound live order is attributable to a verified principal, account, intent, risk decision, approval and idempotency key.
- Every broker event is replay-safe and reconciled.
- No secrets appear in logs, browser bundles, test artifacts or repository.
- Production deployment and monitoring are validated.
- MAD shows evidence-backed states without conflating implementation with activation.
- Live order transmission remains disabled until explicit activation criteria are met.

## 12. Explicit non-goals

- No guarantee of profit or execution price.
- No bypass of local law, broker eligibility or client classification.
- No assumed direct REST/FIX API.
- No real-money trades during implementation, CI, demo qualification or unattended testing.
- No AI authority to approve itself, relax risk limits or activate live trading.


## 11. Provider-channel verification — 31 December 2026

Official provider material reviewed for this programme:

- [VT Connect](https://connect.vtmarkets.com/) describes its API offering as institutional connectivity, including FIX API, direct market access and institutional liquidity. Its stated audience includes hedge funds, family offices, asset managers, brokers and proprietary trading firms. This is not evidence that a standard retail account has direct FIX/REST/WebSocket entitlement.
- [VT Markets Help Centre — automated trading practices](https://get.vtmarkets.help/hc/en-us/articles/46566789059993-Which-trading-practices-are-allowed-under-VT-Markets-trading-conditions) says automated trading and Expert Advisors are generally permitted subject to the applicable client agreement, account type, platform and trading conditions. Permission to run an EA does not establish a general-purpose retail API or an ODEI-managed execution entitlement.
- [VT Markets Help Centre — trading services](https://get.vtmarkets.help/hc/en-us/articles/37317990164121-Does-VT-Markets-provide-any-trading-services-for-clients) states that VT Markets does not trade on behalf of clients; clients may connect their account to a signal provider, EA or managed-account service provider of their choice.

**Implementation consequence:** keep MT4/MT5 EA connectivity and institutional VT Connect FIX as separate adapter tracks. Do not invent a REST endpoint, FIX session, demo credential or API permission. The exact contracting entity, account type, client jurisdiction, API/FIX entitlement, sandbox environment, protocol documentation, order semantics and support SLA must be confirmed in writing by the provider before a production adapter can be certified.

The repository's broker certification harness remains sandbox-only. No VT Markets account is connected, no provider credentials are configured, and no live order-submission path is available or authorised.


### Retail platform automation track

The provider's help centre separately confirms that VT Markets supports third-party Expert Advisors on MT4/MT5 desktop platforms, not the MetaTrader mobile apps or web terminals. It advises demo testing before live use and makes the account holder responsible for orders executed through the EA. It also says automated trading is generally permitted subject to the account's client agreement, platform restrictions and order-frequency limits.

- [VT Markets — install and enable an EA](https://get.vtmarkets.help/hc/en-us/articles/58559394768665-How-do-I-install-and-enable-an-Expert-Advisor-EA)
- [VT Markets — automated trading practices](https://get.vtmarkets.help/hc/en-us/articles/46566789059993-Which-trading-practices-are-allowed-under-VT-Markets-trading-conditions)
- [VT Markets — does not trade on behalf of clients](https://get.vtmarkets.help/hc/en-us/articles/37317990164121-Does-VT-Markets-provide-any-trading-services-for-clients)

This supports a separate MT4/MT5 Expert Advisor bridge track for an appropriately entitled account. It does not establish that ODEI has a working terminal bridge, account credentials, an approved WebRequest allowlist, a demo certification or live-order permission. Any EA bridge must use account allowlisting, signed short-lived intents, idempotency keys, strict order-rate limits, attached stops, heartbeat/kill-switch handling, fill/position reconciliation and a demo-only certification stage before any separate live approval.
