# Parallel engineering programme — 29 December 2026

**Repository:** `helloinnovators5/ODEIQuant-`  
**Canonical branch:** `main`  
**Production target:** `https://odeiquant.vercel.app`  
**Programme mode:** parallel workstreams; continue implementation without treating verification as a prerequisite to coding. Acceptance claims remain evidence-based.

## Repository snapshot

- Latest observed `main` commit: `489eda8669a94760a96bdf6d3368a6f841c3e01b` — `feat(oq14): add transactional durable paper portfolio state (#632)`.
- No open pull requests were present at the snapshot.
- The latest MongoDB replica-set integration workflow on that commit completed successfully.
- Recent merged commits also hardened MAC synthetic demo-data operation inputs (`e84d033`) and wired the WooCommerce webhook provider into the server runtime (`ba0bbd2`).
- The latest committed global catalogue checkpoint still reports 24 active OQ workstreams, all In Progress, and zero Verified Built. The recent targeted merges do not supersede that acceptance status.

## Parallel workstreams and next engineering targets

| Workstream | Current evidence / boundary | Continue with |
|---|---|---|
| OQ-01 identity, sessions and tenant authorization | Auth/session foundations exist; full authenticated production lifecycle remains unverified. | Canonical MongoDB identity, tenant and membership migration; runtime authorization wiring; end-to-end authenticated deployment checks. |
| OQ-05/06/07 market data and analytics | Market-data and indicator foundations are partial. | Provider ingestion, licensed point-in-time provenance, normalization, indicator parity and failure/drift tests. |
| OQ-09/10/13 research and strategy discovery | Research/experiment lineage foundations exist; no verified out-of-sample profitability. | Multi-agent evidence lineage, frozen datasets, walk-forward tests, baselines, calibration and controlled promotion. |
| OQ-11/12 execution intent and synchronization | Reservation/idempotency and synchronization safeguards are partial. | Atomic order/fill/position/cash/exposure/ledger lifecycle; crash recovery and cancellation/partial-fill race tests. |
| OQ-14 portfolio | Latest main commit adds transactional durable paper-portfolio state; latest replica-set CI passed. | Validate fill-to-position/cash/exposure projection, tenant isolation, restart recovery and ledger reconciliation. |
| OQ-15/18 risk and account reservations | Simulation/paper reservations and risk checkpoints only; broker execution and full reconciliation are not established. | Account-scoped sell/close/reduce flows, attached stops, daily-loss/drawdown enforcement, partial-fill/cancel recovery and portfolio reconciliation. |
| OQ-19/20 ledger and settlement | Persistence and bounded worker foundations exist; complete provider settlement and treasury reconciliation remain open. | Append-only posting, reversal integrity, provider/bank reconciliation, distributed leases and operational supervision. |
| MAC/MAD and demo lifecycle | Demo input validation has recent hardening; environment sync remains supervised and non-production scoped in current design. | Complete durable toggle/hide/remove lifecycle, worker reconciliation and audit; implement Vercel target policy and MAD evidence-backed module reporting. |
| MongoDB-native control plane | MongoDB is the intended ecosystem datastore; PostgreSQL control-plane adapters remain transitional. | Migrate canonical identity/RBAC/membership and remaining control-plane domains; wire adapters without dual writes; add replica-set, migration, backup/restore and failover acceptance. |
| Notice Board | Authenticated feed/inbox and draft lifecycle foundations exist; complete production-grade delivery and moderation are not accepted. | Finish MongoDB runtime cutover, edit/moderation, preferences, attachments/export, provider fan-out, retry/dead-letter supervision and analytics. |
| Developer Platform | Read-only versioned workbench/API foundation exists; full platform is partial. | Complete portal/catalogue, production entitlement/quota policy, usage analytics, webhooks, SDKs and broader scoped resources. |
| WooCommerce | Webhook provider is now composed in server runtime; full connector remains partial. | Credential lifecycle, signed/replay-safe webhook ingestion, HPOS/multisite, durable retries, reconciliation and operational health. |
| WordPress plugin | Tracked as a separate first-class ecosystem deliverable. | Secure scoped site linking, admin integration hub, Notice Board blocks/shortcodes, multisite, consent/privacy, audit and WooCommerce interoperability. |
| Telegram operating system | Tracked as a separate ecosystem deliverable. | Implement secure bot identity, scoped commands, approvals, notifications, audit and operational controls. |
| PQC / Solana | Research/readiness work remains separate from production cryptographic migration. | Cryptographic inventory, algorithm agility, dependency/key lifecycle review and Solana transaction-v2 readiness assessment; no unsupported readiness claims. |
| VT Markets broker integration | Production execution is a tracked programme, not an enabled capability. | Sandbox adapter, legal/operational review, instrument mapping, order-state reconciliation, risk approval and staged live activation gates. |
| Frontend / deployment | Authenticated production lifecycle at the target URL is not verified. | Resolve GitHub/Vercel project linkage and deployment configuration, then run end-to-end authenticated lifecycle tests and smoke checks. |
| Repository governance | Branch protection / required CI and security checks remain tracked. | Establish required checks and merge controls; retain exact-head evidence for every acceptance decision. |

## Active repository backlog

The following open issues were present at the snapshot and remain the execution index:

- #352 WordPress plugin and integration platform
- #350 WooCommerce integration platform
- #349 Developer Platform and portal
- #348 Notice Board platform
- #329 whole-ecosystem audit and parallel autonomous engineering
- #327 Telegram operating system
- #318 repository governance and required checks
- #314 ledger, settlement and treasury reconciliation
- #313 PQC inventory and Solana transaction-v2 readiness
- #312 market-data and AI-provider ingestion with provenance
- #311 authenticated production frontend lifecycle
- #309 account-scoped execution reservations, risk and portfolio reconciliation
- #308 MAC Vercel environment-sync worker lifecycle
- #307 MongoDB replica-set operational acceptance
- #163 frontend/backend workspace, approvals, MAC sync and demo lifecycle
- #115 VT Markets production execution programme

## Non-negotiable acceptance rules

1. Implement in parallel; do not defer coding merely because a later verification gate is pending.
2. Report each capability as **fully operational**, **partially operational**, or **not implemented**, with exact evidence and remaining dependencies.
3. A merged PR or passing unit test proves only its tested slice. Module completion requires end-to-end acceptance evidence.
4. Keep live broker execution fail-closed until legal, security, risk, operational and broker-side gates are independently satisfied. Paper/simulation success is not live execution.
5. Do not claim profitability without repeatable positive risk-adjusted net returns on unseen data and realistic forward/live evidence after fees, slippage and losses.
6. Do not claim authenticated production deployment until the actual deployment at `https://odeiquant.vercel.app` is exercised with authenticated end-to-end tests.
7. Do not dual-write PostgreSQL and MongoDB during datastore migration. Use restartable migration, counts/checksums, tenant-integrity checks, audit preservation and a single authoritative writer per migration stage.
8. Keep secrets server-side; never commit credentials or expose them through Vite/client variables.
9. Preserve a clear distinction between code implementation, automated test results, external credential provisioning, production deployment and operational acceptance.

## Immediate sequencing

Work concurrently across the workstreams above. Prioritize shared blockers that unlock multiple modules: MongoDB canonical identity/RBAC/membership migration; authenticated runtime wiring; durable execution/accounting projection; MAC-to-Vercel worker reconciliation; and real production deployment connectivity. In parallel, continue Notice Board, Developer Platform, WooCommerce, WordPress, Telegram, PQC/Solana and market-data implementation. Reconcile this programme against merged code and exact-head CI after each meaningful batch.
