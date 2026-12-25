# ODEI Quant — ecosystem engineering continuation checkpoint

**Checkpoint:** 25 December 2026  
**Repository baseline at initial checkpoint:** `main` at `050af852a9531b44830ac9a548acbc386a856588` (historical baseline; see post-merge audit below).  
**Scope:** Global research, current implementation evidence, newly verified gaps and parallel engineering priorities.  
**Status:** Engineering checkpoint only. It is not a production-readiness, regulatory, custody, profitability or live-trading certification.

## 1. Executive status

The repository contains substantial Vite/React/TypeScript frontend, Node.js server, PostgreSQL control-plane, MongoDB adapter, deterministic quant, governance, identity, ledger, settlement, marketplace and security foundations.

The authoritative module catalogue remains **24 active workstreams / 24 In Progress / 0 Not started / 0 Verified Built**. “In Progress” means work has begun; it does not mean that a module is complete or accepted. Module acceptance requires the documented evidence categories: deployed implementation, unit tests, integration tests, security review, acceptance sign-off and runtime health.

Current main is `050af852a9531b44830ac9a548acbc386a856588`. On this exact main head, Vite CI, Browser E2E and CodeQL report success. These checks do not establish a deployed authenticated production lifecycle, live provider connectivity or production financial operations.

## 2. Global research domains and architecture decisions

### 2.1 Algorithmic trading, market integrity and execution controls
Use an independent OQ-18 order gate with hard limits for authorization, price collars, order size/value, message rate, exposure, duplicate strategy execution and emergency stop. Test stale data, malformed orders, provider outages, partial fills, duplicate requests, restart and recovery. Preserve attributable, timestamped decisions and provider responses. Strategy and AI layers must never weaken hard risk limits.

### 2.2 Execution interoperability
Maintain canonical provider-neutral order, execution, fee, funding and reconciliation contracts. Use FIX where counterparties support it and explicit proprietary adapters elsewhere. Normalize symbols, precision, timestamps, order states, execution IDs, reject codes and sequence behavior. A provider HTTP success is not proof of a final fill.

### 2.3 Quant research and strategy validation
Use point-in-time, survivorship-controlled data; frozen dataset/code/configuration fingerprints; deterministic seeds; chronological train/validation/test windows; untouched holdouts; and explicit treatment of corporate actions, spread, commissions, slippage, market impact, borrow/funding and liquidity. Correct for multiple testing and compare forecasts with naive baselines. Backtests do not prove future profitability.

### 2.4 AI and multi-agent governance
Preserve analyst, bull, bear and quant-skeptic evidence, citations, assumptions, disagreements, model version and confidence. Benchmark model output against deterministic baselines and test drift, leakage, prompt injection and data exfiltration. AI may propose research but must not control permissions, secrets, risk limits, approvals or live order submission.

### 2.5 Identity and application security
Verify OIDC authorization-code + PKCE, issuer/audience, MFA, trusted origins, secure cookies, CSRF, session revocation, tenant/workspace membership and server-side authorization as one deployed lifecycle. Use OWASP ASVS as a traceable verification baseline. Keep secret values out of browser bundles, VITE variables, logs and ordinary database records.

### 2.6 Post-quantum cryptography and Solana
Maintain an algorithm/key/certificate inventory across TLS, OIDC, service identity, signing, backups, secrets, CI/CD and providers. Plan crypto agility and vetted hybrid migration against NIST FIPS 203/204/205 and the NIST transition roadmap. Treat Solana protocol-level signing support separately from application-level wrappers; a wrapper does not make the network quantum-resistant. Validate wallet, SDK, transaction parser and indexer compatibility on supported test environments before any production migration.

### 2.7 Uganda-first regulatory and data protection
Classify capital-markets activity, investment advice, brokerage, custody, payment services, settlement and software provision separately. Verify counterparties against current CMA and Bank of Uganda registers and establish PDPO registration, cross-border processing, retention and breach obligations with qualified counsel. Software controls do not replace licensing or legal authorization.

### 2.8 Ledger, settlement and treasury
Use immutable double-entry journal entries, explicit currency/account mappings, deterministic posting identities and reconciliation against independent provider/broker statements. Design retryable inbox/outbox processing, exception queues and recovery for fills, fees, funding, settlement, reversals and corrections. Never label balances reconciled without matching external evidence.

### 2.9 MAC, MAD and platform operations
MAC is the governed control point for environment-variable metadata and approved changes. Store opaque secret references; resolve plaintext only server-side through an approved secret manager. Sync workers need leases, bounded retries, idempotency, redacted audit, project/environment allowlists, drift reconciliation and deployment-health evidence. MAD should derive status from catalogues and acceptance evidence, not UI presence or green CI alone.

### 2.10 Marketplace, billing and institutional services
Keep entitlements, signed webhook verification/replay defense, invoice arithmetic, subscription state, mandates, approvals and publishing lifecycle auditable and idempotent. Provider-specific delivery, retry and reconciliation must be tested before operational claims.

## 3. Implementation inventory — foundations versus operational status

| Domain | Implemented foundations | Still incomplete / not verified |
|---|---|---|
| Frontend and MAD | Vite, React, TypeScript, module catalogue, workbench/reporting surfaces and browser E2E suite | Complete authenticated production lifecycle, deployed health, full API integration and evidence-driven acceptance |
| MAC | Governed change requests, opaque secret references, PostgreSQL sync request persistence, server-only Vercel API client, injectable worker and secret preflight | KMS/Vault resolver, worker lifecycle/scheduler, runtime credentials, ODEI project binding, retry/recovery, drift reconciliation and measured MAD worker health |
| Demo Data | Registry, schemas and UI/API contract foundations | Isolated seed/test/reset/hide/remove workers, OFF-by-default enforcement and proof of separation from real accounts, ledgers and brokers |
| OQ-01–04 | Request context, membership boundary, OIDC/session/CSRF foundations, administrative approval and governance validation | Production identity provider, complete MFA/device/session lifecycle, full persistence and deployed end-to-end authorization evidence |
| OQ-05–08 | Provenance and regime foundations, news/calendar normalization, technical indicators, factor diagnostics, forecast comparisons and research statistics | Licensed production feeds, ingestion/backfill/failover, point-in-time coverage, alert delivery and orchestrated research jobs |
| OQ-09–10 | Advisory four-role research council, citation checks, experiment-ledger adapter, review selector and deterministic strategy templates | Connected model APIs, durable workflow/scheduler, production experiment persistence and model evaluation on licensed datasets |
| OQ-11–16 | Strategy intents, arbitrage checks, backtest metrics, release qualification evaluator, paper OMS, account-scoped idempotency and live-approval foundations | Authoritative account reservations integrated into workflow, durable order/fill/portfolio aggregate, independent account metrics, provider certification and live broker reconciliation |
| OQ-17–18 | Portfolio valuation/concentration, risk policy, emergency-stop store and persisted latch checks | Authoritative account state ingestion, account-wide enforcement through all order paths and broker-side kill/cancel controls |
| OQ-19–20 | Append-only ledger, settlement state/evidence, settlement-to-ledger posting and retryable unposted-settlement recovery | Scheduled recovery worker, atomic transactional outbox, fills/fees/funding mappings, provider statement reconciliation and exception operations |
| OQ-21–24 | Entitlement/licence validation, webhook signature/replay foundations, exact invoice/proration arithmetic and mandate validation | Complete provider publishing/payment/webhook lifecycle, durable inbox/outbox workers and enterprise operations |
| Infrastructure | PostgreSQL control-plane, MongoDB adapters/runtime abstraction, CI, CodeQL and browser tests | Official MongoDB driver dependency and production entrypoint injection, supported MongoDB service/replica-set tests, backups/restore, monitoring and deployment verification |
| PQC/Solana | Research and migration documentation | No production cryptographic migration or native Solana PQC integration claimed |

### Trading templates and policy foundations
The native strategy library includes SMA 20/50 crossover, RSI reversion, RSI dip, trend pullback, 20-day breakout/10-day exit and 5% stop-loss. Additional bounded intents include market making, grid/DCA and volatility-adjusted momentum rotation. The regime classifier uses calm/ranging/nervous/free-fall states with three-observation confirmation. Risk-policy foundations include 15% maximum drawdown, 3% daily loss, three open positions, protective stops and emergency-stop controls. These are deterministic foundations, not proof of profitability or production enforcement.

## 4. Newly verified engineering findings — 25 December 2026

### 4.1 Repository baseline and CI
- Main: `050af852a9531b44830ac9a548acbc386a856588`.
- Vite CI, Browser E2E and CodeQL succeeded on this exact head.
- PR #298 is the only open pull request at checkpoint time.
- GitHub reports `main` as unprotected, with no required status checks. Branch protection/ruleset enforcement is a high-priority governance gap (Issue #318).

### 4.2 OQ-15 account-scoped idempotency
PR #316 merged as `ab0b671e2d58f224cb5a786585cbab9761ef0be8`. The paper workflow now requires `accountId`; the new unique idempotency scope includes tenant, workspace, account and idempotency key. The new `execution_idempotency_v2` collection preserves legacy account-less records without assigning them to arbitrary accounts. This is account-scoped idempotency, not a complete account-wide execution reservation.

### 4.3 Transactional account reservation adapter exists but is not composed into paper execution
The MongoDB runtime constructs and exposes `accountReservations`. The adapter uses MongoDB transactions to reserve cash, exposure and open-position capacity against a trusted account snapshot. However:
- `server/runtime.mjs` does not pass `accountReservations` into `executePaperWorkflow`.
- `executePaperWorkflow` still calculates projected exposure from caller-supplied `riskPolicy.currentExposure`.
- Account state must be populated/maintained by a trusted reconciliation workflow; the reservation adapter cannot treat caller order input as authoritative state.
- Reservation lifecycle still needs integration with order creation, fill, cancellation, expiry and portfolio projection.
This is a critical next OQ-15/OQ-18 integration task. Do not claim account-wide risk enforcement until complete.

### 4.4 MongoDB production runtime is not provisioned
- `package.json` does not declare the official `mongodb` driver.
- `server/runtime.mjs` accepts an injected `MongoClientClass` and fails closed if `MONGODB_URI` is configured without one.
- `server/index.mjs` still calls `createServerRuntime()` without injecting a MongoDB driver.
- The adapter layer is extensive, but production entrypoint wiring and real supported MongoDB integration tests remain outstanding.
Add the driver with the package manager and generate the lockfile; do not hand-edit lock metadata.

### 4.5 Settlement-to-ledger recovery
PR #323 merged as `e89bc54711443944cb7b9e3e9eb95a2be660a772`. Settled records without ledger markers can be discovered. Posting uses deterministic journal identity and marks the settlement after a new insert or identical replay, allowing retry after a crash between journal insertion and marker persistence. Exact-head Vite CI, Browser E2E, PostgreSQL migration tests and CodeQL passed for the PR. This is polling/recovery, not an atomic transactional outbox. A scheduled worker, replica-set crash/retry tests, provider statement reconciliation, fill/fee/funding mappings and exception queues remain open.

### 4.6 Main branch governance
Issue #318 records that GitHub currently reports `main` unprotected and no required status checks. Configure PR-only changes, required Vite CI, Browser E2E, CodeQL and PostgreSQL migration checks, block force pushes/deletion and document any emergency bypass. Confirm the effective rules with GitHub after configuration.

## 5. Parallel engineering priorities

1. **Repository governance:** protect main and require exact-PR-head CI/security/migration checks.
2. **MongoDB production foundation:** add the official driver through the package manager, inject it from the server-only entrypoint, preserve dependency injection for tests, and add replica-set integration coverage.
3. **OQ-15/OQ-18:** connect transactional account reservations to the paper workflow; replace caller-supplied exposure with authoritative account snapshots; integrate reservation release/commit with durable order transitions, fills, cancellation, expiry and portfolio projection.
4. **OQ-19/OQ-20:** compose scheduled settlement recovery with operational leases, bounded retry, provider-statement reconciliation, mappings for fills/fees/funding and exception queues.
5. **MAC:** compose durable worker lifecycle, secret-provider interface, actual project allowlist, redacted retry/reconciliation and MAD health reporting.
6. **Authenticated frontend:** verify OIDC/PKCE, MFA, session refresh/revocation, CSRF, tenant isolation and MAC/MAD controls against a real protected preview deployment.
7. **Market data and AI:** connect licensed providers, provenance, freshness/backfill, model adapters, baseline evaluation and experiment lineage.
8. **PQC/Solana:** maintain algorithm inventory and implement test-cluster compatibility prototypes only; no mainnet or production cryptographic switch without review.
9. **Demo data:** implement isolated OFF-by-default seed/test/reset/hide/remove operations and audit each lifecycle transition.
10. **OQ-21–24:** complete provider-specific webhook, billing, entitlement and mandate lifecycle integrations with durable retry/reconciliation.

## 6. Safety and acceptance rules

- Green CI proves only that the tested revision passed those suites.
- A module is not “Verified Built” until all required acceptance evidence is recorded.
- Keep paper and live execution separated. This paper workflow must never call broker order methods.
- Live execution requires separate legal, provider, account, security, risk, monitoring and operational gates.
- Do not enable custody/payment services or represent regulated services as authorized without verified licensing and qualified legal review.
- Never claim profitability; require out-of-sample evidence and healthy paper operation before any separate live-release review.
- Do not claim production deployment, provider connectivity, MongoDB production readiness or authenticated live lifecycle without direct runtime evidence.

## 7. Primary engineering issues

- [#307 MongoDB driver and production entrypoint](https://github.com/helloinnovators5/ODEIQuant-/issues/307)
- [#308 MAC Vercel worker lifecycle](https://github.com/helloinnovators5/ODEIQuant-/issues/308)
- [#309 OQ-15/OQ-18 account reservations and reconciliation](https://github.com/helloinnovators5/ODEIQuant-/issues/309)
- [#311 Authenticated production frontend lifecycle](https://github.com/helloinnovators5/ODEIQuant-/issues/311)
- [#312 Market-data and AI provider ingestion](https://github.com/helloinnovators5/ODEIQuant-/issues/312)
- [#313 PQC inventory and Solana transaction-v2 readiness](https://github.com/helloinnovators5/ODEIQuant-/issues/313)
- [#314 Ledger, settlement and treasury reconciliation](https://github.com/helloinnovators5/ODEIQuant-/issues/314)
- [#318 Protect main and require CI/security checks](https://github.com/helloinnovators5/ODEIQuant-/issues/318)

## 8. External research references

- ESMA, [Supervisory Briefing on Algorithmic Trading](https://www.esma.europa.eu/press-news/esma-news/esma-issues-supervisory-briefing-algorithmic-trading) and [MiFID II Article 17](https://www.esma.europa.eu/publications-and-data/interactive-single-rulebook/mifid-ii/article-17-algorithmic-trading).
- FIX Trading Community, [FIX Protocol](https://fixtrading.org/standards/fix-protocol/) and [Post-trade processing](https://fixtrading.org/guidelines/post-trade/).
- NIST, [AI Risk Management Framework](https://www.nist.gov/itl/ai-risk-management-framework), [PQC standards](https://csrc.nist.gov/Projects/Post-Quantum-Cryptography) and [IR 8547 transition roadmap](https://csrc.nist.gov/pubs/ir/8547/final).
- OWASP, [Application Security Verification Standard](https://owasp.org/www-project-application-security-verification-standard/).
- Uganda, [Capital Markets Authority Act](https://ulii.org/en/akn/ug/act/statute/1996/1/eng%402023-12-31), [CMA licensed firms](https://cmauganda.co.ug/cma-licensed-firms/), [National Payment Systems Act](https://media.ulii.org/media/legislation/18297/source_file/d1fd12f2a2195d1e/2020-15.pdf) and [PDPO guidance](https://pdpo.go.ug/media/2022/01/20102021105143-Registration_Classification_and_Guidance_Notes.pdf).


## Post-merge audit refresh — 25 December 2026

**Verified main:** `e3048ccce18e7c038912c2586d8b39ce20a44cb3` (PR #324).  
**Push CI on this exact main commit:** Vite CI, Browser E2E and CodeQL all completed successfully (workflow runs 51790657038, 51790657003 and 51790656909 respectively). These results do not establish a production deployment or live authenticated runtime.

### Reconfirmed OQ-15/OQ-18 integration boundary

A fresh source read of `server/runtime.mjs`, `server/modules/execution-workflow.mjs` and `server/adapters/mongodb-account-reservations.mjs` confirms:

- The MongoDB runtime exposes `accountReservations`, but the runtime's `executePaperWorkflow` composition passes only `executionIdempotency`, `emergencyStop` and `simulatedOrders`. The reservation store is not injected into the workflow.
- `executePaperWorkflow` still requires and uses caller-provided `riskPolicy.currentExposure` to compute projected exposure. It does not obtain exposure, available cash or open-position counts from an authoritative account snapshot.
- The reservation adapter has transaction-backed reserve/commit/release/expiry primitives, version checks, tenant/workspace/account scoping and idempotency. Its contract requires a trusted account-state record; no verified production reconciliation writer currently supplies that state.
- Therefore, account-wide capacity enforcement is **not operational**. Do not wire a caller-supplied account version or risk snapshot as if it were authoritative. The next integration must define trusted account-state ownership and a crash-safe order/reservation/fill/cancel/expiry lifecycle, then test concurrency and transaction rollback on a replica set.

### MongoDB production entrypoint

The current `package.json` does not declare the official `mongodb` Node.js driver. `server/runtime.mjs` requires an injected `MongoClientClass` when `MONGODB_URI` is configured, while `server/index.mjs` calls `createServerRuntime()` without injecting one. MongoDB-backed production startup therefore remains unproven and fails closed when configured. Add the driver through the package manager and regenerate the lockfile; do not hand-edit dependency lock metadata.

### Status and acceptance

The module catalogue remains **24 active workstreams / 24 In Progress / 0 Not started / 0 Verified Built**. This is a work-progress classification, not a completion percentage. The merged PR #322 reservation adapter and PR #323 settlement recovery remain partial foundations; neither closes the integration and production verification gaps listed above.

### Parallel next actions

1. OQ-15/OQ-18: authoritative account-state reconciliation, workflow composition, transactional reservation lifecycle and replica-set concurrency/crash tests.
2. MongoDB: official driver dependency, server entrypoint injection, supported service provisioning, replica-set integration tests and backup/restore verification.
3. OQ-19/OQ-20: scheduled settlement recovery, operational leases, provider statement reconciliation, fills/fees/funding mappings and exception handling.
4. MAC: secret-provider/KMS integration, allowlisted ODEI Vercel project binding, worker scheduler, retry/drift reconciliation and redacted health evidence.
5. Authenticated frontend: deployed OIDC/PKCE and MFA lifecycle, session refresh/revocation, CSRF, tenant isolation and end-to-end health evidence.
6. Market data/AI: licensed provider connections, point-in-time ingestion, provenance/freshness/backfill and model baseline/drift evaluation.
7. Demo data: OFF-by-default isolated seed/test/reset/hide/remove lifecycle with account/ledger/broker separation tests.
8. PQC/Solana: crypto inventory and test-cluster compatibility prototypes; no production or mainnet cryptographic switch without protocol and security review.
9. Repository governance: main remains reported unprotected in the prior repository inspection; required checks and branch rules must be configured and re-read before claiming protection.

No runtime code changes are represented by this audit update. Paper execution remains separate from broker order transmission. No live broker operation, production deployment, regulatory authorization or profitability is claimed.
