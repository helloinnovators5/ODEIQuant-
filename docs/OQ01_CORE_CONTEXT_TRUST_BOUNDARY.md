# OQ-01 Quant Core — trusted in-process context boundary

**Status:** Implemented and unit-tested as an isolated module foundation; not integrated into HTTP middleware or persistence.

## Trust contract

- `createCoreRequestContext` accepts a verified principal and validates the administrator, tenant, workspace and correlation identifiers as UUIDs.
- The returned context is immutable and is registered in a module-private `WeakSet`. A structurally identical object created by copying fields is not a trusted context.
- `createCoreDomainEvent` accepts only a context created by the context constructor in the same loaded module instance. It normalizes and bounds event metadata, serializes the payload under a 64 KiB limit, and deep-freezes the copied payload.
- The returned event envelope is immutable and registered in a second module-private `WeakSet`.
- `dispatchTenantScopedEvent` requires both branded objects and matching tenant/workspace ownership before invoking the handler. A copied or fabricated context/event is rejected before handler invocation.

## Security boundary and limitations

Runtime branding prevents structural forgery and accidental substitution at this module boundary. It is not a cryptographic identity proof and does not protect against malicious code that already executes with trusted access inside the same server process.

The current verified HTTP principal contains administrator identity, issuer and MFA/session context, but does not yet contain authoritative tenant/workspace membership. No tenant or workspace ID may be accepted from a request body, query parameter, or unverified header. A future integration must resolve membership from trusted server-side records and fail closed for absent, inactive, ambiguous or revoked membership before constructing a core context.

This package is not yet connected to HTTP request middleware, a tenant/workspace membership schema, PostgreSQL event persistence, an outbox, or a production event bus. It does not authorize trading, broker access, custody, payments, or any financial action.

## Regression coverage

The OQ-01 unit tests cover:
- verified-principal-only context construction and UUID validation;
- immutable contexts and nested event payloads;
- bounded versioned event envelopes;
- malformed metadata and oversized payload rejection;
- copied/forged context rejection by event creation and dispatch;
- copied/forged event rejection before handler invocation;
- cross-tenant and cross-workspace dispatch rejection before handler invocation.

