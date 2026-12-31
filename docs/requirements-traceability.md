# ODEI Quant V2.0 — implementation traceability

This concise register translates the ODEI Quant Version 2.0 control-plane requirements into repository-level acceptance work. It is a planning record, not proof that integrations are already operational. The complete original Version 1.0 scope and every OQ-01–OQ-24 acceptance obligation are preserved in the [complete blueprint text](BLUEPRINT_SOURCE_TEXT.md) and [master requirements/acceptance register](REQUIREMENTS_TRACEABILITY_MASTER.md). Use the master register as the complete requirements baseline; this file is a focused MAC/MAD supplement.

**Live status report:** See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for the current repository snapshot, per-module statuses, CI evidence and outstanding integrations.

## Architecture invariants

- The application remains Vite + React + TypeScript. Do not replace it with Next.js.
- Master Admin Console (MAC) is the governed administrative control plane.
- Master Admin Dashboard (MAD) is the operational visibility plane.
- MAC and MAD are cross-cutting platform capabilities; they do not replace OQ-01 through OQ-24.
- The Version 2.0 requirements supplement the original platform scope; they do not silently remove original requirements.
- A scaffold, screen or placeholder is not a completed module.
- All sensitive configuration, privileged operations and integration credentials remain server-side.
- MongoDB is the native datastore for the platform. The control plane currently persists to PostgreSQL, which is transitional implementation rather than an accepted deviation ([MongoDB as the native datastore](architecture/MONGODB_NATIVE_DATASTORE.md)); the browser client is Vite + React, the one remaining recorded deviation. The client decision is listed in the [architecture decision record index](architecture/README.md); no other deviation is authorised.

## Control-plane acceptance register

| ID | Requirement | Acceptance evidence | Current state |
|---|---|---|---|
| V2-01 | Register all 24 OQ modules and calculate total, verified-built and remaining. | Unique OQ-01–OQ-24 records; automated registry tests; persisted evidence-backed status. | Server registry and MAD reporting foundations exist; all 24 remain In Progress and 0 Verified Built pending full module acceptance. |
| V2-02 | MAC identity and privileged administration. | ODEI ID, MFA, RBAC/ABAC, session controls, approval gates and privileged audit events. | Partially implemented: OIDC/session/CSRF, workspace selection, permission gates and approval foundations exist; configured ODEI ID/MFA provider and deployed security acceptance remain outstanding. |
| V2-03 | Central environment-variable governance. | Canonical metadata registry, owner, classification, scope, validation and secret references. | Partially implemented: server-side metadata inventory, opaque secret references and audited approval requests exist; complete target mapping, ownership/classification coverage and production operation remain outstanding. |
| V2-04 | Autonomous Vercel synchronization. | Server worker, project/environment allowlists, approvals, redacted logs, retries, drift detection, deployment verification and rollback. | Worker foundation implemented for allowlisted Development/Preview targets with durable leases, Vault resolution and Vercel client; ODEI Git project binding, supervised deployment, drift/reconciliation and end-to-end sync remain blocked/unverified. |
| V2-05 | Governed Demo Data lifecycle. | OFF-by-default synthetic datasets; scoped ON/OFF, Hide/Show, Seed, Reset and Remove; immutable audit evidence. | Partially implemented: MAC lifecycle controls and deterministic synthetic fixture-provider foundation exist; complete isolated seed/reset/remove orchestration and production acceptance remain outstanding. |
| V2-06 | Autonomous test orchestration. | Seed → test → verify → report → cleanup, isolated fixtures and evidence ingestion into MAD. | CI and fixture foundations exist; a complete supervised seed/test/verify/report/cleanup orchestrator with MAD evidence ingestion is not yet accepted. |
| V2-07 | Production hardening. | Threat model, least privilege, independent security review, recovery and rollback exercises. | Partially implemented in code and CI; independent production security review, deployed recovery/rollback drills and signed operational acceptance remain outstanding. |
| V2-08 | MAD coverage across every module. | Owner, status, health, dependencies, CI evidence, acceptance evidence and release state per module. | Registry-backed dashboard and evidence surfaces exist; complete live health, owner/dependency and acceptance-evidence coverage remains outstanding. |

## Module completion policy

A module may be marked Verified built only when its documented functional scope is implemented, integration and automated tests pass, security controls are reviewed, and acceptance evidence is recorded. Status must be derived from the authoritative backend record. A manual UI label is not sufficient evidence.

## Delivery sequence

1. Confirm the original blueprint requirements, roles, threat model and control-plane contracts.
2. Complete the module registry and evidence-backed MAD calculations.
3. Implement ODEI ID, MFA, RBAC/ABAC and privileged audit.
4. Implement the canonical configuration metadata registry and secret-manager/KMS references.
5. Prove Vercel synchronization against a non-production target.
6. Implement isolated Demo Data lifecycle controls.
7. Implement autonomous seed/test/verify/report/cleanup orchestration.
8. Integrate all 24 modules and harden production governance.

## Browser/server boundary

The Vite application is a browser client. It may receive only explicitly public configuration. Every VITE_ value is embedded in client assets and must be treated as public. Database credentials, signing keys, exchange/broker credentials, payment credentials and Vercel tokens must remain in a server-side secret manager. The browser may receive metadata and masked references, never plaintext secrets.

The administrative API, persistent system of record, identity provider, secret manager/KMS, Vercel worker and test orchestrator are separate server-side responsibilities. Privileged controls must remain disabled until those services enforce authentication, authorization, approval, audit and isolation server-side.

## Financial and execution isolation

ODEI Quant's trading intelligence and trading records must remain distinct from payment processing and customer funds. Demo Data must be synthetic and isolated from production customer data, financial records, broker credentials and live execution. Live execution must remain separately gated by explicit risk and authorization controls.

## Current repository scope

The repository now includes a Vite/React frontend, server-side administrative and identity foundations, permission-gated MAC workflows, a registry-backed MAD, audited configuration metadata and approval requests, a bounded MAC/Vercel worker foundation, synthetic demo fixture providers, and multiple persistence/worker adapters. These are partially integrated capabilities, not production acceptance. The Vercel GitHub Login Connection and ODEI project binding remain external blockers; approved production identity/KMS composition, complete demo orchestration, runtime supervision and end-to-end deployment evidence remain outstanding. See [the current implementation register](IMPLEMENTATION_STATUS.md) for the dated evidence boundary.
