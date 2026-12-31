# OQ-02 — durable OIDC authorization transactions

**Status:** PostgreSQL transaction-store implementation and database-backed replay tests added in the repository's main branch. No provider credentials, KMS key, production route or ODEI ID issuer is configured. OQ-02 remains incomplete.

## Persisted transaction model

Migration `010_admin_oidc_login_transactions.sql` adds an append-only control-plane transaction table. It stores:
- a unique SHA-256 hash of the 256-bit random state;
- the pinned HTTPS issuer and exact redirect URI;
- KMS-authenticated ciphertext containing the random nonce and PKCE verifier;
- a non-secret KMS key reference, expiry and one-time consumption timestamp.

The database never stores raw state, nonce, PKCE verifier, authorization code or provider token. Update guards make transaction identity, issuer, redirect URI, ciphertext, key reference and expiry immutable. Consumption is a one-way transition. Delete and truncate are blocked by the repository's append-only history guard.

## Store behavior

`server/adapters/postgres-admin-oidc-transactions.mjs` provides:
- `beginLogin()`: generates independent cryptographically random state, nonce and PKCE verifier; computes the S256 challenge; encrypts nonce/verifier with an injected authenticated-encryption KMS adapter; persists the hashed state and ciphertext with expiry; writes an audit event; and returns the configured authorization URL.
- `consumeState({ stateHash, now })`: locks the transaction row, rejects missing/expired/already-consumed state, atomically marks it consumed and writes an audit event, commits, then decrypts the nonce/verifier using the same authenticated context. A KMS decrypt failure burns the transaction rather than making state replayable.

The KMS contract must authenticate the supplied context as AEAD additional authenticated data. The implementation does not create or persist encryption keys and deliberately cannot run without an injected KMS adapter.

## Verification added

- Vitest adapter tests cover S256 challenge generation, hash-only state storage, KMS ciphertext, authenticated-context decryption, one-time consumption, expiry and sanitized failures.
- The PostgreSQL integration test exercises concurrent consumption and verifies exactly one caller receives the transaction, followed by replay rejection and audit persistence.
- The database CI script now runs the new PostgreSQL integration test alongside the existing registry integration suite.

## Remaining acceptance gates

1. Configure an approved KMS/secrets service and implement its concrete authenticated-encryption adapter, key rotation and availability policy.
2. Configure and pin approved ODEI ID discovery metadata, issuer, client ID, authorization/token/JWKS endpoints, exact redirect URI and MFA policy.
3. Inject the composed login factory into the deployed runtime using the approved KMS and client-secret providers. The default service entrypoint deliberately leaves browser login disabled.
4. Validate the same-origin SPA/API deployment and run controlled-provider login, callback, MFA, session, CSRF and logout tests.
5. Complete independent security review, deployment and operational acceptance.

No live identity-provider endpoint or secret is inferred. The transaction store, callback and HTTP routes are available in repository code but are not enabled in a deployed runtime. No database migration has been applied to an external or production database.