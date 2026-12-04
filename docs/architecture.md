# ODEI Quant — Initial Architecture

## Frontend

- Vite is the required build tool and development server.
- React + TypeScript provide the MAD/MAC user interface.
- The browser calls a separately deployed API through `VITE_API_BASE_URL`.
- The frontend must never receive server credentials or secret values.

## Control plane

**MAC (Master Admin Console)** is the governed control plane for administrative configuration, environment-variable metadata, Vercel target mappings, approvals and Demo Data lifecycle.

**MAD (Master Admin Dashboard)** is the visibility plane. It reports total modules, verified-built modules, remaining modules, completion percentage, status, health and linked evidence for OQ-01 through OQ-24.

## Module status rules

A module is not built because a page, route, scaffold or placeholder exists. A transition to **Verified built** requires implementation evidence, passing automated tests and recorded acceptance evidence. Status data must be persisted server-side.

## Environment configuration

1. MAC stores variable metadata, classification, owner, scope and secret-manager reference.
2. Secret values remain in an approved server-side secret manager/KMS.
3. A server-side worker maps approved secret references to allowlisted Vercel project/environment targets.
4. Every sync is authenticated, authorized, idempotent and audit logged.
5. The worker verifies deployment/configuration outcomes and reports drift, failure and rollback evidence to MAD.

Vite's `VITE_` prefix marks values for client-side exposure. Only non-sensitive public configuration may use it.

## Demo data

Demo data is OFF by default. The backend must support scoped ON/OFF, Hide/Show, Seed, Reset and Remove operations. All datasets are synthetic, tenant/scope isolated, auditable and barred from production financial records or live execution.

## Security prerequisites before production

- ODEI ID authentication, MFA and least-privilege RBAC/ABAC.
- Server-side authorization on every administrative operation.
- Secret manager/KMS integration and credential rotation.
- Immutable audit events and approval workflows.
- CSRF/session protections, rate limits and input validation.
- Environment allowlists, deployment verification and rollback.
- Automated tests, threat modelling, backup and recovery exercises.
