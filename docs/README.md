# ODEI Quant documentation

This folder contains the source blueprint, requirement baselines and engineering records for ODEI Quant.

## Start here

- [Complete platform blueprint — searchable text edition](BLUEPRINT_SOURCE_TEXT.md) — complete extracted text and page boundaries of the 39-page Version 1.0 + Version 2.0 source blueprint. The original formatted DOCX remains the authoritative visual source.
- [Master requirements and acceptance traceability](REQUIREMENTS_TRACEABILITY_MASTER.md) — original platform scope, OQ-01–OQ-24 acceptance criteria, Version 2.0 MAC/MAD controls, security invariants and delivery gates.
- [Current implementation status](IMPLEMENTATION_STATUS.md) — repository-verified status of MAC, MAD, infrastructure foundations, OQ-01–OQ-24, CI evidence and outstanding integrations.
- [Post-Quantum Cryptography Programme](POST_QUANTUM_CRYPTOGRAPHY_PROGRAMME.md) — global standards research, quantum-risk assessment, crypto-agility architecture, OQ-wide inventory, governance, migration roadmap and acceptance gates. This is a proposed programme baseline, not implemented PQC capability.
- [Solana Post-Quantum Assessment](SOLANA_POST_QUANTUM_ASSESSMENT.md) — global research on Solana's announced asset-recovery and Quantumglow roadmap, standards, ecosystem implementations, technical risks and ODEI Quant integration requirements. Research only; no Solana integration is claimed.
- [V2 requirements traceability](requirements-traceability.md) — concise control-plane implementation register.
- [Architecture](architecture.md) — frontend/server boundaries, MAC/MAD responsibilities, security controls and financial isolation.
- [PostgreSQL change request service](architecture/CHANGE_REQUEST_SERVICE.md) — transactional request/approval/cancellation adapter, immutable fingerprints, secret-reference-only payloads and audit guarantees.
- [Administrative API contract](admin-api.openapi.yaml) — OpenAPI contract for the current read/authentication foundation and future privileged mutation routes; it is not a deployed production API.

## Status rule

A UI surface, placeholder, route, API type, mock, documentation entry or passing frontend build does not by itself prove a backend capability or completed quant module. A module is Verified built only after working functionality, integration tests, security review and acceptance evidence pass. See the master traceability register and current implementation status.
