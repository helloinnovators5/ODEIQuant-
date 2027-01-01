# Transitional PostgreSQL Change Request Service

## Purpose

`server/adapters/postgres-change-requests.mjs` provides transactional create, decide (approve/reject), cancel and bounded list operations over the existing `control_plane.change_requests` and `control_plane.approvals` tables. `GET /v1/admin/change-requests` exposes only a sanitized, audited queue summary requiring `admin:change_request:read`; payloads, secret references and idempotency keys are excluded.

Request creation, approval/rejection and cancellation remain service-only and are not yet exposed as HTTP mutation routes or operational MAC workflows.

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

- The queue summary is connected to a read-only HTTP endpoint and MAC approvals view. The create/decision/cancel service methods are not connected to HTTP mutation routes. No configured database or real identity provider is supplied.
- No request executor, approval notification, queue worker, Vercel integration, environment-variable mutation, or Demo Data operation is implemented.
- The service does not execute approved requests; approval is only a governed state transition.
- No production database or credentials are configured or changed.

## Verification

The PostgreSQL integration test runs against the ephemeral PostgreSQL 16 CI database after all migrations. It verifies request creation, self-approval denial, independent active approval, rejection, cancellation, secret-value rejection, and atomic audit insertion. Unit tests exercise transaction order, rollback, and validation.


## MongoDB-native architecture boundary — 1 January 2027

MongoDB is the native datastore decision. This service is the current transitional PostgreSQL implementation, not the target architecture. The MongoDB MAC metadata/provider/job/deployment store does not yet replace the approved change-request/approval repository consumed by the MAC API and Vercel sync worker. Preserve separation of duties, immutable request fingerprints, approval expiry/scope revalidation, transactionally coupled audit and idempotency when porting this workflow. Do not dual-write or create competing authorities. Production operation is not claimed.
