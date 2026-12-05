# Governed Change-Request HTTP API Contract

**Status:** Design contract only. These routes are not implemented or enabled by this document.

## Security boundary

The HTTP API may submit a request or record an independent approval decision. It must never execute an approved request. Vercel writes, secret-manager reads, Demo Data lifecycle operations and deployment actions remain disabled until a separately reviewed worker and target-specific adapters exist.

Every mutation must fail closed unless all of the following are configured:

- An authenticated principal with a canonical `adminUserId` UUID from the verified identity adapter. Never accept actor IDs from JSON, URL parameters or caller-controlled headers.
- A dedicated permission check for the specific operation.
- A working audit writer. Audit failure means no success response.
- An exact allowlisted HTTPS Origin. Requests without Origin may be accepted only for explicitly designated non-browser service clients; browser mutations require Origin.
- A CSRF verifier bound to the authenticated browser session. Do not invent a static shared CSRF secret or treat CORS as CSRF protection. Until a session-bound token issuer/verifier exists, browser mutation routes must return `503 MUTATION_SECURITY_NOT_CONFIGURED`.
- A configured PostgreSQL change-request service.

Do not accept cookie-only authentication. For browser sessions, require a synchronizer token issued by the session service, sent in `X-ODEI-CSRF`, and verified against the authenticated session. Rotate the token with the session and compare in constant time. Origin validation and CSRF validation are independent controls.

## Routes

### Create a request

`POST /v1/admin/change-requests`

Permission: `admin:change_request:create`

Headers:
- `Authorization: Bearer <access-token>`
- `Content-Type: application/json`
- `Idempotency-Key: <16-128 safe characters>`
- `X-ODEI-CSRF: <session-bound token>` for browser sessions

Body (strict allowlist):
- `operation`: `environment_variable.sync` or `demo_data.operation`
- `targetReference`: a bounded, canonical target reference
- `changeReason`: 10-500 characters
- `payload`: plain JSON object, max 16 KiB, no raw secret values
- No `requesterId`, `idempotencyKey`, `state`, `approval`, `actorId` or `requestId` fields supplied by the caller.

The server obtains requester identity from `principal.adminUserId`, takes the idempotency key only from the header, and supplies the server-generated correlation ID to the service. Initial rollout must reject production targets. Restrict operation and target-reference combinations; do not rely only on the service's generic operation regex.

Success: `202 Accepted` with an allowlisted projection containing `id`, `state`, `requestFingerprint`, `createdAt`, and `replayed`. Never return the stored payload, secret reference, idempotency key or raw database error.

### Decide a request

`POST /v1/admin/change-requests/{uuid}/decision`

Permission: `admin:change_request:approve`

Body: exactly `decision` (`approved` or `rejected`) and `reason` (3-500 characters).

The server supplies `approverId` from the verified principal. The service and database independently enforce active-admin status, requester/approver separation, pending state, immutable decision and atomic audit. A caller cannot select an approver identity.

Success: `200 OK` with `approvalId`, `changeRequestId`, `decision`, `state`, and `decidedAt`.

### Cancel a request

`POST /v1/admin/change-requests/{uuid}/cancel`

Permission: `admin:change_request:cancel`

Body: exactly `reason` (3-500 characters). The server supplies requester identity from the verified principal. The service verifies that the caller is the original requester and that the state permits cancellation.

Success: `200 OK` with `changeRequestId`, `state`, and `updatedAt`.

## HTTP and input handling

- Accept only JSON with an explicit supported content type; cap request bodies at 20 KiB and stop reading once the limit is exceeded.
- Reject malformed JSON, arrays, null, non-plain objects, unknown fields, duplicate/invalid idempotency headers, invalid UUIDs and control characters.
- Reject unsupported methods with 405 for known API paths; unknown paths return 404.
- CORS preflight must allow only the exact mutation methods for the change-request route and only the required headers. Never use wildcard origins.
- Use generic error messages and stable codes. Never serialize exceptions or database details.
- Do not log request payloads, tokens, CSRF values, secret references or idempotency keys.
- Apply rate limits to create and decision routes at the authenticated administrator and network boundary.
- Mutations must be idempotent where applicable; decision and cancellation retries must not create duplicate approvals or bypass state transitions.

## Audit requirements

Record and distinguish authentication failure, authorization denial, Origin/CSRF denial, invalid input, accepted creation, idempotent replay, approval, rejection, cancellation, adapter failure and audit failure. Keep audit insertion atomic with state changes in the PostgreSQL service. For failures before a transaction, write a separate administrative-attempt event. If that event cannot be persisted, return an audit-unavailable response.

## Verification gates

Required automated coverage:

1. Missing identity, missing permissions, invalid/absent browser Origin, missing/invalid CSRF token and unavailable verifier.
2. Wrong content type, malformed JSON, oversized and aborted bodies, unknown fields, invalid UUID and unsafe payload.
3. Header idempotency replay, conflicting key reuse, and concurrent duplicate submissions.
4. Requester cannot approve; inactive administrator cannot approve; only original requester can cancel.
5. Invalid state transitions, duplicate decisions, transaction rollback and audit-write failure.
6. Response allowlisting and assertions that payloads, secrets, credentials and raw errors never appear.
7. PostgreSQL 16 integration across migrations and database triggers.
8. Vite CI, typecheck, unit tests, production build, dependency audit and CodeQL.

## Rollout sequence

1. Implement and test a session-bound CSRF verifier; keep mutations disabled until it exists.
2. Implement bounded body parsing and route-specific authorization/audit handling.
3. Add mutation routes and strict request/response schemas.
4. Add HTTP integration tests and PostgreSQL 16 tests.
5. Update OpenAPI and the implementation status report with run URLs and commit SHAs.
6. Enable only development/preview targets after explicit configuration and operational review.
7. Keep execution, production changes and all external credentials out of scope until the worker receives its own security review.
