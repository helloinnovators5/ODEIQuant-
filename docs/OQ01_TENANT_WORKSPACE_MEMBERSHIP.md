# OQ-01 Quant Core — tenant/workspace membership foundation

**Status:** Database schema and resolver implemented with PostgreSQL integration coverage; HTTP/session integration and module acceptance remain outstanding.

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

The role in a context is an authorization input snapshot, **not a durable grant**: permission-sensitive operations must revalidate current membership and policy within the transaction that performs the operation. The resolver is still not wired into the authenticated HTTP request lifecycle. The application still needs a trusted session-bound workspace selection, request middleware that resolves membership on each relevant request, permission checks scoped to that membership, and transaction-bound authorization/audit. This schema is not an identity provider, session service, tenant provisioning workflow, or authorization grant by itself.

OQ-01 remains unaccepted and is not marked Verified built. No live trading, broker, custody, payment or production environment is enabled by this work.
