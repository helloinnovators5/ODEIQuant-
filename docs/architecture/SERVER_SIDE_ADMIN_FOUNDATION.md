# Server-Side Admin Foundation — Architecture Decision Record

- Status: Accepted as the target architecture; partial server-side implementation exists, while deployment and provider integrations remain unimplemented
- Date: 2026-12-03
- Scope: MAC, MAD, environment configuration, approvals, audit, Demo Data
- Decision owners: ODEI Quant project maintainers

## 1. Decision

Privileged administration must execute only in a separately deployed server-side control plane. The Vite/React browser application is an untrusted client. It may display authorized metadata and submit requests, but it must never receive provider credentials, secret values, signing keys, database administrator credentials, or authority to perform privileged operations directly.

The target server implementation is a TypeScript service with a versioned HTTP API, a relational database, and a queue/worker boundary for slow or externally privileged operations. The current repository contains a Node.js ESM JavaScript server prototype and PostgreSQL foundations; migration of the server implementation to TypeScript and the queue/worker boundary are not complete. Keep the existing Vite + React + TypeScript frontend; this decision does not authorize a framework migration.

This is the target architecture, not evidence of production deployment or completion of every control-plane capability. Repository implementation status is tracked separately in `docs/IMPLEMENTATION_STATUS.md`; do not infer operational availability from this ADR.

## 2. Trust boundaries

1. **Browser** — untrusted. Holds only short-lived user session material and non-secret display metadata. Never embeds privileged credentials.
2. **Admin API** — authenticates every request, authorizes every action, validates input, applies idempotency, records audit events, and creates durable jobs.
3. **Control-plane database** — source of truth for module registry, evidence, configuration metadata, approvals, job state, and audit records. Secret values are stored only as encrypted references or in an external secret manager, never as ordinary application rows.
4. **Worker** — isolated server-side identity with narrowly scoped credentials. Executes approved jobs and records provider results. No browser-triggered direct provider calls.
5. **External providers** — Vercel, secret manager/KMS, identity provider, and any future infrastructure provider. Each integration has a separate credential, minimum scope, explicit environment allowlist, timeout, and auditable failure path.

No trust boundary may be bypassed by a frontend feature flag or demo mode.

## 3. Core records and invariants

The first persistent schema must cover:

- `admin_users`, `roles`, `permissions`, and `role_assignments`;
- `module_registry` and append-only `module_evidence`;
- `environment_config` containing key name, scope, environment, secret reference, version, approval state, and sync metadata (never secret plaintext);
- `change_requests` and `approvals`, with requester, approver, policy, reason, timestamps, and immutable decision history;
- `jobs` with idempotency key, request fingerprint, attempt count, lease, status, and provider correlation ID;
- append-only `audit_events` with actor, action, target, outcome, request ID, timestamp, and redacted metadata;
- `demo_datasets` and `demo_operations`, isolated from customer, broker, trading, payment, and company financial records.

Required invariants:

- A requester cannot approve their own privileged change.
- Approval is bound to an immutable request fingerprint; changing the payload invalidates prior approval.
- Idempotency keys are unique within the actor and operation scope; replays return the original job/result and do not repeat side effects.
- Every state-changing operation is authorized server-side and emits an audit event, including denied attempts.
- Secret values are write-only through the approved secret-management path; list/read APIs return names, references, versions, and status only.
- Vercel synchronization is an asynchronous worker operation. It is environment-scoped, allowlisted, approval-gated, and reports per-key outcomes without echoing values.
- Drift detection compares secret/configuration metadata or provider fingerprints; it must not reveal secret values.
- Rollback creates a new versioned change request and audit event; it does not erase history.
- Demo datasets are synthetic, explicitly namespaced, and technically prevented from joining or mutating real financial/customer datasets.
- Trading intelligence and broker/trading assets remain separate from ODELPay HUB payment execution, customer funds, and company funds.

### Permission catalogue and grants

Migration `006_admin_permission_catalog` creates canonical permission definitions for MAD reads, configuration metadata, Demo Data metadata and change-request read/create/decide/cancel operations. This is a vocabulary catalogue only: it does not create roles, assign users, or grant any permission. The PostgreSQL authorizer remains deny-by-default until an independently governed role-assignment/bootstrap workflow exists. A fresh database therefore has the permission names available but no administrator is implicitly authorized.

## 4. API behavior

Use the existing `docs/admin-api.openapi.yaml` as a contract input, then reconcile it with the persistent schema before implementation. The API must:

- expose a health/readiness endpoint that reveals no secrets or infrastructure internals;
- require authenticated identity and server-side permission checks;
- enforce CSRF protection for cookie-authenticated browser mutations and strict origin policy;
- validate request schemas, bounded strings, environment names, key names, and exact destructive-action confirmations;
- require a reason and idempotency key for privileged mutations;
- return stable machine-readable errors without stack traces, SQL details, provider credentials, or secret values;
- distinguish accepted asynchronous jobs from completed provider operations;
- support pagination and bounded filters for audit and evidence views;
- use optimistic concurrency/version checks for configuration and approval changes.

The browser must treat all API responses as untrusted and continue to fail closed when the service is unavailable or returns malformed data.

## 5. MAC workflows

### Environment configuration and Vercel sync

1. An authorized operator proposes a key name, value through a write-only secure channel, scope, target environment, reason, and expected version.
2. The server writes the value to the configured secret manager and stores only the returned reference/version.
3. Policy determines required approvers. A different authorized person approves the immutable request.
4. The worker retrieves the secret server-side, synchronizes only to the allowlisted Vercel project/environment, and never logs the value.
5. The worker records provider response, version, timestamp, and sanitized per-key result.
6. A reconciliation job detects drift and opens a reviewable change; it never silently overwrites provider state.

Do not implement this workflow until identity, secret manager/KMS, Vercel project identity, scopes, and deployment environments are configured and tested.

### Demo Data

Demo controls are commands against isolated synthetic datasets, not global switches that can expose or mutate production data. ON/OFF controls whether demo fixtures are served; Hide/Show controls their presentation; Seed/Reset/Remove are separately authorized, confirmed, idempotent jobs. Removal requires the exact dataset-specific confirmation phrase and preserves an audit tombstone. Production financial/customer tables must not be targets of these jobs.

## 6. MAD authoritative status

MAD must derive its counts from the persistent module registry and evidence records, not hard-coded UI totals or optimistic client flags.

A module may be marked **Verified built** only when all required evidence is current and linked to the exact module version:

- implementation exists in the deployed target environment;
- unit and integration tests pass, with retained run identifiers;
- required security review is approved;
- acceptance criteria are signed off by an authorized reviewer;
- operational health is observed after deployment.

Missing, stale, failed, or unlinked evidence means the module is not verified. UI routes, scaffolds, contracts, mocks, and documentation alone do not qualify. MAD must show all 24 canonical modules, status, evidence freshness, blockers, and the source timestamp.

## 7. Delivery sequence and release gates

### Gate A — foundation
- Select and provision the approved identity provider, relational database, secret manager/KMS, hosting target, and worker runtime.
- Define threat model, data classification, retention, backup/restore, incident response, and operator access.
- Add migrations, schema constraints, authenticated API, RBAC, audit trail, and automated integration tests.
- Demonstrate that unauthenticated, unauthorized, replayed, and malformed privileged requests cannot mutate state.

### Gate B — authoritative registry
- Persist the 24-module registry and append-only evidence.
- Implement server-derived MAD metrics and evidence freshness.
- Test duplicate IDs, missing modules, stale evidence, failed gates, and count arithmetic.

### Gate C — Demo Data isolation
- Provision physically/logically isolated demo storage and identities.
- Implement scoped ON/OFF, Hide/Show, Seed/Reset/Remove jobs.
- Prove by integration tests that demo jobs cannot read or mutate production financial/customer records.

### Gate D — environment and Vercel control
- Configure KMS/secret manager and least-privilege Vercel integration.
- Implement approval-gated write-only secret intake, asynchronous sync, drift detection, and versioned rollback.
- Run sandbox-provider tests, redaction tests, failure/retry tests, and approval separation tests before production access.

### Gate E — production acceptance
- Complete independent security review, restore drill, operational alerting, audit review, and signed business acceptance.
- Only then enable production privileged operations.

## 8. Required automated security tests

At minimum: authentication bypass; horizontal and vertical privilege escalation; self-approval; approval payload tampering; expired/revoked sessions; CSRF and origin rejection; idempotency replay; concurrent version conflict; secret redaction in logs/errors/traces; provider timeout/retry; worker lease duplication; environment/project allowlist enforcement; audit immutability; demo-to-production isolation; and rollback history preservation.

## 9. Current implementation boundary

The repository contains a working Vite + React + TypeScript frontend foundation and a partial Node.js ESM administrative HTTP/PostgreSQL foundation. The implementation includes conditional database wiring for registry, RBAC, audit, configuration metadata, Demo Data metadata and change-request queue reads; OIDC RS256/MFA bearer verification; a browser PKCE client; a transactional change-request service; PostgreSQL migrations and integration tests; hashed backend-session persistence with a five-minute maximum authentication-age gate for session creation; strict standalone session-cookie helpers; and a separately tested cookie-backed request-security adapter that resolves active sessions, enforces exact-origin, same-origin-fetch and session-bound CSRF checks, and can revoke only the current session associated with its authenticated principal. The request adapter is not wired into HTTP runtime.

These components are not equivalent to an operational privileged control plane. The repository does not yet have a configured identity provider or database deployment, a backend OIDC callback/session bootstrap and logout lifecycle, runtime cookie/session middleware, CSRF issuance and request enforcement, ABAC policy runtime, governed role-grant/bootstrap workflows, transaction-bound HTTP mutation execution, a durable outbox/job executor or worker, a secret manager/KMS integration, Vercel provider integration, or production deployment. The change-request POST endpoints intentionally remain fail-closed and do not invoke the mutation service.

MAC/MAD currently provide frontend and API foundations, not operational privileged controls. Configuration and Demo Data APIs are read-only metadata surfaces; no Vercel synchronization or Demo Data lifecycle jobs are enabled. All 24 OQ modules remain unverified until the evidence requirements in the master traceability register are met. The authoritative, detailed status and test boundary is maintained in `docs/IMPLEMENTATION_STATUS.md`; this ADR describes the target architecture and must not be interpreted as a production-readiness declaration.

## 10. Explicit non-goals

This ADR does not authorize live trading, custody or movement of funds, payment execution, production environment-variable changes, automatic deployment, or the use of synthetic demo records in real customer workflows.
