# OQ-22 — Durable webhook replay protection

## Change delivered

The new server/adapters/mongodb-webhook-replay.mjs adapter adds a MongoDB-backed replay guard for OQ-22 webhook delivery. It is designed to be shared by multiple application instances and uses:

- a unique compound index on provider ID and event ID as the concurrency authority;
- an expiry timestamp and TTL index for bounded retention;
- explicit removal of expired identities before retrying, because MongoDB TTL deletion is asynchronous;
- duplicate-key handling that returns a rejected duplicate result;
- fail-closed behavior: database errors are propagated and must prevent event processing.

The existing in-memory replay guard remains appropriate for deterministic local tests only. It is not a production substitute.

## Integration contract

A production webhook receiver must:
1. Verify the HMAC signature and timestamp before consuming the event identity.
2. Call ensureIndexes() during controlled startup/migration, not on every request.
3. Await consume({ providerId, eventId, nowMs }) before dispatching the event.
4. Dispatch only when accepted === true.
5. Treat duplicate events as successful no-op acknowledgements according to the provider's delivery contract.
6. Fail closed on database errors; never bypass the replay guard during an outage.

The adapter is intentionally not wired into the public server runtime yet. ODEI Quant's current runtime does not provision the official MongoDB driver or a production MongoDB connection in server/index.mjs. Wiring this adapter before that dependency is configured would create a false operational claim.

## Verification

The accompanying Vitest suite uses a collection contract fake to verify index definitions, cross-instance duplicate rejection, expiry reuse, validation and fail-closed storage errors. The actual MongoDB unique-index and TTL behavior still requires an integration test against the provisioned MongoDB service.

## Status

**Partially operational — adapter and contract tests added; production MongoDB provisioning, runtime injection, receiver integration, and live database acceptance remain open.**


## Durable inbox worker lease renewal

The MongoDB durable inbox adapter now exposes `renewLease()` and the configured `leaseMs`. Renewal is conditional on the same provider/event identity, processing state, worker owner and lease ID, and the lease must still be unexpired. A stale or expired owner receives `lease_lost` and cannot extend another worker's lease.

The worker renews ownership periodically while a provider dispatcher remains in flight. A failed or lost heartbeat prevents acknowledgement; the event is left for lease expiry/reclaim and downstream dispatchers must continue using the stable idempotency key. This reduces overlapping delivery during long-running dispatch but does not make an external side effect exactly-once: a process can still crash after the downstream effect and before acknowledgement.

The replica-set integration suite now also exercises webhook lease renewal, stale-owner rejection, expiry takeover and successor acknowledgement. It runs only when `MONGODB_REPLICA_SET_TEST_URI` is configured; a skipped case is not evidence of live MongoDB acceptance. The change remains a worker/adapter capability, not a fully operational provider integration. Production worker scheduling, provider-specific dispatchers, MongoDB deployment/replica-set acceptance, monitoring and operational runbooks remain required.
