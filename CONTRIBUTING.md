# Contributing to ODEI Quant

This repository is a governed financial-administration foundation. The dominant risk
here is not a broken build; it is a change that makes the system *claim* a capability it
does not have, or that quietly weakens an authorization, audit or database gate. Read
[`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) before your first change.

## Before you start

- **Read the authorities.** [`docs/BLUEPRINT_SOURCE_TEXT.md`](docs/BLUEPRINT_SOURCE_TEXT.md)
  holds the retained blueprint text and
  [`docs/REQUIREMENTS_TRACEABILITY_MASTER.md`](docs/REQUIREMENTS_TRACEABILITY_MASTER.md)
  maps every OQ module to its acceptance evidence. These are the requirements of record.
- **Read the decisions.** [`docs/architecture/README.md`](docs/architecture/README.md)
  indexes every architecture decision, superseded ones included. One record deviates from the
  blueprint: the browser client is Vite + React instead of Next.js. MongoDB is the native
  datastore ([MONGODB_NATIVE_DATASTORE.md](docs/architecture/MONGODB_NATIVE_DATASTORE.md)); the
  PostgreSQL adapters shipped today are transitional. Do not re-litigate an accepted decision in a
  pull request; propose a superseding record instead.
- **Never mark a module Verified built.** Only acceptance evidence changes a module's
  status, and only the registry records it. A merged pull request, a passing test or a
  finished screen is not evidence.
- **Report security issues privately**, following [`SECURITY.md`](SECURITY.md). Never in
  an issue or pull request.

## Environment

- Node.js `>=20.19.0 <21` or `>=22.12.0` (enforced by the `engines` field).
- npm, using the committed `package-lock.json`.

```bash
npm ci                  # install exactly the locked tree
cp .env.example .env.local
npm run dev             # Vite dev server
```

Use `npm ci` rather than `npm install`. `npm install` may rewrite the lockfile, and CI
installs with `npm ci`, so a rewritten lockfile is how a local build and a CI build start
diverging.

## Gates you must pass

Run all of these before opening a pull request. They are the same commands CI runs.

```bash
npm run typecheck       # tsc -b over src/ and the Vite config
npm run lint            # biome lint .
npm run format:check    # biome format . (no writes)
npm run verify:blueprint # preserved blueprint numbering and page boundaries
npm test                # vitest run: server (node) + frontend (jsdom) projects
npm run build           # production bundle
npm audit --audit-level=moderate  # dependency advisory gate
```

Faster inner loop:

```bash
npm run check                       # biome check: lint + format in one pass
npm run format                      # biome format --write .
npm run test:watch                  # vitest watch
npx vitest run --project server     # server suites only
npx vitest run --project frontend   # UI suites only
```

`npm run dev` also prints the LAN URL and a QR code for phone testing. Set
`VITE_API_BASE_URL=same-origin` so the app calls `/v1` on the origin that served it; Vite
proxies that prefix to `VITE_API_PROXY_TARGET`. The API's `ADMIN_ALLOWED_ORIGINS` still
accepts only HTTPS origins or loopback HTTP, so LAN `http://` works for reads while
mutations and OIDC need an HTTPS origin — see
[README](README.md#mobile-and-lan-development).

When you add a navigation destination, add it to the single `nav` array in `src/App.tsx`: the
sidebar and the mobile bottom bar both render from it.

Do not add an ESLint or Prettier configuration. Biome is the single lint/format authority;
`typescript-eslint` cannot be adopted while TypeScript is pinned to `~7.0.2`, because its
8.x line peer-requires `<6.1.0`.

### Database changes

If you touch `database/`:

```bash
npm run test:postgres-registry
```

Schema invariants run against a migrated database with:

```bash
export DATABASE_URL='postgresql://user:password@127.0.0.1:5432/odei_control_plane_test'
bash database/scripts/test.sh
```

Do not invoke `database/tests/001_control_plane_foundation.test.sql` with a bare
`psql -f`. It requires `-v expected_migrations=<n>`, and the wrapper derives that number
from `database/migrations/*.sql`. Calling the SQL directly now fails with an explicit
message telling you so, rather than silently checking a stale count.

Migration rules:

- Never edit a migration that has been applied anywhere. Add a new numbered migration.
- The ledger stores a SHA-256 checksum per migration; editing an applied file makes the
  runner fail closed, and CI deliberately tests that rejection.
- Numbered migrations must remain ordered and idempotent under the advisory-lock runner.
- Append-only tables reject `UPDATE`, `DELETE` and `TRUNCATE` by trigger. Do not weaken a
  trigger to make a feature pass; model the change as a new row.
- Do not assert a hardcoded migration count in a test. Query the ledger and compare
  against the files on disk so that adding a migration does not break an unrelated suite.

## Code conventions

- Match the surrounding code. Read a file before editing it; prefer its existing
  vocabulary, comment density and idiom over your own.
- TypeScript: no `any`, no non-null assertions. Handle the absent case explicitly — the
  fail-closed posture depends on it.
- Server (`server/`): Node built-ins only, no framework. Any new privileged path must
  authenticate, authorize, validate, audit *before* responding, and fail closed when the
  audit write fails.
- Never introduce a secret into `VITE_*`, tests, fixtures, logs or documentation. Only
  opaque `secret://`, `kms://` and `vault://` references are permitted.
- Comments explain *why*, not *what*. If a rule needed disabling, record the reason in
  [`docs/IMPLEMENTATION_STATUS.md`](docs/IMPLEMENTATION_STATUS.md) rather than in
  `biome.json`, which must remain strict JSON.
- Formatting is enforced, not reviewed. Let `npm run format` decide layout and spend
  review attention on behaviour.

## Adding or changing an API route

1. Update `docs/admin-api.openapi.yaml` first, including `x-implementation-status`.
2. An operation that is published but not implemented must answer `501 NOT_IMPLEMENTED`
   and record an audit entry — never `404`, which misleads integrators into thinking the
   URL is wrong, and never a success status.
3. Administrative read paths accept `GET` only and must answer `405 METHOD_NOT_ALLOWED`
   with `Allow: GET` for any other method.
4. Add a test to `server/app.test.mjs` for the refusal path, not only the happy path.
5. Update the client in `src/lib/` only after the server contract is fixed.

## Adding an architecture decision

Create a new record in `docs/architecture/` following the existing format: status, date,
owners, the exact blueprint sections it touches, context, decision, rationale and
trade-offs, rejected alternatives, consequences. Then add a row to
[`docs/architecture/README.md`](docs/architecture/README.md). Never edit a decided record
to change its meaning — supersede it.

## Commits and pull requests

- Keep commits focused; a reviewer should be able to explain each one in a sentence.
- State what changed and *why* in the body. If a change alters the capability boundary,
  say so explicitly and update `docs/IMPLEMENTATION_STATUS.md` in the same pull request.
- If a change makes a documented claim untrue, fixing the documentation is part of the
  change, not a follow-up.
- Never commit secrets, `.env.local`, credentials, tokens or customer data.
- Do not bypass hooks or check gates (`--no-verify`, disabling a workflow step) to land a
  change. If a gate is wrong, fix the gate in its own reviewable change.

## Branch hygiene

Do not leave a long-lived branch behind after merging. Enable the repository setting that
deletes the head branch on merge, and keep pull requests small enough to review.

Bulk branch removal is **not** a normal cleanup you perform opportunistically. Follow
[`docs/operations/BRANCH_PRUNE_RUNBOOK.md`](docs/operations/BRANCH_PRUNE_RUNBOOK.md): it
requires a full clone, an inventory recorded with tip SHAs, two different named approvers,
and archiving tags before deletion. The backlog reached 81 remote heads by 2026-12-07; the
first approved prune took it to 20, and [`docs/operations/BRANCH_PRUNE_RECORD_2026-12-07.md`](docs/operations/BRANCH_PRUNE_RECORD_2026-12-07.md)
lists every deleted tip SHA. A one-person sweep is how work gets destroyed.

## Documentation claims

Every statement about status must be traceable to repository evidence. If you cannot
point at code, a migration, a test and a CI run, the honest wording is "not implemented"
or "contract only". Overstating status is the most damaging class of defect this
repository can carry, because it is the one a reviewer cannot detect from the diff.
