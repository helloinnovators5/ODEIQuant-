# OQ-22 — Durable webhook inbox worker process

## Purpose

The durable webhook inbox worker can now run as a separately supervised Node.js process:

`npm run worker:webhook-inbox`

It uses the MongoDB durable inbox and the lease-renewing worker implemented in the OQ-22 server modules. Each processing attempt receives a fresh lease ID; the configured worker ID remains stable across polls. A delivered event is followed by another immediate poll, while idle, retry, dead-letter and lease-loss outcomes are followed by the configured polling delay.

## Required configuration

- `MONGODB_URI`: server-only MongoDB connection URI.
- `MONGODB_DATABASE`: database name.
- `ODEI_WEBHOOK_PROVIDER_MODULE`: path, relative to the process working directory or absolute, to an operator-managed ES module exporting a non-empty `webhookProviders` array (or a default array).
- `WEBHOOK_WORKER_ID`: optional stable worker identity; defaults to `odei-webhook-worker`.
- `WEBHOOK_WORKER_INTERVAL_MS`: optional polling delay from 100 to 60000 ms; defaults to 1000 ms.

Each provider entry must satisfy the runtime contract: unique normalized `providerId`, exact-raw-body `verifyRequest` function and idempotent downstream `dispatch` function. The provider module is trusted executable deployment code, not user-supplied content. It must keep provider credentials in server-side secret storage and must not log secrets or raw sensitive payloads.

## Operations and failure behavior

- Run one or more worker instances with distinct `WEBHOOK_WORKER_ID` values. MongoDB inbox leases fence ownership; each claim attempt uses a new lease ID.
- SIGTERM and SIGINT stop polling and wait for the active processing attempt before closing the runtime.
- A dispatch failure is handled by the inbox retry/dead-letter policy. Unknown providers are not silently dispatched.
- A lease renewal failure prevents acknowledgement. Downstream dispatch must remain idempotent because an external side effect can succeed immediately before a process crash or lease loss.
- The worker emits only bounded outcome messages and generic failure messages; provider payloads and credentials are not written to logs.

## Acceptance boundary

This PR supplies the supervised process entrypoint and configuration contract. It does not provide production provider credentials, an operator-specific provider module, a deployed worker service, production monitoring/alerting or proof of exactly-once external side effects. A real MongoDB replica-set test requires `MONGODB_REPLICA_SET_TEST_URI`; skipped integration tests are not live acceptance evidence.
