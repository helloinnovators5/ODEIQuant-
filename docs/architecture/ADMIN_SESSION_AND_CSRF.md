# Administrative Backend Sessions and CSRF Design

- Status: Session persistence, PostgreSQL repository, OIDC code exchange, session cookie issuance, session-bound CSRF verification and logout are implemented; the change-request mutation routes stay explicitly disabled
- Scope: ODEI Quant administrative browser sessions and unsafe HTTP mutations
- Security posture: fail closed until implementation and independent verification

## Decision

The current browser SPA may obtain an OIDC access token through Authorization Code + PKCE, but an access token is not a backend session. Do not treat the existing bearer-token verifier as session establishment, do not accept a browser-supplied administrator ID, and do not enable state-changing HTTP routes until the backend session and CSRF controls below exist.

Use a server-managed opaque session. The browser receives only a high-entropy random session identifier in a cookie configured with `HttpOnly`, `Secure` in non-loopback deployments, `SameSite=Lax` (or stricter where callback flow permits), `Path=/`, and no `Domain`. Store only a cryptographic hash of the session identifier in PostgreSQL. Never store access tokens, refresh tokens, CSRF secrets or raw cookie values in logs or audit metadata.

## Session lifecycle

1. Complete OIDC Authorization Code + PKCE using a trusted issuer, exact redirect URI, state and nonce validation, issuer/audience validation, signature verification and the configured MFA policy.
2. On the server, map the verified issuer/subject to an active `control_plane.admin_users` record. Reject disabled users and incomplete MFA.
3. Rotate any pre-authentication identifier and create a new session identifier using a cryptographically secure random generator. Persist its hash, administrator ID, issuer/subject binding, creation time, absolute expiry, idle expiry, last-seen time, revocation time and authentication/MFA time.
4. Generate a separate random CSRF secret for that session. Persist only its hash, or derive a session-bound token using a server-held key and a reviewed construction. Deliver the CSRF token to the authenticated browser through a same-origin, no-store response; it is not an authentication credential.
5. Set the opaque session cookie with the attributes above. Do not put session identifiers in localStorage, sessionStorage, URLs, analytics or application logs.
6. On each request, hash and look up the cookie, reject expired/revoked/idle-expired sessions, confirm the administrator remains active, and re-evaluate authorization against current database grants. Do not rely on stale role claims from the OIDC token.
7. Enforce idle and absolute timeouts. Rotate the session identifier after authentication, MFA step-up, privilege changes and other security-sensitive transitions. Revoke sessions on logout, administrator deactivation, credential compromise and security events. Provide an audited administrator session-revocation workflow.
8. Logout is a same-origin state-changing operation protected by CSRF and must clear the cookie with matching attributes. Revocation must be persisted before acknowledging logout.

## CSRF and browser request policy

- For every unsafe method (POST, PUT, PATCH, DELETE), require a valid authenticated session, exact allowlisted Origin, a session-bound CSRF token in a dedicated header, and a same-origin custom request header policy.
- The current browser API client uses the exact header name `X-ODEI-CSRF-Token`, matching `admin-session-request-security.mjs`, and rejects tokens that are not 43-character base64url strings before making an unsafe request. The backend issues that token on the OIDC callback, delivers it in the `__Host-odei_admin_csrf` cookie, and verifies it against the resolved session on every guarded mutation route.
- Compare the submitted token using constant-time comparison after strict length/encoding validation. Bind it to the resolved server-side session; reject missing, malformed, stale, cross-session or replayed tokens according to the selected token rotation policy.
- Reject unsafe requests with absent or untrusted Origin. Do not use wildcard CORS, reflected origins, credentialed cross-origin access or permissive content types.
- Require JSON content type for JSON mutation routes; enforce a small explicit body-size limit, reject malformed JSON and unknown fields, and validate path IDs and operation-specific schemas before calling domain services.
- GET, HEAD and OPTIONS must not mutate state. CORS preflight must list only the exact required methods and headers. Do not enable credentialed CORS for arbitrary origins.
- A bearer-token-only request must not be treated as a cookie session. Keep the current change-request POST gate closed until the runtime can prove a session-bound CSRF verifier is wired.

## Persistence and transaction requirements

Migration `008_admin_session_foundation.sql` now creates `control_plane.admin_sessions` with hashed session/CSRF credentials, administrator-plus-subject binding, issuer/MFA context, activity and expiry timestamps, and permanent revocation fields. It prevents mutation of session identity/authentication context, backwards activity/idle-expiry movement, deletion and truncation. PostgreSQL integration assertions cover hashed credential storage, immutable session identity, monotonic activity, permanent revocation and append-only retention. The `server/adapters/postgres-admin-sessions.mjs` repository now creates 256-bit opaque credentials, stores only SHA-256 digests, resolves active sessions while extending idle expiry within the absolute limit, verifies CSRF tokens with constant-time digest comparison, and revokes sessions with an audit event in the same transaction. Its PostgreSQL integration test verifies credential hashing, session lookup, valid/invalid CSRF checks, revocation, denial after revocation and absence of raw credentials in audit records. This service accepts already-verified OIDC/MFA identity metadata; it does not itself authenticate or establish browser sessions.

The session schema should include at minimum:
- Session ID hash (unique), administrator foreign key, issuer and subject binding.
- Created, last-seen, idle-expiry and absolute-expiry timestamps.
- Authentication time, MFA context/reference and session rotation lineage where needed.
- CSRF token hash or versioned verifier material.
- Revocation timestamp and sanitized revocation reason.
- Indexes for active sessions by administrator and expiry cleanup.

Do not store raw OIDC access/refresh tokens in the session table. If a provider integration later requires refresh tokens, store them only in a dedicated encrypted server-side credential store with rotation and revocation controls, not in browser storage or ordinary session rows.

For a governed change request, perform session validation, current permission check, CSRF validation, request-schema validation and domain transition inside a clearly defined service boundary. The domain service must preserve its existing transaction guarantees: request state, approval record and immutable audit event commit atomically. A failed audit insert must roll back the mutation. Never perform provider side effects inside the database transaction; enqueue an idempotent outbox/job record in the same transaction and let a separately governed worker execute it after commit.

## Required tests before enabling mutation routes

1. Cookie flags, cookie scope, session-ID entropy and hash-at-rest tests.
2. Authentication-to-session fixation prevention and session rotation tests.
3. Expired, idle-expired, revoked, deactivated-user and changed-permission denial tests.
4. MFA policy enforcement and step-up/session binding tests.
5. CSRF missing, invalid, malformed, cross-session, stale and valid-token tests, including constant-time comparison review.
6. Origin and CORS tests for absent, hostile, malformed and allowlisted origins; credentialed cross-origin requests must fail.
7. Body-size, content-type, malformed JSON, unknown-field and schema-validation tests.
8. Concurrent logout/revocation and replay/race tests.
9. Transaction rollback tests proving no state change occurs when audit persistence fails.
10. Integration tests proving the HTTP layer invokes the service only after all controls pass, plus proof that GET/HEAD/OPTIONS never mutate.
11. Security review covering fixation, CSRF, XSS token exposure, session theft, privilege changes, replay, cache leakage and operational key rotation.
12. Deployment evidence for HTTPS, secure cookie behavior behind the trusted proxy, key management, session cleanup and alerting.

## Release gates

- Gate A: schema, repository and session lifecycle implementation with unit and PostgreSQL integration tests. **Met.**
- Gate B: OIDC callback/session establishment and logout integration; no bearer-only fallback to session auth. **Met.**
- Gate C: CSRF issuance/verification, Origin enforcement, strict mutation parsing and full negative test matrix. **Met for the configuration and demo-data routes; the change-request routes stay closed.**
- Gate D: transactional HTTP wiring for one non-production change-request operation, with immutable audit and outbox semantics. **Not met.**
- Gate E: independent security review and explicit operator approval before any mutation route is enabled. **Not met.**
- Production and Vercel environment changes remain separately gated by the MAC approval and dual-control requirements.

## Current implementation facts

- `server/adapters/admin-session-cookies.mjs` provides a strict cookie boundary utility: it serializes the opaque identifier as a `__Host-` cookie with `Path=/`, `HttpOnly`, unconditional `Secure`, `SameSite=Lax`, a bounded `Max-Age`, and no `Domain`; it clears the cookie with matching scope/flags and parses only one canonical 256-bit base64url cookie, rejecting duplicate names, malformed values, control characters and oversized headers. Unit tests cover flags, lifetime bounds, canonical parsing, duplicate rejection and clearing. The HTTP runtime uses it to issue and clear the `__Host-odei_admin_session` and `__Host-odei_admin_csrf` cookies on the OIDC callback and logout routes.
The repository currently has an RS256 OIDC bearer-token verifier, a SPA PKCE client, PostgreSQL administrator/RBAC/audit foundations, a session persistence schema (migration 008), a PostgreSQL session repository, an OIDC authorization-code exchange with encrypted login-transaction state, and a session-bound CSRF verifier wired to the configuration and demo-data mutation routes. The bearer verifier returns the verified issuer, the signed `auth_time` claim when present (otherwise `null`), and an MFA context derived from the verified ACR or AMR claims. The PostgreSQL session repository preserves `authTime` as integer Unix seconds when reading persisted sessions, matching the OIDC verifier and session-creation contract rather than returning an ISO timestamp. It rejects malformed or future `auth_time` claims. Change-request POST routes remain deliberately closed: they authenticate, authorize, audit and then answer `503 MUTATION_SECURITY_NOT_CONFIGURED` instead of calling the domain service, because that service has no session-bound CSRF verifier wired through it. This document distinguishes implemented controls from target-state design; it is not evidence that every mutation route is enabled.
