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
