# Administrator sign-in: server-managed OIDC sessions

**Status:** the SPA now uses the server-owned authorization-code flow and opaque administrator
session. It does not perform OIDC discovery, hold access tokens, or require public
`VITE_OIDC_*` settings. Sign-in remains disabled until the deployment supplies the complete
server-side OIDC login adapter and its approved KMS and client-secret providers.

## 1. Browser flow

1. The SPA calls `GET /v1/auth/session`. The response reports whether an HttpOnly session is
   already authenticated and whether server-managed login is available.
2. When signed out and configured, the Sign in action navigates to
   `GET /v1/auth/oidc/start`.
3. The server creates a durable, one-time OIDC transaction and redirects to the provider.
4. The provider returns to the exact server callback
   `/v1/auth/oidc/callback`. The server validates state, issuer, audience, nonce, PKCE,
   authentication time and required MFA claims, then bootstraps the administrator session.
5. The browser receives an HttpOnly `__Host-odei_admin_session` cookie and a readable
   CSRF cookie. Subsequent administrative requests and workspace discovery use that session.
6. Sign out posts to `/v1/auth/logout`, validates CSRF, revokes the server session and clears
   the cookies.

The SPA does not store an OIDC access token or client secret. Workspace discovery
(`GET /v1/auth/workspaces`) and workspace selection
(`POST /v1/auth/workspace-selection`) are tied to the same authenticated server session.

## 2. Server-only requirements

The API's bearer-token verifier uses these server-side settings:

| Setting | Purpose |
|---|---|
| `OIDC_ISSUER` | Exact issuer identifier |
| `OIDC_AUDIENCE` | Audience expected in the access token |
| `OIDC_JWKS_URL` | Trusted JWKS endpoint |
| `OIDC_REQUIRED_ACR` | Required MFA assurance context, when used |
| `OIDC_REQUIRED_AMR` | Required authentication methods, when used |
| `OIDC_ALLOW_INSECURE_LOOPBACK` | Development-only opt-in for a loopback HTTP issuer; ignored in production |

The browser login adapter additionally needs a provider registration with an exact HTTPS
redirect URI ending in `/v1/auth/oidc/callback`, the authorization and token endpoints,
client ID, trusted issuer and endpoint origins, and the post-login redirect (normally
`/admin`). These values are server configuration; they are not `VITE_*` variables.

Do not assume that setting the token-verification variables alone enables browser sign-in.
The server must inject an `oidcLoginFactory` (or a prebuilt `oidcLogin`) into
`createAdminServer`. The supported provider-neutral factory is
`createAdminOidcRuntimeLogin` in `server/adapters/admin-oidc-runtime.mjs`.

## 3. Required deployment capabilities

The runtime OIDC factory deliberately requires injected capabilities rather than guessing
credentials or generating production secrets:

- PostgreSQL, including migration `010_admin_oidc_login_transactions.sql`.
- The existing administrative session bootstrap and trusted browser origins.
- A KMS provider implementing `encrypt` and `decrypt` for durable, one-time login state.
- A client-secret provider implementing `getSecret`; the confidential client secret is never
  read from a browser variable or returned to the browser.
- Exact issuer, client ID, authorization endpoint, token endpoint, JWKS URI, callback URI,
  allowed endpoint origins and authorization origins.
- Required ACR/AMR policy and a maximum authentication age consistent with the security policy.

If any dependency is missing, the session endpoint reports `loginAvailable: false` and the
Sign in action stays disabled. Do not bypass KMS, MFA, issuer checks, origin checks or session
storage to make the button appear active.

## 4. Cookie and request protections

- The administrator session cookie is HttpOnly, Secure, host-only and SameSite=Lax.
- The CSRF cookie is readable by the SPA but contains no session credential; state-changing
  requests must echo it in the configured CSRF header.
- OIDC state is durable, one-time, short-lived and bound to the browser transaction.
- Redirect URIs and provider endpoint origins are exact allowlist entries; wildcards and
  untrusted redirect targets are rejected.
- Workspace membership and role permissions are checked server-side on every protected
  request. A successful sign-in does not grant a role or tenant membership.
- The local role preview is never an authorization source.

## 5. Verification before production

Run the repository checks and add a deployment-level test using the actual identity provider:

1. Verify the OIDC login adapter is injected and `GET /v1/auth/session` returns
   `loginAvailable: true`.
2. Complete a real authorization-code login and verify the callback sets both cookies with
   the required attributes.
3. Reload the SPA and verify the session is restored without a browser-held access token.
4. Verify an unauthenticated browser cannot list workspaces or load administrative data.
5. Verify an authenticated user sees only active workspace memberships and selection persists.
6. Verify revoked membership, expired session, CSRF failure, wrong issuer/audience, stale
   authentication and missing MFA all fail closed.
7. Sign out and verify the session is revoked and cookies are cleared.

The repository unit and integration tests validate the route and client contracts. They do not
replace a real provider/browser acceptance test.

## 6. Local development

`scripts/dev-oidc-issuer.mjs` provides a loopback-only RS256 issuer for bearer-token
verification tests. It is not, by itself, a complete browser login deployment: the server
authorization-code adapter still requires durable transaction storage, a KMS implementation
and a client-secret provider.

Until a dedicated local adapter supplies those dependencies, the browser Sign in action must
remain disabled. Do not restore the former public SPA OIDC flow or place credentials in
`.env.local`/ `VITE_*` variables as a workaround.

## 7. Security rules

- Never put client secrets, private keys, bearer tokens, database URLs or KMS credentials in
  `VITE_*` variables.
- Never commit real provider configuration or credentials to `.env.example`.
- Never disable server-side MFA, audience, issuer, nonce, PKCE or origin checks.
- Never treat a successful authentication as a role grant or workspace membership.
- Keep sign-in disabled until the complete server-managed adapter is configured and verified.


## Live deployment gate update (14 December 2026)

The runtime's production readiness endpoint now explicitly requires the browser-session security adapter and the complete OIDC authorization-code login adapter in addition to PostgreSQL and bearer authentication. See merged PR #225 and \`docs/operations/LIVE_AUTHENTICATED_DEPLOYMENT_GATES.md\`.

The default \`server/index.mjs\` still calls \`createServerRuntime()\` without injecting \`oidcLoginFactory\`. The repository does not contain a production KMS implementation or confidential-client secret provider. Those capabilities must be supplied by the approved deployment environment; do not use local/demo crypto or put secrets in Vite variables to bypass this gate. A real provider/browser acceptance test remains required.
