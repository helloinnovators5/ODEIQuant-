# ODEI Quant

Vite + React + TypeScript frontend foundation for the ODEI Quant platform. The application includes Master Admin Dashboard (MAD) and Master Admin Console (MAC) interface foundations, plus the OQ-01–OQ-24 module registry. This repository is not yet a complete or production-operational platform.

## Requirements

- Node.js 20.19+ or 22.12+
- npm

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

## Validation

```bash
npm run typecheck
npm test
npm run build
npm run preview
npm run start:server
```

## Authoritative requirements and current status

The complete Version 1.0 blueprint and mandatory Version 2.0 supplement remain in force. The source is preserved in [searchable text form](docs/BLUEPRINT_SOURCE_TEXT.md). The [master requirements and acceptance traceability register](docs/REQUIREMENTS_TRACEABILITY_MASTER.md) maps the original product scope, all 24 modules, V2 control-plane requirements and release gates to evidence requirements.

Read the [documentation index](docs/README.md) and [current implementation status](docs/IMPLEMENTATION_STATUS.md) before treating any capability as implemented.

## Current implementation baseline

- MAD: 24 static module records and local summary calculations. All modules remain **Not started**; no module is Verified built.
- MAC: audited read-only configuration metadata inventory API exists; responses expose opaque secret references only. Secret management, target mapping, approvals and Vercel sync remain unimplemented; privileged writes are locked.
- Vercel sync: no worker or live integration is implemented.
- Demo Data: audited read-only synthetic dataset metadata API exists; global enabled/visible flags are derived from per-dataset state. ON/OFF, Hide/Show, Seed/Reset/Remove jobs and lifecycle operations remain unimplemented and locked.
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

The SPA uses Authorization Code + PKCE, stores transaction state in tab-scoped session storage, keeps user/access-token data in memory, requests no refresh-token scope and does not enable silent renewal. Reloading the page therefore requires a fresh sign-in. Server verification still independently validates RS256 signature, issuer, audience, time claims and configured MFA claims. The API must also be configured with server-only `DATABASE_URL`, `OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL` and `OIDC_REQUIRED_ACR` or `OIDC_REQUIRED_AMR`. The provider must issue a Bearer JWT signed with RS256 and put the required API audience plus MFA assurance claim in that access token (not only the ID token); the API resource must match `OIDC_AUDIENCE`. The SPA also sets a no-referrer policy to avoid leaking authorization callback query parameters. No such production settings are supplied here.

## Architecture and security boundaries

The Vite app is a browser client only. It must communicate with a separately deployed, authenticated server-side API. Preserve the Vite + React + TypeScript architecture; do not replace it with Next.js.

**Never put secrets in Vite variables.** Every `VITE_*` value is exposed in the browser bundle. Database credentials, signing keys, provider credentials and Vercel tokens must be held by a server-side secret manager. MAC manages metadata and opaque secret references, not plaintext secret values.

Vercel synchronization must run server-side and enforce project/environment allowlists, approvals, scoped credentials, idempotency, retries, drift detection, deployment verification, audit events and rollback procedures. It must be proven in non-production before Production is considered.

Demo data must be synthetic, OFF by default and isolated from production customer data, financial records, funds, broker credentials and live execution. All lifecycle actions require scoped authorization and immutable audit records.

Trading intelligence and Quant Ledger remain separate from ODELPay HUB payment processing and customer-funds systems. Risk and compliance controls remain independent of AI. Live execution is a later, separately gated capability subject to legal, security and operational acceptance.
