# OQ-02 — confidential OIDC code exchange and ID-token verification

**Status:** Provider-neutral authorization-code exchange and verification adapter implemented in the repository's main branch. The runtime composition hook exists, but no approved ODEI ID provider, client credentials, KMS or secret provider is configured; OQ-02 remains incomplete.

## Implemented

`server/adapters/oidc-authorization-code-client.mjs` composes the callback contract with a confidential OIDC client:
- Exchanges the authorization code using the exact configured callback URI and the transaction's PKCE verifier.
- Retrieves the client secret only through an injected server-side secret provider and applies OAuth client-secret Basic authentication. No secret is embedded in browser code or written to logs.
- Uses fixed HTTPS token/JWKS endpoints constrained to an explicit origin allowlist; outbound requests reject redirects, have bounded timeouts, and parse bounded JSON responses.
- Retrieves and briefly caches a bounded JWKS, then verifies ID-token signatures using RS256 only.
- Validates issuer, audience, authorized party, expiry, issued-at, nonce, recent `auth_time`, and the configured ACR/AMR MFA policy.
- Maps the verified subject to exactly one active administrator record in PostgreSQL.
- Returns only the verified identity metadata required by session bootstrap. Access and refresh tokens are neither returned nor persisted.

The transaction initiator now requests `max_age=300` (configurable within policy bounds) so the provider is asked to include a recent `auth_time` claim.

## Tests

Vitest coverage includes successful code/PKCE exchange, confidential-client auth, nonce and issuer binding, MFA ACR/AMR enforcement, stale authentication, exact redirect URI, active administrator mapping, endpoint allowlisting and sanitized failures.

## Remaining gates

1. Implement and configure the concrete secret-provider and KMS adapters, including key/credential rotation and deployment access policies.
2. Obtain approved ODEI ID discovery metadata and pin issuer, client ID, token endpoint, JWKS endpoint, redirect URI and MFA claims to the actual provider contract.
3. Wire transaction initiation, callback verification and session bootstrap into dedicated HTTP routes with strict origin, cookie, CSRF, logout and error handling.
4. Add controlled-provider end-to-end tests, database-backed session lifecycle/replay tests, independent security review and deployment evidence.

No ODEI ID URL, credential, client secret, KMS key, redirect origin or MFA claim value has been invented or configured. The bearer authenticator remains separate from this authorization-code client.
