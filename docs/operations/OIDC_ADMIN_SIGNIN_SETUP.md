# Administrator sign-in: public OIDC SPA settings

**Status:** configuration guide for an operator-supplied identity provider. This repository
ships **no** production provider registration, client ID or issuer. Administrator sign-in stays
disabled until the settings below are supplied; that disabled state is the intended fail-closed
default, not a defect. For local development there is a real, loopback-only provider — see
[§9](#9-local-development-provider).

Read this before editing `.env.local`. Every value here is compiled into the browser bundle.

## 1. What "configured" means

The SPA reads six public settings. Four are required; without all four the shell shows
*Identity provider not configured* and never calls the administrative API.

| Setting | Required | Meaning |
|---|---|---|
| `VITE_OIDC_AUTHORITY` | yes | Issuer URL the SPA discovers metadata from. Must be HTTPS (loopback HTTP is allowed for local development only). No query string, fragment or embedded credentials. |
| `VITE_OIDC_CLIENT_ID` | yes | Public client identifier of a **single-page application** registration. Never a client secret. |
| `VITE_OIDC_REDIRECT_URI` | yes | Where the provider returns the authorization code. Must be on the SPA origin. |
| `VITE_OIDC_POST_LOGOUT_REDIRECT_URI` | yes | Where the provider returns after sign-out. Must be on the same origin as the sign-in redirect. |
| `VITE_OIDC_ACR_VALUES` | no | MFA assurance request (`acr_values`). Set it to the same value as the server's `OIDC_REQUIRED_ACR`. |
| `VITE_OIDC_RESOURCE` | no | OAuth resource / audience for the admin API. Must equal the server's `OIDC_AUDIENCE`. |

Two properties are easy to miss:

- **These values are inlined at build time.** They are baked into the bundle by `vite build`.
  Editing `.env.local` changes nothing in a deployed build until it is rebuilt and redeployed.
- **They are public.** Anyone can read them in the bundle. That is normal for a public SPA
  client: the security comes from PKCE, the registered redirect URIs and server-side token
  verification, never from hiding these values.

Values are loaded with Vite's standard precedence: `.env`, `.env.local`, `.env.<mode>`,
`.env.<mode>.local`, then the process environment. `.env.local` is git-ignored.

## 2. Register the client with a provider

The SPA uses **Authorization Code + PKCE**, requests **`openid profile email`**, keeps tokens
in memory (never `localStorage`), requests no refresh token and does not enable silent
renewal. Reloading the page therefore requires a fresh sign-in. Register a **public / SPA**
client — not a confidential one — and do not create a client secret.

Register both redirect URIs **exactly** as `npm run verify:oidc` prints them, including
trailing slashes and the scheme.

### Microsoft Entra ID

- App registrations → New registration → platform **Single-page application**.
- Redirect URI: the value of `VITE_OIDC_REDIRECT_URI`.
- `VITE_OIDC_AUTHORITY` = `https://login.microsoftonline.com/<tenant-id>/v2.0`.
- Expose an API scope for the admin API and grant the SPA that scope; set
  `VITE_OIDC_RESOURCE` to the API's Application ID URI so the access token carries it in `aud`.
- MFA assurance is expressed as an authentication context (`acr_values=c1`, …), which must be
  created against the protected API; set `VITE_OIDC_ACR_VALUES` to that value and
  `OIDC_REQUIRED_ACR` to the same one.

### Auth0

- Applications → Create application → **Single Page Application**.
- Allowed Callback URLs and Allowed Logout URLs: the two redirect values.
- `VITE_OIDC_AUTHORITY` = `https://<tenant>.<region>.auth0.com/`.
- `VITE_OIDC_RESOURCE` = the API identifier (the token's `aud`).
- Auth0 does not evaluate `acr_values`; enforce MFA with a post-login Action or the tenant's
  MFA policy instead, and leave `OIDC_REQUIRED_ACR` unset unless the tenant emits the claim.

### Keycloak

- Clients → Create → Client authentication **off**, Standard flow **on** (public client, PKCE
  mandatory at the realm or client level).
- Valid redirect URIs / Valid post-logout redirect URIs: the two redirect values, without
  wildcards.
- `VITE_OIDC_AUTHORITY` = `https://<host>/realms/<realm>`.
- Add an audience mapper so the access token contains the API audience in `aud`.
- ACR/AMR claims are realm-specific; set `OIDC_REQUIRED_ACR` only if the realm actually emits
  the claim in the **access token**.

## 3. Match the API server

The SPA proves who signed in; it does not authorize anything. The API re-verifies every
request and must be configured to agree with the SPA:

| Server variable | Must equal |
|---|---|
| `OIDC_ISSUER` | `VITE_OIDC_AUTHORITY` |
| `OIDC_AUDIENCE` | `VITE_OIDC_RESOURCE` |
| `OIDC_JWKS_URL` | the provider's JWKS endpoint for that issuer |
| `OIDC_REQUIRED_ACR` or `OIDC_REQUIRED_AMR` | `VITE_OIDC_ACR_VALUES` (or the AMR equivalent) |

Server variables are read from the process environment, **not** from `.env.local`. The API
only accepts a Bearer JWT signed with RS256 whose issuer, audience and MFA assurance claims
are all valid. The audience and MFA claims must be in the **access token**, not only in the
ID token. Without a complete server-side configuration, readiness stays closed and the admin
routes answer `503` regardless of how well the SPA is configured.

## 4. Verify before deploying

```bash
npm run verify:oidc                       # production mode
npm run verify:oidc -- --mode development # what `npm run dev` will use
```

The check imports the SPA's own validator, so a pass here means the browser will accept the
same values. It exits `0` only when the configuration is complete and internally consistent,
and it prints the exact redirect URIs to register plus the server variables that must match.
On failure it names every missing setting.

A failed check is cheaper than a redirect loop in front of real administrators.

## 5. The redirect path must be served by the SPA

The provider sends the browser to `VITE_OIDC_REDIRECT_URI`. That path must return
`index.html`, or the sign-in fails with a 404 after a successful authentication:

- `npm run dev` and `npm run preview` already fall back to the SPA entry point.
- A static host needs an explicit rewrite (for example `/* → /index.html` with a 200 status,
  not a 302).

The callback is consumed in place: the code is exchanged, then `history.replaceState` rewrites
the URL back to the redirect path so the authorization response does not stay in the address
bar or history.

## 6. Troubleshooting

| Reported message | Cause | Fix |
|---|---|---|
| `… must all be configured. Missing: …` | One required setting is empty | Set every key named in the message |
| `… must be an absolute URL` | Relative value such as `/auth/callback` | Use the full absolute URL |
| `… must be a trusted HTTPS URL on the application origin` | Remote `http://` authority, credentials or query string in a URL, or a redirect on a different origin | Use `https://` for remote URLs; keep redirects on the SPA origin |
| `OIDC sign-in and sign-out redirects must share the application origin` | The two redirects point at different hosts or ports | Put both on the deployed origin |
| `OIDC client ID is invalid` | Over 256 characters or control characters | Paste the plain client ID |
| `OIDC resource is invalid` | Whitespace in the resource value | Use the exact audience identifier |
| Sign-in redirects, then the app shows *signed-out* | Provider returned an error, or the redirect URI was not registered exactly | Compare with the URI printed by `npm run verify:oidc`; check the provider's login log |
| Sign-in succeeds but the API answers `401` | `OIDC_AUDIENCE` does not match the token's `aud`, or the token is not RS256 | Align `VITE_OIDC_RESOURCE` and `OIDC_AUDIENCE` |
| Sign-in succeeds but the API answers `503` | Server-side OIDC or `DATABASE_URL` is incomplete | Configure the server variables in §3 |
| Sign-in succeeds but the module counts stay local | The API rejected the session | Check the audit log; the UI never upgrades to verified data on its own |

## 7. What sign-in does not do

- It does not grant a role. Authorization is deny-by-default in PostgreSQL; an authenticated
  caller without a role assignment is refused.
- It does not survive a page reload. Tokens are in memory only.
- It does not protect the local registry baseline. The unconfigured and signed-out views are
  explicitly labelled as unverified.
- It does not replace the audit trail. Every privileged route is audited before it responds.

## 8. Hard rules

- Never put a client secret, private key, token or database URL in a `VITE_*` variable.
- Never commit a real provider configuration to `.env.example`; it is a template.
- Never disable a server-side MFA or audience requirement to make a sign-in work.
- Never copy a client ID from another environment. Register this deployment.
- While no real provider is configured, sign-in must stay unavailable. A working-looking
  sign-in against placeholder values is worse than a clearly disabled one. A loopback provider
  that really signs tokens (§9) is not a placeholder; invented production values are.

## 9. Local development provider

The repository ships a real OpenID Provider for local development, so the sign-in path can be
exercised end to end without an ODEI ID registration:

```bash
npm run dev:oidc     # terminal 1 — http://127.0.0.1:9400
npm run dev          # terminal 2 — http://localhost:5173
npm run verify:oidc -- --mode development
```

`.env.development.local` holds the matching SPA settings — not `.env.local`, which every mode
loads and which would make `npm test` see a configured provider. It is git-ignored on purpose:
those values describe one machine's loopback issuer and must never travel to another
environment.

What the provider is:

- A genuine RS256 issuer — discovery document, JWKS, Authorization Code + PKCE (S256), one-time
  codes, `acr`/`amr`/`auth_time` claims. Tokens it issues verify against
  `server/adapters/oidc-authentication.mjs` with no bypass.
- Loopback only: it binds `127.0.0.1`, rejects any other `Host`, and refuses redirect URIs that
  are not loopback, so it cannot act as an open redirector.
- Development only: it exits when `NODE_ENV=production`, and its RSA key is generated fresh at
  every start — nothing is written to disk, and tokens stop verifying when it stops.

Defaults you can override with environment variables: `OIDC_DEV_ISSUER_PORT` (9400),
`OIDC_DEV_CLIENT_ID` (`odei-admin-dev`), `OIDC_DEV_AUDIENCE` (`urn:odei:admin-api`),
`OIDC_DEV_SUBJECT` (`odei-dev-admin`), `OIDC_DEV_EMAIL` (`dev-admin@odei.local`).

Point the API server at the same issuer in the shell that runs it:

```bash
OIDC_ISSUER=http://127.0.0.1:9400 \
OIDC_AUDIENCE=urn:odei:admin-api \
OIDC_JWKS_URL=http://127.0.0.1:9400/jwks \
OIDC_REQUIRED_ACR=urn:odei:mfa \
OIDC_ALLOW_INSECURE_LOOPBACK=1 \
npm run start:server
```

`OIDC_ALLOW_INSECURE_LOOPBACK=1` is the only way an `http:` issuer is accepted, it only ever
permits loopback hostnames, and it is ignored when `NODE_ENV=production`. Without it the server
rejects the issuer with *must use the same trusted HTTPS origin* — which is the correct
answer for every other issuer.

The signing-in subject (`odei-dev-admin`) still needs a row in `control_plane.admin_users` with
that `external_subject`, plus a role assignment, before any privileged route will authorize it.
Signing in proves identity; it never grants access.

This provider carries no production authority and is not an ODEI ID registration. Replace it
with a real tenant registration (§2) before deploying anywhere.
