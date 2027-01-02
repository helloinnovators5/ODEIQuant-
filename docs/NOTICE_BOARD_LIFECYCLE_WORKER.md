# Notice Board current production boundary — 2 January 2027, after PR #867

- Main: `f81974abf763baede947403a951e3e7dbf502781` (PR #867); exact-head Vite CI, Browser E2E and CodeQL passed. Post-merge checks were still running at snapshot time.
- MongoDB Notice Board repository implements create, feed, acknowledgement, notification inbox/read-state, drafts, publish/archive, acknowledgement summaries and lifecycle-batch operations.
- The active server runtime still constructs `createPostgresNoticeBoardStore(pool)`; HTTP routes and lifecycle worker consume that PostgreSQL store. The MongoDB implementation is not yet selected by runtime.
- Production has no `DATABASE_URL`, so PostgreSQL-backed Notice Board workflows cannot be considered operational. MongoDB health alone does not authorize an automatic store switch: existing PostgreSQL notices, audience snapshots, acknowledgement and audit data must be migrated and reconciled first.
- Required next work: define and verify a lossless, restartable migration with immutable source snapshots, tenant/workspace scope preservation, notification idempotency, acknowledgement history, audit parity, counts/checksums and a single-writer cutover/rollback plan; then wire the MongoDB adapter into HTTP and worker runtime and test on a non-production replica set.
- No production data was copied, deleted, dual-written or cut over in this checkpoint.

# Current Notice Board acceptance checkpoint — 2 January 2027

- The MongoDB Notice Board store exists, but it is not yet the active HTTP or worker authority; runtime/API and lifecycle worker remain on the transitional PostgreSQL path.
- Outstanding scope includes MongoDB notification fan-out/inbox/read receipts, due lifecycle processing, interface parity, replica-set concurrency/replay/audit tests and single-writer cutover.
- Production authenticated API/UI, scheduled lifecycle worker and notification delivery are not accepted. The Notice Board remains partially operational, not fully operational.
- MongoDB is the native datastore direction. Do not enable dual-write or silent PostgreSQL fallback during cutover.

This checkpoint supersedes older current-main statements below where they conflict; historical implementation notes remain.

---

# Current-main Notice Board status — 1 January 2027, main 0531d1a5

- The MongoDB Notice Board store is constructed by MongoDB runtime, but current authenticated HTTP routes and the scheduled lifecycle worker still use the PostgreSQL Notice Board adapter.
- The MongoDB adapter does not yet provide full interface parity for notification inbox/read-receipt methods and lifecycle batch processing.
- Do not claim MongoDB-native Notice Board production cutover. Remaining work includes durable inbox/read state, notification fan-out/outbox, provider delivery/retry/dead-letter handling, moderation and attachment/export lifecycle, replica-set acceptance and single-authority migration/reconciliation.
- Production readiness is separately blocked by absent Vercel environment configuration.

# Current runtime cutover checkpoint — 1 January 2027, main c4084f3

- The HTTP API in `server/runtime.mjs` still constructs `createPostgresNoticeBoardStore(pool)` and the lifecycle worker still calls the PostgreSQL store. The existing `worker:notice-board` runbook is therefore PostgreSQL-only.
- A MongoDB Notice Board store exists for create, draft listing/update, publish, archive, feed, acknowledgement and acknowledgement analytics. It is not yet a drop-in replacement: it lacks notification inbox/read-receipt methods and lifecycle batch processing.
- MongoDB runtime constructs the Notice Board store, but the authenticated HTTP routes and lifecycle worker do not use it as the authoritative store. No MongoDB cutover or production worker is claimed.
- The next migration slice must add transactional notification fan-out, inbox/read state and due lifecycle transitions to the MongoDB adapter; add replica-set concurrency/replay/audit tests; then switch runtime only after exact interface parity and single-writer acceptance.
- Production readiness is separately blocked by zero Vercel project environment variables and `/v1/ready` returning 503.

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
