# ODEI Quant Partner Support & ROI Management System (PSRMS)

**Document type:** Product, commercial, financial-control and implementation specification  
**Status:** Proposed architecture / research baseline — not yet implemented or legally approved  
**Project:** ODEI Quant  
**Last updated:** 2026-12-28

## 1. Executive decision

ODEI Quant should develop a first-class **Partner Support & ROI Management System (PSRMS)** to manage ecosystem monetization, partner packages, contractual entitlements, financial reporting and (where lawful) automated settlement to verified partner wallets or bank accounts.

The system must distinguish non-return-bearing support from commercial services and regulated investment or profit-sharing arrangements. It must never imply that a contribution automatically earns a return, promise guaranteed ROI, or pay a partner merely because a forecast or accounting estimate shows a positive amount.

**Research completeness statement:** This document consolidates the initial targeted research and defines the proposed system. It is not a claim that exhaustive global legal, tax, market, provider or jurisdictional research has been completed. Country-by-country validation and professional legal/tax review remain release gates.

## 2. Scope and objectives

PSRMS shall provide:
- A unified catalogue of partner-support and commercial packages.
- Partner onboarding, identity/business verification and due diligence.
- Versioned agreements and auditable acceptance records.
- Contract-configured entitlement and ROI calculations using reconciled financial data.
- Treasury-aware payout scheduling and settlement to verified destinations.
- Partner statements, receipts, transaction references and dispute workflows.
- MAC administration and MAD executive/operational reporting.
- Reconciliation with subscriptions, billing, revenue, ledger, treasury and governance services.

PSRMS is an ecosystem capability, not a promise of investment performance. ODEI Quant must separately prove any trading-performance claims using independently verifiable, net-of-cost, out-of-sample and forward-test evidence.

## 3. Partner package catalogue

Packages are configurable by jurisdiction, legal entity, currency, term and agreement template. Names below are product categories, not pre-approved legal classifications.

### 3.1 Community Supporter
- Voluntary donation or non-return-bearing contribution.
- Recognition, community updates and eligible non-financial benefits.
- No equity, repayment, profit share, yield or guaranteed financial return.
- Clearly disclose refund policy and whether the contribution is legally a donation or a paid benefit.

### 3.2 Ecosystem Development Partner
- Sponsorship or milestone-based commercial support.
- Agreed visibility, deliverables, reporting and project milestones.
- No automatic financial return unless a separately reviewed commercial agreement expressly defines one.
- Milestone evidence and acceptance recorded in the system.

### 3.3 Strategic Technology Partner
- Cash or in-kind support such as cloud infrastructure, data, AI tooling, security, research, liquidity technology or integration work.
- Value and deliverables documented separately; in-kind value must not be silently treated as cash available for distribution.
- Commercial credits, service fees or reciprocal deliverables governed by contract.

### 3.4 Institutional / Enterprise Partner
- Bespoke enterprise licensing, research, infrastructure, integration, data or service agreements.
- Pricing may include fixed fees, usage-based fees, milestones or service-level commitments.
- Bespoke legal, procurement, security and compliance review before activation.

### 3.5 Revenue-Share / Investment-Linked Partner
- Disabled by default and unavailable until the relevant legal entity, activity, jurisdiction, permissions, disclosures, custody/payment arrangements and agreement have been approved.
- A contract must define whether the arrangement is a fee share, commission, revenue share, profit share, loan, equity or another legal instrument.
- Never market an unapproved arrangement as a deposit, passive income, investment, yield or guaranteed ROI.
- Apply loss allocation, caps, reserves, term, termination, tax and dispute provisions exactly as approved in the agreement.

## 4. Ecosystem monetization map

The commercial model should be diversified. Candidate revenue streams include:

1. Platform subscriptions and tiered entitlements.
2. Usage-based API, compute, automation and data consumption.
3. AI research and analytics services.
4. Strategy research, marketplace access and licensing, subject to applicable rules.
5. Enterprise and institutional licensing.
6. White-label deployments and managed integrations.
7. Developer platform services, premium tooling and support.
8. Data products and analytics, with rights, privacy and data licensing controls.
9. Education, training and research products.
10. Sponsorship and strategic technology partnerships.
11. Execution-related or broker-connected services only where licensing, agency, custody, payment and jurisdictional requirements have been resolved.

For every stream, track gross billings, recognized revenue, cash collected, refunds, chargebacks, taxes, provider costs, direct costs, allocated operating costs, contribution margin and distributable amount as separate metrics. Do not equate gross revenue, accounting profit, cash balance and partner entitlement.

Pricing can combine subscriptions, usage/credits, enterprise contracts and outcome-linked fees where lawful and transparent. Avoid outcome pricing that creates misleading performance claims or regulatory exposure.

## 5. Entitlement and ROI calculation model

### 5.1 Data and accounting principles

Calculations must use immutable, traceable and reconciled source records. Each input must carry source ID, currency, accounting period, status, timestamp, valuation method and reconciliation state.

Use realized and collected amounts for cash distributions unless the signed agreement and applicable accounting/legal framework expressly permit another basis. Do not use simulated P&L, backtests, unrealized mark-to-market gains, forecast revenue or uncollected invoices as distributable cash.

### 5.2 Illustrative eligible distributable profit

A contract-specific calculation may use:

`eligible_distributable_profit = collected_eligible_revenue
- refunds_and_chargebacks
- taxes_and_statutory_liabilities
- payment_broker_venue_and_execution_costs
- direct_operating_costs
- approved_allocated_costs
- approved_reserves
- prior_period_obligations_and_loss_carryforwards`

This is a conceptual template, not a universal accounting formula. The agreement must define each category, allocation method, period, evidence source, reserve policy and treatment of losses. Prevent double counting and ensure that costs are not deducted twice.

### 5.3 Partner entitlement

For an agreement that lawfully provides a share of eligible distributable profit:

`partner_entitlement = max(0, eligible_distributable_profit) * contractual_share_rate`

Apply any contractually defined caps, tiers, thresholds, high-water marks, loss carryforwards, minimum payout thresholds and reserves. A zero or negative eligible distributable amount results in no profit-share entitlement for that period unless the agreement lawfully specifies otherwise.

### 5.4 ROI reporting

A simple historical, cash-based measure is:

`realized_partner_ROI_percent = (cumulative_net_partner_distributions / partner_cash_contribution) * 100`

Show the numerator, denominator, dates, fees, currency conversion and calculation method. If contributions and distributions occur at different dates, a time-weighted or money-weighted return may be more informative, but the selected method must be explicitly labelled and consistently applied. Never present an annualized figure without sufficient dated cash-flow data and a disclosed method.

**Illustration only:** if a contractually eligible pool has €20,000 of distributable profit and a partner's agreed share is 10%, the calculated entitlement is €2,000 before any contract-defined withholding or payment costs. If the partner contributed €10,000 cash, €2,000 paid would equal a 20% simple cumulative realized return on that contribution. This is hypothetical arithmetic, not a forecast, offer or guarantee.

## 6. Automated calculation and payout lifecycle

1. **Partner application:** capture legal identity, beneficial ownership where relevant, jurisdiction, tax residency, contact and risk classification.
2. **Due diligence:** complete required identity/business checks, sanctions screening, AML/source-of-funds checks and risk review through approved providers and policies.
3. **Package selection:** present only packages enabled for that partner and jurisdiction.
4. **Agreement:** generate a versioned agreement with exact commercial/legal classification, formula, payment schedule, fees, risks, loss treatment, term, cancellation, dispute and tax responsibilities.
5. **Acceptance:** record signed agreement, signer authority, timestamps and immutable agreement hash.
6. **Contribution capture:** reconcile incoming funds or approved in-kind deliverables to the ledger. Do not treat pending or reversible funds as settled.
7. **Period close:** ingest billing, revenue, costs, refunds, taxes, broker/venue costs and other approved inputs; close and reconcile the period.
8. **Entitlement calculation:** calculate from approved, reconciled records; persist a reproducible calculation snapshot and source lineage.
9. **Controls:** verify contract validity, partner eligibility, reserves, liquidity, payout limits, destination ownership, compliance status, tax treatment and approval policy.
10. **Payment authorization:** apply policy-based approvals and multi-signature treasury controls. High-risk or regulated payouts require the appropriate human/regulated-provider approval.
11. **Settlement:** submit an idempotent transfer through an approved payment provider or chain integration. Never retry a transfer without checking its idempotency key and prior chain/provider status.
12. **Confirmation:** record provider reference or transaction hash, network, token, amount, fee, timestamp and finality/confirmation state.
13. **Reconciliation:** match ledger debit, provider/chain record and partner entitlement; route mismatches to an exception queue.
14. **Reporting:** issue partner statement and update MAD only after state transitions are verified.
15. **Correction/dispute:** preserve original records; use reversing/correcting entries rather than destructive edits.

The calculation engine and payment executor must be separate services. A calculated entitlement is not an instruction to transfer funds until every gate passes.

## 7. Wallet and bank settlement requirements

Support for Solana, stablecoins, other chains or bank rails is conditional on a supported provider, legal assessment and operational controls. Do not assume that wallet transfer support is equivalent to authorization to provide payment, custody, exchange or investment services.

Required controls:
- Verify wallet ownership/control using an approved challenge or provider process; re-verify material destination changes.
- Maintain allowlisted networks, tokens, contract addresses and destination formats.
- Display chain/network and asset clearly; prevent cross-network and token confusion.
- Apply sanctions screening and jurisdiction/eligibility controls as legally required.
- Use treasury segregation, reserve rules, spending limits and multi-signature approval.
- Enforce idempotency, replay protection, transaction simulation where available, fee limits and safe retry logic.
- Keep secrets in managed secret storage; never expose private keys or signing credentials to the browser or logs.
- Prefer regulated payment/custody infrastructure where required.
- Reconcile on-chain finality and ledger status; handle failed, dropped, replaced, pending and reorg-affected transactions.
- Maintain emergency pause, kill switch, incident response and key-rotation procedures.
- Provide receipts, statements, exportable audit evidence and a clear dispute process.

## 8. MAC and MAD requirements

### Master Admin Console (MAC)
- Manage package definitions, availability and jurisdiction restrictions.
- Manage partner profiles, due-diligence state and agreement versions.
- Configure approved calculation templates and effective dates.
- Configure payment schedules, currency, network/token allowlists and payout limits.
- View calculation inputs, source lineage, approvals and reconciliation status.
- Configure reserve and treasury policies within approved governance boundaries.
- Pause onboarding, a package, a payout batch, a provider or all settlements.
- Manage exceptions, disputes, reversals and audit exports.
- Manage secrets and provider configuration through secure secret handling; do not expose credentials in client code.

### Master Admin Dashboard (MAD)
Global metrics:
- Partners by package and status.
- Contributions received, pending and reconciled.
- Gross billings, recognized revenue and cash collected by stream.
- Costs, reserves and eligible distributable amounts.
- Entitlements accrued, approved, paid, overdue and disputed.
- Payout success/failure/pending rates and reconciliation exceptions.
- Partner ROI history with clearly labelled realized/unrealized and cumulative/annualized methods.
- Concentration, liquidity and counterparty risk indicators.

Partner view:
- Agreement and package.
- Contribution and contribution dates.
- Calculation periods and detailed inputs.
- Accrued, approved, paid and pending entitlements.
- Realized ROI calculation and downloadable statements.
- Verified payout destinations and transaction/provider references.
- Disputes, notices and tax documents where supported.

## 9. Architecture and module integration

PSRMS should reuse and extend the existing ODEI Quant financial architecture rather than introduce a competing ledger or treasury.

- **OQ-20 Treasury & Settlement:** payout orchestration, reserves, payment states, provider/chain settlement and reconciliation.
- **OQ-23 Subscription & Billing:** package charges, invoices, usage metering, refunds, entitlements and recurring billing.
- **OQ-24 Institutional Governance:** partner approval, agreement governance, policy controls, audit trails and exception approvals.
- **Ledger / accounting services:** append-only postings, source references, reversals, period close and reconciliation.
- **MAC/MAD:** administration and reporting surfaces.
- **Identity / security:** partner authentication, role-based access, MFA, privileged action approval and audit.
- **Developer Platform / integrations:** partner API, webhooks, signed event delivery, idempotency and scoped credentials.

### Proposed workstreams

| Workstream | Scope | Acceptance evidence |
|---|---|---|
| PSRMS-01 Monetization and revenue registry | Revenue catalogue, pricing, cost attribution, reporting | Reconciled stream-level revenue and cost reports |
| PSRMS-02 Partner onboarding and packages | Partner profiles, eligibility, agreements, package lifecycle | Tested onboarding, restrictions, versioned agreement and audit trail |
| PSRMS-03 Entitlement / ROI engine | Deterministic calculations, snapshots, statements | Golden test vectors, reproducibility, precision and currency tests |
| PSRMS-04 Settlement orchestration | Wallet/bank payout, treasury controls, reconciliation | Sandbox/provider tests, idempotency, failure recovery and end-to-end reconciliation |
| PSRMS-05 MAC/MAD | Administration, oversight and partner reporting | Role/permission tests and dashboard-to-ledger consistency |
| PSRMS-06 Legal, tax and compliance controls | Jurisdiction matrix, product gating, disclosure and provider controls | Signed-off legal/compliance gates per product and jurisdiction |
| PSRMS-07 Security and resilience | Threat model, key management, monitoring and incident response | Security review, penetration tests and operational runbooks |

## 10. Legal, regulatory and tax gates

The regulatory treatment depends on the actual substance of the activity, not the package name or a disclaimer. A public offer, pooled capital, discretionary management, investment return, lending, profit participation, custody, transfer or payment service can trigger different requirements.

Research references to validate against current law and counsel:
- EU Regulation (EU) 2020/1503 on European crowdfunding service providers: https://eur-lex.europa.eu/eli/reg/2020/1503/oj
- EU Payment Services Directive (EU) 2015/2366 (PSD2): https://eur-lex.europa.eu/eli/dir/2015/2366/oj
- EU Markets in Crypto-Assets Regulation (EU) 2023/1114 (MiCA): https://eur-lex.europa.eu/eli/reg/2023/1114/oj
- Spain's CNMV: https://www.cnmv.es/ (confirm current guidance and applicable registers directly before launch).
- ESMA: https://www.esma.europa.eu/ (confirm current crowdfunding, investment and crypto-asset guidance).

Before enabling a return-bearing package or automated payouts, obtain a written jurisdiction-specific assessment covering:
- Entity and activity classification.
- Whether the offer constitutes a security, collective investment, crowdfunding, lending, deposit-like product or another regulated arrangement.
- Marketing, solicitation, investor/consumer categorization and cross-border restrictions.
- Required licenses, registrations, prospectus/offering disclosures and investor protections.
- Payment services, custody, crypto-asset services, exchange and transfer requirements.
- AML/KYC, sanctions, source-of-funds and transaction monitoring.
- Tax, VAT, withholding, reporting and accounting treatment.
- Data protection, retention, privacy and financial recordkeeping.
- Contract enforceability, complaints, dispute resolution and insolvency treatment.

Where ODEI Quant is not authorized to perform an activity, disable it or use an appropriately licensed provider/partner under a reviewed arrangement. A licensed provider does not automatically make every ODEI Quant activity lawful.

## 11. Security, financial integrity and abuse prevention

- Append-only financial event and ledger history; no silent edits or deletion of settled records.
- Strict separation of duties between package administration, calculation, approval and payment.
- RBAC/ABAC, MFA, step-up authentication and immutable audit events.
- Signed webhooks, replay protection, idempotency and rate limits.
- Exact decimal / integer minor-unit arithmetic; no floating-point money calculations.
- Explicit currency conversion source, timestamp, spread and rounding policy.
- Period close locks and controlled restatement workflow.
- Fraud, duplicate contribution, wash transaction, self-dealing and collusion detection.
- Partner concentration and treasury liquidity limits.
- Disaster recovery, backups, key recovery and incident runbooks.
- Independent reconciliation between subledger, general ledger, bank/provider statements and chain records.

## 12. Delivery sequence and release gates

### Phase A — research and specification
- Complete global market, provider, competitor and jurisdiction research.
- Define each revenue stream and legal classification.
- Establish jurisdiction/product availability matrix and partner risk model.
- Obtain legal, tax, accounting and compliance review.

### Phase B — non-return-bearing commercial foundation
- Build partner registry, supporter/sponsorship/enterprise packages, agreements and reporting.
- Integrate billing, invoices, usage, milestones and ledger.
- Implement non-financial benefits and ordinary commercial fee settlement where approved.
- Do not expose investment or profit-share products.

### Phase C — calculation and reporting
- Implement deterministic entitlement engine with reproducible snapshots.
- Implement realized cash ROI reporting and statements.
- Complete precision, currency, cost-allocation, refund, loss and period-close tests.

### Phase D — controlled settlement
- Integrate approved bank/payment and wallet providers.
- Complete testnet/sandbox, threat modelling, security review and failure recovery.
- Enable limited production settlement only after legal approval, provider approval, treasury controls, reconciliation and incident readiness.

### Phase E — regulated return-bearing capability (optional)
- Only after jurisdiction-specific written approval and all licenses/provider arrangements are verified.
- Release by approved jurisdiction and product, not globally by default.
- Monitor continuously and automatically pause when eligibility or authorization conditions lapse.

## 13. Minimum acceptance criteria

PSRMS is not production-ready until all applicable criteria are evidenced:

1. Each package has a reviewed legal classification and jurisdiction availability.
2. Partner onboarding, verification, agreements and permissions are auditable.
3. Calculations are deterministic, reproducible and use reconciled inputs.
4. No forecast, backtest or unrealized trading return is misrepresented as cash ROI.
5. Revenue, profit, cash, entitlement and paid amounts are distinct and reconciled.
6. Contract-specific costs, losses, reserves, caps and taxes are applied correctly.
7. Duplicate jobs, webhook replay and retry cannot duplicate a payout.
8. Wallet ownership, chain, token, destination and transaction finality are verified.
9. Unauthorized, ineligible, underfunded or non-compliant payouts are blocked.
10. All approvals, calculations, payments, failures and corrections are auditable.
11. MAC and MAD data reconcile to the authoritative ledger and settlement records.
12. Security, penetration, recovery and operational tests pass.
13. Partner statements disclose the calculation method and all material deductions.
14. No marketing copy promises guaranteed returns or implies regulatory approval that does not exist.

## 14. Current implementation status — baseline, not a completion claim

Based on the repository research snapshots reviewed for this specification, ODEI Quant has partial financial foundations and documented work in billing, treasury/settlement, ledger and institutional governance. The snapshots are not fully consistent about module status, so they must be reconciled against the current code and tests.

| Capability | Baseline assessment |
|---|---|
| Global ecosystem / monetization research | Broad ecosystem research exists; dedicated exhaustive PSRMS research remains incomplete |
| Partner package catalogue and lifecycle | Not verified as implemented |
| Partner verification and agreement lifecycle | Not verified as implemented |
| Contractual ROI / entitlement engine | Not verified as implemented |
| Automated partner wallet payout | Not verified as implemented |
| Partner-specific MAC/MAD controls and reporting | Not verified as implemented |
| OQ-20 treasury / settlement foundations | Partial foundations documented; end-to-end readiness unverified |
| OQ-23 subscription / billing foundations | Partial foundations documented; end-to-end readiness unverified |
| OQ-24 institutional governance | Related foundations documented; PSRMS integration unverified |

These labels are deliberately conservative. A feature must not be marked fully operational based only on documentation or a UI placeholder. Update this table only after code inspection, automated tests, integration evidence and (for financial flows) reconciliation evidence.

## 15. Research and implementation backlog

- [ ] Global competitor and market benchmark across fintech, SaaS, AI platforms, developer ecosystems, trading infrastructure and partner programmes.
- [ ] Provider comparison for payments, stablecoin settlement, wallet screening, custody and treasury tooling.
- [ ] Jurisdiction-by-jurisdiction legal and tax matrix, starting with Spain/EU and expanding only where the entity can lawfully operate.
- [ ] Commercial unit economics and pricing validation for each revenue stream.
- [ ] Partner segmentation, package economics and benefits-cost model.
- [ ] Data model, API contracts, event catalogue and ledger posting map.
- [ ] Threat model and key-management architecture.
- [ ] End-to-end test plan and evidence dashboard.
- [ ] Reconcile PSRMS workstreams with OQ-20, OQ-23 and OQ-24 implementation trackers.
- [ ] Add PSRMS to the global module tracker and report fully operational / partially operational / not implemented separately.

## 16. Non-negotiable product principles

- No guaranteed ROI.
- No payment from an estimate or unverified accounting result.
- No return-bearing package enabled without legal and compliance approval.
- No transfer to an unverified destination.
- No duplicate or unreconciled payouts.
- No browser-held private keys or exposed signing secrets.
- No claims of implementation or production readiness without evidence.
- Preserve user and partner transparency: every amount must be explainable from contract to source records to ledger to settlement receipt.
