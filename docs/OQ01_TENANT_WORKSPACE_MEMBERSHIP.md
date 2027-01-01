# Current runtime authority — 1 January 2027, main c4084f3

This status note supersedes older PostgreSQL-authority wording below where it conflicts; the numbered SQL migrations remain historical compatibility and migration evidence.

- When `MONGODB_URI` is configured, `server/runtime.mjs` composes MongoDB as the authority for browser sessions, session-bound workspace selection, tenant/workspace membership resolution, RBAC and audit. PostgreSQL compatibility adapters are used only when MongoDB is absent; production readiness intentionally requires both PostgreSQL and MongoDB while remaining domain repositories are migrated.
- The Nitro Vercel route injects both the official PostgreSQL Pool and MongoDB MongoClient into `createServerRuntime`. It therefore exercises the same runtime composition as the Node server rather than a separate lightweight API implementation.
- The current MongoDB session/workspace/member/OIDC stores are implemented and covered by replica-set integration tests. They do not make OQ-01 fully accepted: tenant-scoped business-route coverage, durable domain-event integration, ABAC/delegation and production IdP/MFA/KMS acceptance remain.
- The current OIDC runtime can compose the MongoDB authorization-code flow from server-only environment configuration. The environment AES-GCM key adapter and environment client-secret provider are not a managed external KMS. Production KMS integration and owner-configured IdP secrets remain outstanding.
- The canonical Vercel project currently has zero configured project/hidden production environment variables; production `/v1/ready` returns 503. No authenticated production acceptance is claimed.

# OQ-01 Quant Core — tenant/workspace membership foundation

**Status:** OQ-01 tenant/workspace schema, resolver and branded per-request context attachment are implemented with PostgreSQL/unit coverage. The OQ-01 context is now refreshed on authenticated browser-session requests with a selected workspace; durable domain-event persistence and tenant-scoped business routes remain outstanding.

## Authoritative persistence model

Migration `007_tenant_workspace_memberships` adds:
- `control_plane.tenants` with active, suspended and closed states;
- `control_plane.workspaces` with tenant ownership and active, suspended and archived states;
- `control_plane.tenant_workspace_memberships` binding an existing administrator account to one tenant/workspace and an allowlisted role;
- composite foreign-key enforcement that prevents a membership from pairing a workspace with a different tenant;
- unique administrator/workspace membership, revocation timestamp consistency, and indexes for active membership resolution.

The migration runner discovers numbered SQL migrations automatically and retains its checksum/immutability behavior.

## Resolver contract

`createPostgresTenantWorkspaceResolver(pool)` requires a validated principal subject and an explicitly selected workspace UUID. The workspace ID is only a selector: the tenant ID, workspace ownership and membership role are read from PostgreSQL. The query requires an active administrator, active membership, active tenant and active workspace. Missing, malformed, inactive, suspended, revoked or ambiguous membership returns `null`. Database failures return a sanitized error, and every acquired client is released.

No tenant ID is accepted from request bodies, query parameters or unverified headers. The adapter returns a frozen membership resolution containing administrator, tenant, workspace, membership and role identifiers. `createCoreRequestContextForWorkspace` composes that resolver with the branded OQ-01 context constructor: it normalizes administrator/workspace UUIDs, verifies that the resolved membership is bound to the authenticated administrator and selected workspace, validates the role, and only then issues a branded context. A missing membership returns no context.

## Verification

- Database invariant test checks the migration ledger count, valid membership persistence, composite tenant/workspace foreign-key rejection and revocation timestamp enforcement.
- PostgreSQL adapter integration creates an ephemeral tenant/workspace membership and verifies successful resolution, inactive administrator denial, unknown subject denial, suspended membership denial and revoked membership denial.
- Unit tests cover parameterization, malformed input, missing/ambiguous memberships, sanitized database errors and connection release.

## Remaining security work

The branded request context now preserves the database-derived `membershipId` and allowlisted `role` alongside actor, tenant and workspace identity. Domain-event envelopes retain the membership ID as provenance, and dispatch rejects an event whose membership provenance differs from its branded context. This prevents the resolver result from being silently discarded between context creation and downstream processing.

The role in a context is an authorization input snapshot, **not a durable grant**: permission-sensitive operations must revalidate current membership and policy within the transaction that performs the operation. A new session foundation now persists opaque administrative sessions and a database-enforced `selected_workspace_id`. The session workspace-selection adapter locks the live session, verifies exactly one active membership, updates the session and writes the selection audit event in one transaction. The DB trigger independently rejects selection without an active membership. See [OQ02_SESSION_BOUND_WORKSPACE_SELECTION.md](OQ02_SESSION_BOUND_WORKSPACE_SELECTION.md).

The OQ-02 branch now supplies cookie-backed session authentication, OIDC callback/session bootstrap, CSRF delivery and logout/revocation adapters, plus a CSRF-protected POST /v1/auth/workspace-selection operation. The operation accepts only a workspace selector; the PostgreSQL adapter revalidates active membership and writes the selection audit in the same transaction. On every authenticated cookie-session request with a selected workspace, runtime middleware re-resolves membership and attaches a branded core request context. Tenant-scoped handlers must call requireCoreRequestContext and must still revalidate membership/policy inside the mutation transaction. No tenant-scoped business route or durable domain-event store is implemented yet. The selection is a selector, not a durable authorization grant: a membership or workspace may be suspended after selection and is revalidated on each protected request.

OQ-01 remains unaccepted and is not marked Verified built. No live trading, broker, custody, payment or production environment is enabled by this work.
