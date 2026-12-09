# ODEI Quant

Vite + React + TypeScript frontend foundation for the ODEI Quant platform. The application includes Master Admin Dashboard (MAD) and Master Admin Console (MAC) interface foundations, plus the OQ-01–OQ-24 module registry. This repository is not yet a complete or production-operational platform.

## Requirements

- Node.js 20.19+ or 22.12+ (also declared in the `engines` field)
- npm, using the committed `package-lock.json`

## Local development

```bash
npm ci
```

Use `npm ci`, not `npm install`. `npm install` can rewrite `package-lock.json`, and CI
installs with `npm ci`, so a rewritten lockfile is how a local build and a CI build start
diverging.

OIDC sign-in is optional: copy `.env.example` to `.env.local` to configure a provider. Without
it the app keeps its safe unconfigured identity baseline and never offers a sign-in.

`.env.development` is committed and sets `VITE_API_BASE_URL=same-origin`, so `npm run dev`
reads module evidence through the Vite proxy instead of failing closed with `503`. Vitest runs
in `test` mode and does not load that file, so the client contract tests still prove that an
unconfigured client never calls the network.

```powershell
Copy-Item .env.example .env.local   # PowerShell
```

```bash
cp .env.example .env.local          # bash/sh
```

Then start the dev server:

```bash
npm run dev
```

Module evidence comes from the API. Run `npm run start:server` in a second shell first;
otherwise the registry says `Implementation evidence unavailable` rather than showing
numbers it cannot source.

## Quality gates

Every command below terminates on its own and exits non-zero on failure. This is the
list to run before opening a pull request, and the list CI runs.

```bash
npm run typecheck       # tsc -b over src/ and the Vite config
npm run lint            # biome lint .
npm run format:check    # biome format . (report only, writes nothing)
npm run verify:blueprint # guards preserved blueprint numbering and the 39 page boundaries
npm test                # vitest run: 532 tests across 72 files (latest recorded PR #106 head baseline)
npm run build           # tsc -b && vite build
npm audit --audit-level=moderate  # dependency advisory gate
```

All seven exit `0` on success, so they can be chained in a pre-push hook or a CI step.
`biome lint` now reports zero errors and zero warnings; the six `noDescendingSpecificity`
warnings that used to appear against the minified `src/styles.css` were removed by
expressing the affected selectors at their true specificity rather than suppressing the
rule. The only remaining advisory is `vite build` printing bundle-timing detail.

`npm run format` rewrites files in place, and `npm run check` runs lint and format
together — useful as a pre-commit inner loop, but neither belongs in CI because the first
mutates the tree.

### Why Biome, not ESLint

Biome is the single lint *and* format authority. Do not add ESLint, Prettier or
`typescript-eslint`: this repository pins `typescript` to `~7.0.2`, and
`typescript-eslint` 8.x declares a peer range of `>=4.8.4 <6.1.0`, so installing it fails
`npm install` with `ERESOLVE` and no compatible release exists. That is why the lint gate
is Biome rather than the more common ESLint stack.

## Running the servers

These two commands start long-lived processes and do **not** exit on their own. Never
place them in a gate list or a pre-commit hook; stop them with `Ctrl+C`.

```bash
npm run preview         # serves the built dist/ bundle
npm run start:server    # Node administrative API, binds 127.0.0.1:8080
```

Smoke test the server in a second shell. `/v1/health` returning `200 {"status":"ok"}` is the
liveness signal. `/v1/ready` is expected to return `503 {"status":"not_ready"}` until a
database and identity adapter are configured — that is the fail-closed default, not a fault.

`curl.exe` ships with Windows 10+ and gives identical output on PowerShell 5.1, PowerShell
7 and bash, so it is the portable choice here. Do not use `Invoke-WebRequest`
`-SkipHttpErrorCheck` for this: that parameter only exists in PowerShell 7+, and on
Windows PowerShell 5.1 a `503` raises a terminating error before you can read the status.

```bash
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8080/v1/health   # 200
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8080/v1/ready    # 503
curl.exe -s http://127.0.0.1:8080/v1/health                              # {"status":"ok"}
```

The public module evidence surface is read-only and needs no identity:

```bash
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8080/v1/module-reports     # 200
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8080/v1/module-reports/OQ-16 # 200
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8080/v1/module-reports/OQ-99 # 404
```

Every module in the catalog exposes a stateless calculation surface that runs its real engine:

```bash
curl.exe -s -o NUL -w "%{http_code}\n" "http://127.0.0.1:8080/v1/workbench/OQ-08?x=1,2,3,4,5&y=2,4,6,8,10"        # 200
curl.exe -s -o NUL -w "%{http_code}\n" "http://127.0.0.1:8080/v1/workbench/OQ-24?instrument=AAPL"                   # 200
curl.exe -s -o NUL -w "%{http_code}\n" http://127.0.0.1:8080/v1/workbench/OQ-25                                   # 404
```

Any method other than `GET` on those paths answers `405` with `Allow: GET`, because there is
no mutation to authorise; a `404` means the module id is outside OQ-01–OQ-24. A workbench
request is rejected whole with `400` when a parameter is missing, malformed or outside the
request budget — nothing is persisted and no tenant record is read, so `GET` is the only verb
that can do anything. The surfaces that need a provider model its contract instead of inventing
one: OQ-16 resolves an execution mode and refuses `live` without a `live:execute` approval, and
OQ-05 normalizes and ages a bar without claiming a feed.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the full gate list, migration rules and
review expectations.

### Mobile and LAN development

`npm run dev` binds `0.0.0.0` and prints both URLs plus a QR code for the network one, so a
phone on the same Wi-Fi can open the app by scanning it. `localhost` is the computer itself
and never resolves to the phone, which is the single most common reason a handset shows a
connection error.

Set `VITE_API_BASE_URL=same-origin` to let the app call the API on the origin it was loaded
from. Vite forwards `/v1` to `VITE_API_PROXY_TARGET` (default `http://127.0.0.1:8080`), so the
browser never contacts a second host:

```bash
npm run start:server                    # API on 127.0.0.1:8080
VITE_API_BASE_URL=same-origin npm run dev
```

That proxy is a server-side hop on this machine, so the phone reaches the API through
`http://<lan-ip>:5173/v1/...` without a tunnel, a public URL or a CORS exception.
`same-origin` is also the right value behind an HTTPS tunnel, because it never hard-codes a
host name.

The proxy does not lift the API's own origin policy. `ADMIN_ALLOWED_ORIGINS` accepts exact
HTTPS origins or loopback HTTP only, so reads work over the plain-HTTP LAN URL while
mutations and the OIDC round-trip still require an HTTPS origin on that allowlist. For full
parity, front the dev server with a tunnel and allowlist the tunnel origin:

```bash
cloudflared tunnel --url http://localhost:5173   # prints an https://<name>.trycloudflare.com URL
ADMIN_ALLOWED_ORIGINS=https://<name>.trycloudflare.com npm run start:server
```

A quick tunnel is a public URL that anyone holding it can reach, so use it deliberately and
shut it down when finished. `VITE_OIDC_REDIRECT_URI` must also be registered against that
exact origin, otherwise the provider returns the browser to the wrong host.

Opening the LAN URL while the loopback issuer is configured is expected to show the banner
`OIDC redirect URI must be a trusted HTTPS URL on the application origin`. The redirect URI
is bound to `http://localhost:5173`, and the shell compares it against `window.location.origin`
strictly, so the phone correctly refuses to start a sign-in it cannot complete. Browsing,
navigation and read-only API calls are unaffected. To sign in from a handset, use the tunnel
recipe above with the tunnel origin set as the redirect URI.

## Authoritative requirements and current status

The complete Version 1.0 blueprint and mandatory Version 2.0 supplement remain in force. The source is preserved in [searchable text form](docs/BLUEPRINT_SOURCE_TEXT.md). The [master requirements and acceptance traceability register](docs/REQUIREMENTS_TRACEABILITY_MASTER.md) maps the original product scope, all 24 modules, V2 control-plane requirements and release gates to evidence requirements.

Read the [documentation index](docs/README.md) and [current implementation status](docs/IMPLEMENTATION_STATUS.md) before treating any capability as implemented. Architecture decisions, including the one remaining deliberate blueprint deviation (the Vite + React client), are indexed in [docs/architecture/README.md](docs/architecture/README.md). MongoDB is the native datastore ([record](docs/architecture/MONGODB_NATIVE_DATASTORE.md)); the PostgreSQL control plane shipped today is transitional.

Contribution rules are in [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately per [SECURITY.md](SECURITY.md) — never in a public issue.

## Current implementation baseline

- MAD: 24 static module records and local summary calculations; 12 In progress, 12 Not started, 0 Verified built (see docs/IMPLEMENTATION_STATUS.md for the dated evidence snapshot).
- Modules: every OQ-01–OQ-24 has a dependency-free deterministic engine in `server/modules/` with its own test file, a self-check recomputed on request, a public read-only report at `/v1/module-reports` and a screen reachable from the registry. All twenty-four also carry a live workbench on their screen, which runs the real engine through `GET /v1/workbench/{moduleId}` against a hand-supplied input contract; a parity test sends each form's defaults through the engine so no screen ships a form that cannot answer. The modules that depend on an outside provider model its contract rather than pretend to hold one — OQ-16 resolves an execution mode and refuses `live` without a `live:execute` approval, OQ-05 normalizes a supplied bar, OQ-12 prices a supplied book against every explicit cost. External brokers, KYC/KYB vendors, payment rails and AI models remain adapter seams; no module is marked Verified built, because no acceptance evidence exists; every mutation still requires an approval record and answers `409`/`503` without one.
- Roles: the console previews five user categories (Tenant Owner, Tenant Admin, Workspace Admin, Workspace Member, Workspace Viewer) with exactly the grants the access engine holds for them. The topbar switcher changes the dashboard, the KPI set and the sidebar menu; the menu is a convenience, not a control, because the API denies anything a role does not hold.
- Layout: sticky header and desktop sidebar, bottom navigation on phones, a scrollable registry table and no horizontal page overflow at 390 px. Every destination is tabbed and multi-card (`src/components/Tabs.tsx`), the interface fonts (DM Sans, Manrope) load from Google Fonts, and the dashboard is a role workspace with KPI cards, the role's focus list and its filtered menu.
- MAC: audited read-only configuration metadata inventory API exists; responses expose opaque secret references only. Secret management, target mapping, approvals and Vercel sync remain unimplemented; privileged writes are locked.
- Vercel sync: no worker or live integration is implemented.
- Demo Data: the console opens with demo data ON, showing a labelled synthetic inventory bundled in the client when the audited read-only metadata API cannot answer. Demo data is a MAC surface: the MAC demo page, grouped under the `MASTER ADMIN CONSOLE` menu label, is the only place the inventory is read and the only place management controls are offered, and they remain unimplemented and locked. Nothing in the preview is written to a tenant.
- Approvals: audited read-only change-request queue API exists with a bounded, sanitized summary. Request creation, approval/rejection, cancellation and execution are not yet exposed through HTTP.
- The frontend now includes a generic OIDC Authorization Code + PKCE client, MFA ACR request support, explicit sign-in/sign-out controls and memory-only access-token storage. No OIDC provider is configured in this repository environment.
- The administrative API client uses an in-memory bearer-token provider; a fail-closed Node HTTP foundation, RS256/MFA verifier and conditionally wired PostgreSQL registry/RBAC/audit adapters exist, but no database or identity provider is configured and the service is not an operational admin API.
- The browser client does not implement an ODEI ID identity provider, backend-for-frontend session cookies, passkeys, refresh-token persistence or account recovery. No OIDC client secret is accepted or embedded.
- No production deployment, production environment mutation, live trading or customer-fund operation is enabled by this frontend baseline.


The initial HTTP service boundary and its test status are documented in [HTTP Service Foundation](docs/architecture/HTTP_SERVICE_FOUNDATION.md). The standalone server exposes liveness only by default; readiness and administrative reads remain closed until OIDC issuer/JWKS/MFA configuration, a real identity-provider login flow and a configured authoritative database are supplied.

## Optional OIDC SPA configuration

To connect a trusted external OIDC provider, set the public browser settings in `.env.local` (copy from `.env.example`):
- `VITE_OIDC_AUTHORITY`: HTTPS issuer/authority URL.
- `VITE_OIDC_CLIENT_ID`: public SPA client ID; never a client secret.
- `VITE_OIDC_REDIRECT_URI` and `VITE_OIDC_POST_LOGOUT_REDIRECT_URI`: exact same-origin callback URLs registered with the provider.
- `VITE_OIDC_ACR_VALUES`: optional MFA assurance request; align it with the server's `OIDC_REQUIRED_ACR` when that policy is used.
- `VITE_OIDC_RESOURCE`: OAuth resource identifier for the admin API; it must match the server's `OIDC_AUDIENCE` and the provider must issue an access token containing the configured audience.

Run `npm run verify:oidc` after editing those values. It replays the SPA's own validation against the settings Vite will inline, prints the exact redirect URIs to register and names every missing setting, so a bad configuration fails on the command line instead of in front of a real administrator. Provider registration recipes, the matching server variables and the troubleshooting table are in [Administrator sign-in: public OIDC SPA settings](docs/operations/OIDC_ADMIN_SIGNIN_SETUP.md).

The SPA uses Authorization Code + PKCE, stores transaction state in tab-scoped session storage, keeps user/access-token data in memory, requests no refresh-token scope and does not enable silent renewal. Reloading the page therefore requires a fresh sign-in. Server verification still independently validates RS256 signature, issuer, audience, time claims and configured MFA claims. The API must also be configured with server-only `DATABASE_URL`, `OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL` and `OIDC_REQUIRED_ACR` or `OIDC_REQUIRED_AMR`. The provider must issue a Bearer JWT signed with RS256 and put the required API audience plus MFA assurance claim in that access token (not only the ID token); the API resource must match `OIDC_AUDIENCE`. The SPA also sets a no-referrer policy to avoid leaking authorization callback query parameters. No such production settings are supplied here.

## Architecture and security boundaries

The Vite app is a browser client only. It must communicate with a separately deployed, authenticated server-side API. Preserve the Vite + React + TypeScript architecture; do not replace it with Next.js.

**Never put secrets in Vite variables.** Every `VITE_*` value is exposed in the browser bundle. Database credentials, signing keys, provider credentials and Vercel tokens must be held by a server-side secret manager. MAC manages metadata and opaque secret references, not plaintext secret values.

Vercel synchronization must run server-side and enforce project/environment allowlists, approvals, scoped credentials, idempotency, retries, drift detection, deployment verification, audit events and rollback procedures. It must be proven in non-production before Production is considered.

Demo data must be synthetic and isolated from production customer data, financial records, funds, broker credentials and live execution. All demo-data management is handled in MAC and nowhere else. The console's bundled preview is ON by default so screens are not empty; the governed demo-data service itself must still default OFF, and every lifecycle action requires scoped authorization and immutable audit records.

Trading intelligence and Quant Ledger remain separate from ODELPay HUB payment processing and customer-funds systems. Risk and compliance controls remain independent of AI. Live execution is a later, separately gated capability subject to legal, security and operational acceptance.
