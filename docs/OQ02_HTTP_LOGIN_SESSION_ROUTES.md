# OQ-02 — browser login, session cookies, CSRF and logout routes

**Status:** HTTP route and browser-CSRF integration foundation implemented in the repository's main branch. It requires explicitly injected provider/KMS adapters and trusted deployment configuration. OQ-02 remains incomplete.

## Routes

- `GET /v1/auth/oidc/start` invokes the injected transaction store, validates the generated authorization URL against exact configured provider origins, and redirects to the provider. It sets a short-lived `__Host-odei_oidc_state` cookie with `HttpOnly; Secure; SameSite=Lax; Path=/`.
- `GET /v1/auth/oidc/callback` requires exactly one canonical state query value and a matching browser-bound state cookie (constant-time comparison) before invoking the callback verifier. The provider's Origin header is not treated as a browser CORS origin; the state-cookie binding is the CSRF control for this top-level redirect.
- On successful callback, the server sets the opaque session cookie as HttpOnly, sets a session-bound `__Host-odei_admin_csrf` cookie readable by the same-origin SPA, clears the transient state cookie, and redirects only to the callback's validated local path. All responses are no-store.
- `POST /v1/auth/logout` requires an active browser session, an allowlisted Origin and the database-verified `X-ODEI-CSRF-Token` header. It revokes the current session and clears session/CSRF cookies.
- CORS preflight is narrowly scoped: read routes remain GET-only; logout alone permits POST and the CSRF header.

## Browser API client

`src/lib/api.ts` now reads the browser-bound CSRF cookie (with the existing trusted meta-token fallback), validates its canonical 256-bit base64url shape, and sends `X-ODEI-CSRF-Token` on mutations. This matches the server session-security adapter's header contract.

## Cookie deployment constraint

The session and CSRF cookies are host-only `__Host-` cookies with `SameSite=Lax`. The SPA and API must be deployed same-origin: the session-security adapter requires a same-origin Fetch Metadata signal, and the host-only CSRF cookie must be readable by the SPA. A split-origin or split-subdomain deployment is not supported by this route contract. Do not broaden cookie Domain scope or weaken SameSite to bypass this constraint. This deployment topology has not yet been verified.

## Runtime boundary

`createServerRuntime` accepts either an explicit `oidcLogin` integration object or a synchronous `oidcLoginFactory`, and only when PostgreSQL, session bootstrap, trusted browser origins and session security are configured. `createAdminOidcRuntimeLogin` composes the PostgreSQL transaction store, injected KMS, confidential OIDC client, injected client-secret provider and session bootstrap. No OIDC client secret, KMS key, issuer, authorization origin or production endpoint is read from guessed defaults. The service entrypoint remains unavailable for browser login until a deployment injects the approved factory and server-only providers.

## Remaining gates

1. Configure the approved ODEI ID issuer, discovery metadata, client ID, client secret provider, KMS and exact trusted origins/endpoints.
2. Wire those configured adapters in the deployed runtime; perform no secret or provider access from browser code.
3. Verify real-provider redirect, callback, MFA, session, CSRF and logout flows in an isolated test tenant.
4. Complete security review (login CSRF, cookie scope, same-site deployment, session revocation, origin policy, key rotation), deployment health and signed acceptance.

The routes do not enable live trading, payment execution, production environment changes or module acceptance. No external database migration or production deployment is performed by this change.
