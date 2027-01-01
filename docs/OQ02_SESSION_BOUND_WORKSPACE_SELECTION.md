# Current runtime authority — 1 January 2027, main c4084f3

This status note supersedes older PostgreSQL-authority wording below where it conflicts; PostgreSQL session migrations remain historical compatibility evidence.

- With `MONGODB_URI` configured, the runtime composes MongoDB-backed opaque sessions, CSRF verification, session-bound workspace selection, membership resolution, OIDC transaction persistence and audit. The Nitro route injects the MongoDB driver and uses this runtime composition.
- `createEnvironmentMongoOidcLogin` is composed when all required server-only OIDC configuration is present. Required configuration includes issuer, client ID, audience, JWKS URL, client secret, authorization/token/JWKS endpoints, redirect URI, AES-GCM state-encryption key and key reference, trusted browser origins and an MFA ACR or AMR policy.
- The environment-backed AES-GCM key provider is not equivalent to a managed production KMS. No provider secrets or production environment values are currently configured in the canonical Vercel project.
- Production readiness also requires the transitional PostgreSQL repositories to be healthy. The current production `/v1/ready` returns 503; authenticated browser login and complete production lifecycle are not accepted.

# OQ-02 — session-bound workspace selection foundation

**Status:** PostgreSQL session persistence, database-enforced workspace selection, session security adapters and OIDC browser login foundations are implemented in the repository's main branch. The workspace-selection HTTP operation and per-request OQ-01 context refresh are now implemented; configured identity-provider acceptance remains outstanding.

## Persistence model

Migration 008 adds opaque administrative sessions. Only SHA-256 digests of the 256-bit session and CSRF tokens are stored. Session identity and authentication metadata are immutable, revocation is permanent, and session history cannot be deleted or truncated.

Migration 009 adds nullable selected_workspace_id with a foreign key to the workspace registry. A database trigger rejects changing the selection to a workspace unless the same administrator has an active membership and the tenant and workspace are active. A selected workspace can later become suspended or the membership can be revoked; protected requests must re-resolve membership rather than treating the stored selector as a permanent grant.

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

## HTTP selection and OQ-01 context wiring

POST /v1/auth/workspace-selection accepts only a canonical JSON object containing workspaceId. It requires an active cookie session, exact allowlisted Origin, same-origin Fetch Metadata and a database-verified CSRF token. Tenant ID and role are never accepted from the browser. Selection and audit persistence occur in one PostgreSQL transaction.

On every authenticated browser-session request with a selected workspace, runtime middleware re-resolves current membership and attaches a branded OQ-01 request context to the server request. Tenant-scoped handlers must call requireCoreRequestContext; the context is refreshed on each request and is not a durable permission grant.

## OQ-02 browser login/session integration

The provider-neutral OIDC transaction store, confidential code-exchange/ID-token verifier, browser-bound callback, secure session-cookie and CSRF-cookie delivery, logout revocation, and runtime composition hook are documented in the OQ-02 identity implementation notes. These components remain disabled until approved ODEI ID, KMS and secret-provider dependencies are configured.

## Verification

PostgreSQL schema-invariant tests exercise valid workspace selection and rejection of a workspace for which the administrator has no active membership. Unit tests cover parameter validation, expired/revoked/mismatched sessions, missing and ambiguous memberships, audit rollback and connection release. OIDC and HTTP tests cover state replay/tampering, callback validation, cookie delivery, workspace selection and logout CSRF/revocation.

## Remaining OQ-02 and OQ-01 integration gates

1. Configure the approved ODEI ID provider, KMS and client-secret provider, and inject the composed login factory in the deployed runtime.
2. Add tenant-scoped business routes that require the branded OQ-01 request context and revalidate membership/policy inside each mutation transaction.
3. Add durable append-only OQ-01 domain-event persistence with tenant/workspace/membership provenance and idempotency.
4. Complete passkey enrollment/recovery, ABAC, delegated permissions and scoped API-credential lifecycle.
5. Run controlled-provider end-to-end tests, independent security review and deployment acceptance.

OQ-02 remains In progress, not Verified built. The workspace selector is not a durable authorization grant. No production trading, broker, custody, payment or live financial operation is enabled.
