# ODEI Quant

Vite + React + TypeScript frontend foundation for the ODEI Quant platform. The application includes Master Admin Dashboard (MAD) and Master Admin Console (MAC) interface foundations, plus the OQ-01–OQ-24 module registry. This repository is not yet a complete or production-operational platform.

## Official community and social channels

Follow ODEI Quant's development through the official channels below. The project is actively
under development; social updates distinguish implemented foundations from partially
implemented work and capabilities that have not yet been verified.

- **Telegram announcements:** https://t.me/+Udwu1KmAKqA0YmM0
- **Telegram community chat:** https://t.me/+3uPmaDiI_iEzNjk0
- **YouTube:** https://www.youtube.com/@ODEIQuant
- **GitHub repository:** https://github.com/helloinnovators5/ODEIQuant-

Use the announcement channel for official progress reports and release notices. Use the
community chat for questions and discussion. YouTube is the home for product walkthroughs,
engineering explainers and recorded development updates.

ODEI Quant does not publish guaranteed-return claims or treat research prototypes, local
simulations, paper workflows or unverified integrations as live trading performance.
For current evidence, consult [the implementation status register](docs/IMPLEMENTATION_STATUS.md)
and [the deployment gates](docs/operations/LIVE_AUTHENTICATED_DEPLOYMENT_GATES.md).

## Requirements

- Node.js `>=22.24.0` (matches `package.json` and CI)
- npm, using the committed `package-lock.json`

## Local development

```bash
npm ci
```

Use `npm ci`, not `npm install`. `npm install` can rewrite `package-lock.json`, and CI
installs with `npm ci`, so a rewritten lockfile is how a local build and a CI build start
diverging.

Administrator sign-in is server-managed. The SPA uses an HttpOnly session and does not require
public `VITE_OIDC_*` settings. Sign-in remains disabled until the deployment injects the
complete OIDC login adapter, trusted origins, KMS provider and client-secret provider.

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
npm test                # Vitest unit/component/server contract suite (count varies with the current branch)
npm run build           # tsc -b && vite build
npm audit --audit-level=moderate  # dependency advisory gate
```

All seven commands exit `0` on success, so they can be chained in a pre-push hook or a CI step. The separate Playwright Chromium suite builds the production Vite bundle and checks browser navigation, module deep links and responsive behavior; run it with `npx playwright test` after installing `@playwright/test` and Chromium as shown in `.github/workflows/browser-e2e.yml`.
`biome lint` now reports zero errors and zero warnings; the six `noDescendingSpecificity`
warnings that used to appear against the minified `src/styles.css` were removed by
expressing the affected selectors at their true specificity rather than suppressing the
rule. The only remaining advisory is `vite build` printing bundle-timing detail.

`npm run format` rewrites files in place, and `npm run check` runs lint and format
together — useful as a pre-commit inner loop, but neither belongs in CI because the first
mutates the tree.

### Why Biome, not ESLint

Biome is the single lint *and* format authority. Do not add ESLint, Prettier or
`typescript-eslint`: this repository pins `typescript` to `~7.1.2`, and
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
shut it down when finished. When the server OIDC adapter is configured, register the exact
callback URI `https://<tunnel-origin>/v1/auth/oidc/callback` and allowlist the same HTTPS
origin in the server deployment. The callback is handled by the API, not by the SPA.

The loopback issuer is currently a bearer-token verification fixture, not a complete browser
login adapter. The SPA therefore keeps sign-in disabled until the server has its durable OIDC
transaction store, KMS and client-secret provider. Browsing and local module workbenches remain
available in clearly labelled unverified mode.

## Authoritative requirements and current status

The complete Version 1.0 blueprint and mandatory Version 2.0 supplement remain in force. The source is preserved in [searchable text form](docs/BLUEPRINT_SOURCE_TEXT.md). The [master requirements and acceptance traceability register](docs/REQUIREMENTS_TRACEABILITY_MASTER.md) maps the original product scope, all 24 modules, V2 control-plane requirements and release gates to evidence requirements.

Read the [documentation index](docs/README.md) and [current implementation status](docs/IMPLEMENTATION_STATUS.md) before treating any capability as implemented. Architecture decisions, including the one remaining deliberate blueprint deviation (the Vite + React client), are indexed in [docs/architecture/README.md](docs/architecture/README.md). MongoDB is the native datastore ([record](docs/architecture/MONGODB_NATIVE_DATASTORE.md)); the PostgreSQL control plane shipped today is transitional.

Contribution rules are in [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately per [SECURITY.md](SECURITY.md) — never in a public issue.

## Current implementation baseline

- MAD: 24 module records; the current evidence register classifies all 24 as In progress, 0 as Not started and 0 as Verified built. This is a work-status classification, not proof that all module capabilities are operational. See [the current implementation status](docs/IMPLEMENTATION_STATUS.md) for dated evidence and acceptance gaps.
- Modules: every OQ-01–OQ-24 has a dependency-free deterministic engine in `server/modules/` with its own test file, a self-check recomputed on request, a public read-only report at `/v1/module-reports` and a screen reachable from the registry. All twenty-four also carry a live workbench on their screen, which runs the real engine through `GET /v1/workbench/{moduleId}` against a hand-supplied input contract; a parity test sends each form's defaults through the engine so no screen ships a form that cannot answer. The modules that depend on an outside provider model its contract rather than pretend to hold one — OQ-16 resolves an execution mode and refuses `live` without a `live:execute` approval, OQ-05 normalizes a supplied bar, OQ-12 prices a supplied book against every explicit cost. External brokers, KYC/KYB vendors, payment rails and AI models remain adapter seams; no module is marked Verified built, because no acceptance evidence exists; every mutation still requires an approval record and answers `409`/`503` without one.
- Roles: the console previews five user categories (Tenant Owner, Tenant Admin, Workspace Admin, Workspace Member, Workspace Viewer) with exactly the grants the access engine holds for them. The topbar switcher changes the dashboard, the KPI set and the sidebar menu; the menu is a convenience, not a control, because the API denies anything a role does not hold.
- Layout: sticky header and desktop sidebar, bottom navigation on phones, a scrollable registry table and no horizontal page overflow at 390 px. Every destination is tabbed and multi-card (`src/components/Tabs.tsx`), the interface fonts (DM Sans, Manrope) load from Google Fonts, and the dashboard is a role workspace with KPI cards, the role's focus list and its filtered menu.
- MAD: the dashboard reports all 24 modules and their evidence-based status; 0 are Verified built until acceptance evidence is attached.
- Modules: all OQ-01–OQ-24 have deterministic server engines, individual tests, read-only reports and live workbench screens. The engines exercise local contracts and safe simulations; external brokers, KYC/KYB vendors, payment rails, live execution and AI providers remain adapter gates, not live integrations.
- Roles and workspace: five local role previews remain available only while signed out. Authenticated navigation uses the server permission snapshot. The SPA now checks the server session and uses the same HttpOnly session cookie as workspace discovery and selection; production OIDC login remains disabled until the server injects its KMS-backed login adapter and client-secret provider.
- MAC: configuration inventory is read-only and masks values. Environment-variable metadata changes can be submitted for independent approval; approved changes store only opaque secret references, increment metadata version and reset sync state. Secret resolution and live target mutation are not implemented.
- Vercel sync: audited sync-approval requests are recorded, but no Vercel execution worker or connected ODEI Quant Vercel project is available. Do not treat an approval request as a completed sync.
- Demo Data: MAC controls use audited server operations for enable/disable, visibility and lifecycle state. Synthetic fixture seeding/reset and production-isolated acceptance still need verification.
- Approvals: change-request creation, decision, cancellation and status refresh use server routes with separation-of-duties, CSRF, idempotency and audit controls. External execution remains gated by its provider worker.
- Identity and API: server session status, OIDC start/callback, workspace discovery, server-assigned permissions and logout contracts exist. The deployment still needs a configured PostgreSQL store, trusted OIDC adapter, KMS/client-secret providers and real browser acceptance before sign-in can be enabled.
- No production deployment, production environment mutation, live trading or customer-fund operation is enabled by this frontend baseline.


The initial HTTP service boundary and its test status are documented in [HTTP Service Foundation](docs/architecture/HTTP_SERVICE_FOUNDATION.md). The standalone server exposes liveness only by default; readiness and administrative reads remain closed until OIDC issuer/JWKS/MFA configuration, a real identity-provider login flow and a configured authoritative database are supplied.

## Server-managed OIDC session integration

The SPA calls `GET /v1/auth/session`. When an authenticated session exists, the server returns
its state and selected workspace. When signed out, the Sign in action redirects to
`GET /v1/auth/oidc/start`; the API handles the exact callback at
`/v1/auth/oidc/callback`, validates the OIDC transaction and MFA policy, then issues the
HttpOnly administrator session and CSRF cookies. The browser never stores an access token or
client secret.

The API token verifier uses server-only `OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL`,
and optional `OIDC_REQUIRED_ACR` / `OIDC_REQUIRED_AMR`. Browser login additionally requires
the deployment to inject `createAdminOidcRuntimeLogin` from
`server/adapters/admin-oidc-runtime.mjs` through `oidcLoginFactory`, with:

- PostgreSQL and the durable OIDC transaction migration.
- Exact HTTPS callback URI, trusted application origins and provider endpoint origins.
- An approved KMS provider for transaction-state encryption.
- A client-secret provider implementing `getSecret`; the confidential secret is never sent to
  the browser or stored in a `VITE_*` variable.

If these dependencies are absent, `GET /v1/auth/session` reports `loginAvailable: false`
and the Sign in action stays disabled. This is intentional fail-closed behavior. Setting the
token-verification variables alone does not enable browser login.

The detailed deployment contract and acceptance checklist are in
[Administrator sign-in: server-managed OIDC sessions](docs/operations/OIDC_ADMIN_SIGNIN_SETUP.md).
The local loopback issuer is currently for bearer-token verification tests; it is not a complete
browser login deployment until its own KMS and client-secret providers are supplied.

## Architecture and security boundaries

The Vite app is a browser client only. It must communicate with a separately deployed, authenticated server-side API. Preserve the Vite + React + TypeScript architecture; do not replace it with Next.js.

**Never put secrets in Vite variables.** Every `VITE_*` value is exposed in the browser bundle. Database credentials, signing keys, provider credentials and Vercel tokens must be held by a server-side secret manager. MAC manages metadata and opaque secret references, not plaintext secret values.

Vercel synchronization must run server-side and enforce project/environment allowlists, approvals, scoped credentials, idempotency, retries, drift detection, deployment verification, audit events and rollback procedures. It must be proven in non-production before Production is considered.

Demo data must be synthetic and isolated from production customer data, financial records, funds, broker credentials and live execution. All demo-data management is handled in MAC and nowhere else. The console's bundled preview is ON by default so screens are not empty; the governed demo-data service itself must still default OFF, and every lifecycle action requires scoped authorization and immutable audit records.

Trading intelligence and Quant Ledger remain separate from ODELPay HUB payment processing and customer-funds systems. Risk and compliance controls remain independent of AI. Live execution is a later, separately gated capability subject to legal, security and operational acceptance.
