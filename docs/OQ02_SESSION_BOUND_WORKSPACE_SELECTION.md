# OQ-02 — session-bound workspace selection foundation

**Status:** PostgreSQL session persistence, database-enforced workspace selection, session security adapters and OIDC browser login foundations are implemented on the OQ-02 feature branch. The selection HTTP endpoint, configured identity provider and end-to-end acceptance remain outstanding.

## Persistence model

Migration 007 adds opaque administrative sessions. Only SHA-256 digests of the 256-bit session and CSRF tokens are stored. Session identity and authentication metadata are immutable, revocation is permanent, and session history cannot be deleted or truncated.

Migration 008 adds nullable selected_workspace_id with a foreign key to the workspace registry. A database trigger rejects changing the selection to a workspace unless the same administrator has an active membership and the tenant and workspace are active. A selected workspace can later become suspended or the membership can be revoked; protected requests must re-resolve membership rather than treating the stored selector as a permanent grant.

## Session and workspace adapters

The PostgreSQL opaque-session repository, secure host-only cookie helpers, authenticated-session request-security adapter, recent-MFA session bootstrap and transaction-bound workspace-selection adapter are implemented with unit and PostgreSQL coverage.

The workspace-selection adapter:
- accepts only canonical 256-bit base64url session credentials and UUID identifiers;
- hashes the session credential before lookup;
- locks the live, unrevoked session and active administrator in a transaction;
- requires exactly one active administrator/workspace membership in an active tenant and workspace;
- writes the selected workspace to the backend session;
- appends the selection audit event in the same transaction;
- commits only if both the selection and audit record persist; otherwise rolls back and returns a sanitized failure;
- returns a frozen database-derived tenant/workspace/membership/role snapshot.

The adapter receives raw session credentials only through the server-side session-security adapter's private principal binding. It must never be called with a cookie copied from an untrusted body, query parameter or custom header.

## OQ-02 browser login/session integration

The provider-neutral OIDC transaction store, confidential code-exchange/ID-token verifier, browser-bound callback, secure session-cookie and CSRF-cookie delivery, logout revocation, and runtime composition hook are documented in the OQ-02 identity implementation notes. These components remain disabled until approved ODEI ID, KMS and secret-provider dependencies are configured.

## Verification

The PostgreSQL schema-invariant test exercises valid workspace selection and rejection of a workspace for which the administrator has no active membership. Unit tests cover parameter validation, expired/revoked/mismatched sessions, missing and ambiguous memberships, audit rollback and connection release. OIDC and HTTP tests cover state replay/tampering, callback validation, cookie delivery and logout CSRF/revocation.

## Remaining OQ-02 and OQ-01 integration gates

1. Configure the approved ODEI ID provider, KMS and client-secret provider, and inject the composed login factory in the deployed runtime.
2. Expose a permission-protected workspace-selection HTTP operation with Origin/CSRF validation and audit.
3. Wire the selected workspace from the authenticated session into the OQ-01 membership resolver and branded core request context on every protected request.
4. Revalidate current membership and permissions inside the same transaction as every protected mutation, with immutable audit.
5. Complete passkey enrollment/recovery, ABAC, delegated permissions and scoped API-credential lifecycle.
6. Run controlled-provider end-to-end tests, independent security review and deployment acceptance.

OQ-02 remains In progress, not Verified built. The workspace selector is not a durable authorization grant. No production trading, broker, custody, payment or live financial operation is enabled.
