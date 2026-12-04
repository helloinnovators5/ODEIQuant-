# PostgreSQL Change Request Service

## Purpose

`server/adapters/postgres-change-requests.mjs` provides transactional create, decide (approve/reject), and cancel operations over the existing `control_plane.change_requests` and `control_plane.approvals` tables.

It is a server-side service adapter, not an HTTP route or an operational MAC workflow.

## Transaction and approval guarantees

- Request creation checks that the requester is an active administrator, inserts the immutable request payload and SHA-256 fingerprint, and inserts its audit event in the same PostgreSQL transaction.
- Every new request requires a per-requester idempotency key. A unique partial index prevents duplicate requests; a retry with the same key and fingerprint returns the existing request and records a replay event, while reuse with a different fingerprint fails closed.
- Approval/rejection locks the request row, checks that it is awaiting approval, verifies the approver is active and distinct from the requester, inserts the immutable approval decision, verifies the database trigger transitioned the request state, and inserts the audit event before commit.
- Cancellation locks the request, permits only the original requester, and relies on the database state-machine trigger to permit only supported transitions.
- Any audit insertion failure rolls back the associated request/approval/cancellation transaction.
- Existing database triggers independently enforce request payload/fingerprint immutability, separation of duties, matching approval fingerprints, valid state transitions, and append-only approvals/audit events.

## Payload and secret handling

- Payloads are canonicalized with sorted object keys before fingerprinting.
- Payloads are limited to 16 KiB, bounded by depth/field/array/string limits, and reject raw value/content/data fields and sensitive key names. The idempotency key is immutable with the request.
- Secret values are not accepted. Only references using `secret://`, `kms://`, or `vault://` are accepted in `secretRef` / `secretReference` fields.
- Audit metadata excludes the request payload; it contains only request identifiers, operation, target and fingerprint.

## Current limitations

- The service is not connected to HTTP endpoints, MAC UI, a configured database or a real identity provider.
- No request executor, approval notification, queue worker, Vercel integration, environment-variable mutation, or Demo Data operation is implemented.
- The service does not execute approved requests; approval is only a governed state transition.
- No production database or credentials are configured or changed.

## Verification

The PostgreSQL integration test runs against the ephemeral PostgreSQL 16 CI database after all migrations. It verifies request creation, self-approval denial, independent active approval, rejection, cancellation, secret-value rejection, and atomic audit insertion. Unit tests exercise transaction order, rollback, and validation.
