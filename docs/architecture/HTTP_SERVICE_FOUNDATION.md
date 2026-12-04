# HTTP Service Foundation

- Status: Implemented as a fail-closed HTTP foundation; production adapters are not configured
- Runtime: Node.js built-in HTTP server plus the PostgreSQL `pg` driver
- Scope: liveness, readiness, authenticated read-only MAD/module API boundary

## Implemented

- `server/app.mjs` exports an injectable HTTP server factory.
- `server/runtime.mjs` conditionally constructs the PostgreSQL pool, registry, RBAC and audit adapters from server-only `DATABASE_URL`/TLS settings. The process never reads database credentials from `VITE_*` variables. The pool is closed during graceful shutdown.
- `server/adapters/oidc-authentication.mjs` verifies RS256 OIDC bearer JWTs against a trusted HTTPS JWKS endpoint on the issuer's origin, checks issuer/audience/time claims and requires the configured MFA ACR or AMR claim, then maps the token subject to an active administrator row. The browser API client accepts an in-memory token-provider callback and never persists tokens.
- `src/lib/identity.ts` adds an optional browser OIDC Authorization Code + PKCE client. It requires HTTPS issuer metadata and same-origin redirect URLs (loopback HTTP only for local development), sends optional MFA `acr_values` and API `resource`, stores protocol transaction state in tab-scoped session storage and keeps user/access-token data in memory. Refresh-token scope and silent renewal are disabled. The app gates administrative API reads on a completed sign-in and clears callback query parameters after processing. The provider must issue an RS256-signed Bearer JWT access token whose audience and MFA claims match the server verifier configuration; opaque tokens or claims present only in the ID token are insufficient. The SPA also sets `Referrer-Policy: no-referrer` for callback URL hygiene.
- `GET /v1/health` is a minimal process liveness endpoint and does not claim dependency health.
- `GET /v1/ready` returns ready only when the identity, authorization and registry adapters are present and the supplied dependency probe succeeds. The standalone entrypoint deliberately has no adapters, so readiness remains HTTP 503.
- `GET /v1/admin/dashboard` and `GET /v1/admin/modules` require injected authentication and the `admin:read` permission check.
- `GET /v1/admin/configuration/variables` requires `admin:configuration:read` and returns allowlisted environment metadata with validated opaque `secret://` references only; secret values are never selected or serialized. Vercel target mappings are not yet persisted.
- `GET /v1/admin/change-requests` requires `admin:change_request:read`, is bounded to 100 records and returns a strict summary projection only; request payloads, secret references and idempotency keys are not exposed. The PostgreSQL service supports an optional validated state filter.
- `GET /v1/admin/demo-data` requires `admin:demo-data:read` and returns only active rows from the isolated `demo_data.datasets` schema with `synthetic = TRUE`. Enabled/visible flags are derived from per-dataset states because the current schema has no separate global control row. Both endpoints are read-only and audit before responding.
- The registry adapter must provide all 24 canonical OQ records. Invalid, missing or duplicate records fail closed.
- MAD counts are computed from the registry response. A `Verified built` record is rejected unless its current evidence contains all six required categories with valid outcomes, references and timestamps.
- Module response projection is allowlisted; arbitrary adapter properties, including secret-like values, are not serialized.
- `server/adapters/postgres-registry.mjs` now provides a read-only PostgreSQL pool policy and registry adapter. It uses a repeatable-read, read-only transaction to fetch the 24 module rows and evidence for each module's current version. Remote connections require verified TLS; connection details remain server-side and are never returned by the API.
- `server/adapters/postgres-authorization.mjs` provides a deny-by-default RBAC resolver. It binds the authenticated external subject to an active administrator, assigned roles and explicit permission rows using parameterized SQL. Database errors fail closed with sanitized errors.
- `server/adapters/postgres-audit.mjs` provides an append-only audit writer for the existing audit table. It validates actor/action/target/outcome/request IDs, redacts sensitive metadata keys recursively, caps metadata size and fails the calling operation if persistence fails. Database triggers remain responsible for rejecting UPDATE/DELETE/TRUNCATE.
- `server/adapters/postgres-change-requests.mjs` provides transactional request creation, independent approval/rejection and requester cancellation. It uses immutable SHA-256 fingerprints and per-requester idempotency keys, rejects raw secret/value payloads, and inserts audit events in the same transaction. It is not exposed through HTTP or connected to an executor.
- The HTTP factory requires an audit writer before serving admin reads. It records successful reads and denied/failed authentication or authorization attempts before responding; if audit persistence fails, the request fails closed with `AUDIT_UNAVAILABLE`. The standalone entrypoint does not yet inject an audit writer, so admin routes remain unavailable.
- Request IDs, no-store caching, baseline security headers and exact CORS origin allowlisting are implemented. CORS preflight accepts only allowlisted origins, the read-only GET/OPTIONS surface and the `Authorization`/`Accept` request headers; mutation methods and unknown headers are rejected. Credentials are allowed only for the exact configured origin.
- The server binds to loopback by default. `HOST` and `PORT` can be set explicitly.

## Run and test

```bash
npm run start:server
```

The standalone process exposes liveness on `http://127.0.0.1:8080/v1/health`. Without `DATABASE_URL`, readiness remains closed and admin routes return `AUDIT_UNAVAILABLE`. With a valid server-only database URL and complete OIDC configuration (`OIDC_ISSUER`, `OIDC_AUDIENCE`, `OIDC_JWKS_URL`, plus `OIDC_REQUIRED_ACR` or `OIDC_REQUIRED_AMR`), the runtime wires the PostgreSQL registry/RBAC/audit adapters and the OIDC MFA bearer verifier. Without those settings, identity remains unconfigured and readiness stays closed.

```bash
npm test
```

Vitest exercises HTTP and adapter behavior with injected test doubles. The separate PostgreSQL migration CI workflow also runs the registry adapter against its ephemeral PostgreSQL 16 service after applying all migrations, verifying all 24 seeded records and filtering evidence to the current module version. No external or production database is contacted. The PostgreSQL integration test also seeds disposable active/inactive administrator and role-permission fixtures, proving active assigned users are permitted, inactive users are denied and unassigned permissions are denied. It also writes a redacted audit event and verifies a database-level UPDATE is rejected.

## Explicitly not implemented

- ODEI ID provider operations, backend session-cookie lifecycle, token issuance/refresh, passkey enrollment/recovery, ABAC policy evaluation, role-management workflows or CSRF session enforcement. The SPA performs an external provider authorization-code redirect and consumes externally issued tokens; it does not operate an identity provider or establish an HttpOnly backend session.
- A production/provisioned database, deployment-time `DATABASE_URL`, identity/session adapters, or migrations applied to an external database. The pool and read-only registry adapter can be configured at runtime but are not connected in this repository environment.
- A configured persistent registry/authorization/audit service, jobs, approval workflows or queue/worker. The PostgreSQL adapters are not connected to a configured database.
- Secret manager/KMS, Vercel API integration, environment synchronization, Demo Data lifecycle execution or production deployment. Configuration and Demo Data endpoints expose metadata only; they do not create/rotate secrets or enable, hide, seed, reset or remove datasets. No OIDC issuer, audience, JWKS or MFA claim policy is configured in this repository environment.

Do not deploy this foundation as an operational administrative API until those adapters and controls are implemented, configured, reviewed and independently tested. The current entrypoint intentionally fails closed rather than inventing authentication or returning local/mock module data. It does not inject the PostgreSQL audit writer or identity/registry adapters.
