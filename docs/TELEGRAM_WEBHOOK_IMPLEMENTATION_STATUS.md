# Telegram Webhook Implementation Status

**Audit date:** 29 December 2026  
**Status:** The verifier, generic HTTP ingress, durable MongoDB inbox, leased worker and Telegram provider adapter are implemented in the repository. Telegram production delivery is not operationally verified.

## 1. Verified repository foundations

- `server/modules/telegram-webhook-verifier.mjs` validates Telegram's `X-Telegram-Bot-Api-Secret-Token` with constant-time comparison, bounds raw-body size, strictly decodes UTF-8/JSON and requires a safe non-negative `update_id`.
- `server/app.mjs` exposes a provider-keyed `POST /v1/webhooks/:providerId` route with bounded raw-body reading and explicit failure responses.
- `server/modules/webhook-ingress.mjs` verifies and durably enqueues events before acknowledging when inbox mode is used.
- `server/adapters/mongodb-webhook-inbox.mjs` provides unique provider/event identity, payload-conflict detection, atomic claims, expiring leases, bounded retry/backoff and dead-letter inspection.
- `server/modules/webhook-inbox-worker.mjs` performs leased dispatch with stable downstream idempotency keys, acknowledgement, retry and dead-letter handling.
- `server/adapters/mongodb-runtime.mjs` composes the MongoDB inbox; `server/runtime.mjs` exposes `processWebhookInboxOnce` and accepts provider adapters through `webhookProviders`.
- PR #407 is **merged**. `server/modules/telegram-webhook-provider.mjs` composes the Telegram verifier with the durable inbox worker and requires an injected idempotent application dispatcher.

## 2. Current integration boundary

The adapter exists, but repository presence is not runtime registration:

- `server/index.mjs` currently calls `createServerRuntime({ MongoClientClass: MongoClient })` without supplying `webhookProviders`. The default server entrypoint therefore does not register Telegram.
- `server/runtime.mjs` can accept a Telegram adapter, but a real server-only secret source and a trusted, idempotent application dispatcher must be supplied.
- `scripts/webhook-inbox-worker.mjs` loads a configured provider module through `ODEI_WEBHOOK_PROVIDER_MODULE`; it requires a non-empty exported provider array. The process has graceful shutdown, but a production supervisor, deployment wiring and operational monitoring are not evidenced.
- The generic inbox addresses the earlier consume-before-dispatch retry-loss gap when ingress uses inbox mode. It does not by itself establish eventual delivery or exactly-once side effects; downstream dispatch must be idempotent and recover safely after a crash following an external side effect.

## 3. Remaining Telegram implementation and acceptance gaps

- Register the Telegram provider in the deployed server runtime using a server-only secret resolver and trusted dispatcher; never hard-code credentials or use client-side `VITE_*` variables.
- Provide a production supervisor for the inbox worker, plus health checks, lag/retry/dead-letter metrics, alerting, restart drills and documented dead-letter recovery.
- Provision and verify BotFather ownership, bot identity, token and separate webhook secret in an approved secret manager.
- Register the production `setWebhook` endpoint only after the backend route and worker are deployed; verify with `getWebhookInfo`.
- Implement and test the approved command catalogue and idempotent dispatcher.
- Complete authenticated one-time account linking tied to verified numeric Telegram user IDs, tenant isolation, role checks and audit for every command/callback.
- Implement Telegram Mini App raw `initData` signature/freshness validation and secure ODEI session exchange.
- Add notification preferences, rate limits, privacy/retention controls and operational incident runbooks.

## 4. Safe activation gates

1. Provision the bot token and separate webhook secret in the approved server-only secret provider. Never put secrets in Vite `VITE_*` variables, repository, chat or logs.
2. Compose the Telegram adapter into `createServerRuntime({ webhookProviders })` with a trusted idempotent dispatcher.
3. Configure MongoDB and ensure inbox indexes are initialized.
4. Run the inbox worker under a production supervisor with unique lease IDs, graceful shutdown, monitoring and alerting.
5. Verify the exact deployed HTTPS endpoint returns 202 only after durable inbox persistence.
6. Only then call Telegram `setWebhook`; restrict `allowed_updates` to implemented update types.
7. Verify `getWebhookInfo`; test duplicates, concurrent workers, outage, retries, expired leases, dead letters, process restart, dispatch crash recovery and secret rotation.
8. Keep commands read-only until account linking, tenant authorization and audit are complete. No financial action is permitted without immutable expiring approvals and independent backend risk enforcement.

## 5. Status classification

| Capability | Status |
|---|---|
| Telegram secret verification | Implemented foundation |
| Generic webhook HTTP route | Implemented foundation; provider-keyed registration required |
| Durable inbox and retry worker | Implemented foundation; production supervision and recovery evidence outstanding |
| Telegram-specific provider composition | Implemented in merged PR #407 |
| Telegram registration in default server entrypoint | Not implemented |
| Production secret resolution and trusted dispatcher | Not configured / not verified |
| BotFather credentials and production webhook registration | Not verified |
| Command router and account linking | Not implemented / not verified |
| Mini App identity and session exchange | Not implemented / not verified |
| Production Telegram bot | Not operationally verified |

Do not mark Telegram complete or production-operational until end-to-end tests, configured secrets, deployed webhook evidence, worker health, account-linking/tenant-isolation tests and operational recovery evidence are recorded.

Live trading remains separately gated by legal, broker, security, risk, reconciliation and operational acceptance.
