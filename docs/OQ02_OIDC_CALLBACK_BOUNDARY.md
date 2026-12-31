# OQ-02 — OIDC authorization-code callback boundary

**Status:** Provider-neutral callback, transaction-store, confidential code-exchange and browser-route foundations are implemented in the repository's main branch. This is not a configured ODEI ID integration or OQ-02 acceptance.

## Implemented security chain

1. The PostgreSQL OIDC transaction store generates independent random state, nonce and PKCE verifier; persists only the SHA-256 state hash and KMS-authenticated nonce/verifier ciphertext; pins issuer and redirect URI; expires and atomically consumes state once; and writes append-only audit events.
2. The confidential OIDC code-exchange client exchanges the authorization code using the PKCE verifier and injected client-secret provider, verifies RS256 ID-token signature and issuer/audience/azp/exp/iat/nonce/auth_time/ACR/AMR claims, and maps the subject to exactly one active administrator.
3. The callback consumes the transaction before token exchange, verifies issuer/nonce again, and sends only verified identity metadata to the session bootstrap.
4. Login/runtime composition adapters connect the transaction store, verifier and session bootstrap. The server runtime accepts an explicit login factory.
5. HTTP routes bind state to a host-only HttpOnly cookie, set an opaque HttpOnly session cookie and a session-bound CSRF cookie, enforce the CSRF header on logout, revoke the current session and clear cookies.

No provider tokens are returned to the browser or persisted. Raw state, nonce and PKCE verifier are not stored in the database. The callback path, redirect URI, authorization origin and outbound token/JWKS origins are pinned to explicit configuration.

## Verification

Vitest tests cover transaction generation/replay/tampering, OIDC code exchange and claim verification, runtime composition, browser state binding, session/CSRF cookie delivery, logout revocation, origin handling and failure sanitization. PostgreSQL CI verifies migration 010, concurrent one-time consumption, audit persistence and immutable transaction records.

## Remaining OQ-02 acceptance gates

- Configure the approved ODEI ID issuer, client ID, authorization/token/JWKS endpoints, exact redirect URI and MFA policy.
- Supply concrete, approved KMS and client-secret providers with rotation, access policies and monitoring.
- Inject the configured login factory in the deployed runtime; the default service entrypoint does not enable browser login.
- Validate same-origin SPA/API deployment and real-provider login, callback, MFA, session, CSRF and logout flows in a controlled tenant.
- Implement passkey enrollment/recovery, refresh-token policy if approved, ABAC, delegated permissions and scoped API-credential lifecycle.
- Complete independent security review and deployment acceptance.

OQ-02 remains In progress, not Verified built. No external or production database migration or deployment has been performed.
