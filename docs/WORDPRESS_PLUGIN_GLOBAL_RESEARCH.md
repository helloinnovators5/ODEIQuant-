# ODEI Quant WordPress Plugin — Global Research & Architecture

**Status:** Research and engineering specification; implementation not yet accepted.
**Date:** 2026-12-26
**Repository:** https://github.com/helloinnovators5/ODEIQuant-

## Executive decision

Build an official, first-class ODEI Quant WordPress plugin. WordPress becomes a secure publishing, membership, developer and commerce integration channel into ODEI Quant. It must not become a second trading backend, duplicate identity/risk logic, or hold trading capital.

The central ODEI Quant services remain authoritative for identity, sessions, tenant/workspace membership, permissions, Notice Board publication and acknowledgements, Developer Platform organizations/keys/quotas/webhooks, WooCommerce connector orchestration, trading accounts, broker credentials, order authorization, risk, execution, ledger and settlement.

The plugin owns WordPress-specific presentation, local capabilities, site configuration, consent, blocks/shortcodes, local event capture and safe transport to ODEI APIs.

## 1. Global research findings

### WordPress platform capabilities

1. **Native REST API extension:** WordPress supports namespaced custom REST routes, schemas/arguments, callbacks and permission callbacks. Every protected endpoint must authorize the current user and resource. Public routes should expose only deliberately public data.
2. **Authentication and CSRF:** Cookie authentication plus X-WP-Nonce is the normal same-site admin REST pattern. WordPress explicitly warns that nonces are not authentication or authorization; every protected operation still needs capability checks.
3. **Admin settings:** The Settings API provides native form handling, settings registration and security/sanitization patterns. Prefer it for simple configuration; use a richer admin app only where workflows require it.
4. **Outbound connectivity:** Use the WordPress HTTP API with strict URL validation, HTTPS, timeouts, response-size limits, allowlisted ODEI service origins and SSRF protections. Never make arbitrary server-side URL fetches from user input.
5. **Lifecycle and storage:** Activation/deactivation/uninstall hooks support schema setup, cleanup and retention. Use options for non-sensitive preferences and versioned custom tables only for plugin-owned records. Use versioned migrations.
6. **Publishing surfaces:** Gutenberg blocks and shortcodes can expose Notice Board feeds and approved public content. All output must be escaped; all input sanitized and validated.
7. **Scheduled work:** WP-Cron is traffic-triggered and not a reliable durable job scheduler. Use it only for lightweight refresh/polling with idempotency; use ODEI durable schedulers and webhook workers for authoritative delivery, retries and replay.
8. **Commerce:** WooCommerce exposes REST API v3 and webhooks. Webhook payloads can be signed with HMAC-SHA256. The adapter must account for retries, disabled webhook status, duplicates, version differences and HPOS.
9. **Distribution:** WordPress.org submission requires a complete, useful plugin, GPL-compatible licensing (GPLv2+ recommended), readable source, valid readme and compliance with privacy/security and directory rules. External service use must be disclosed and user-authorized; tracking without consent is prohibited.

### WordPress.com distinction

Self-hosted WordPress.org installations generally allow ordinary plugin installation and server-side integrations. WordPress.com plans, managed hosts and enterprise deployments may restrict plugin installation, outbound requests, cron, filesystem access or custom code. The plugin must detect and report capability/hosting limitations rather than silently fail. Do not assume every WordPress.com site can install it.

### Primary sources

- WordPress Plugin Handbook: https://developer.wordpress.org/plugins/
- REST API custom endpoints and permission callbacks: https://developer.wordpress.org/rest-api/extending-the-rest-api/adding-custom-endpoints/
- REST API authentication: https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/
- WordPress nonces and their limitations: https://developer.wordpress.org/apis/security/nonces/
- Settings API: https://developer.wordpress.org/plugins/settings/settings-api/
- Plugin security review issues: https://developer.wordpress.org/plugins/wordpress-org/common-issues/
- WordPress.org detailed plugin guidelines: https://developer.wordpress.org/plugins/wordpress-org/detailed-plugin-guidelines/
- Plugin readme standard: https://developer.wordpress.org/plugins/wordpress-org/how-your-readme-txt-works/
- Activation/deactivation hooks: https://developer.wordpress.org/plugins/plugin-basics/activation-deactivation-hooks/
- Internationalization: https://developer.wordpress.org/plugins/internationalization/how-to-internationalize-your-plugin/
- WooCommerce REST API: https://developer.woocommerce.com/docs/apis/rest-api/
- WooCommerce REST authentication: https://developer.woocommerce.com/docs/apis/rest-api/authentication/
- WooCommerce webhooks: https://developer.woocommerce.com/docs/apis/rest-api/v3/webhooks/
- WooCommerce webhook best practices: https://developer.woocommerce.com/docs/best-practices/urls-and-routing/webhooks/
- OWASP API Security Top 10: https://owasp.org/API-Security/editions/2023/en/0x00-header/
- OAuth 2.0 Security Best Current Practice, RFC 9700: https://www.rfc-editor.org/rfc/rfc9700

## 2. Product scope

### A. ODEI Quant Connect (core)

- Guided site onboarding and secure connection to an ODEI organization/workspace.
- Explicit site identity, tenant mapping, environment (sandbox/production) and connection health.
- Short-lived authorization, scope selection, credential rotation, revoke/disconnect and audit history.
- Configuration validation, API connectivity test, service health and diagnostic export with secrets redacted.
- Multisite-aware site/network configuration and clear per-site vs network-admin boundaries.
- Consent and privacy controls showing which data is transmitted, why and when.
- Graceful degraded mode: approved public cached content may remain available, but privileged actions fail closed.

### B. Notice Board

- Gutenberg block and shortcode for published ODEI notices.
- Category filters, pinned notices, expiry and pagination.
- Audience targeting and acknowledgement actions enforced by the ODEI backend.
- Admin preview and connection diagnostics.
- Private notices must never be mirrored into publicly cacheable WordPress pages.

### C. Developer Platform

- Display API catalog, changelog, status and developer onboarding entry points.
- Link developers to the central portal for organization/project creation and production access.
- Optional documentation blocks/shortcodes with versioned API references.
- Never expose API key creation secrets to public pages or store production API secrets in WordPress options.
- Site-to-site credentials, if unavoidable, must be revocable, encrypted server-side and narrowly scoped.

### D. Optional WooCommerce bridge

- Detect WooCommerce and supported version/HPOS configuration.
- Pair a WooCommerce store with an ODEI tenant/workspace and environment.
- Map product, inventory, order, refund, customer and shipment events under explicit field and consent policies.
- Verify webhook signatures, timestamps, replay controls and stable event IDs; deliver into ODEI durable inbox.
- Configure sync direction and resource mappings; support retries, incremental sync, checkpoints and reconciliation.
- Keep WooCommerce order/payment/refund state distinct from trading cash, positions, ledger and broker orders.
- No implicit customer-data export; define purpose, minimization and retention.

### E. Ecosystem presentation

- Member dashboard widgets for approved, non-sensitive summaries.
- Notice Board and incident/status widgets.
- Public research/education content and approved strategy explainers.
- Account-specific widgets only for authenticated, authorized users with cache isolation.
- Blocks and shortcodes; no arbitrary remote JavaScript or iframe-based admin integration.

## 3. Recommended architecture

    WordPress Site
      ODEI Quant Plugin (PHP core)
        Admin / Settings / Consent / Site identity
        Gutenberg blocks + shortcodes
        REST controllers + capability checks
        ODEI HTTP client + request signing
        Local event outbox / retry cursor (non-authoritative)
        Optional WooCommerce adapter
              HTTPS / OAuth / signed webhooks
                         |
                         v
    ODEI Quant API Gateway
      Identity / OAuth / tenant + workspace authorization
      Notice Board service
      Developer Platform
      WooCommerce connector service
      Durable webhook inbox / queue / idempotency
      Audit / observability / MAC + MAD
      Trading services (separate permission and risk boundary)

### Trust boundaries

- WordPress administrators are not automatically ODEI Master Admins.
- WordPress roles map to ODEI scopes only through explicit, reviewed mapping.
- A WordPress site connection cannot grant broker permissions or bypass ODEI approval workflows.
- Every backend request re-authorizes tenant, workspace, resource and action; never trust tenant IDs supplied by the browser.
- No master secret, broker credential or unrestricted long-lived bearer token in HTML, JavaScript, post meta or browser storage.
- Secrets must be encrypted at rest or held in an external secret provider; redact them from logs and exports.
- Webhook delivery is at-least-once; consumers deduplicate using stable event IDs and idempotency keys.
- Use correlation IDs across WordPress, API gateway, worker and audit trail.

## 4. Authentication and security model

Recommended: Authorization Code + PKCE for user-authorized site linking, with short-lived access tokens and rotating refresh credentials where required. Bind the grant to site ID, tenant, environment and narrowly requested scopes. If a server-to-server credential is unavoidable, issue a revocable service identity with restricted permissions and encrypted server-side storage.

Never collect WordPress administrator passwords. Never embed shared static secrets in source. Never use browser localStorage/sessionStorage for privileged long-lived credentials. Never treat nonces as authorization. Never allow unrestricted outbound URL parameters, public account-data endpoints, silent telemetry or WordPress-originated broker orders.

Mandatory controls:
- TLS; strict API origin allowlist; request/response size and timeout limits.
- OAuth state and PKCE validation; exact redirect URI matching; short token lifetime; refresh rotation/reuse detection.
- WordPress capabilities and REST permission callbacks for every protected route.
- Nonce checks for same-origin state-changing admin requests, in addition to authorization.
- Input schema validation, sanitization, output escaping and safe SQL preparation.
- Rate limits, abuse protection, audit, secret redaction, replay protection and idempotency.
- SSRF protection for webhook targets and outbound fetches; block loopback, private, link-local and metadata IP ranges after DNS resolution and re-check redirects.
- Least-privilege scopes, environment separation, disconnect/revoke and credential rotation.
- Data retention, privacy export/erasure integration and explicit opt-in for non-essential telemetry.

## 5. Data ownership and storage

| Data | Authoritative owner | WordPress storage |
|---|---|---|
| WordPress users, roles, posts | WordPress | Native WordPress |
| ODEI tenant/workspace identity | ODEI identity service | Minimal site mapping/cache |
| ODEI notices/read receipts | Notice Board service | Short-lived authorized cache only |
| Developer keys/scopes/usage | Developer Platform | Never store raw API secrets |
| WooCommerce products/orders | WooCommerce store, with ODEI sync ledger | Local mapping/checkpoint only |
| Trading accounts/orders/positions | ODEI trading services / broker | No authoritative copy |
| Audit trail | ODEI audit service | Correlation references only |

Use WordPress options for non-sensitive low-volume settings. Use custom tables only for plugin-owned durable local records such as bounded delivery outbox, migration version or sync checkpoint. Never duplicate ODEI authoritative financial records.

## 6. Candidate API contract

All routes should be namespaced and versioned, for example /wp-json/odei-quant/v1/.

- GET /connection/status — current site connection status and allowed scopes.
- POST /connection/start — begin OAuth/PKCE linking.
- POST /connection/revoke — disconnect/revoke with capability checks.
- GET /notices — authorized published notices, cursor pagination.
- POST /notices/{id}/acknowledgement — idempotent read acknowledgement.
- GET /developer/catalog — public or authorized API metadata.
- GET /status — sanitized service health; never leak internal infrastructure.
- WooCommerce events should be delivered server-side to ODEI durable ingress, not routed through a public browser endpoint.

These are candidate contracts, not existing endpoints. Align them with Developer Platform OpenAPI before implementation.

## 7. Compatibility and distribution

- Support current WordPress stable and a documented minimum selected from the tested CI matrix.
- Declare and test PHP minimum/maximum versions.
- WooCommerce adapter is optional and degrades gracefully when WooCommerce is absent.
- Test HPOS, classic order storage where supported, block checkout, legacy checkout and webhook delivery.
- Test multisite, subdirectory installs, reverse proxies, HTTPS termination, pretty permalinks disabled and restrictive managed hosts.
- Provide translation-ready strings, accessibility, keyboard support and RTL checks.
- Package complete, human-readable GPLv2-or-later plugin with readme.txt, changelog, uninstall behavior and support policy.
- WordPress.org submission is a release gate, not an assumption; manual review and directory compliance are required.
- Provide private ZIP releases for controlled pilots before directory publication. Do not claim listing or approval until accepted.

## 8. Quality, security and operational verification

Required automated checks:
- PHPCS with WordPress Coding Standards; PHPStan/Psalm where appropriate.
- PHP unit tests for domain and transport behavior.
- WordPress integration tests for activation, migration, capabilities, REST routes, multisite and uninstall.
- Security tests for CSRF, XSS, SQL injection, SSRF, authorization bypass, token leakage, replay, rate limiting and privilege escalation.
- WooCommerce contract tests for REST version, webhook signature, retries, HPOS and order/refund semantics.
- Static analysis, dependency/license audit, secret scan and vulnerability scan.
- Browser E2E for connect/disconnect, notice display/acknowledgement, settings and WooCommerce connection health.
- Performance tests for page weight, caching, N+1 requests and timeout behavior.
- Compatibility matrix across supported WordPress, PHP, WooCommerce and hosting profiles.
- Runbooks for outage/degraded mode, credential rotation, webhook replay, data deletion, rollback and incident response.

Acceptance requires passing checks on the exact release commit plus a controlled pilot on a real test WordPress site and WooCommerce test store. Unit tests alone are not production acceptance.

## 9. Parallel engineering workstreams

1. Architecture/API contract: align plugin endpoints and OAuth with Developer Platform; publish OpenAPI contract and scope catalog.
2. Plugin core: PHP bootstrap, service container, settings, site identity, HTTP client, diagnostics, activation/migrations and uninstall.
3. Security/auth: OAuth PKCE, capability mapping, encrypted credential handling, revocation, privacy/consent and security tests.
4. Notice Board: Gutenberg block, shortcode, authorized feed and acknowledgement.
5. Developer Portal: catalog, docs/status widgets and secure handoff to central portal.
6. WooCommerce: optional adapter, HPOS support, webhook ingress, sync/outbox and reconciliation.
7. Quality/distribution: CI matrix, packaging, readme, translations, accessibility, pilot and WordPress.org submission.

Cross-cutting dependencies: production MongoDB/runtime, Developer Platform key lifecycle and OAuth, durable webhook worker, audit, MAC/MAD, deployment and test environments.

## 10. Phased delivery gates

- P0 Contract and threat model: API schemas, OAuth flow, data map, scopes, threat model and supported versions.
- P1 Installable core: plugin bootstrap, settings, health diagnostics, site registration and secure disconnect.
- P2 Useful ecosystem surfaces: Notice Board block/shortcode, status and developer catalog; authorization remains server-side.
- P3 Commerce bridge: WooCommerce store onboarding, webhook processing, sync, retry and reconciliation.
- P4 Pilot hardening: compatibility, security, accessibility, performance, migration/rollback and support.
- P5 Public distribution: WordPress.org submission/review, stable releases, changelog, security response and maintenance.

No phase is complete without evidence. Production trading execution is not a WordPress plugin feature.

## 11. Risks and open decisions

- WordPress.com and managed-host restrictions require compatibility messaging and pilot testing.
- OAuth application registration and redirect-domain strategy must be implemented in ODEI backend before secure connection is production-ready.
- Existing Developer Platform code has HMAC/version/replay helpers, but not a full key lifecycle or portal; do not assume production-ready credential services.
- WooCommerce integration is separately tracked; plugin should reuse its connector rather than duplicate sync logic.
- Plugin Directory slug/name availability, trademark review and official ODEI WordPress.org account are not verified.
- Repository currently has no WordPress plugin implementation; this document is a research artifact only.

## 12. Completion definition

The plugin is fully fledged only when it is installable, configurable, secure, accessible, documented, compatible across the supported matrix, connected to production ODEI APIs, supports approved Notice Board/Developer/WooCommerce functions, has complete tests and operational monitoring, and has passed a real pilot. A plugin header, settings screen, shortcode or successful API ping alone does not qualify.

## 13. Market and adjacent-plugin investigation

The plugin should not attempt to recreate general-purpose WordPress automation products. The market already has mature automation/webhook offerings:

- **WP Webhooks** advertises triggers/actions, incoming/outgoing webhooks, workflow automation and many integrations: https://wordpress.org/plugins/wp-webhooks/.
- **Uncanny Automator** combines WordPress/plugin integrations, deterministic recipes, webhooks and AI/MCP-related controls: https://wordpress.org/plugins/uncanny-automator/.
- **AutomatorWP** provides open-source workflow automation across WordPress plugins and apps: https://wordpress.org/plugins/automatorwp/.
- **Zapier for WooCommerce** connects WooCommerce events and actions to a broad external app ecosystem: https://woocommerce.com/document/woocommerce-zapier-integration/.
- TradingView-oriented WordPress add-ons generally focus on chart/widget embedding rather than authenticated ODEI identity, account permissions, developer APIs, audited notices or risk-governed execution: https://tradepips.com/wp-tradingview-wordpress-plugin/.

### Product differentiation

ODEI Quant should be an ecosystem-native integration plugin, not another generic automation builder or chart embed. Its differentiation should be:

1. One governed connection to ODEI identity, tenants/workspaces and approved scopes.
2. Native access to ODEI Notice Board, Developer Platform, status and approved member experiences.
3. First-party WooCommerce connector handoff with durable event processing and commerce/trading separation.
4. Account-specific information protected by ODEI authorization and cache isolation.
5. Audit correlation from WordPress action through ODEI API, queue and service.
6. Secure, documented blocks/shortcodes and developer hooks that expose only explicit capabilities.

Avoid competing on hundreds of generic app connectors, arbitrary workflow execution, or replacing WordPress membership/e-commerce plugins. Integrate with those products where useful, while keeping ODEI as the authority for ODEI resources.

Sources: WP Webhooks feature description (https://wordpress.org/plugins/wp-webhooks/); Uncanny Automator feature description (https://wordpress.org/plugins/uncanny-automator/); AutomatorWP directory page (https://wordpress.org/plugins/automatorwp/); WooCommerce Zapier integration documentation (https://woocommerce.com/document/woocommerce-zapier-integration/).
