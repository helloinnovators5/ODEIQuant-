# Architecture decision records

Every non-obvious architectural choice in ODEI Quant is recorded here. A decision record is binding until it is superseded by a later record; the blueprint remains the requirements authority, and deviations from it must be recorded in a record rather than changed silently.

| Record | Scope | Status |
|---|---|---|
| [Server-Side Admin Foundation](SERVER_SIDE_ADMIN_FOUNDATION.md) | Trust boundaries, control-plane records, approval gates, worker model, MAD evidence rules | Accepted |
| [HTTP Service Foundation](HTTP_SERVICE_FOUNDATION.md) | Node HTTP boundary, authentication/authorization wiring, fail-closed behaviour | Accepted |
| [Change Request Service](CHANGE_REQUEST_SERVICE.md) | Transactional create/approve/reject/cancel, immutable fingerprints, idempotency | Accepted |
| [Administrative Sessions and CSRF](ADMIN_SESSION_AND_CSRF.md) | Opaque server sessions, cookie scope, session-bound CSRF, fail-closed mutation release gates | Accepted |
| [Control-plane database platform](DATABASE_PLATFORM_DECISION.md) | PostgreSQL as the control-plane system of record; partial deviation from the blueprint's MongoDB mandate | Superseded |
| [MongoDB as the native datastore](MONGODB_NATIVE_DATASTORE.md) | MongoDB as the native datastore platform-wide; the shipped PostgreSQL layer is transitional | Accepted |
| [Frontend framework](FRONTEND_FRAMEWORK_DECISION.md) | Vite + React instead of the blueprint's Next.js shell | Accepted |

## Conventions

- One record per decision; never edit a decided record to change its meaning — supersede it.
- Every record states its status, date, owners, the decision, the rationale, the rejected alternatives and the follow-up work.
- A record that deviates from the blueprint must name the exact blueprint sections it supersedes.
- A record is not evidence that the decision is implemented; implementation status lives in [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md).
