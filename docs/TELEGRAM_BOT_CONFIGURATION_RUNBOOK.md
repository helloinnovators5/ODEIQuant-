# Telegram Bot Configuration and Operations Runbook

**Status:** implementation/configuration runbook. This is not evidence that a production bot token, webhook, worker or Mini App has been provisioned.

## What is already in the repository

- Telegram Bot API secret-token verifier with constant-time comparison, strict UTF-8/JSON parsing, a 1 MiB body cap and stable `update:<update_id>` identity.
- Provider-neutral `POST /v1/webhooks/:providerId` ingress.
- MongoDB durable webhook inbox with unique event identity, payload-conflict detection, atomic worker claims, expiring leases, bounded retry/backoff and dead-letter inspection.
- Generic webhook inbox worker and runtime hook `processWebhookInboxOnce`.
- Telegram provider composition adapter in `server/modules/telegram-webhook-provider.mjs`. It connects the Telegram verifier to the durable inbox worker and requires an idempotent application dispatcher.

## Required server-only configuration

Provision the bot with Telegram's official BotFather. Store these values only in the approved server-side secret manager / deployment environment:

- `TELEGRAM_BOT_TOKEN`: required only by an outbound Bot API client.
- `TELEGRAM_WEBHOOK_SECRET_TOKEN`: a random 1–256 character token matching Telegram's permitted characters `A-Z a-z 0-9 _ -`.
- `TELEGRAM_WEBHOOK_URL`: the public HTTPS endpoint, normally `https://odeiquant.vercel.app/v1/webhooks/telegram` after that exact deployment route is wired and verified.
- `MONGODB_URI` and `MONGODB_DATABASE`: durable inbox persistence.
- A server-side Telegram update dispatcher must be composed with `createTelegramWebhookProvider`. It must be idempotent for `webhook:telegram:update:<update_id>`; it must not trust message text, callback data, usernames or `initDataUnsafe` as authorization.

Do not put any of these values in Vite `VITE_*` variables, client bundles, Telegram messages, logs, source control or issue comments.

## Safe activation sequence

1. Create the bot in BotFather; record the numeric bot identity and token in the approved secret manager.
2. Generate a separate webhook secret token; do not reuse the bot token.
3. Deploy the backend with MongoDB connectivity and the Telegram provider composed into `createServerRuntime({ webhookProviders })`.
4. Ensure the provider's dispatch function is an idempotent, bounded handler. Start a supervised worker that repeatedly calls `runtime.processWebhookInboxOnce({ workerId, leaseId })`; use unique worker and lease IDs per claim and graceful shutdown.
5. Verify the exact deployed `POST /v1/webhooks/telegram` route is reachable over HTTPS and returns 202 only after durable inbox acceptance.
6. Only then call Telegram `setWebhook` with the HTTPS URL and `secret_token`. Keep `allowed_updates` narrow to the update types implemented.
7. Verify Telegram `getWebhookInfo`, monitor pending updates, worker lag, retries and dead letters, and rehearse secret rotation and webhook recovery.
8. Keep bot commands read-only until ODEI account linking, tenant authorization, audit and role checks are implemented. Financial actions additionally require immutable expiring approvals and independent backend risk checks.

## Current limitations / do not claim complete

- The provider adapter is a composition boundary, not a finished command router or account-linking implementation.
- No BotFather token or webhook secret is present in the repository; no production webhook has been registered or verified here.
- The generic worker is callable but still needs a supervised production process, monitoring and recovery runbook.
- Mini App raw `initData` validation/session exchange, one-time account linking, command catalogue, notification delivery, rate limits and user preferences remain incomplete.
- Telegram cannot grant trading authority. No Telegram command may bypass backend identity, tenant authorization, immutable intent approvals, risk controls or audit.
- Live trading remains subject to separate legal, broker, security, risk and operational gates.

## Useful Bot API operations

Use Telegram's official Bot API over HTTPS:
- `setWebhook`: configure endpoint, secret token and allowed update types.
- `getWebhookInfo`: verify URL and pending-update/error status.
- `deleteWebhook`: controlled disable/rotation.
- `setMyCommands`: publish only implemented commands.

Never print the token-bearing Bot API URL or raw API responses to logs. Use the official documentation: https://core.telegram.org/bots/api and https://core.telegram.org/bots/webapps.
