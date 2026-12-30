# ODEI Quant — Public Documentation Handbook

**Audience:** customers, prospective users, integration partners, researchers and the wider developer community.  
**Document class:** public.  
**Last reviewed:** 30 December 2026.

> This handbook describes intended product capabilities and user-facing workflows. It does not certify that every feature is currently available, enabled for every account, or approved for production use. Consult the published release notes and in-product availability indicators before relying on a capability.

## 1. Product overview

ODEI Quant is a modular quantitative research and trading platform intended to bring market-data analysis, strategy research, simulation, portfolio visibility, risk controls and governed execution workflows into one workspace.

The platform is designed around:
- Research workflows that preserve data provenance, assumptions and experiment history.
- Reproducible strategy evaluation with realistic fees, slippage and out-of-sample testing.
- Portfolio and order lifecycle visibility.
- Explicit risk limits and human-governed operational controls.
- Extensible integrations for market data, brokers, developer applications and commerce.
- Transparent status reporting that distinguishes available, preview, simulated and planned capabilities.

ODEI Quant does not promise returns. Trading and investment involve risk, including loss of capital.

## 2. Getting started

1. Open the official ODEI Quant application URL supplied by the service operator.
2. Sign in through the configured authentication provider.
3. Select the workspace you are authorized to use.
4. Review the workspace notices, available modules and account permissions.
5. Start with read-only research or a simulation workspace until you understand the available controls.
6. Read the relevant risk and execution guidance before submitting any order.

Never share passwords, one-time codes, API secrets, private keys or recovery codes with support personnel.

## 3. Accounts, workspaces and access

A user account identifies an individual. A workspace is the collaboration and data boundary in which permitted users work. Access may differ by role and workspace.

Users should:
- Use individual accounts; do not share sign-in credentials.
- Enable the strongest supported multi-factor authentication.
- Use only workspaces for which they have been explicitly authorized.
- Review account and session activity when available.
- Report unexpected access, invitations or permission changes promptly.

Administrators should grant the minimum role needed for each task and review membership periodically.

## 4. Research workspace

The research workspace is intended to support:
- Market and instrument exploration.
- Technical indicator and feature analysis.
- Hypothesis creation and experiment tracking.
- Comparison of candidate strategies against simple baselines.
- Bull, bear, skeptic and risk-review perspectives.
- Evidence-linked research summaries.

Research output is advisory. Model-generated explanations can be incomplete or wrong. Verify cited sources, data timestamps, instrument definitions and assumptions before using a result.

## 5. Data quality and provenance

A research result is only as reliable as its inputs. Before relying on a dataset, check:
- Instrument identity and venue.
- Time zone, trading calendar and interval.
- Source/provider and data entitlement.
- Observation timestamps and freshness.
- Missing, duplicated, reordered or corrected observations.
- Corporate actions and contract-roll treatment where relevant.
- Whether the data is live, delayed, historical, synthetic or user-supplied.

Synthetic demo data is for demonstration and testing only. It must never be mistaken for live market observations or used to support a real-money trading decision.

## 6. Strategy research and backtesting

A backtest is a model of historical outcomes, not a forecast or guarantee. A sound evaluation should:
1. Define the hypothesis and rules before examining the evaluation period.
2. Use point-in-time data and avoid look-ahead or survivorship bias.
3. Separate training, validation and untouched out-of-sample periods.
4. Include commissions, spread, slippage, financing and other applicable costs.
5. Model order constraints, liquidity and realistic fills.
6. Compare against appropriate passive and simple strategy baselines.
7. Report drawdown, volatility, turnover, exposure and tail-risk measures.
8. Preserve experiment settings, data identity and results for reproducibility.

Do not select a strategy solely because it has the highest historical return.

## 7. Strategy templates

The platform's research catalogue may include illustrative templates such as:
- Moving-average crossover.
- RSI mean reversion and dip-entry variants.
- Trend pullback.
- Range breakout.
- Stop-loss and trailing-exit examples.

Templates are starting points for research, not recommendations. Parameters must be tested for each instrument, venue, time horizon and cost structure. A stop order does not guarantee execution at the stop price, particularly in fast or illiquid markets.

## 8. Portfolio and paper trading

Paper trading simulates order and portfolio activity. It is useful for validating workflow behavior but cannot fully reproduce market impact, queue position, liquidity, broker outages or all live execution conditions.

Before evaluating a paper result, confirm:
- The simulation uses the intended instrument and market data.
- Fees and slippage assumptions are documented.
- Partial fills, rejected orders, cancellations and expiry are represented.
- Portfolio cash, positions and realized/unrealized P&L reconcile.
- The evaluation period is sufficiently representative.

Paper-trading success does not by itself authorize live execution.

## 9. Risk management

Risk controls should be configured before trading and reviewed regularly. Examples of policy dimensions include:
- Maximum portfolio drawdown.
- Daily loss limits.
- Maximum open positions and gross/net exposure.
- Per-order notional and instrument concentration.
- Required protective orders.
- Market-hours and volatility restrictions.
- Data freshness and provider health.
- Emergency stop and trading-disable behavior.

The effective limits are those explicitly configured and enforced in the relevant environment. Do not assume an example threshold in a research document is active in your account.

## 10. Orders and execution

Order workflows may include intent creation, pre-trade checks, submission, acknowledgement, partial fill, fill, cancellation, rejection, expiry and reconciliation.

Before submitting an order:
- Verify account, workspace, instrument, side, quantity and order type.
- Check price, time-in-force and estimated costs.
- Review the applicable risk decision.
- Confirm whether the workflow is simulation or live.
- Check broker/venue connectivity and account permissions.

Never interpret a displayed order intent as proof that a broker accepted or executed an order. Confirm final status from authoritative execution records and reconcile it with the account statement.

## 11. Broker and market-data integrations

Integrations are subject to provider availability, contractual permissions, regional restrictions, data licensing and account eligibility. A connection shown in the interface does not necessarily mean live trading is enabled.

Users are responsible for ensuring they are entitled to use connected market data and services. Do not redistribute licensed data unless the relevant agreement permits it.

## 12. Developer platform and APIs

Developer interfaces are intended for authorized integrations. Availability and scopes may vary by release.

General integration practices:
- Use a separate key per application and environment.
- Grant only required scopes.
- Store secrets in a server-side secret manager.
- Never embed private credentials in browser code, source control, logs or support tickets.
- Rotate credentials after suspected exposure.
- Use idempotency keys for retryable state-changing requests.
- Verify webhook signatures and reject replayed events.
- Apply rate limits, timeouts and bounded retries.
- Treat API responses as untrusted input and validate schemas.

Consult the current API reference and version-specific changelog for exact routes, fields, scopes and limits. This handbook intentionally does not invent API endpoints or guarantee undocumented compatibility.

## 13. Notifications and collaboration

Notices and notifications may communicate workspace events, order or integration state, service updates and administrative announcements. Notification delivery can be delayed or unavailable. The authoritative state remains the corresponding application record or provider confirmation.

## 14. Billing and subscriptions

Subscription availability, plan entitlements, taxes, invoice status and payment methods depend on the commercial terms presented to the account. An invoice or billing notification should be reconciled with the account's official billing page. Do not send payment-card details or bank credentials through support channels.

## 15. Security and responsible disclosure

Protect your account and connected services. Report suspected vulnerabilities through the private reporting channel described in the repository's SECURITY policy. Do not publicly disclose exploitable details before the issue has been triaged and coordinated.

ODEI Quant support will not ask you to disclose passwords, private keys, recovery codes or complete API secrets.

## 16. Privacy and data handling

Use only data you are authorized to upload or process. Avoid placing personal, confidential, regulated or third-party licensed data into public research spaces. Workspace access and retention behavior are governed by the applicable product terms and privacy notice.

## 17. Post-quantum readiness

Post-quantum cryptography is an evolving standards and migration area. Research or roadmap documentation does not mean that a production blockchain, broker, wallet or signing flow has been migrated. Users should rely only on explicit release and security notices for deployed cryptographic support.

## 18. Availability and release status

Features may be marked:
- **Available:** released and enabled for the relevant environment/account.
- **Preview:** limited release; behavior and availability may change.
- **Simulation only:** does not submit real-world orders or move real funds.
- **Planned / research:** documented intent, not an available product capability.
- **Unavailable / blocked:** not currently usable in the relevant environment.

A roadmap entry, user-interface screen, test fixture, API schema or passing build is not proof of a production capability.

## 19. Troubleshooting

When a workflow fails:
1. Record the time, workspace, module and non-sensitive correlation/reference ID.
2. Capture the exact user-visible error.
3. Check service status and provider connectivity.
4. Confirm role permissions and environment selection.
5. Retry only when the operation is documented as safe to retry.
6. Avoid repeated order submissions when the first request's outcome is uncertain; check order status first.
7. Contact support with a redacted diagnostic summary.

Never attach secrets, full account identifiers or sensitive personal information to a public issue.

## 20. Glossary

| Term | Meaning |
|---|---|
| Backtest | Historical simulation of a defined strategy and execution model. |
| Broker | Provider that routes or executes financial orders. |
| Drawdown | Decline from a prior portfolio peak. |
| Idempotency | Property that makes a repeated request safe from duplicate effects. |
| Market data | Price, volume, reference and related market observations. |
| Paper trading | Simulated trading that does not place real-money orders. |
| Provenance | Record of where data or a result originated and how it was produced. |
| Workspace | Scoped area for authorized users, settings and records. |

## 21. Contact and authoritative references

Use the official support channel provided inside the authenticated application or in your service agreement. For security concerns, use the private disclosure route in [SECURITY.md](../SECURITY.md). For contribution guidance, see [CONTRIBUTING.md](../CONTRIBUTING.md).

---
**End of public handbook.** For internal-only material, use the separately access-controlled ODEI Quant Internal Documentation collection.