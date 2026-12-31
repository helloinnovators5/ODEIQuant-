# OQ-01 Quant Core — trusted in-process context boundary

**Status:** Partially integrated. The branded context constructor, tenant/workspace membership resolver, authenticated browser-session middleware and MongoDB core-domain-event ledger exist and are covered by tests. OQ-01 is not accepted: tenant-scoped business workflows have not yet adopted durable event persistence, and the production server entrypoint now injects the official MongoDB driver. OQ-01 remains incomplete because tenant-scoped business workflows have not yet adopted durable event persistence, the control plane still uses PostgreSQL, and a configured production MongoDB connection and operational acceptance are not evidenced.

## Trust contract

- `createCoreRequestContext` accepts a verified principal and validates the administrator, tenant, workspace, membership, role and correlation identifiers.
- The returned context is immutable and registered in a module-private `WeakSet`. A structurally identical object created by copying fields is not trusted.
- The authenticated browser-session path resolves the selected workspace against PostgreSQL membership records before attaching the branded context to the request. The workspace ID is a selector only; tenant, membership and role are derived from authoritative server-side records.
- `createCoreDomainEvent` accepts only a context created by the context constructor in the same loaded module instance. It normalizes and bounds event metadata, serializes the payload under a 64 KiB limit, and deep-freezes the copied payload.
- The returned event envelope is immutable and registered in a second module-private `WeakSet`.
- `dispatchTenantScopedEvent` requires both branded objects and matching tenant/workspace ownership before invoking the handler. A copied or fabricated context/event is rejected before handler invocation.
- The MongoDB `core_domain_events` adapter persists append-only event envelopes with tenant/workspace-scoped identity, canonical payload digests, replay/conflict detection and bounded aggregate-history reads. Runtime composition prepares its indexes and exposes the store to trusted server composition.

## Security boundary and limitations

Runtime branding prevents structural forgery and accidental substitution at this module boundary. It is not a cryptographic identity proof and does not protect against malicious code that already executes with trusted access inside the same server process.

The authenticated session middleware re-resolves membership for browser-session requests with a selected workspace. Permission-sensitive mutations must still revalidate current membership and authorization policy inside the transaction that performs the operation; the role in a context is an authorization input snapshot, not a durable grant. Tenant or workspace identity must never be accepted from a request body, query parameter or unverified header.

The MongoDB event adapter is not yet a complete transactional event-sourcing implementation. The production `server/index.mjs` entrypoint injects the official MongoDB driver, but this does not by itself configure a production MongoDB connection or migrate the control plane. All tenant-scoped business mutations have not yet adopted the durable event path. The current control plane still uses PostgreSQL. Cross-store atomicity, outbox delivery, replay/recovery across business workflows and end-to-end tenant-scoped mutation tests remain outstanding.

This package does not authorize trading, broker access, custody, payments or any financial action. It cannot enable live execution.

## Regression coverage

The OQ-01 unit and integration coverage includes:
- verified-principal-only context construction and UUID validation;
- immutable contexts and nested event payloads;
- bounded versioned event envelopes;
- malformed metadata and oversized payload rejection;
- copied/forged context rejection by event creation and dispatch;
- copied/forged event rejection before handler invocation;
- cross-tenant and cross-workspace dispatch rejection before handler invocation;
- database-derived active membership resolution and per-request browser-session context attachment;
- MongoDB event identity, canonical digest, replay/conflict, tenant/workspace isolation and bounded history behavior;
- rejection of forged context at the MongoDB runtime composition boundary.

These tests validate the covered components and seams. They do not establish production MongoDB connectivity or acceptance of OQ-01 as a complete module.
