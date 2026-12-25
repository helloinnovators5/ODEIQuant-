# Telegram Webhook Implementation Status

**Audit date:** 25 December 2026  
**Baseline:** `main` commit `edb94198c688623486ff7f2c45efb199fec8052e`  
**Status:** Webhook verification foundation merged; production Telegram delivery is not yet operational.

## 1. Verified implementation

The following code is present on `main`:

- `server/modules/telegram-webhook-verifier.mjs` validates the Telegram `X-Telegram-Bot-Api-Secret-Token` header using constant-time byte comparison.
- It bounds the body to 1 MiB by default, rejects invalid UTF-8 and malformed JSON, and requires a non-negative safe-integer `update_id`.
- It derives the stable event identity `update:<update_id>`.
- `server/modules/webhook-ingress.mjs` is the provider-neutral verification, replay-protection and dispatch boundary.
- `server/adapters/mongodb-webhook-replay.mjs` provides a MongoDB unique-index replay guard with expiry handling.
- `server/app.mjs` already exposes a provider-keyed `POST /v1/webhooks/:providerId` route with bounded raw-body reading and explicit failure responses.
- Focused verifier and ingress unit tests are present.

## 2. Critical delivery/recovery limitation

The current ingress calls `replayGuard.consume()` before calling `dispatch()`. If dispatch fails after the replay identity is consumed, ingress returns HTTP 503, but a Telegram retry encounters the already-consumed identity and is rejected as a duplicate (HTTP 409).

This prevents duplicate dispatch, but it does **not** guarantee eventual delivery. Do not describe the current replay guard as a durable message queue or transactional inbox.

Before enabling production Telegram updates, implement a durable inbox/outbox lifecycle with:

1. Atomic acceptance of the verified provider event and its payload under a unique `(providerId, eventId)` key.
2. Explicit states such as `pending`, `processing`, `completed`, `retryable_failed` and `dead_letter`.
3. Worker leases with expiry, attempt counters, bounded backoff and recovery after process crashes.
4. Idempotent downstream command handlers and an audit record for each terminal or retried outcome.
5. Safe acknowledgement semantics: acknowledge Telegram only after durable acceptance; processing can then continue asynchronously.
6. Retention and privacy controls for stored update payloads, including redaction of sensitive message content.
7. Integration tests for duplicate delivery, simultaneous workers, dispatch failure, expired leases, process restart, malformed updates and storage outage.

The worker must never interpret Telegram message content, callback data or AI output as trusted authorization.

## 3. Required Telegram production integration

The verifier still needs server-only secret-provider composition and deployment configuration. The following are not established by the merged verifier:

- A provisioned BotFather token or production webhook secret.
- A configured production Telegram webhook endpoint.
- Durable inbox/outbox worker scheduling and dead-letter handling.
- Account linking through a short-lived, single-use challenge initiated by an authenticated ODEI session.
- Telegram Mini App `initData` signature and freshness validation on the server.
- Tenant-scoped authorization, command routing, callback-intent validation and audit.
- Bot commands, alerts, approval workflows or Mini App deployment.
- Production monitoring, rotation and recovery drills.

Never place Telegram bot credentials or webhook secrets in the Vite client bundle, repository, logs or user-visible messages.

## 4. Safe staged rollout

### Stage A — delivery foundation
Complete durable inbox/outbox, worker lease/retry semantics, secret-provider injection, route integration and integration tests. Keep the bot private and read-only.

### Stage B — identity and read-only product
Implement authenticated account linking, tenant isolation, read-only portfolio/health queries, rate limits and audit.

### Stage C — research and paper workflows
Add research summaries, strategy experiments and paper-trading workflows. AI-generated recommendations must not authorize execution.

### Stage D — approvals and live-operation gates
Use immutable, expiring order intents and independent backend risk checks. Live broker actions remain disabled until legal, provider, account, security, risk, reconciliation and operational acceptance gates pass.

## 5. Acceptance evidence

Do not mark Telegram as production-operational until the repository contains:

- Unit and integration tests for the complete delivery lifecycle.
- A deployment record identifying the webhook endpoint and environment without exposing credentials.
- Secret-provider and rotation evidence.
- Authenticated account-linking and tenant-isolation tests.
- Monitoring, alerting, replay/recovery and incident-runbook evidence.
- Explicit product acceptance for each enabled command and Mini App capability.

**Current classification:** webhook verifier = implemented foundation; generic webhook route and replay guard = implemented foundations; Telegram bot, Mini App and production delivery lifecycle = not verified operational.
