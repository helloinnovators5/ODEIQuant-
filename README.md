# ODEI Quant

Vite + React + TypeScript foundation for the ODEI Quant platform. The frontend includes the Master Admin Dashboard (MAD), Master Admin Console (MAC) interface foundations, and the OQ-01–OQ-24 module registry.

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
```

## Current implementation status

This repository was empty when work began. The initial commit establishes a Vite application and an honest, non-production MAC/MAD interface baseline.

- MAD: 24-module registry and evidence-based counters. All modules start as **Not started**; a scaffold is not counted as a built module.
- MAC: configuration inventory surface is present, but write operations are locked.
- Vercel sync: not implemented. No Vercel token or secret is stored in the browser.
- Demo data: OFF by default; lifecycle controls are represented but locked pending a secure backend.
- Identity, persistence, audit, approvals and autonomous test orchestration: not connected.
- Administrative API client: typed endpoints are defined; state-changing requests fail closed unless a server-issued CSRF token is present.
- Session contract: secure HttpOnly host-only cookie plus CSRF validation and trusted-origin enforcement are specified; no identity provider is connected yet.
- No production deployment or environment mutation is performed by this frontend.

## Architecture and security boundaries

The Vite app is a browser client only. It must communicate with a separately deployed, authenticated server-side API.

**Never put secrets in Vite variables.** Every `VITE_*` value is exposed in the browser bundle. Database credentials, signing keys, provider credentials and Vercel tokens must be held by a server-side secret manager. The MAC should manage metadata and secret references, not return plaintext secret values to the browser.

The Vercel synchronization worker must run server-side and enforce project/environment allowlists, approval policy, scoped credentials, idempotency, retries, drift detection, deployment verification, audit events and rollback procedures.

Demo data must be synthetic and isolated from production customer data, financial records, funds, broker credentials and live execution. All lifecycle actions require authorization, confirmation where destructive, and immutable audit records.

## Next integration milestones

1. Connect ODEI ID authentication, MFA, RBAC/ABAC and administrative session controls.
2. Add persistent module registry, ownership, build evidence, health and acceptance records.
3. Implement MAC configuration metadata and secret-manager references.
4. Implement an audited server-side Vercel synchronization worker.
5. Implement isolated Demo Data lifecycle and cleanup.
6. Connect autonomous CI/test orchestration and publish evidence to MAD.
7. Integrate each of the 24 blueprint modules with evidence-backed status transitions.

See the [documentation index](docs/README.md), especially the [current implementation status](docs/IMPLEMENTATION_STATUS.md), [requirements traceability](docs/requirements-traceability.md), [architecture](docs/architecture.md) and [administrative API contract](docs/admin-api.openapi.yaml).
