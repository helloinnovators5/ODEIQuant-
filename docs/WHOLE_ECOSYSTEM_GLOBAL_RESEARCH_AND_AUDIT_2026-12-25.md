# ODEI Quant — Whole-Ecosystem Global Research, Implementation Audit and Parallel Engineering Plan

**Audit date:** 25 December 2026  
**Repository:** https://github.com/helloinnovators5/ODEIQuant-  
**Audited main commit:** `8082aab263bb95f825de73303dc6358e68ccf473`  
**Project architecture:** Vite frontend, Node.js server, PostgreSQL control plane and MongoDB adapter/runtime foundations.  
**Status:** Evidence-based engineering snapshot, not production certification, profitability assurance, regulatory approval or live-trading authorization.

## 1. Executive status

ODEI Quant has substantial application and domain foundations across frontend, identity, administration, deterministic quantitative engines, research, strategy validation, paper trading, risk, ledger, settlement, marketplace, billing and webhook security.

The authoritative module catalogue currently reports **24 active OQ workstreams / 24 In progress / 0 Not started / 0 Verified Built**. "In progress" means engineering work has begun; it is not a completion percentage and does not establish production operation. No OQ module currently satisfies all acceptance evidence categories.

The repository now includes the merged Telegram research blueprint (PR #326) and complete Telegram operating-system research (PR #328). Both PR heads passed Vite CI, Browser E2E and CodeQL before merge. On the resulting main commit in this audit, the post-merge Vite CI, Browser E2E and CodeQL runs were still in progress; this document does not claim those main checks have passed.

## 2. Whole-ecosystem global research map

### 2.1 Quantitative research and market data
Use licensed, attributable and point-in-time market data. Normalize OHLCV, ticks, order books, venue timestamps, symbol metadata, corporate actions and trading calendars. Enforce freshness, completeness, sequence and outlier checks; maintain provider failover and data-quality observability. Avoid survivorship and look-ahead bias. Separate public market information from licensed redistribution rights.

### 2.2 AI intelligence and multi-agent research
Use bounded analyst, bull, bear, skeptic, quant and risk roles over a common timestamped evidence packet. Preserve source provenance, disagreement, assumptions, model/version, confidence, abstention and audit history. Benchmark against single-agent and deterministic baselines; measure calibration, drift, latency, cost and net-of-cost usefulness. Protect against prompt injection, data exfiltration and untrusted external content. AI cannot grant permissions, change risk limits or authorize execution.

### 2.3 Strategy discovery and lifecycle
Use typed strategy definitions/DSL rather than unrestricted AI-generated code in the execution process. Version every strategy immutably. Preserve dataset, code, parameter, model and seed fingerprints. Require static validation, simulation, benchmark comparison, deployment authorization, drift monitoring and safe retirement. Evaluate robustness, parameter sensitivity, turnover, liquidity and regime dependence rather than optimizing a single in-sample metric.

### 2.4 Backtesting and validation
Use chronological train/validation/untouched holdout splits and walk-forward evaluation. Model spread, commissions, fees, slippage, funding, borrow, market impact, liquidity and venue constraints where relevant. Include buy-and-hold and simple baselines, multiple-testing controls, regime analysis and cost stress tests. Preserve reproducible experiment records. Historical performance is not a guarantee of future results.

### 2.5 Trading, OMS and execution integrity
Use provider-neutral order/fill/cancel/reject/expiry contracts, stable client order IDs, idempotent commands, durable state transitions and reconciliation. Treat submission timeouts as unknown outcomes until provider state is reconciled. Account-wide cash, exposure and position reservations must be atomic and based on trusted server-owned account state—not caller-supplied snapshots. Partial fills, cancel races, duplicates and process crashes require deterministic recovery.

### 2.6 Broker and exchange connectivity
Build provider-specific adapters behind a canonical gateway. Verify provider entity, jurisdiction, account eligibility, supported APIs/protocols, instruments, order types, precision, margin, fees, market hours, rate limits, programmatic-trading rights and operational support. Do not infer FIX/REST/MT connectivity or jurisdictional availability from marketing material. Keep live transmission disabled until contractual, technical, legal, security and risk gates pass.

### 2.7 Risk and emergency operations
Keep risk independent from strategy and AI. Enforce trusted account-wide exposure, concentration, leverage, liquidity, daily loss, drawdown, order size/value/price collars, rate limits, stale-data blocks and protective stops. Persist pause and kill-switch state; enforce it in every execution path. Distinguish pause-new-entries, cancel-open-orders, reduce-only and flatten. Emergency control must not depend on Telegram or the web frontend being online.

### 2.8 Portfolio, ledger, treasury and settlement
Use immutable double-entry journal entries, explicit currency/precision, deterministic posting IDs, correction/reversal entries and order/fill-to-ledger links. Reconcile against independent broker/provider statements. Compose durable inbox/outbox, leases, retries, exception queues and replay. Do not present a balance as reconciled until independent evidence agrees. Keep broker custody, payment services and the internal Quant Ledger legally and technically distinct.

### 2.9 Identity, security and governance
Verify OIDC authorization-code + PKCE, issuer/audience, MFA/step-up, session rotation/revocation, trusted origins, secure cookies, CSRF, tenant/workspace isolation and server-side object/function authorization. Use least privilege, immutable audit, secret rotation, secure software supply chain, threat modelling and recovery drills. Frontend role visibility is not an authorization boundary.

### 2.10 Frontend and authenticated user lifecycle
Trace Vite routes, API client, identity bootstrap, callback, session refresh, tenant/workspace selection, error states, logout, permission revocation and deep links. Test a real deployed preview with an identity provider. Include responsive dashboard, portfolio, strategy, research, approvals, billing, account and security workflows. Mocked identity tests do not prove production authentication.

### 2.11 MAC/MAD, environment and demo-data governance
MAC owns environment metadata, approved changes, opaque secret references, allowlists, feature flags and Vercel sync requests. A secure sync worker needs a durable queue, leases, approval scope/expiry, server-side secret resolution, redacted audit, retries, drift reconciliation and health reporting. MAD derives counts from the module catalogue and acceptance evidence; show built, remaining, partial, blocked, verified and health states without inflating status. Demo data must be isolated, OFF by default in production, clearly labelled, reversible and unable to contaminate real accounts, broker orders or ledgers.

### 2.12 Infrastructure and deployment
Maintain reproducible package-lock installs, PostgreSQL migrations, MongoDB replica-set support where transactions are required, durable queues, backups/restores, health/readiness, graceful shutdown, observability and deployment rollback. A database adapter without a provisioned driver, production connection, ownership wiring and integration tests is not an operational persistence service. Protect main with required CI/security checks and prevent unreviewed direct changes.

### 2.13 Telegram operating system
The Telegram product has three surfaces: private Official Bot, Vite-powered Mini App, and public intelligence/community channels. Validate webhook secret headers, durably accept/deduplicate updates, validate raw Mini App initData server-side, link Telegram IDs with single-use authenticated ODEI challenges, and bind approvals to immutable expiring intents. Telegram remains an interface; ODEI backend owns identity, risk, orders, ledger and audit. Public groups are never for private financial data or trade approvals. Telegram outage must not stop execution safety.

### 2.14 Billing, marketplace and institutional services
Build server-authoritative entitlements, subscriptions, usage metering, invoice/proration, payment webhook verification/replay defense, strategy licensing, institutional mandates, delegated approvals, team roles and tenant isolation. Payment success is not live-trading authorization. Telegram Stars rules must be applied to digital goods/services sold inside Telegram after classifying each specific offer and journey.

### 2.15 PQC and Solana readiness
Inventory cryptographic algorithms, keys, certificates and trust boundaries across TLS, OIDC, service identity, signing, backups, CI/CD and providers. Plan crypto agility against NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA), with hybrid migration and interoperability tests. Separate application-level wrappers from Solana protocol/validator/wallet support; an app wrapper does not make the network quantum-resistant. Do not claim mainnet PQC support without ecosystem and protocol evidence.

### 2.16 Legal, privacy and jurisdiction readiness
Classify software provision, investment advice, brokerage, custody, capital-markets activity, payment services and settlement separately. For Uganda, verify the exact activity, counterparty and licensing position with CMA/BoU and qualified local counsel; assess PDPO obligations, controller/processor roles, cross-border data transfers, retention, user rights and incident reporting. Apply jurisdiction-specific requirements rather than assuming one global authorization.

## 3. What is implemented — evidence-based inventory

### 3.1 Module catalogue
- 24 modules exist in the authoritative catalogue: OQ-01 through OQ-24.
- All 24 are currently marked In progress.
- 0 are marked Not started and 0 are marked Verified built.
- The catalogue contains dependencies and acceptance scopes. It is the source for workstream counts, not proof that every acceptance item is complete.

### 3.2 Implemented foundations
- **Frontend:** Vite/React/TypeScript application, frontend workbench/dashboard surfaces, API integration foundations and Browser E2E suite. Complete authenticated production lifecycle remains unverified.
- **Identity/security:** OIDC/session/CSRF and tenant/workspace authorization foundations; production identity-provider and end-to-end deployment evidence remain outstanding.
- **MAC:** PostgreSQL-backed administrative change/sync request foundations, Vercel server API client, injectable sync worker and secret-reference preflight. Full worker lifecycle, approved KMS/Vault secret resolver, real project binding, scheduler, drift reconciliation and production sync are not operationally verified.
- **Demo data:** registry/schema and UI/API foundations. Full isolated seed/reset/hide/remove lifecycle and production OFF-by-default enforcement remain incomplete.
- **OQ-05 to OQ-08:** deterministic market regime, attributed news/calendar normalization, technical indicators, factor diagnostics, forecast-vs-naive comparisons and statistical metrics. Licensed provider ingestion, point-in-time coverage and operational alert delivery remain incomplete.
- **OQ-09/OQ-10:** four-role advisory research council, citation validation, deterministic strategy templates, experiment-ledger adapter, bounded nightly review selector and strategy intent foundations. Provider API credentials/orchestration, persistent scheduling and production experiment integration remain incomplete.
- **OQ-11 to OQ-16:** deterministic strategy intents, arbitrage integrity checks, backtest metrics, paper order lifecycle, account-scoped idempotency, live approval foundations and provider-neutral gateway interfaces. Account-wide trusted reservation integration, broker certification and live reconciliation remain incomplete.
- **OQ-17/OQ-18:** portfolio valuation/concentration diagnostics, risk policy, emergency-stop persistence and paper-workflow latch checks. Trusted account-state ingestion, full account-wide exposure enforcement and broker-side kill/cancel remain incomplete.
- **OQ-19/OQ-20:** append-only ledger, settlement evidence/state and settlement-to-ledger posting/recovery foundations. Atomic outbox, scheduled worker, provider statement reconciliation and complete fills/fees/funding mappings remain incomplete.
- **OQ-21 to OQ-24:** marketplace entitlement validation, webhook signature/replay foundations, invoice/proration arithmetic and institutional mandate validation. Complete provider publishing/payment/webhook lifecycle remains incomplete.
- **PQC/Solana:** research and migration documentation; no production cryptographic migration or native Solana PQC support is claimed.
- **Telegram:** research blueprint and complete operating-system architecture are merged; runtime Bot, Mini App, credentials, payment integration and trading workflows are not verified as implemented.

### 3.3 Critical verified gaps
1. **MongoDB production runtime:** package manifest does not declare official `mongodb` driver. `server/runtime.mjs` requires injected `MongoClientClass` when `MONGODB_URI` is set; `server/index.mjs` does not inject it. Production MongoDB startup is not provisioned.
2. **Account-wide reservations:** MongoDB runtime exposes `accountReservations`, but `server/runtime.mjs` does not pass it into `executePaperWorkflow`. Workflow still computes projected exposure from caller-supplied `riskPolicy.currentExposure`. Adapter requires a trusted, reconciled account-state record and transaction-capable MongoDB replica set. Do not wire this as an authoritative gate until account-state ownership and reservation commit/release/expiry/fill lifecycle are designed and tested.
3. **Settlement:** deterministic settlement/ledger posting and replay recovery exist, but worker leases/scheduling, atomic transactional outbox, provider statement reconciliation and complete fee/funding/fill mappings remain outstanding.
4. **MAC Vercel sync:** durable request store, Vercel API client and injectable worker exist, but no complete production worker lifecycle, KMS/Vault resolver, real ODEI project binding or automatic sync is verified. Previous Vercel account discovery found zero ODEI Quant projects.
5. **Frontend deployment:** authenticated production lifecycle and live deployment are not verified; production OIDC factory, trusted provider configuration and required secret-provider dependencies remain.
6. **Provider connectivity:** licensed market-data, AI model and broker provider integrations are incomplete or not verified.
7. **Repository governance:** main branch protection/required checks were reported absent in the latest prior audit; Issue #318 tracks remediation. Recheck before changing this status.
8. **Telegram:** documentation and tracker exist; runtime integration is not yet verified.
9. **PQC:** inventory and compatibility assessment are not a production migration.
10. **Live execution:** no funded-account execution or live order activity is claimed. Engineering support for a live path remains distinct from permission to activate it.

## 4. Active parallel engineering lanes

| Tracker | Workstream | Current engineering focus |
|---|---|---|
| #307 | MongoDB production composition | Official driver, generated lockfile, server-only injection, lifecycle/readiness and replica-set tests |
| #308 | MAC Vercel sync | Worker composition, secret provider, project/environment allowlist, scheduler, retries and drift reconciliation |
| #309 | OQ-15/OQ-18 execution integrity | Trusted account-state writer, atomic reservations, risk checkpoints, order/fill/cancel/expiry lifecycle and crash recovery |
| #311 | Authenticated frontend | OIDC/PKCE, session security, tenant checks, deployed preview E2E and rollback |
| #312 | Market data and AI providers | Provider contracts, provenance, licensed source onboarding, ingestion and evaluation |
| #313 | PQC/Solana | Crypto inventory, algorithm agility, SDK/wallet/transaction compatibility matrix |
| #314 | Ledger/settlement | Durable outbox/inbox, worker leases, provider statements, fee/funding mapping and exceptions |
| #318 | Repository governance | Main protection, required CI/security checks, no force push/deletion |
| #327 | Telegram OS | Bot, Mini App, account link, command/action map, read-only then paper and gated live |
| #115 | VT Markets | Entity/jurisdiction due diligence, adapter capability, demo qualification and gated production path |
| #163 | Frontend/backend integration | Workspaces, approvals, MAC sync and demo lifecycle |
| #329 | Whole ecosystem | Cross-lane dependency coordination, evidence register and parallel execution reporting |

Open PR #298 is a Dependabot development-tooling update and should be assessed independently; do not merge dependency updates without exact-head CI and compatibility evidence.

## 5. Dependency-aware parallel execution order

### Track A — Shared infrastructure and governance
1. Resolve MongoDB driver provisioning and server entrypoint composition using the package manager; never hand-edit lockfile metadata.
2. Add replica-set-backed integration tests and ensure clean shutdown/readiness.
3. Protect main and require Vite CI, Browser E2E, CodeQL and applicable migration checks.
4. Establish service health, deployment evidence, backup/restore and incident runbooks.

### Track B — Trusted execution and financial correctness
1. Define authoritative account-state ownership and reconciliation writer.
2. Integrate atomic account reservations only after trusted state, lifecycle semantics and transaction tests exist.
3. Replace caller-supplied exposure as authority with server-owned state at every authorization checkpoint.
4. Complete order/fill/partial-fill/cancel/reject/expiry/recovery and portfolio projection convergence.
5. Complete settlement outbox, fee/funding/fill postings and external statement reconciliation.
6. Keep live order transmission disabled until every legal/provider/account/security/risk/operational gate passes.

### Track C — Identity, frontend and administration
1. Complete deployed OIDC/PKCE/MFA/session and tenant authorization lifecycle.
2. Compose MAC worker with approved secret provider, Vercel project allowlist, scheduler and reconciliation.
3. Complete demo-data isolation and production OFF-by-default lifecycle.
4. Make MAD derive module counts/status from evidence and expose queues, failures and health.

### Track D — Research, data and AI
1. Establish licensed market data, point-in-time historical coverage and failover.
2. Connect AI provider adapters server-side with secret management, quotas and evaluation.
3. Wire experiment ledger and source provenance into research workflows.
4. Complete walk-forward, holdout, costs, multiple-testing and regime-specific evaluation.
5. Preserve deterministic baselines and ensure AI proposals cannot execute.

### Track E — Telegram product
1. Secure webhook ingress, deduplication and private account linking.
2. Read-only commands and Mini App authentication.
3. Portfolio/research/strategy/backtest surfaces.
4. Paper trading, persistent controls and immutable approvals.
5. Institutional/billing/MAC/MAD extensions.
6. Live trading only after independent release gates.

### Track F — PQC, broker and institutional readiness
1. Complete crypto inventory and Solana compatibility research.
2. Verify VT Markets entity, Uganda eligibility, programmatic rights, platform connectivity and trading conditions in writing.
3. Complete institutional roles, mandates, billing entitlements and payment-provider webhook security.
4. Perform market-by-market legal and data-protection reviews.

## 6. Acceptance and status policy

Use distinct status labels:
- **Not started:** no implementation evidence.
- **In progress:** engineering work exists, but operational acceptance is incomplete.
- **Partially operational:** an explicitly bounded capability works in its declared environment; limitations are documented.
- **Operational:** deployed, integrated, monitored and passing the relevant operational acceptance tests.
- **Verified:** all required implementation, unit, integration, security, acceptance and runtime-health evidence is recorded.
- **Blocked:** an external dependency, authorization, credential, provider or legal prerequisite prevents safe progress.

Never convert a unit-test pass into a production claim. Never treat a documentation PR as runtime implementation. Report module status separately from feature-level status.

## 7. Repository changes in this audit

- PR #326 merged: Telegram Bot/Mini App research blueprint. Its exact PR head passed Vite CI, Browser E2E and CodeQL.
- PR #328 merged: global Telegram operating-system research and architecture. Its exact PR head passed Vite CI, Browser E2E and CodeQL.
- Issue #329 created as the whole-ecosystem audit and parallel autonomous engineering tracker.
- Main head after those merges: `8082aab263bb95f825de73303dc6358e68ccf473`.
- At audit time, main's post-merge Vite CI, Browser E2E and CodeQL were still running. Recheck before treating main as green.
- This document records findings and work priorities; it does not claim the outstanding code changes have been implemented.

## 8. Research reference baseline

### Quant and execution
- Freqtrade: https://github.com/freqtrade/freqtrade
- Hummingbot: https://github.com/hummingbot/hummingbot
- The Probability of Backtest Overfitting: https://papers.ssrn.com/sol3/papers.cfm?abstract_id=2326253
- FINRA algorithmic trading overview: https://www.finra.org/rules-guidance/key-topics/algorithmic-trading

### Security and identity
- OWASP API Security: https://owasp.org/API-Security/
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- NIST Digital Identity Guidelines: https://pages.nist.gov/800-63-4/

### Post-quantum cryptography
- NIST FIPS 203 ML-KEM: https://csrc.nist.gov/pubs/fips/203/final
- NIST FIPS 204 ML-DSA: https://csrc.nist.gov/pubs/fips/204/final
- NIST FIPS 205 SLH-DSA: https://csrc.nist.gov/pubs/fips/205/final

### Telegram
- Bot API: https://core.telegram.org/bots/api
- Mini Apps: https://core.telegram.org/bots/webapps
- Bot payments and Stars: https://core.telegram.org/bots/payments-stars
- Bot developer terms: https://telegram.org/tos/bots

### Uganda and international regulation
- Uganda CMA licensed firms: https://cmauganda.co.ug/cma-licensed-firms/
- Uganda CMA FAQs: https://cmauganda.co.ug/frequently-asked-questions/
- Uganda PDPO: https://pdpo.go.ug/
- ESMA MiFID II Article 17: https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading

Research references are a starting point for due diligence, not legal advice or a substitute for current primary-source verification.


## 9. Verification refresh — 2026-12-25 (repository recheck)

This section supersedes older audit-time commit and CI snapshots above.

### Main branch and merged account-read work

- Current main commit at refresh: `6473910f4a3d3834e8d02649513403037ed351c2`.
- PR #333 merged at that commit: [validated authoritative account snapshot reads](https://github.com/helloinnovators5/ODEIQuant-/pull/333).
- PR #333 added `getAccount({ tenantId, workspaceId, accountId })` to the MongoDB account-reservation adapter. The method performs exact scope lookup, validates the complete account snapshot, and returns an immutable snapshot or `null`.
- PR #333 added tests for valid, missing and incomplete snapshots, and clarified the OQ-18 foundation documentation.
- The exact PR head passed CodeQL, TypeScript/JavaScript analysis, Chromium, validation and migration checks.
- Post-merge main checks were rechecked separately: validation and Chromium completed successfully; TypeScript/JavaScript analysis and migration were still in progress at the time of this refresh. Do not report main as fully green until both finish successfully.

### Important integration boundary

The new account read is a prerequisite, not end-to-end account-wide execution. Current runtime composition exposes `accountReservations`, but its `executePaperWorkflow` wrapper injects execution idempotency, emergency-stop and simulated-order stores without injecting or consuming `accountReservations`. The workflow still calculates projected exposure from caller-supplied `riskPolicy.currentExposure`. Therefore:

- Account-wide reservation enforcement is **not operational end-to-end**.
- The reservation adapter's entry path is buy-side only.
- Trusted account-state reconciliation/writer is still required.
- Fill, partial-fill, sell, cancel, release, expiry and portfolio reconciliation need a unified durable lifecycle.
- Do not enable live order submission by wiring this incomplete adapter into the workflow.

### Additional verified production gaps

- `package.json` still does not declare the official `mongodb` driver.
- `createServerRuntime` requires an injected MongoDB client class when `MONGODB_URI` is configured; the normal server entrypoint does not supply that class. MongoDB production startup is therefore incomplete.
- Telegram webhook verification exists, but replay identity is consumed before dispatch. A dispatch failure can leave a verified update consumed without durable retry delivery. Durable inbox/outbox, worker leases, retries and dead-letter/reconciliation remain required.
- Production OIDC/browser login, a deployed authenticated frontend, Telegram bot/Mini App, live broker execution, and PQC/Solana production compatibility are not established by the repository foundations alone.

### Current open engineering trackers

- #307 MongoDB driver and production runtime composition.
- #308 MAC/Vercel worker lifecycle and reconciliation.
- #309 OQ-15/OQ-18 account-wide reservations and execution lifecycle.
- #311 authenticated production frontend lifecycle.
- #312 market-data and AI provider ingestion/provenance.
- #313 PQC/Solana inventory and compatibility readiness.
- #314 ledger, settlement and treasury reconciliation.
- #318 main-branch governance and required CI/security checks.
- #327 Telegram operating system.
- #329 whole-ecosystem cross-lane coordination.

This refresh records repository evidence and explicit limits. It does not convert partial foundations or unit tests into production-operational claims.


## 10. Verification refresh — post-merge follow-up, 2026-12-25

This section supersedes the PR #334-era snapshots in section 9 where they differ.

### Confirmed merges

- PR #334 merged successfully as the ecosystem audit refresh. Merge commit: `66e6927b721675b3b5bfbb686306f2779162d2ff`.
- PR #316 merged successfully: [account-scoped execution idempotency](https://github.com/helloinnovators5/ODEIQuant-/pull/316). Its exact head `bcf383f64cd0f90ea3c23b84e42d41d505770e62` passed CodeQL, TypeScript/JavaScript analysis, Chromium, validation and migration.
- PR #316 requires `accountId` at the paper execution boundary and scopes the v2 idempotency key by tenant, workspace, account and idempotency key. Legacy account-less records remain in the legacy collection and are not silently reassigned.
- PR #333 remains the merged authoritative account snapshot read foundation.

### What PR #316 does not complete

Account-scoped idempotency is not an atomic exposure reservation. The execution workflow still calculates projected exposure from caller-supplied `riskPolicy.currentExposure`, and the runtime wrapper does not pass the MongoDB `accountReservations` adapter into `executePaperWorkflow`. The complete reservation lifecycle still needs trusted account-state ownership, atomic concurrency-safe exposure/open-position checks, immutable intent binding, and durable fill/partial-fill/cancel/release/expiry/portfolio reconciliation. Live execution must remain disabled.

### Latest main CI snapshot

The PR #334 merge advanced `main` to `66e6927b721675b3b5bfbb686306f2779162d2ff`. A new main-branch workflow had Chromium, validation and TypeScript/JavaScript analysis in progress at the time of this follow-up. Check the exact latest main commit's Actions results before declaring main green.

### Current engineering order

1. Complete OQ-15/OQ-18 trusted account state and atomic reservation lifecycle.
2. Add the official MongoDB driver through npm-generated package-lock updates and inject it in the production server entrypoint; retain dependency injection for tests.
3. Replace replay-before-dispatch webhook handling with durable inbox/outbox processing, worker leases, retry/backoff and dead-letter recovery.
4. Continue MAC/Vercel lifecycle, authenticated frontend, ledger/treasury, market/AI ingestion, PQC/Solana and broker work in independent lanes.
5. Keep the 24-module catalogue evidence-driven. Documentation, mocks and unit tests do not by themselves establish production operation.

This update records the merged implementation and outstanding integration gaps. It does not assert that any production broker, Telegram bot, Vercel environment sync, or authenticated production deployment is live.


## 11. Module catalogue status and feature-level evidence — 2026-12-25

The repository's authoritative module catalogue and `docs/IMPLEMENTATION_STATUS.md` report **24 modules In Progress, 0 Not started and 0 Verified built**. No module has all six required acceptance-evidence categories. This is the module-level status; it does not mean no individual feature works.

Feature foundations documented in the implementation status include:
- OQ-01/OQ-02: tenant/workspace context, OIDC and session-security foundations.
- OQ-03/OQ-04: bounded approval evaluation and governance-decision validation.
- OQ-05–OQ-08: market-regime classification, market-intelligence validation, technical-analysis functions and quantitative research diagnostics.
- OQ-09/OQ-10: advisory research council, experiment-ledger foundations, strategy validation and bounded nightly-review approval logic.
- OQ-11–OQ-14: deterministic strategy templates, arbitrage/backtesting foundations, paper trading and release-qualification evaluation.
- OQ-15/OQ-16: pending-limit OMS, account-scoped idempotency and broker approval foundations.
- OQ-17/OQ-18: portfolio diagnostics, persistent emergency-stop and risk-policy foundations.
- OQ-19/OQ-20: append-only ledger and settlement-to-ledger posting foundations.
- OQ-21–OQ-24: billing/entitlement, webhook, developer-platform and institutional-governance foundations.

These are feature-level foundations, not blanket claims that the corresponding modules are operational. The acceptance categories remain: implementation deployed, unit tests, integration tests, security review, acceptance sign-off and runtime health.

### Current main CI after PR #334

At the latest recheck, main commit `66e6927b721675b3b8c21259ccd5575feac93018` had Chromium, validation and TypeScript/JavaScript analysis completed successfully.

### PR #335 documentation refresh

PR #335 records the merged PR #316/#334 evidence and clarifies that account-scoped idempotency is not atomic exposure reservation. Its CodeQL, Chromium and validation checks passed at the latest PR-head poll; TypeScript/JavaScript analysis was still in progress. Do not merge until that final required check succeeds.


## 12. Global research and evidence refresh — 2026-12-25

This section supersedes earlier PR #335 pending-check wording: PR #335 was subsequently merged as `e19a18e895a1d8e77f48be867b974d7b0fa52fc2`; PR #336 was merged as `35766cfc95c8eae42f066ac29cf21af640049acf`. Both were merged only after Vite CI, Browser E2E and CodeQL passed on their exact heads.

### Updated external standards and platform evidence

1. **Post-quantum migration:** NIST's current migration material continues to identify FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) as the first finalized PQC standards. NIST published its transition roadmap, NISTIR 8547, on 2026-10-27. ODEI Quant should maintain a cryptographic inventory, classify data by confidentiality lifetime, identify TLS/signature/key-establishment dependencies, plan crypto-agility and test hybrid migration. This does not establish that Solana's protocol, validators or transaction signatures natively support these algorithms; app-level wrapping must not be represented as native network support.
   - https://csrc.nist.gov/Projects/Post-Quantum-Cryptography
   - https://www.nist.gov/news-events/news/2026/10/nist-report-provides-guidelines-transition-post-quantum-cryptography
   - https://pages.nist.gov/nccoe-migration-post-quantum-cryptography/FAQ/

2. **MongoDB transaction and retry design:** MongoDB's Node.js driver documentation describes multi-document transactions as atomic across participating writes; retryable writes have topology and write-concern requirements and do not replace application-level idempotency or workflow recovery. Atomic account reservations therefore need an explicitly supported replica-set/sharded topology, transaction boundaries, unique scoped intent keys, conditional state transitions, and crash/retry tests. Standalone MongoDB must not be assumed to provide equivalent multi-document transaction semantics.
   - https://www.mongodb.com/docs/drivers/node/current/crud/transactions/
   - https://www.mongodb.com/docs/manual/core/retryable-writes/
   - https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/

3. **Telegram ingress and Mini App trust:** Telegram documents HTTPS Bot API requests and the `X-Telegram-Bot-Api-Secret-Token` webhook header. Mini Apps explicitly require server-side validation of raw `initData`; `initDataUnsafe` must not be trusted. ODEI's verified webhook boundary is a useful first layer, but reliable delivery still requires a durable inbox, deduplicated event identity, worker leases, retry/backoff, idempotent dispatch, dead-letter handling and reconciliation after crashes.
   - https://core.telegram.org/bots/api
   - https://core.telegram.org/bots/webapps

4. **Algorithmic trading controls:** ESMA MiFID II Article 17 requires effective systems and risk controls, thresholds and limits, resilience, testing, monitoring, continuity and records for firms within its scope. This is a useful control-design benchmark, not a determination that ODEI Quant or its operator is subject to EU MiFID II. Jurisdiction-specific counsel and regulator analysis remain necessary, including for Uganda.
   - https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading
   - https://cmauganda.co.ug/
   - https://pdpo.go.ug/

### Updated repository evidence

- PR #335 merged: `e19a18e895a1d8e77f48be867b974d7b0fa52fc2`.
- PR #336 merged: `35766cfc95c8eae42f066ac29cf21af640049acf`.
- Both PR exact-head required checks verified successful: Vite CI, Browser E2E and CodeQL.
- Source review reconfirmed that `package.json` has no official `mongodb` dependency and the normal `server/index.mjs` entrypoint does not inject a MongoClient class. Configuring `MONGODB_URI` alone therefore does not complete production MongoDB composition.
- Source review reconfirmed that the paper workflow computes projected exposure from caller-provided `riskPolicy.currentExposure`; account-wide authoritative reservation and exposure lifecycle remain incomplete.
- Source review reconfirmed that webhook replay identity is consumed before dispatch; a failed dispatch needs durable recovery rather than an unsafe replay-order change.
- The evidence-based module catalogue remains **24 In Progress, 0 Not started, 0 Verified built**. The merged documentation PRs do not change module acceptance.

### Engineering consequences and parallel work lanes

- **OQ-15/OQ-18:** make trusted account state authoritative; atomically reserve exposure and position capacity; bind immutable intent and idempotency identity; commit/release reservations through partial fill, fill, cancel, reject, expiry and reconciliation; fail closed on unknown provider state.
- **MongoDB runtime:** add the official driver with package-manager-generated lockfile, inject it in production composition, define supported topology and transaction semantics, and run replica-set integration/crash tests.
- **Telegram:** replace consume-then-dispatch as the sole delivery mechanism with durable inbox/outbox processing, worker leases, retry/backoff, dead-letter and reconciliation; preserve idempotent side effects.
- **MAC/MAD and Vercel:** add server-side secret-provider resolution, explicit project/environment allowlists, durable sync jobs, drift detection, retries and health evidence. Never expose secret values in browser code or logs.
- **Frontend/auth:** finish OIDC/PKCE, session lifecycle, MFA/passkeys as applicable, tenant/object authorization, CSRF and deployed authenticated end-to-end tests.
- **Ledger/treasury:** atomic settlement-to-ledger delivery, balanced double-entry postings, provider statements, fee/funding mappings and exception workflow.
- **Data/AI/research:** provider licensing, point-in-time provenance, synchronized universes, independent baselines, calibration/drift, walk-forward and overfitting controls.
- **Broker/PQC/institutional:** provider certification and legal gates; key inventory and migration tests; tenant mandates, billing and audit evidence.

No production MongoDB readiness, end-to-end atomic account-wide risk enforcement, Telegram eventual delivery, automated Vercel secret sync, authenticated production deployment, native Solana PQC support or funded-account execution is claimed by this refresh.


## 12. Research and source-audit addendum — 25 December 2026

This addendum supplements the ecosystem map above with current primary-source research and a fresh inspection of the execution and webhook source. It does not alter module acceptance totals.

### 12.1 PQC migration baseline — NIST IR 8547 final

NIST published the final **IR 8547, Transition to Post-Quantum Cryptography Standards**, on 27 October 2026. The migration programme must be based on an inventory of vulnerable public-key algorithms, key-establishment use, signatures, certificates, trust boundaries and data confidentiality lifetimes—not simply adding an ML-DSA library. The existing standards baseline is FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA). Prioritize long-lived confidential data and high-impact signing systems, preserve crypto agility, and validate implementations and provider support. References: [NIST IR 8547 final](https://csrc.nist.gov/pubs/ir/8547/final), [NIST PQC standards](https://csrc.nist.gov/Projects/Post-Quantum-Cryptography), [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final).

### 12.2 Solana typed transaction signers — implementation readiness, not mainnet readiness

Solana Foundation's December 2026 post-quantum transaction-signing update describes SIMD-0759 and transaction v2 with opt-in ML-DSA-44 signers. The Foundation reports edgenet test-cluster support and an expected February 2027 mainnet activation target with Solana 3.0; the target may move, and no production readiness should be inferred. The compatibility impact is material for transaction readers and signers:
- RPC reads must declare `maxSupportedTransactionVersion: 2` when decoding v2 transactions.
- Parsers and indexers must stop assuming every signature is 64 bytes.
- The first signature must not be assumed to be a globally unique transaction identifier for v2.
- Wallets, SDKs, sponsored transactions, transaction size limits and off-curve signer assumptions require explicit compatibility tests.
- Existing Ed25519 accounts do not become post-quantum automatically; migration is opt-in and requires wallet/key custody planning.

ODEI action: add version-aware parsing and fixtures in an isolated test-cluster adapter; do not submit mainnet transactions or claim native PQC protection for existing Solana accounts. References: [Solana Foundation — Post-Quantum Transaction Signing](https://solana.com/upgrades/post-quantum-transaction-signing), [SIMD-0759](https://simd.live/simd/0759-typed-transaction-signers).

### 12.3 Backtest correctness — add explicit look-ahead analysis

Freqtrade's maintained documentation highlights that loading full historical dataframes can make future candles available to indicator and signal calculations, producing false profitability. Its lookahead-analysis compares baseline and perturbed backtests to detect changed indicator values and shifted entries/exits. ODEI's acceptance suite should include equivalent leakage probes, recursive/warm-up analysis, frozen point-in-time datasets and untouched holdouts, in addition to fees and slippage. A profitable backtest that fails leakage checks is rejected. References: [Freqtrade lookahead analysis](https://www.freqtrade.io/en/stable/lookahead-analysis/), [Freqtrade backtesting](https://www.freqtrade.io/en/stable/backtesting/).

### 12.4 API security and Uganda operating context

Use OWASP API Security Top 10 as a traceable threat baseline, particularly object/function authorization, authentication, unrestricted resource consumption, sensitive business flows, SSRF, misconfiguration and unsafe API consumption. For Uganda-facing activity, CMA's licensed-firms register is a verification source for regulated capital-markets counterparties; it is not a substitute for determining ODEI's own activity classification or obtaining legal advice. PDPO registration and data-processing duties must be assessed for the actual controller/processor roles and processing purposes. References: [OWASP API Security Top 10](https://owasp.org/www-project-api-security/), [CMA licensed firms](https://cmauganda.co.ug/cma-licensed-firms/), [Uganda PDPO](https://pdpo.go.ug/).

### 12.5 Newly confirmed OQ-15/OQ-18 source boundary

The MongoDB account-reservation adapter contains a meaningful transaction-backed **buy-side entry** reservation lifecycle: tenant/workspace/account scoping, atomic cash/exposure/open-position capacity checks, account-version checks, replay/conflict handling, and commit/release/expiry transitions. Its tests cover core adapter lifecycle cases. However:
- `server/runtime.mjs` exposes the adapter without composing it into `executePaperWorkflow`.
- `server/modules/execution-workflow.mjs` still calculates proposed exposure using caller-supplied `riskPolicy.currentExposure`; this is not authoritative account-wide risk state.
- Sell/close, partial-fill, reversal and crash-reconciliation semantics are not established by the buy-side adapter tests.

Required integration remains trusted account snapshot -> versioned risk evaluation -> atomic reservation -> durable order intent -> paper adapter -> reservation commit/release -> portfolio and ledger reconciliation. Do not count adapter tests as end-to-end OMS acceptance.

### 12.6 Newly confirmed OQ-22 webhook recovery boundary

The current ingress verifies the request, consumes durable replay identity, then dispatches. A dispatch failure leaves the event consumed; simply moving replay consumption after dispatch would risk repeating side effects after a partial dispatch. The correct direction is a durable inbox record and claim/lease, idempotent outbox/downstream effect key, bounded retries, dead-letter state, operator replay and provider reconciliation. Acceptance must include duplicate delivery, worker crash before and after partial dispatch, lease expiry and concurrent workers.

### 12.7 MongoDB production runtime and delivery status

The current package manifest does not declare the official `mongodb` Node.js driver. The server entrypoint calls `createServerRuntime()` without injecting `MongoClientClass`, while the runtime intentionally fails closed if `MONGODB_URI` is configured without that dependency. The production MongoDB startup path is therefore not complete. Add the driver through the package manager and generate the lockfile; do not hand-edit lock metadata.

The authoritative acceptance register remains **24 In Progress / 0 Not started / 0 Verified built**. The source findings above are integration work, not completion events. Documentation PR #338 separately records the reservation, webhook and MongoDB boundaries; it must pass its configured checks before merge.

### 12.8 Parallel delivery sequence

1. Integrate account reservations into paper OMS with authoritative snapshots, fill/cancel/crash recovery and concurrency tests.
2. Implement OQ-22 durable inbox/outbox and retry/reconciliation semantics.
3. Provision the official MongoDB driver and production entrypoint lifecycle; verify transaction-capable deployment and shutdown.
4. Complete MAC worker leases, approved secret resolution, project allowlisting, retries and drift reconciliation.
5. Complete authenticated Vite deployment and browser security acceptance.
6. Connect licensed market data and model providers; enforce provenance, look-ahead, calibration, drift and reproducibility checks.
7. Complete ledger/settlement outbox and independent statement reconciliation.
8. Add Solana v2 / ML-DSA-44 test-cluster fixtures and cryptographic inventory; no mainnet rollout before provider and protocol readiness.
9. Complete Telegram, broker due diligence, billing, institutional mandate and repository protection workstreams.

No external trading stack is to be wholesale imported into the trusted execution path. Reuse ideas only after licence, dependency, security and architecture review; ODEI's own risk gate, OMS, audit and accounting remain authoritative.
