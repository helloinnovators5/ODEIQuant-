# Notice Board lifecycle worker

The Notice Board lifecycle worker promotes due scheduled notices to `published` and transitions published notices past their expiry to `expired`.

## Runtime

Run the worker as a separate supervised process from the API:

```sh
npm run worker:notice-board
```

Required configuration:

- `DATABASE_URL`: PostgreSQL connection string for the same control-plane database used by the API.

Optional configuration:

- `NOTICE_BOARD_WORKER_INTERVAL_MS`: polling interval, default `15000`, range 1–300000.
- `NOTICE_BOARD_WORKER_BATCH_SIZE`: maximum transitions per batch, default `100`, range 1–500.

The worker should run under the deployment platform's process supervisor and restart policy. It is deliberately separate from the HTTP server so it can be scaled and monitored independently.

## Safety and concurrency

- Each batch is one PostgreSQL transaction.
- Candidate rows are selected with `FOR UPDATE SKIP LOCKED`; multiple worker replicas do not claim the same notice concurrently.
- The state transition and its audit event commit atomically.
- A failed batch rolls back all state changes and is retried on the next poll.
- SIGTERM/SIGINT stop polling, wait for the active batch, and close the database pool.
- The worker only changes `scheduled` to `published` and `published` to `expired`. It does not publish drafts, unarchive notices, or override an archived state.

## Still outstanding

This worker handles lifecycle state only. It does not yet send email, push, in-app notification fan-out, delivery receipts, or moderation events. Notification delivery requires a separate durable outbox/dispatcher with provider-specific retry and idempotency. The Notice Board frontend and full moderation workflow also remain incomplete.

Production acceptance still requires a deployed supervised worker, real PostgreSQL integration tests with concurrent workers, operational metrics/alerts, and end-to-end authenticated verification.
