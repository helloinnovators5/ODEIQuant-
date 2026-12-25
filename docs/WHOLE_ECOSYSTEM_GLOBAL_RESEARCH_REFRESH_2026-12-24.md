# ODEI Quant — whole-ecosystem research refresh and delivery checkpoint

**Research date:** 24 December 2026  
**Repository baseline:** `main` at `17b425a7c4a53c973b9e68d13bec16524facdfd1`  
**Application architecture:** Vite + React + TypeScript frontend; Node.js server; PostgreSQL-backed transitional control plane; MongoDB is the accepted native datastore architecture.  
**Status:** Research and repository checkpoint. This document is not a production-readiness, regulatory-approval, profitability or live-trading certification.

## 1. Executive position

ODEI Quant has a substantial set of deterministic domain services, administrative and identity foundations, database adapters, tests, frontend surfaces, research documentation and CI controls. It is not yet a complete live autonomous trading ecosystem.

The authoritative module catalog records **24 active workstreams, all 24 In Progress, 0 Not started and 0 Verified Built**. In Progress means work has begun; it does not mean that full module scope is implemented or accepted. Every module still needs its six current acceptance-evidence categories: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and runtime health.

PR #296 has now been merged as `17b425a7c4a53c973b9e68d13bec16524facdfd1`, reconciling the module-count and requirements-status documentation. PRs #293–#297 are also represented in the recent main history: OQ-21 revoked-licence reporting, a server-only Vercel environment-variable client, Uganda-first market-entry controls and MAC secret-resolution preflight hardening. The #296 merge triggered Browser E2E, CodeQL and Vite CI; Vite passed while Browser E2E and CodeQL were still running at the last observation.

The most material ecosystem blockers remain:
- No ODEI Quant project is linked to the connected Vercel team, so no authenticated live deployment or autonomous Vercel environment sync can be claimed.
- MAC's Vercel worker remains an injectable executor boundary. A durable PostgreSQL request-claim/complete/fail adapter, KMS/Vault secret resolver, runtime credential provisioning, scheduler and real allowlisted Vercel project are not composed.
- MongoDB runtime requires an injected driver; the production entrypoint does not provision the driver/service. Several stores exist but not all owning domain workflows use them.
- Production ODEI ID/OIDC configuration, complete identity lifecycle and authenticated deployment remain unverified.
- Market-data, AI-provider, broker and exchange production adapters are not certified or connected.
- Paper execution, account-wide order/cash reservations, live broker fills, settlement reconciliation and production risk enforcement remain incomplete.
- Demo-data lifecycle controls have UI/API and persistence foundations, but the full isolated seed/test/reset/remove execution lifecycle is not accepted.

## 2. Global research findings and architecture implications

### 2.1 Algorithmic trading controls and market integrity

ESMA's 26 February 2026 supervisory briefing emphasizes governance, pre-trade controls, testing frameworks, outsourcing and AI-related risks in algorithmic trading. MiFID II Article 17 requires resilient systems, appropriate trading thresholds and limits, prevention of erroneous orders, continuity arrangements, testing, monitoring and records. The briefing discusses hard blocks and strongly recommends soft blocks in relevant contexts.

**ODEI Quant implication:** OQ-18 must be an independent order gate, not a strategy setting or AI suggestion. Hard blocks should cover price collars, order value/quantity, message rate, repeated strategy execution, exposure and authorization. Soft blocks may warn or require an additional approval but must never weaken hard limits. Every order transition and provider response needs timestamped, attributable evidence. Test harnesses must cover outages, malformed orders, stale data, duplicated requests, partial fills, kill-switch behavior and recovery.

References:
- ESMA, [Supervisory Briefing on Algorithmic Trading in the EU (26 February 2026)](https://www.esma.europa.eu/press-news/esma-news/esma-issues-supervisory-briefing-algorithmic-trading)
- ESMA, [MiFID II Article 17 — Algorithmic trading](https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading)
- ESMA briefing [PDF](https://www.esma.europa.eu/sites/default/files/2026-02/ESMA74-1505669079-10311_Supervisory_Briefing_on_Algorithmic_Trading_in_the_EU.pdf)

### 2.2 Execution interoperability and post-trade

FIX is a vendor-neutral application-level business messaging standard spanning market data, order routing, execution reports and post-trade workflows. FIX guidance covers market-data book updates, execution transparency, allocations, confirmations, settlement instructions, collateral, margin and payment-management messages.

**ODEI Quant implication:** keep internal canonical contracts provider-neutral; implement FIX where a counterparty supports it, and use explicit proprietary adapters where it does not. Normalize every provider's symbol, precision, time, order status, execution ID, fee, reject code and sequence semantics. The OMS must reconcile internal order/fill state against provider state instead of treating a successful HTTP response as final execution.

References:
- FIX Trading Community, [FIX Protocol](https://fixtrading.org/standards/fix-protocol/)
- FIX Trading Community, [Data and transparency](https://fixtrading.org/guidelines/data-transparency/)
- FIX Trading Community, [Post-trade processing](https://fixtrading.org/guidelines/post-trade/)

### 2.3 Quant research, forecasting and strategy validation

Research must be point-in-time, chronological and reproducible. A strategy result is invalid if it leaks future observations, uses survivorship-biased universes, silently changes corporate-action treatment, or omits spread, commissions, slippage, market impact, borrow/funding and liquidity constraints. Multiple-testing and parameter-search effects require correction and untouched holdouts. Walk-forward testing must preserve frozen datasets, code/configuration fingerprints and run seeds.

**ODEI Quant implication:** OQ-08/OQ-09/OQ-10/OQ-13 should share an immutable experiment lineage. Compare complex forecasts and agent-generated hypotheses against naive baselines; measure calibration, error, directional utility, drift, turnover, capacity and risk-adjusted net returns. A strategy may proceed to paper qualification only after independent out-of-sample evidence. No backtest proves future profitability.

Research references:
- [QuantConnect research guide — common backtesting biases](https://www.quantconnect.com/docs/v2/writing-algorithms/key-concepts/research-guide)
- [LSEG — execution costs and market impact](https://www.lseg.com/)
- [NIST AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)

### 2.4 AI governance and multi-agent research

NIST AI RMF organizes risk management around Govern, Map, Measure and Manage, with iterative lifecycle controls and context-specific profiles. The ODEI research council's analyst, bull, bear and quant-skeptic roles are useful as a challenge process, not as independent evidence of correctness.

**ODEI Quant implication:** preserve each agent's sources, assumptions, disagreement and confidence; evaluate models against fixed tasks and baselines; defend against prompt injection and data exfiltration; prohibit model output from changing permissions, risk limits, secret material or live execution state. Human approvals and the independent risk service remain authoritative.

References:
- NIST, [AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework)
- NIST, [AI RMF Profiles](https://airc.nist.gov/airmf-resources/airmf/6-sec-profile/)

### 2.5 Security, software assurance and identity

OWASP ASVS 5.0.0 is a suitable application-security verification baseline for authentication, session management, access control, validation, cryptography, logging and API security. ODEI's server-only secrets, exact-origin browser sessions, CSRF enforcement, tenant/workspace request context, separation of duties and append-only audit patterns should be tested as one authenticated lifecycle, not only as isolated functions.

**ODEI Quant implication:** create a traceable ASVS control map, add negative tests for privilege escalation and tenant crossover, and perform an independent security review before production. Never put secrets in `VITE_*` variables or browser bundles. MAC should retain secret references and metadata only; secret plaintext should be resolved server-side and never returned or logged.

Reference:
- OWASP, [Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/)

### 2.6 Post-quantum cryptography and Solana

NIST finalized IR 8547 in October 2026 as its transition roadmap away from quantum-vulnerable public-key algorithms. The principal published standards are FIPS 203 (ML-KEM key establishment), FIPS 204 (ML-DSA signatures) and FIPS 205 (SLH-DSA signatures). NIST describes a broad transition horizon extending to 2035, with high-risk systems moving earlier.

**ODEI Quant implication:** inventory algorithms and certificates across TLS, OIDC, service identity, signing, backups, secrets, CI/CD and third-party providers; define crypto agility and staged hybrid migration where supported; use vetted libraries and protocol implementations rather than custom cryptography. Track certificate size, handshake latency, HSM/KMS support, key rotation, recovery and partner interoperability.

Solana requires a separate network-compatibility track. Application-level post-quantum signing or custody wrappers do **not** replace Solana's native transaction-signature scheme or make the network quantum-resistant. Any integration must clearly distinguish wallet custody, application signatures, bridges, validator/client changes and protocol-level adoption.

References:
- NIST, [IR 8547 — Transition to Post-Quantum Cryptography Standards (October 2026)](https://csrc.nist.gov/pubs/ir/8547/final)
- NIST, [IR 8547 announcement](https://csrc.nist.gov/news/2026/transition-to-pqc-standards-nist-ir-8547)
- NIST, [PQC standards and migration programme](https://csrc.nist.gov/Projects/Post-Quantum-Cryptography)

### 2.7 Uganda-first regulatory and data-protection research

The Uganda Capital Markets Authority Act, Cap. 64, Section 50 lists regulated capacities including stock broker, dealer, investment adviser, fund manager, custodian and market adviser; the statutory text prohibits acting in those capacities without the required approval. CMA's public licensed-person register is a live verification source and should be checked before any regulated counterparty or business model is enabled.

The National Payment Systems Act, 2020 prohibits offering payment services, operating a payment system or issuing a payment instrument without the relevant Bank of Uganda licence, subject to the Act's exceptions. Bank of Uganda's supervisory framework and licensed-provider directory are relevant to any payment-service design. Payment success must not be treated as proof of broker funding, custody or settlement.

Uganda's PDPO states that data collectors, controllers and processors are required to register unless exempted. ODEI must establish its actual roles and processing purposes, assess cross-border transfers and retention, maintain breach response and verify registration obligations with qualified counsel.

**ODEI Quant implication:** keep capital-markets activities, payment services, broker-held assets, customer assets and Quant Ledger distinct. Product features, marketing, discretionary control, custody, advisory and execution roles need a service-by-service legal classification. Use licensed partners where appropriate; software controls do not replace legal authorization. This is engineering research, not legal advice.

References:
- Uganda, [Capital Markets Authority Act, Cap. 64 — Section 50](https://ulii.org/en/akn/ug/act/statute/1996/1/eng%402023-12-31)
- CMA Uganda, [Licensed and approved persons](https://cmauganda.co.ug/cma-licensed-firms/)
- Uganda, [National Payment Systems Act, 2020 — Section 6](https://media.ulii.org/media/legislation/18297/source_file/d1fd12f2a2195d1e/2020-15.pdf)
- Bank of Uganda, [Financial infrastructure and supervised payment service providers](https://bou.or.ug/financial_infrastructure_innovation)
- PDPO Uganda, [Registration, classification and guidance notes](https://pdpo.go.ug/media/2022/01/20102021105143-Registration_Classification_and_Guidance_Notes.pdf)

## 3. What is implemented — evidence-based inventory

The following are existing code foundations, not module acceptance.

| Area | Implemented foundations | Operational gap |
|---|---|---|
| Frontend / MAD | Vite, React, TypeScript, module catalog, workbench/reporting and browser E2E foundations | Authenticated production deployment, live backend health and evidence-driven acceptance integration |
| MAC configuration | Metadata registry, opaque secret references, governed change requests, server-only Vercel API client, worker executor boundary and full-secret preflight before provider mutations | Durable request claim/complete/fail adapter, KMS/Vault resolver, runtime credentials, scheduler, actual Vercel project binding, retries and drift reconciliation |
| Demo Data | Dataset/operation schema, registry and administrative UI/API foundations | Isolated deterministic seed/test/reset/remove workers and proof of separation from real users, ledgers and brokers |
| OQ-01–04 | Tenant/workspace request-context and event foundations; OIDC/session and CSRF foundations; administrative approval evaluator; governance/compliance validation | Production ODEI ID identity, full MFA/device lifecycle, durable end-to-end admin and legal/compliance acceptance |
| OQ-05–08 | Market-data provenance and regime foundations; news/calendar normalization; technical indicators; factor diagnostics, forecast comparisons and research statistics | Licensed live providers, freshness/failover, full point-in-time data, alert delivery and research job orchestration |
| OQ-09–10 | Four-role advisory council, source-ID citation checks, experiment ledger foundations, nightly review selector and native strategy templates | Connected model APIs, durable orchestration/scheduler, visual/code authoring lifecycle, production experiment store |
| OQ-11–16 | Strategy intents, arbitrage checks, backtest metrics, paper qualification gate, order state/limit simulation, broker gateway and independent live approval foundations | Durable account-wide OMS/reservations, complete event-driven simulator, provider certification, broker fills and production paper operation |
| OQ-17–20 | Portfolio valuation/concentration, risk limits and emergency-stop stores, double-entry ledger, settlement evidence and settlement-to-ledger posting | Production account metrics, atomic cross-domain posting/reconciliation, treasury/provider integration and independent operational controls |
| OQ-21–24 | Marketplace licence/entitlement checks, webhook signature/replay foundations, invoice/proration arithmetic, institutional mandate validation | Full publishing/payment lifecycle, provider-specific webhook retry/outbox, subscription integrations and enterprise/white-label operations |
| Infrastructure | PostgreSQL-backed admin/control-plane adapters, injected MongoDB runtime and multiple MongoDB persistence adapters, CI and browser tests | Production MongoDB driver/service provisioning, durable worker fleet, monitoring, backups/recovery, load tests and deployment verification |
| PQC / Solana | Research and architecture documentation | No deployed PQC cryptographic migration or native Solana PQC integration claimed |

### Existing deterministic trading and risk foundations

- Six classic strategy templates: SMA crossover, RSI reversion, RSI dip limit, trend pullback, breakout and stop-loss.
- Advanced intents: market making with inventory skew, grid/DCA ladders and volatility-adjusted momentum rotation.
- Four-state regime classification: calm, ranging, nervous and free fall, with three-observation confirmation.
- Risk policy foundations: 15% drawdown limit, 3% daily loss cap, maximum three open positions, protective-stop requirement and emergency-stop latch.
- Backtest/release qualification foundations: five-year point-in-time walk-forward, buy-and-hold comparison, cost-aware net performance and 30 consecutive healthy paper days with alert evidence.

These calculations and policy evaluators do not prove profitability or production enforcement. The live connector remains disabled until its legal, provider, risk, security and operational gates pass.

## 4. MAC / MAD operational target

**MAC must become the canonical control point** for environment-variable metadata and approved changes. Secret values remain in a KMS/Vault-class secret manager. The sync worker must claim approved requests atomically, validate requester/approver separation and expiry, resolve all secrets before the first mutation, apply only allowlisted Development/Preview targets, record redacted results, retry safely, reconcile drift and verify deployment health. Production sync needs a distinct dual-control release path.

**MAD must calculate** total modules, verified-built modules, remaining modules and completion percentage from the authoritative catalog plus evidence records. It must show blocked dependencies, latest CI and security evidence, service health, integration state, deployment state and the reason a module is not accepted. It must never infer completion from UI presence or a green frontend build.

**Demo Data lifecycle** must be OFF by default and tenant/workspace isolated. ON/OFF, Hide/Show, Seed, Reset and Remove must be authenticated, idempotent, audited and deterministic. Synthetic data must never share real customer ledgers, credentials, broker accounts, positions or orders. Autonomous testing must run Seed → Test → Verify → Report → Cleanup and publish its evidence to MAD.

## 5. Parallel remediation order

Workstreams should proceed in parallel where dependencies permit. A dependency is a gate only for the operation that actually depends on it; unrelated module implementation and tests should continue.

| Priority | Work package | Main modules | Next measurable exit |
|---|---|---|---|
| P0 | MAC durable execution composition | MAC / OQ-01–04 | Atomic PostgreSQL sync claim/complete/fail store, approval-scope/expiry evidence, secret-provider adapter contract and worker tests |
| P0 | Production identity and deployment | OQ-01–03 | Production OIDC/session wiring, ODEI ID integration contract, Vercel project binding and authenticated browser lifecycle |
| P0 | Durable paper OMS and account-wide risk | OQ-11, OQ-14–18 | Persisted order/fill state, account-scoped reservations, per-transition risk checks and reconciliation tests |
| P0 | MongoDB service provisioning | OQ-01, OQ-08–20, OQ-22 | Official driver dependency, production URI/secret injection, readiness, migration/backup/recovery tests and owning-workflow adoption |
| P1 | Market data and intelligence adapters | OQ-05–06 | Licensed source, provenance/freshness/failover tests and alert delivery |
| P1 | Research/AI production lifecycle | OQ-08–10, OQ-13 | Durable experiment jobs, model adapters/evaluation, point-in-time datasets and repeatable walk-forward jobs |
| P1 | Broker/venue certification | OQ-12, OQ-15–16 | Capability matrix, read-only/sandbox adapter tests, account reconciliation, outage and kill-switch drills |
| P1 | Ledger and settlement reconciliation | OQ-17–20 | Atomic journal/outbox design, provider evidence, fee/FX reconciliation and exception queue |
| P1 | Demo Data and autonomous QA | MAC/MAD, OQ-01–24 | Isolated lifecycle workers and evidence-producing seed/test/cleanup pipeline |
| P2 | Marketplace, developer, billing and institutional lifecycle | OQ-21–24 | Publishing/licensing, signed durable webhooks, subscriptions/metering and enterprise UAT |
| P2 | PQC migration engineering | Cross-cutting | Crypto inventory, crypto-agility ADR, vendor compatibility tests and staged migration plan |

## 6. Immediate technical findings and constraints

1. The MAC sync worker currently resolves every secret before the first Vercel mutation, which prevents partial provider changes caused solely by a later secret-resolution failure. It does **not** prevent partial changes if a subsequent Vercel API mutation fails. Durable applied-variable recording and reconciliation are still required.
2. The Vercel client is server-only and limited to Development/Preview. No production project ID, Vercel token or secret-manager credential should be invented or placed in source control.
3. The MongoDB runtime is deliberately injected and fail-closed. Do not silently redirect PostgreSQL control-plane data to MongoDB; preserve authorization, approvals and immutable audit semantics during the migration.
4. The current paper workflow exposes a MongoDB simulated-order store and uses persisted emergency-stop/idempotency dependencies when MongoDB is configured. This is still not equivalent to live broker connectivity or full account-wide reservation.
5. The server production entrypoint currently creates the runtime without injecting the MongoDB driver or ODEI ID/OIDC login adapter. Production readiness therefore remains closed until those dependencies are configured and tested.
6. The current Vercel team context returns no Git-linked projects. Link the intended ODEI Quant project before deployment or sync can be verified.
7. Do not activate live trading, custody, payment services or regulated investment advice solely because a code path exists. Legal classification, licences/partners, broker certification, risk evidence and release approvals are separate gates.

## 7. Acceptance and reporting rules

- Maintain one authoritative 24-module catalog.
- Keep implementation state distinct from acceptance state.
- For every claimed capability, record code path, tests, integration evidence, security review and runtime evidence.
- Distinguish **fully operational**, **partially operational**, **not integrated**, **blocked** and **not implemented** in delivery reports.
- Do not label a module Verified Built until all six evidence categories exist for the current module version.
- Do not claim profitability, regulatory approval, live execution, PQC protection or deployment success without direct evidence.
- Update this research register whenever a material standard, regulatory source, provider contract or repository implementation changes.

## 8. Source-of-truth repository links

- [Authoritative module catalog](../server/modules/catalog.mjs)
- [Current implementation status](IMPLEMENTATION_STATUS.md)
- [Master requirements and acceptance traceability](REQUIREMENTS_TRACEABILITY_MASTER.md)
- [Original whole-ecosystem global research and remediation register](WHOLE_ECOSYSTEM_GLOBAL_RESEARCH_AND_REMEDIATION.md)
- [Post-quantum cryptography programme](POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md)
- [Solana post-quantum assessment](SOLANA_POST_QUANTUM_ASSESSMENT.md)
- [VT Markets production execution programme](VT_MARKETS_PRODUCTION_EXECUTION_PROGRAMME.md)


## 25 December 2026 — continuation and remediation refresh

**Latest verified main baseline:** `77380b124cdddde5b8bb82abe394e0457fcc053e` (PR #306 documentation checkpoint merged after Vite CI, Browser E2E and CodeQL passed on its PR head). PR #305 OQ-15 replay recovery was merged earlier at `f454c8a928dafb0889ece40bc8e841ed3e8563cd` after Vite CI, PostgreSQL migration tests, CodeQL and Browser E2E passed.

### Current delivery facts

- The module catalogue remains 24 In Progress / 0 Not started / 0 Verified built. No module is to be promoted to verified-complete without all required acceptance evidence.
- OQ-15 now fails closed on incomplete durable idempotency/order replay and requires recovery for unreconciled orders or fills. Account-wide reservations, durable portfolio projection and broker reconciliation remain incomplete.
- The MongoDB driver/entrypoint gap remains: official `mongodb` dependency is not in `package.json`, and `server/index.mjs` does not inject a driver class. Remediation tracked in [Issue #307](https://github.com/helloinnovators5/ODEIQuant-/issues/307).
- MAC has durable PostgreSQL request persistence, a Vercel client and injectable worker, but not a complete worker/secret-provider/project-binding/scheduler/reconciliation lifecycle. Remediation tracked in [Issue #308](https://github.com/helloinnovators5/ODEIQuant-/issues/308).
- OQ-15/OQ-18 account-scoped reservations, independent risk enforcement and portfolio/broker reconciliation are tracked in [Issue #309](https://github.com/helloinnovators5/ODEIQuant-/issues/309).
- PR #306 adds the post-merge engineering checkpoint to `docs/IMPLEMENTATION_STATUS.md`; it is merged. Its merge-triggered main-branch workflows were still running at the latest observation and must be refreshed before treating the merge itself as fully CI-verified.

### Parallel remediation sequence

1. MongoDB driver and server-entrypoint composition with package-manager-generated lockfile and replica-set integration tests.
2. MAC worker lifecycle, secret resolver, project/environment allowlists, retries and drift reconciliation.
3. OQ-15/OQ-18 account-level reservations, risk checkpoints, portfolio projection and broker reconciliation.
4. Authenticated production frontend/API lifecycle and deployment smoke tests.
5. Continue data/AI provider integrations, financial ledger/settlement workflows, commercial integrations and PQC migration in parallel with explicit acceptance evidence.

This refresh records engineering status only. It does not certify regulatory permission, profitability, production live trading, or quantum-resistant deployment.


### 25 December 2026 — additional global research and backlog coverage

#### Standards and external ecosystem updates

- **Algorithmic trading controls:** ESMA MiFID II Article 17 explicitly calls for resilient systems, sufficient capacity, thresholds/limits, erroneous-order prevention, continuity, testing, monitoring and records. Treat this as a design benchmark and determine applicability by the actual legal entity, service and jurisdiction: https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading
- **PQC transition:** NIST published NISTIR 8547 in October 2026 to guide transition from vulnerable cryptography to quantum-resistant standards. FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) are the primary published standards: https://www.nist.gov/publications/transition-post-quantum-cryptography-standards and https://csrc.nist.gov/Projects/Post-Quantum-Cryptography
- **Solana:** December 2026 transaction-v2 material describes opt-in ML-DSA-44 signing, a 3734-byte signer footprint and expected February 2027 mainnet activation. It requires wallets, SDKs and indexers to handle v2; it does not migrate existing Ed25519 accounts automatically. Consensus protection is a separate roadmap item: https://solana.com/upgrades/post-quantum-transaction-signing and https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus
- **MongoDB:** Official Node.js driver and transaction documentation support the driver-provisioning/integration path, but multi-document transactions require a supported deployment topology: https://www.mongodb.com/docs/drivers/node/current/ and https://www.mongodb.com/docs/drivers/node/current/crud/transactions/

#### Additional parallel remediation issues

- Authenticated production frontend lifecycle: [Issue #311](https://github.com/helloinnovators5/ODEIQuant-/issues/311)
- Market-data and AI provider ingestion/provenance: [Issue #312](https://github.com/helloinnovators5/ODEIQuant-/issues/312)
- Cryptographic inventory and Solana transaction-v2 readiness: [Issue #313](https://github.com/helloinnovators5/ODEIQuant-/issues/313)
- Financial ledger, settlement and treasury reconciliation: [Issue #314](https://github.com/helloinnovators5/ODEIQuant-/issues/314)

These supplement issues #307–#309 and broaden the parallel execution backlog across infrastructure, administration, execution/risk, frontend, data/AI, PQC and financial integrity. Issue creation records scoped work; it does not claim those implementations have already been completed.


## 24 December 2026 — current-main research and implementation continuation

**Repository baseline:** `main` at `d5cb4b2643173cfcfebde17b849cea63a6f95017`. This dated addendum supersedes earlier baseline references above where they conflict. The authoritative module catalog remains `server/modules/catalog.mjs`.

### Current engineering evidence

- The catalog still defines 24 active modules, all 24 In Progress, with 0 Not started and 0 Verified built. The catalog's delivery state is a workstream tracker, not a percentage-complete or production-readiness metric.
- The codebase now contains deterministic implementations for the six classic strategy templates, market-making quote intents, grid/DCA ladders, momentum rotation, four-state regime classification, a four-role advisory research council, factor/forecast diagnostics, cost-aware backtest metrics, paper-trading qualification gates, durable simulated-order lifecycle foundations, persistent emergency-stop controls, portfolio snapshots, append-only ledger foundations and settlement-to-ledger posting.
- Those capabilities remain partial where live licensed feeds, model-provider calls, full durable workflow composition, authoritative account state, production credentials, operational schedulers, broker certification or production health evidence are absent.
- Direct inspection confirms `package.json` and `package-lock.json` still do not declare the official `mongodb` Node.js driver. `server/runtime.mjs` supports injected `MongoClientClass`, while `server/index.mjs` invokes `createServerRuntime()` without injecting it. The MongoDB runtime therefore remains a tested adapter foundation, not a provisioned production connection.
- Direct inspection of `server/adapters/mongodb-execution-idempotency.mjs` found the existing reservation key was tenant + workspace + idempotency key, not account-scoped. The paper workflow also calculates proposed exposure from supplied policy data; this is not an atomic account-wide exposure reservation.
- PR #316 now proposes an account-scoped idempotency boundary: require `accountId`, use a unique tenant/workspace/account/idempotency-key index, and isolate the new schema in `execution_idempotency_v2` so legacy account-less reservations and their old unique index are retained rather than silently reinterpreted. PR #316 must pass all current-head CI before merge. This is a first bounded fix, not the complete OQ-15/OQ-18 account reservation, portfolio and broker reconciliation programme.
- PR #303 (implementation status documentation) remains open in the current PR search. PR #298 is an open dependency-update PR. These are separate from the merged research and code changes.

### Fresh research implications

**Algorithmic trading controls.** MiFID II Article 17 describes resilient trading systems, appropriate thresholds and limits, prevention of erroneous orders, continuity, testing and monitoring. ODEI's independent OQ-18 gate should enforce hard pre-trade controls and auditable failure/recovery behavior; strategy or AI outputs must never override those controls. Reference: [ESMA Article 17](https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading).

**PQC migration.** NIST's published standards include FIPS 203 ML-KEM, FIPS 204 ML-DSA and FIPS 205 SLH-DSA. NIST IR 8547 provides transition guidance; ODEI should inventory cryptographic dependencies across TLS, OIDC, signing, backups, secrets, CI/CD and vendors before selecting a staged migration. References: [NIST PQC programme](https://csrc.nist.gov/Projects/Post-Quantum-Cryptography), [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final).

**Solana PQC.** Solana Foundation's December 2026 transaction-signing update describes an opt-in transaction-v2 format for ML-DSA-44, with wallet, SDK and indexer changes required. The published page describes edgenet support and an expected February 2027 mainnet target; this is a roadmap, not a currently completed mainnet migration. ODEI should build compatibility tests against the published v2 format and test cluster without moving funds or claiming network-wide PQC protection. References: [Post-Quantum Transaction Signing](https://solana.com/upgrades/post-quantum-transaction-signing), [Solana PQ roadmap update](https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus).

**MongoDB reliability.** MongoDB's Node.js driver documents ACID multi-document transactions for atomic multi-document state changes and change streams for observing collection/database/deployment changes. ODEI should use transactions for the execution aggregate where the deployment topology supports them, and use change streams as an observation/reconciliation aid rather than as a substitute for durable transactional invariants. References: [Node driver transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/), [Node driver change streams](https://www.mongodb.com/docs/drivers/node/current/monitoring-and-logging/change-streams/).

**Quant validation.** Preserve point-in-time datasets, chronological splits, frozen experiment fingerprints and untouched out-of-sample evaluation. Include commissions, spread, slippage, liquidity, borrow/funding and market impact; test across regimes and compare complex models with naive baselines. No backtest, model score or paper record guarantees future profitability.

**Uganda market-entry.** Before offering regulated investment, brokerage, custody or payment services, classify the exact activity, contracting entity, customer segment and jurisdiction. Verify licensing and data-protection duties with the relevant Ugandan authorities and qualified counsel. Software controls do not confer legal authorization.

### Immediate parallel priorities

1. Complete PR #316 account-scoped idempotency and then implement atomic account-level exposure/cash/position reservations and portfolio projection reconciliation.
2. Provision the official MongoDB driver through the package manager, generate the lockfile, inject it from the server-only entrypoint, and test against a replica set before declaring production readiness.
3. Compose MAC's durable Vercel request worker, secret resolver, project allowlist, scheduler, reconciliation and deployment health checks.
4. Complete authenticated frontend/OIDC deployment tests and MAC/MAD/demo-data end-to-end workflows.
5. Connect licensed market-data and AI providers with provenance, entitlements, freshness and failure handling.
6. Continue ledger/treasury transactional outbox and reconciliation, plus PQC/Solana compatibility tests.

### Production guardrails

Routine code changes, tests, documentation and PR/CI remediation are within the user's standing engineering authorization. Do not infer provider credentials, legal permissions or Vercel project linkage. Do not expose secrets, deposit funds, connect funded accounts, enable live order transmission or place real-money orders as part of engineering tests. Keep live execution disabled until all legal, provider, identity, persistence, risk, resilience and independent acceptance evidence is complete.


## 25 December 2026 — standards and integration research update

This addendum records source-checked updates for the current ecosystem design. It does not represent implementation completion.

### Algorithmic trading controls and operational resilience

ESMA's MiFID II Article 17 requires firms engaged in algorithmic trading to maintain resilient systems, appropriate thresholds and limits, controls preventing erroneous orders, business continuity, testing and monitoring. ODEI's engineering translation is an independent pre-trade risk service, bounded order and rate limits, kill-switch propagation, fault-injection tests, observability and tested recovery. The legal applicability of MiFID II depends on the actual regulated entity and activity; these controls are an engineering reference, not a claim that ODEI is subject to EU law. Source: [ESMA Article 17](https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading).

### Trading interoperability and market-data semantics

FIX is an application-layer business messaging standard, not a transport protocol. It covers pre-trade market data and entitlements, orders/executions, and post-trade allocation, confirmation and settlement workflows across multiple asset classes. ODEI should maintain canonical internal order/execution/market-data contracts and implement FIX adapters where counterparties support them, while retaining explicit proprietary API adapters and counterparty-specific conformance tests. Source: [FIX Protocol standards](https://fixtrading.org/standards/fix-protocol/) and [FIX data transparency](https://fixtrading.org/guidelines/data-transparency/).

### NIST PQC migration — 2026 final transition report

NIST IR 8547 was finalized in October 2026. ODEI's PQC programme should use it as the migration planning reference alongside FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA). Prioritize a cryptographic inventory and dependency map before selecting hybrid or replacement mechanisms; include TLS, identity, signing, key wrapping, backups, software supply chain, hardware security modules and external providers. The NIST roadmap includes deprecation/removal milestones extending to 2035, with earlier migration for high-risk systems. Sources: [NIST IR 8547](https://csrc.nist.gov/pubs/ir/8547/final), [NIST PQC standards](https://csrc.nist.gov/Projects/Post-Quantum-Cryptography).

### Solana transaction-v2 readiness — precise status

Solana Foundation's December 2026 transaction-signing update says SIMD-0759 was merged for implementation on December 17. It defines an opt-in v2 transaction format supporting ML-DSA-44 signers. The source says v2 transactions currently run on edgenet, not general mainnet; mainnet activation is targeted for February 2027 and remains subject to feature activation/release readiness. Wallets, SDKs, indexers and sponsors must support variable signature sizes and transaction version 2; clients reading transactions must request support for version 2. Legacy Ed25519 transactions continue to work, so this is not a blanket conversion of existing accounts. Separate consensus PQC work remains distinct from asset-signing support. Sources: [Solana transaction signing](https://solana.com/upgrades/post-quantum-transaction-signing), [Solana PQ roadmap](https://solana.com/news/solana-accelerates-post-quantum-roadmap-to-february-including-consensus).

### MongoDB transactional design

The Node.js driver's transaction API provides ACID multi-document transactions where the deployment supports them. For OQ-15/OQ-18, use transactional boundaries for account reservations, order lifecycle and durable outbox/projection writes where they share a database; otherwise use explicit saga/reconciliation states and idempotent consumers. Do not treat change streams or polling as substitutes for atomic invariants. Source: [MongoDB Node.js transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/).

### Quant research quality gates

Require immutable dataset/version fingerprints, point-in-time universe membership, chronological splits, frozen strategy parameters, walk-forward evaluation, realistic spread/commission/slippage/funding/borrow/market-impact assumptions, and a benchmark set containing simple baselines. Report confidence intervals, drawdown, turnover, capacity, tail risk and regime sensitivity. Treat hyperparameter search as a multiple-testing problem; keep a final untouched evaluation set and record all trials. Paper-trading success is a release gate, not evidence of future returns.

### Repository status at this update

- PR #317 (global research and implementation-status documentation) has merged as commit `ebe5a7ab22544ee5f194eb03144d733a08b2cdbd`.
- PR #316's first Vite CI run failed on two test expectations after introducing the versioned account-idempotency collection and account-scope requirement. The failing assertions were corrected: runtime tests now expect `execution_idempotency_v2`, and the missing-account test explicitly removes the account fixture. The corrected branch head is `bcf383f64cd0f90ea3c23b84e42d41d505770e62`; latest checks have been queued/pending at the time of this update. Do not merge until they pass.
- Main branch protection is still disabled; issue #318 tracks enabling PR-only changes and required CI/security checks.
- The account-scoped idempotency patch does not implement atomic exposure reservations or complete OQ-15/OQ-18 reconciliation. Those remain open in issue #309.

### Next parallel implementation priorities

1. Pass all PR #316 checks, merge only after exact-head verification, then add atomic account-wide exposure/cash/position reservations and portfolio projection reconciliation.
2. Provision MongoDB via the official package manager, regenerate the lockfile, inject the driver at the production entrypoint and test replica-set behavior.
3. Compose MAC's durable Vercel sync worker, secret resolver, allowlisted project binding, scheduler, reconciliation and health reporting.
4. Complete OIDC/MFA authenticated frontend lifecycle and test every MAC/MAD/demo-data workflow end-to-end.
5. Add licensed market-data and AI provider adapters with provenance, freshness, entitlements, rate limits and fail-closed behavior.
6. Continue ledger/treasury outbox and provider reconciliation; build Solana transaction-v2 compatibility tests against edgenet before any mainnet migration plan.


## Research addendum — 25 December 2026

### ESMA algorithmic-trading control baseline

MiFID II Article 17 requires firms conducting algorithmic trading to operate resilient systems with sufficient capacity, suitable trading thresholds and limits, controls against erroneous orders and disorderly markets, business-continuity arrangements, testing, monitoring and records sufficient for supervisory review. ODEI's control architecture should map these obligations into pre-trade validation, order-rate/size limits, independent kill controls, audit events, recovery drills and evidence retention. The legal applicability depends on the actual regulated activity and jurisdiction; this is an engineering control reference, not a conclusion that every ODEI deployment is directly subject to MiFID II. Source: https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading

### FIX as an application-layer interoperability contract

FIX defines business messages and workflows for orders, executions, market data and post-trade activities; it is independent of the network transport. ODEI should keep canonical internal order/execution events and implement FIX as a provider/venue adapter rather than allowing FIX-specific fields to leak into strategy and risk logic. Sources: https://fixtrading.org/standards/fix-protocol/ and https://fixtrading.org/guidelines/data-transparency/

### NIST PQC transition

NIST FIPS 203 specifies ML-KEM; FIPS 204 specifies ML-DSA; FIPS 205 specifies SLH-DSA. NIST IR 8547, published October 2026, gives transition guidance from quantum-vulnerable cryptographic algorithms. ODEI's first step should be a cryptographic inventory (TLS, signing, key exchange, JWT/JWS, wallet keys, backups, HSM/KMS and third-party dependencies), followed by crypto-agility and staged migration tests. Sources: https://csrc.nist.gov/pubs/ir/8547/final and https://csrc.nist.gov/Projects/Post-Quantum-Cryptography

### Solana transaction-v2 implementation boundary

Solana Foundation's December 2026 update describes opt-in transaction-v2 typed signers with ML-DSA-44. The feature is available on edgenet, with February 2027 identified as the expected mainnet activation target. Wallets, SDKs, indexers, RPC clients and transaction sponsors need version-2 decoding and must stop assuming all signatures are 64-byte Ed25519 signatures. Legacy transactions remain supported; transaction-v2 support is not equivalent to a completed ecosystem-wide PQC migration. Asset signing and validator-consensus migration are separate tracks. Source: https://solana.com/upgrades/post-quantum-transaction-signing

### Quant validation and execution-quality implications

A strategy's backtest is not a production acceptance test. ODEI should preserve immutable point-in-time datasets, universe membership, code/configuration fingerprints and all parameter trials; enforce chronological walk-forward splits and an untouched holdout; model commissions, spread, slippage, funding, borrow and market impact; and report drawdown, tail risk, capacity, turnover, calibration and regime sensitivity. Compare against simple baselines and buy-and-hold. Paper trading tests operational behavior under observed conditions but cannot establish future profitability.

### Repository evidence update

- PR #316 account-scoped idempotency is merged and its exact-head Vite CI, Browser E2E, PostgreSQL migration and CodeQL checks passed.
- PR #319 research refresh and PR #320 status reconciliation are merged.
- Main commit `cd3126cdaeba06719787a2ccc8909a5f85b056be` now has successful Vite CI, Browser E2E and CodeQL checks.
- PR #298 is still open and must be rebased and tested before merge.
- The OQ-15/OQ-18 account reservation and portfolio reconciliation problem remains open; account-scoped idempotency is necessary but insufficient.


## Research addendum — 25 December 2026

### Transactional account reservations and MongoDB deployment topology

MongoDB documents that multi-document transactions provide atomicity across documents and require a supported replica-set or sharded deployment; retryable writes are also not supported by standalone MongoDB deployments. ODEI's account-wide reservation design therefore cannot be validated against a standalone local MongoDB process alone. The integration test environment must use a replica set and exercise transaction retries, write conflicts, duplicate idempotency races and restart recovery.

Sources:
- MongoDB Node.js driver, [Transactions](https://www.mongodb.com/docs/drivers/node/current/crud/transactions/)
- MongoDB manual, [Retryable writes](https://www.mongodb.com/docs/manual/core/retryable-writes/)

### Cryptographic inventory as the first PQC migration deliverable

NIST's NCCoE migration guidance describes a cryptographic inventory that records algorithms, protocols, keys, certificates, system owners and dependencies without collecting secret key material. ODEI should inventory TLS, SSH, JWT/JWS, service-to-service authentication, signing, wallet custody, backups, HSM/KMS and third-party dependencies before choosing migration dates or claiming quantum readiness.

Sources:
- NIST NCCoE, [PQC migration FAQ — cryptographic inventory](https://pages.nist.gov/nccoe-migration-post-quantum-cryptography/FAQ/)
- NIST, [IR 8547 — Transition to Post-Quantum Cryptography Standards](https://csrc.nist.gov/pubs/ir/8547/final)

### Execution-quality transparency

FIX guidance makes execution venue, broker capacity, liquidity indicators and execution method important structured evidence for transaction-cost analysis and best-execution review. ODEI should retain normalized provider events and timestamps alongside strategy decisions, fees, spread and slippage so that backtest assumptions can be compared with realized execution.

Source:
- FIX Trading Community, [Data and transparency](https://fixtrading.org/guidelines/data-transparency/)

### Updated engineering consequence

The new account reservation adapter on the current feature branch is a foundation only. It requires an authoritative account-state reconciliation writer and a transaction-capable MongoDB topology before it can be integrated into paper execution. It does not establish broker execution, settlement, portfolio reconciliation or live-trading readiness.


### AI and agentic systems in capital markets

IOSCO's October 2026 Supervisory Toolkit for AI Use in Capital Markets is explicitly non-binding and designed for risk-based supervision across traditional ML, generative AI and agentic AI. It highlights governance/risk management, third-party and outsourcing risk, disclosure, recordkeeping/reporting, data/model quality, explainability, human oversight, concentration, hallucinations and agentic control risks.

**ODEI Quant implication:** the multi-agent research council must be advisory until independently validated. Store model/provider/version, prompts or reproducible request metadata, data lineage, tool calls, output, disagreement, reviewer/approval, and downstream decision. Apply least-privilege tool permissions, bounded budgets, deterministic pre-trade risk checks, kill controls, provider failover and human review for policy-sensitive actions. AI must never bypass the OMS or risk gate.

Source:
- IOSCO toolkit summary (October 2026), [Supervisory Toolkit for AI Use in Capital Markets](https://boletininternacionalcnmv.es/en/iosco-en/digital-finance-en-iosco-en/iosco-final-report-supervisory-toolkit-for-ai-use-in-capital-markets/)

### Backtest selection bias and multiple testing

Bailey et al.'s Probability of Backtest Overfitting framework uses combinatorially symmetric cross-validation to estimate how often an in-sample-selected strategy fails out of sample. The Deflated Sharpe Ratio addresses selection bias from multiple trials and non-normal return distributions.

**ODEI Quant implication:** OQ-08/OQ-10/OQ-13 must record every candidate and parameter trial, not just the winner. Report trial count, PBO/CSCV where appropriate, Deflated Sharpe Ratio, chronological walk-forward results, untouched holdout, turnover, tail losses, capacity and net-of-cost performance. A simple holdout alone may not adequately correct repeated strategy selection.

Sources:
- Bailey et al., [The Probability of Backtest Overfitting](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253)
- Bailey & López de Prado, [The Deflated Sharpe Ratio](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2460551)

### Market-data licensing, display and non-display use

Exchange data rights are use-case-specific. LME licensing distinguishes internal display, redistribution, non-display use and derived data; London Stock Exchange policies likewise require licensing for redistribution, derived data, service facilitation and non-display use. A personal/self-service API plan may not permit embedding recent data in a customer-facing application or redistributing it.

**ODEI Quant implication:** OQ-05 needs an entitlement registry per provider, instrument/venue, user class, environment, display/non-display purpose, redistribution rights, derived-data rights, retention and audit evidence. Enforce entitlements before exposing data to dashboards, APIs, strategy engines or AI workflows; do not infer commercial rights from successful API authentication.

Sources:
- London Metal Exchange, [Market Data Licensing Agreement](https://www.lme.com/market-data/market-data-licensing/market-data-licensing-agreement)
- London Stock Exchange, [Market Data Licensing](https://www.londonstockexchange.com/en/markets-products/market-data/market-data-licensing)
- London Metal Exchange, [Non-display licence](https://www.lme.com/en/Market-data/market-data-licensing/Non-display)

### Uganda-first regulatory boundary

Uganda's Capital Markets Authority Act lists regulated capacities including stockbroker, dealer, investment adviser, fund manager, custodian and transaction adviser; persons acting in those capacities require approval under the Act. The CMA's published licensed-firms register is dated June 2026. The National Payment Systems Act prohibits offering payment services, operating a payment system or issuing a payment instrument without the relevant Bank of Uganda licence, subject to statutory exceptions. Uganda's Data Protection and Privacy Act governs collection and processing of personal data.

**ODEI Quant implication:** define the legal operating model before enabling custody, pooled capital, investment advice, brokerage, client order routing, fund management, payment handling or settlement. A software platform that routes users to a separately licensed broker is not automatically equivalent to a broker, but actual functions and contractual roles determine the analysis. Keep broker-held client assets, ODEI treasury, internal paper ledgers and third-party payment rails strictly separated. Obtain Uganda-specific legal review and approvals before offering regulated services.

Sources:
- Uganda CMA, [Licensed Firms](https://cmauganda.co.ug/cma-licensed-firms/)
- Uganda Capital Markets Authority Act, [ULII text](https://ulii.org/en/akn/ug/act/statute/1996/1/eng%402023-12-31)
- Bank of Uganda, [Financial Infrastructure and Innovation / NPS licensing](https://bou.or.ug/financial_infrastructure_innovation)
- Uganda National Payment Systems Act, [ULII text](https://ulii.org/en/akn/ug/act/2020/15/eng%402023-12-31)
- Uganda Data Protection and Privacy Act, [ULII text](https://ulii.org/en/akn/ug/act/2019/9/eng%402023-12-31)

### Research-to-module traceability additions

- AI governance, agent permissions, model lineage and oversight: OQ-04, OQ-09, OQ-24.
- Backtest selection bias and trial accounting: OQ-08, OQ-10, OQ-13.
- Data-use entitlements and non-display licensing: OQ-05, OQ-06, OQ-21.
- Uganda market-entry and licensing boundaries: OQ-04, OQ-16, OQ-19, OQ-20, OQ-23, OQ-24.


## Research addendum — Vercel secret semantics and Uganda market-entry boundary — 25 December 2026

### MAC-to-Vercel environment synchronization

Vercel documents that environment variables are encrypted at rest, and that values created as Secrets are write-only after saving. Environment variables are scoped to project/team and deployment environments (Local, Preview, Production and custom environments where available). Changes do not alter already-created deployments; a redeployment is required for new values to take effect. Therefore MAC must not depend on reading existing secret plaintext back from Vercel to prove synchronization. Use a MAC-owned encrypted secret source or approved KMS/Vault reference, write-only provisioning/rotation, and reconcile non-secret metadata (project, key name, environment scope, type, version/fingerprint, last write result and redeploy status). Never put secret values in browser bundles, logs, Git history or API responses. The MAC-to-Vercel worker must bind to an explicitly allowlisted project and environment, use least-privilege credentials, and record each operation without recording values. Sources: [Vercel environment variables](https://vercel.com/docs/environment-variables), [Managing environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables), [Vercel environments](https://vercel.com/docs/deployments/environments).

### Deployment authentication and frontend release model

Vercel Deployment Protection can require authentication for preview and production deployment URLs. ODEI's frontend acceptance must test the intended access model end-to-end, including authenticated SPA navigation, API requests, deep links, session expiry, logout, CSRF protections where applicable, and protected preview access. Deployment protection is an infrastructure boundary; it does not replace ODEI application-level OIDC authorization or role/tenant checks. Source: [Vercel Deployment Protection](https://vercel.com/docs/deployment-protection).

### Uganda regulated-activity classification

Uganda's Capital Markets Authority Act identifies regulated capacities including stock broker, dealer, investment adviser, fund manager, custodian and market adviser, and provides that a person must be approved to act in those capacities. ODEI must classify its actual business model, contracting entity, instruments, customer relationship, custody/payment flows and advisory/discretionary functions before enabling services in Uganda. This legal source is a screening reference, not a legal opinion or conclusion that a particular ODEI activity is licensed or exempt. Obtain current regulator confirmation and qualified local counsel review before customer-facing regulated activity or live execution. Source: [Uganda Capital Markets Authority Act, section 50](https://ulii.org/en/akn/ug/act/statute/1996/1/eng%402023-12-31).

### Engineering acceptance consequences

- MAC secret sync should be write-only with metadata reconciliation, explicit target/environment allowlists and controlled redeployment; do not promise secret-value readback from Vercel.
- MAD should distinguish a successful variable write from a successful deployment that has consumed the new version.
- Frontend production readiness requires both Vercel deployment protection and application OIDC/session/authorization tests.
- Broker integration readiness requires documented contracting entity, jurisdiction, permissions and instrument/account constraints before any live-order release gate can pass.


### Uganda payment-system and personal-data obligations

Uganda's National Payment Systems Act, 2020 assigns the Bank of Uganda regulatory and supervisory functions over payment systems and payment service providers; section 6 prohibits offering a payment service, operating a payment system or issuing a payment instrument without the required licence, subject to the Act's stated exceptions. ODEI must classify any wallet, stored-value, payment initiation, funds transfer, aggregation, settlement or custody-adjacent feature before launch rather than assume it is only software. Source: [Uganda National Payment Systems Act, 2020](https://ulii.org/en/akn/ug/act/2020/15/eng%402023-12-31).

Uganda's Data Protection and Privacy Act applies to processing within Uganda and, in relevant cases, processing personal data relating to Ugandan citizens outside Uganda. Its principles include lawful/fair processing, purpose limitation, data minimization, retention discipline, transparency and security safeguards. It also addresses data-protection officers, security measures, processor obligations, breach notification and automated decision-taking. ODEI's identity, onboarding, AI, telemetry and broker workflows should therefore include data inventory, lawful-purpose/consent records where required, data-subject rights, retention/deletion rules, processor agreements, cross-border transfer review and documented security controls. Source: [Uganda Data Protection and Privacy Act, 2019](https://ulii.org/en/akn/ug/act/2019/9/eng%402023-12-31).

These statutes are engineering and legal-screening references, not legal advice or a determination that ODEI is licensed, exempt, or required to hold a particular licence. Confirm current amendments, regulations, regulator guidance and the exact ODEI operating model with qualified Ugandan counsel and the relevant authority before launch.


## Engineering follow-up — 25 December 2026

### Transactional account reservations and execution controls

PR #322 merged transaction-backed account-entry reservations on 25 December 2026 (merge commit `786e4fa43718c395917094402041a0743b76dbef`). The design reserves cash, exposure and open-position capacity under tenant/workspace/account scope, checks an optimistic account version, and releases capacity on expiry within a MongoDB transaction. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed before merge.

This closes an implementation foundation, not the full trading-control loop. The reservation store is not yet integrated into the paper execution workflow, and its account state still needs an authoritative server-side writer and reconciliation process. Replica-set rollback, multi-process concurrency, partial-fill, sell/close allocation and durable fill-to-position projection remain acceptance requirements.

### Ledger and settlement interoperability

ODEI currently has an append-only double-entry ledger adapter with deterministic entry identity and duplicate replay/conflict detection, plus a durable settlement aggregate that separates provider confirmation, independent approval and reconciliation. A settlement-to-ledger posting boundary uses currency-qualified account mappings and deterministic journal IDs, making retry possible after an interrupted cross-store handoff.

The current handoff is not an atomic transactional outbox. Production readiness still requires durable outbox/worker lifecycle, retry scheduling, settlement-to-journal reconciliation, crash recovery, idempotent duplicate delivery and real payment/provider evidence. Ledger balances must not be treated as custody or safeguarded client funds without the relevant legal and operational structure.

### Acceptance interpretation

Successful CI proves the checked source revision passed those suites. It does not prove production credentials, licensed providers, a deployed Vercel project, real broker connectivity, payment rails, regulatory authorization or profitability. Keep module acceptance at 24 In Progress / 0 Verified Built until the corresponding operational evidence is independently recorded.



## Additional OQ-19/OQ-20 implementation checkpoint — 25 December 2026

PR #323 merged durable settlement-to-ledger recovery (merge commit `e89bc54711443944cb7b9e3e9eb95a2be660a772`). Settled MongoDB records can be discovered when their ledger marker is absent; the posting boundary writes a deterministic journal identity, then marks the settlement after a new insert or an identical replay. A retry can therefore recover the crash window between journal insertion and marker persistence. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed.

This is a polling/recovery mechanism, not an atomic transactional outbox. The deployment still needs a scheduled worker, replica-set crash/retry tests, provider-statement reconciliation, mappings for fills/fees/funding, exception queues and independent financial acceptance. It does not establish payment/custody licensing or operational rails.

