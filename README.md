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
- MAC: configuration inventory interface and typed API contracts exist, but privileged writes are locked.
- Vercel sync: no worker or live integration is implemented.
- Demo Data: interface and API contract exist; lifecycle operations are not operational and remain locked.
- Identity provider/login/session lifecycle, configured persistence and audit, approvals, secret manager/KMS and autonomous test orchestration are not connected. An OIDC RS256/MFA bearer verifier exists but is not configured to a real issuer.
- The administrative API client is a browser-side contract with an in-memory OIDC token-provider hook; a fail-closed Node HTTP foundation, OIDC/MFA verifier and conditionally wired PostgreSQL registry/RBAC/audit adapters now exist, but no identity provider or database connection is configured and the service is not an operational admin API.
- No production deployment, production environment mutation, live trading or customer-fund operation is enabled by this frontend baseline.


The initial HTTP service boundary and its test status are documented in [HTTP Service Foundation](docs/architecture/HTTP_SERVICE_FOUNDATION.md). The standalone server exposes liveness only by default; readiness and administrative reads remain closed until OIDC issuer/JWKS/MFA configuration, a real identity-provider login flow and a configured authoritative database are supplied.

## Architecture and security boundaries

The Vite app is a browser client only. It must communicate with a separately deployed, authenticated server-side API. Preserve the Vite + React + TypeScript architecture; do not replace it with Next.js.

**Never put secrets in Vite variables.** Every `VITE_*` value is exposed in the browser bundle. Database credentials, signing keys, provider credentials and Vercel tokens must be held by a server-side secret manager. MAC manages metadata and opaque secret references, not plaintext secret values.

Vercel synchronization must run server-side and enforce project/environment allowlists, approvals, scoped credentials, idempotency, retries, drift detection, deployment verification, audit events and rollback procedures. It must be proven in non-production before Production is considered.

Demo data must be synthetic, OFF by default and isolated from production customer data, financial records, funds, broker credentials and live execution. All lifecycle actions require scoped authorization and immutable audit records.

Trading intelligence and Quant Ledger remain separate from ODELPay HUB payment processing and customer-funds systems. Risk and compliance controls remain independent of AI. Live execution is a later, separately gated capability subject to legal, security and operational acceptance.
