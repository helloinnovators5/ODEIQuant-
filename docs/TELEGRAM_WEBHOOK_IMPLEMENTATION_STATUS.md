# Telegram Webhook Implementation Status

**Audit date:** 27 December 2026  
**Status:** Secure verifier, generic webhook route, durable inbox and leased worker are present in the repository. Telegram-specific provider composition is proposed in PR #407. Production Telegram delivery is not verified operational.

## 1. Verified repository foundations

- `server/modules/telegram-webhook-verifier.mjs`: validates Telegram's `X-Telegram-Bot-Api-Secret-Token` with constant-time comparison, bounds raw body size, strictly decodes UTF-8/JSON and requires a safe non-negative `update_id`.
- `server/app.mjs`: provider-keyed `POST /v1/webhooks/:providerId` route reads bounded raw request bytes and returns explicit failure responses.
- `server/modules/webhook-ingress.mjs`: verifies and durably enqueues events before acknowledging when inbox mode is used.
- `server/adapters/mongodb-webhook-inbox.mjs`: unique provider/event identity, payload conflict detection, atomic claims, expiring leases, bounded retry/backoff and dead-letter inspection.
- `server/modules/webhook-inbox-worker.mjs`: leased dispatch, stable downstream idempotency key, acknowledgement, retry and dead-letter handling.
- `server/adapters/mongodb-runtime.mjs` and `server/runtime.mjs`: compose the Mongo inbox and expose `processWebhookInboxOnce`.
- PR #407 proposes `server/modules/telegram-webhook-provider.mjs`, which composes the Telegram verifier with the durable inbox worker and requires an injected idempotent application dispatcher. Its exact-head CI is pending.

## 2. Important distinction

The generic durable inbox now addresses the earlier consume-before-dispatch retry-loss gap when ingress uses inbox mode. It is not enough by itself to make Telegram operational: a Telegram-specific provider must be registered with the runtime, a safe dispatcher must be supplied, and a supervised worker must run continuously.

The generic worker is callable, but a production process supervisor, scheduling, monitoring, alerting, dead-letter operations and crash/restart drills are not evidenced here.

## 3. Telegram setup not yet verified

- BotFather bot creation and ownership / numeric bot identity.
- Server-side Bot API token and separate webhook secret in an approved secret manager.
- Telegram provider registration in the deployed runtime.
- Production `setWebhook` registration and `getWebhookInfo` verification.
- Supervised inbox worker, monitoring, retries and dead-letter operations.
- Idempotent command dispatcher and approved command catalogue.
- Account linking through short-lived single-use challenges tied to verified numeric Telegram user IDs.
- Tenant-scoped authorization, audit and role checks for every command/callback.
- Mini App raw `initData` signature/freshness validation and ODEI session exchange.
- Alerts, preferences, rate limits, privacy/retention and operational incident runbooks.

## 4. Safe activation gates

1. Provision bot token and webhook secret in the approved server-only secret provider. Never put secrets in Vite `VITE_*` variables, repository, chat or logs.
2. Register the Telegram provider in `createServerRuntime({ webhookProviders })` using the provider adapter and an idempotent dispatcher.
3. Configure MongoDB and ensure inbox indexes are initialized.
4. Run a supervised worker that repeatedly calls `runtime.processWebhookInboxOnce({ workerId, leaseId })`, with unique lease IDs per claim and graceful shutdown.
5. Verify the exact deployed HTTPS endpoint returns 202 only after durable inbox persistence.
6. Only then call Telegram `setWebhook`; restrict `allowed_updates` to implemented update types.
7. Verify `getWebhookInfo`, test duplicates, outage, retries, expired leases, dead letters, restart and secret rotation.
8. Keep commands read-only until account linking, tenant authorization and audit are complete. No financial action is permitted without immutable expiring approvals and independent backend risk enforcement.

## 5. Status classification

| Capability | Status |
|---|---|
| Telegram secret verification | Implemented foundation |
| Generic webhook HTTP route | Implemented foundation |
| Durable inbox and retry worker | Implemented foundation; production supervision unverified |
| Telegram-specific provider composition | PR #407, CI pending |
| BotFather credentials and webhook registration | Not verified |
| Command router and account linking | Not implemented / not verified |
| Mini App identity and session exchange | Not implemented / not verified |
| Production Telegram bot | Not operationally verified |

Do not mark Telegram complete or production-operational until end-to-end tests, configured secrets, deployed webhook evidence, worker health, account-linking/tenant-isolation tests and operational recovery evidence are recorded.

Live trading remains separately gated by legal, broker, security, risk, reconciliation and operational acceptance.
