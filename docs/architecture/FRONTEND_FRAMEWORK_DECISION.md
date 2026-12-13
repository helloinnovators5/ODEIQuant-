# Frontend framework — Architecture Decision Record

- Status: Accepted
- Date: 2026-12-07
- Last implementation update: 2026-12-12 (PR #150)
- Decision owners: ODEI Quant project maintainers
- Records a deviation from blueprint §34 and the Phase 1 roadmap row (blueprint Table 26), which name a "Next.js shell" / "Next.js/React/TypeScript frontend"

## 1. Context

The Version 2.0 blueprint's revised architecture section and its Phase 1 workstream both describe a Next.js frontend. The repository, its `README.md`, `docs/architecture.md` and `docs/requirements-traceability.md` instead require Vite + React + TypeScript and forbid a Next.js migration. Two documents in the same delivery set therefore contradicted each other.

## 2. Decision

The browser client remains **Vite + React 19 + TypeScript**.

1. `vite.config.ts` and `vitest.config.ts` are the build and test authority for the browser client.
2. The client is a pure static bundle. It performs no server-side rendering, holds no server secrets and calls the administrative API through `VITE_API_BASE_URL` over HTTPS.
3. The separately deployed Node service in `server/` is the only privileged execution boundary; the browser may submit requests but never holds provider credentials, signing keys or Vercel tokens.
4. Any future move to a server-rendered framework requires its own ADR and an explicit security review, because SSR would introduce a new trust boundary that the current "untrusted browser" model does not cover.

## 3. Rationale and trade-offs

- The application is an authenticated administrative SPA behind an identity provider. Server-side rendering offers no product value here and would add a session-handling surface that the V2 requirements deliberately keep server-side and minimal.
- The blueprint's own security rule is that every `VITE_*` value is public. A static bundle makes that boundary trivial to reason about and to audit.
- Vite keeps build output small (≈319 kB JS, ≈94 kB gzipped) and lets the same configuration serve tests through Vitest projects, avoiding a second toolchain.
- Trade-off: no file-based routing, no built-in SSR/ISR, no Next.js ecosystem components. Validated native hash routing now covers all five destinations and the 24 module detail screens; a dedicated router dependency can be reconsidered if future workflows require substantially deeper nesting, without changing the Vite framework decision.
- Trade-off: the blueprint remains formally unamended. This ADR is the recorded, auditable deviation that the traceability rules require in place of a silent divergence.

## 4. Rejected alternatives

- **Adopt Next.js to match the blueprint text.** Rejected: it would add a server runtime and session surface purely for document alignment, contradicting the server-side-only privileged boundary and the existing ADR.
- **Leave both statements in force.** Rejected: it makes every future architecture review ambiguous and lets the repository claim compliance that it does not have.
- **Amend the signed blueprint text.** Rejected: the blueprint is a retained authority document (`docs/BLUEPRINT_SOURCE_TEXT.md`); deviations are recorded here instead of rewriting the source.

## 5. Consequences and follow-up work

- `docs/architecture.md`, `docs/requirements-traceability.md` and this ADR now agree.
- Validated hash routing supports direct links, refresh restoration, browser back/forward, and role-aware destination redirects. Route parsing and App-level navigation are covered by Vitest tests.
- This ADR affects presentation only and changes no module status.
