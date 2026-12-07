# OQ-02 — OIDC authorization-code callback boundary

**Status:** Provider-neutral callback orchestration and security tests implemented on a draft feature branch. This is not a complete login integration or OQ-02 acceptance.

## Implemented boundary

`server/adapters/admin-oidc-callback.mjs` composes three injected, security-critical adapters:

1. A durable transaction store whose `consumeState` operation atomically consumes a persisted one-time state record and returns the PKCE verifier, nonce, trusted issuer, fixed redirect URI and expiry.
2. A trusted OIDC client whose `exchangeAndVerify` operation exchanges the authorization code and cryptographically validates the ID token (signature, issuer, audience/authorized party, expiry/issued-at, nonce, authentication time and configured MFA policy).
3. The existing session bootstrap, which creates an opaque host-only Secure/HttpOnly/SameSite cookie and returns the session-bound CSRF token.

The callback boundary hashes state before lookup, rejects duplicate/malformed state and code parameters, rejects untrusted request origins, pins issuers and the redirect URI to server configuration, enforces transaction expiry and PKCE verifier shape, checks the verified issuer and nonce again before session creation, and returns no-store responses with sanitized errors. It never accepts an ID/access token from the browser or returns provider tokens.

## Tests

The accompanying Vitest suite covers successful code/PKCE/nonce binding, state hashing and one-time consume invocation, wrong method/path/origin, duplicate parameters, provider error responses, missing transactions, issuer/nonce mismatch, sanitized adapter failures and unsafe configuration.

## Explicit remaining gates

- PostgreSQL-backed transaction storage is now implemented on a separate feature branch with migration 009, KMS-authenticated nonce/PKCE ciphertext, hash-only state persistence, expiry, atomic one-time consumption and append-only audit. See [OQ02_PERSISTENT_OIDC_TRANSACTIONS.md](OQ02_PERSISTENT_OIDC_TRANSACTIONS.md). It still requires a configured concrete KMS adapter and is not wired into runtime.
- Implement the configured OIDC authorization initiation and token-exchange/ID-token verifier. The existing bearer JWT authenticator is not an authorization-code client and must not be repurposed as one.
- Wire the callback into the HTTP server with strict request parsing, no-store response handling and session cookie delivery; wire a browser-safe CSRF bootstrap/delivery path.
- Configure a real ODEI ID issuer, client ID, redirect URI, MFA policy, secret handling and trusted origins. No provider identity, credentials or endpoints are assumed by this branch.
- Add end-to-end tests against a controlled OIDC provider, database concurrency/replay tests, security review and deployed runtime evidence.

The adapter is deliberately not exposed as a production route until the durable transaction store and cryptographic OIDC client are present. OQ-02 remains incomplete and all module acceptance remains evidence-gated.
