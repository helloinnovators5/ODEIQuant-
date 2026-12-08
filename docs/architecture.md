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

The console's bundled synthetic preview is ON by default so every screen has content without a configured backend; the governed demo-data service itself must still default OFF. Demo data is a Master Admin Console (MAC) surface: the MAC demo page is the only place the inventory is read and the only place ON/OFF, Hide/Show, Seed, Reset and Remove are ever offered. All datasets are synthetic, tenant/scope isolated, auditable and barred from production financial records or live execution.

## Security prerequisites before production

- ODEI ID authentication, MFA and least-privilege RBAC/ABAC.
- Server-side authorization on every administrative operation.
- Secret manager/KMS integration and credential rotation.
- Immutable audit events and approval workflows.
- CSRF/session protections, rate limits and input validation.
- Environment allowlists, deployment verification and rollback.
- Automated tests, threat modelling, backup and recovery exercises.

## Browser session and CSRF contract

> **Implementation status (2026-12-07): specified, not implemented.** The running
> service authenticates with an OIDC RS256 bearer token only. It does not issue a
> session cookie, does not serve a CSRF bootstrap, and does not yet accept
> `credentials: "include"`. No state-changing route is reachable, so the gap cannot
> be exploited today, but the contract below is a requirement on the service, not a
> description of it. See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) and
> §9 of [SERVER_SIDE_ADMIN_FOUNDATION.md](architecture/SERVER_SIDE_ADMIN_FOUNDATION.md).

The administrative browser client uses a server-managed session cookie named
`__Host-odei_session`. The production cookie must be Secure, HttpOnly,
Path=/, host-only (no Domain attribute), and SameSite=Lax or stricter. The API
must issue a per-session CSRF token through the authenticated application
bootstrap as a `meta[name="odei-csrf-token"]` value. The client sends that token
as `X-CSRF-Token` for every state-changing request.

The API must validate the CSRF token against the authenticated session, enforce
an explicit trusted-origin allowlist, and reject missing or invalid tokens.
CORS must never use wildcard origins with credentialed requests. This browser
mechanism supplements—not replaces—server-side authorization, MFA, approval
policy, rate limiting and audit logging. Rotate session and CSRF tokens on
authentication and privilege changes; invalidate sessions on logout.
