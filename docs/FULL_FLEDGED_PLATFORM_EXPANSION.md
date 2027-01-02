## Developer Platform MongoDB persistence checkpoint — 2 January 2027

- [PR #859](https://github.com/helloinnovators5/ODEIQuant-/pull/859) merged as `9150c55b266f5ccd89693a1ec79eedc60966c481`, adding atomic tenant/API-key/window quota counters and replica-set concurrency, reset and isolation coverage.
- [PR #861](https://github.com/helloinnovators5/ODEIQuant-/pull/861) merged as `b245bfdc486d9746f869785b4dacd58967c0193a`, adding MongoDB API-key create/lookup/list/rotate/revoke persistence, digest-only credential storage, lifecycle audit transactions, quota consumption and runtime composition.
- Exact PR #861 head passed Vite CI, Browser E2E, MongoDB replica-set integration, PostgreSQL migration tests and CodeQL. Post-merge workflows are tracked separately and must be checked before declaring the merge commit fully green.
- [The API-key lifecycle implementation record](DEVELOPER_PLATFORM_MONGODB_API_KEY_LIFECYCLE.md) documents collection/index, transaction and acceptance boundaries.

**Remaining scope:** broad protected-resource middleware and route enforcement, complete entitlement/plan policy, billing-grade metering, usage history/analytics, retention/cleanup, developer portal/onboarding, catalogue, SDKs, OAuth/service accounts, webhook management, production configuration and operational acceptance remain open. The repository and replica-set tests do not establish production quota enforcement or make the Developer Platform fully operational.

# ODEI Quant — Full-Fledged Platform Expansion

Status: planned / not yet accepted as implemented
Scope: first-class ecosystem platforms delivered in parallel with OQ-01–OQ-24.

These are full product workstreams, not small dashboard widgets. Each must have complete UI, backend, persistence, authorization, auditability, tests, operational controls, documentation and deployment evidence. A feature is not "fully fledged" merely because a module or screen exists.

## 1. Notice Board

Deliver a complete authenticated communications and announcements platform:
- Authoring, drafts, preview, editing, publishing, unpublishing, archiving and deletion policies.
- Rich content with safe attachment handling, links, media, accessibility and sanitization.
- Audience targeting by tenant, workspace, role, user and platform-wide scope; explicit authorization checks on every read and write.
- Scheduling, timezone-aware publication, expiry, pinning, priority, categories, search, filters and pagination.
- Read receipts / acknowledgements, required acknowledgements, readership analytics and export.
- In-app notifications and preference-aware delivery integrations; retry and delivery status.
- Moderation, immutable audit trail, revision history and retention controls.
- Admin console, member experience, responsive accessibility and abuse/security controls.
- Tests for tenant isolation, authorization, scheduling, expiry, duplicate delivery, attachments and audit events.

## 2. Developer Platform

Deliver a complete internal and external developer ecosystem:
- Developer portal, organization/project onboarding, sandbox and production environments.
- API catalog, OpenAPI specifications, versioning/deprecation policy, interactive docs and changelog.
- API credential lifecycle: issue, one-time secret display, scopes, environment binding, expiry, rotation, revocation, last-used metadata and audit history. Store only hashes or use a managed secret/key service; never expose stored secrets.
- OAuth/client credentials where appropriate, service accounts, least-privilege scopes and tenant isolation.
- SDKs and examples, webhook endpoint management, signing-secret rotation, delivery logs, replay, retry and dead-letter tooling.
- Per-key and per-tenant rate limits, quotas, idempotency, usage metering, analytics and abuse detection.
- Developer support, status/incident notices, version compatibility and migration guides.
- Security controls: request signing, timestamp/replay protection, schema validation, SSRF-safe webhook destinations, egress controls, secret redaction and security logging.
- Tests for auth, scopes, key lifecycle, rate limits, replay, version negotiation, isolation and failure recovery.

Existing `server/modules/developer-platform.mjs` is a foundation only; it does not constitute a complete developer portal or production key-management service.

## 3. WooCommerce Platform Integration

Deliver a production-grade, optional WooCommerce connector:
- Secure store connection onboarding and credential lifecycle using least-privilege WooCommerce REST API credentials.
- Store/tenant mapping, environment separation, health checks, disconnect and credential rotation.
- Product, variation, category, inventory, customer, order, refund, coupon and shipping data synchronization, with configurable direction and field mapping.
- Webhook registration, signature verification, durable inbox, deduplication, retries, dead-letter queue and replay.
- Incremental sync, pagination, rate-limit/backoff handling, checkpointing, reconciliation and conflict resolution.
- Order lifecycle mapping and idempotent processing; preserve WooCommerce as system of record where configured.
- Tax, currency, locale, stock and refund semantics; never assume commerce balances are trading balances.
- Admin operations dashboard, sync logs, alerts, audit trail and per-store permissions.
- Sandbox/test-store support, fixtures, contract tests and documented production rollout.
- No direct coupling to broker execution or trading capital; explicit boundaries between commerce and trading ledgers.

## Shared platform requirements

- Reuse ODEI Quant identity, tenant/workspace boundaries, permission catalog, approval workflow, audit ledger, notification framework and MAC/MAD where suitable.
- Use durable persistence and migrations; no in-memory-only production state.
- Fail closed on missing identity, permissions, secrets or provider configuration.
- Include observability, metrics, tracing/correlation IDs, health/readiness, backup/retention and incident runbooks.
- Add UI, API, service, adapter, migration, unit, integration and browser E2E tests.
- Keep demo/sandbox data isolated and disabled in production by default.
- Update the global implementation tracker with honest statuses: planned, in progress, blocked, in review, verified built. Require end-to-end acceptance evidence before marking fully operational.

## Delivery sequencing

Run three independent workstreams in parallel:
1. Notice Board: domain model, durable publication/read-state APIs, permissions, then UI and notification delivery.
2. Developer Platform: production credential lifecycle and portal/API contract, then SDKs, usage metering and webhook operations.
3. WooCommerce: connector boundary and secure onboarding, then durable sync/inbox/reconciliation and operations UI.

Cross-cutting dependencies (auth, permission catalog, audit, notification, MongoDB production readiness and deployment) should be tracked explicitly. Do not mark any stream complete until its acceptance tests and production operational evidence pass.
