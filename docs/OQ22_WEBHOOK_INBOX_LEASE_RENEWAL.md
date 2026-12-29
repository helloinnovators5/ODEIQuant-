# OQ-22 — Durable webhook inbox worker lease renewal

## Implemented

The MongoDB webhook inbox now exposes an atomic `renewLease()` operation. Renewal succeeds only while the event is still processing, the caller owns the matching worker and lease IDs, and the existing lease has not expired. A successful renewal extends `leaseUntil` by the configured inbox lease duration. An expired, replaced, or foreign lease returns `lease_lost`.

The worker exposes a second dispatcher argument containing `renewLease()`. Long-running provider dispatchers must call this callback before their lease expires and must stop downstream work when it returns `lease_lost`. The worker records lease loss and will not acknowledge the event as delivered after a renewal reports that ownership was lost.

## Safety boundary

Lease renewal is an explicit dispatcher heartbeat contract; the worker does not create an independent background heartbeat. Dispatchers that can exceed the configured lease duration must call the callback periodically. Downstream effects still require the stable webhook idempotency key because a process can crash after a downstream effect but before acknowledgement.

## Verification

Vitest coverage verifies successful owner renewal, rejection of foreign and expired lease renewal, dispatcher callback wiring, and prevention of acknowledgement after lease loss. CI and integration workflows must pass on the exact PR head before merge.

## Remaining acceptance work

- Add production dispatcher implementations that actively heartbeat during long-running operations.
- Verify renewal behavior against a real MongoDB replica set under concurrent workers and process interruption.
- Add operational metrics and dead-letter/replay administration.
- Confirm downstream providers honor the supplied idempotency key.

**Status: partially operational.** Atomic renewal and worker callback support are implemented; production dispatcher heartbeat adoption and real replica-set acceptance remain outstanding.
