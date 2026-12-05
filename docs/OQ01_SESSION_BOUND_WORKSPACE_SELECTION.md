# OQ-01 — server-side administrative session workspace selection

**Status:** Persistence schema and transaction-bound selection adapter implemented on a draft branch; authentication/session HTTP integration and acceptance remain outstanding.

## Design

The browser may submit a workspace UUID as a selection request, but the selected workspace is stored on the backend administrative session. Tenant identity is never supplied by the browser and is not stored as an independently trusted claim: the tenant, workspace, membership and role are derived from PostgreSQL membership records.

Migration `007_admin_session_foundation` adds opaque administrative sessions. Only SHA-256 digests of the 256-bit session and CSRF tokens are stored. Session identity and authentication metadata are immutable, revocation is permanent, and session history cannot be deleted or truncated.

Migration `008_admin_session_workspace_selection` adds nullable `selected_workspace_id` with a foreign key to the workspace registry. A database trigger rejects changing the selection to a workspace unless the same administrator has an active membership and the tenant and workspace are active. A selected workspace can later become suspended or the membership can be revoked; protected requests must therefore re-resolve membership rather than treating the stored selector as a permanent grant.

The branch also includes the PostgreSQL opaque-session repository, secure host-only cookie helpers, an authenticated-session request-security adapter, a recent-MFA session bootstrap boundary, and their unit tests. The request-security adapter exposes the selected workspace from persisted session state and binds workspace-selection calls to the exact principal object created from the authenticated cookie; it never exposes the raw session credential on the principal.

`createPostgresAdminSessionWorkspaceService(pool).selectWorkspace({ sessionId, actorId, workspaceId })`:
- accepts only canonical 256-bit base64url session credentials and UUID identifiers;
- hashes the session credential before lookup;
- locks the live, unrevoked session and active administrator in a transaction;
- requires exactly one active administrator/workspace membership in an active tenant and workspace;
- writes the selected workspace to the backend session;
- appends the selection audit event in the same transaction;
- commits only if both the selection and audit record persist; otherwise rolls back and returns a sanitized failure;
- returns a frozen database-derived tenant/workspace/membership/role snapshot.

The adapter must only receive the raw session credential from the server-side session security adapter's private principal binding. It must never be called with a cookie value copied from an untrusted body, query parameter or custom header.

## Verification

The PostgreSQL schema-invariant test now exercises valid selection and rejection of a workspace for which the administrator has no active membership. Unit tests cover parameter validation, expired/revoked/mismatched sessions, missing and ambiguous memberships, audit rollback and connection release.

## Remaining integration gates

This change is a persistence and adapter foundation, not a completed login or authorization flow. Still required:
1. Wire the opaque-cookie session authenticator and CSRF verifier into the HTTP request lifecycle.
2. Persist and return the selected workspace as trusted session state; never accept tenant IDs from the browser.
3. Resolve the current membership on every protected request and construct the branded OQ-01 context from that resolution.
4. Revalidate authorization and membership inside the same transaction as each protected mutation, with immutable audit in that transaction.
5. Add session bootstrap, trusted OIDC callback state/nonce and Origin validation, logout/revocation routes, browser CSRF delivery, and negative HTTP tests proving rejected requests never invoke domain services.

Mutation routes remain fail-closed until these gates are integrated and tested. OQ-01 is not accepted or marked Verified built. No production trading, broker, custody, payment or live financial operation is enabled.
