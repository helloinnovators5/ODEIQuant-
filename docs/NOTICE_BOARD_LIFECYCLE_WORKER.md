# Notice Board — supervised lifecycle worker

**Status:** implementation PR; requires deployment and operational monitoring before production acceptance.

## What it does

- Polls the durable PostgreSQL Notice Board store for scheduled notices whose publication time has arrived and published notices whose expiry time has passed.
- Processes bounded batches (default 100, maximum 500).
- Uses the store's transaction and row-level `FOR UPDATE SKIP LOCKED` claim path so multiple worker instances do not process the same notice transition concurrently.
- Writes immutable audit events in the same transaction as lifecycle transitions.
- Enqueues notification-delivery records when a scheduled notice is published.
- Emits aggregate counts only; notice content and user identifiers are not written to worker logs.
- Drains the current batch and closes the runtime cleanly on SIGTERM/SIGINT.

## Run

Use `npm run worker:notice-board-lifecycle` under a process supervisor.

Optional server-side configuration:

- `NOTICE_BOARD_WORKER_INTERVAL_MS=30000` (1–300 seconds).
- `NOTICE_BOARD_WORKER_BATCH_SIZE=100` (1–500).

The worker requires the normal PostgreSQL runtime configuration, including `DATABASE_URL` and the configured TLS policy for remote databases.

## Explicit boundary

This process publishes/expires notices and enqueues notification jobs. It does **not** deliver email, SMS, push, Slack or other external notifications. A separate idempotent delivery worker/provider integration, delivery receipts, retry/dead-letter handling, operational alerting and production supervision remain separate acceptance items.

## Verification required

Pass Vite CI, Browser E2E, PostgreSQL migration/integration tests and CodeQL; then deploy under a supervisor, exercise scheduled publication and expiry with concurrent worker instances, confirm audit and notification queue records, and verify graceful restart/recovery.
