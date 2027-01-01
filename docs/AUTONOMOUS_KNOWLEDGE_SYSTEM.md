# Autonomous Knowledge System — implementation contract

**Status:** implementation foundation in progress. This document defines the acceptance contract; it is not a claim that all capabilities are operational.

## Security and data boundaries

- Public documents remain build-generated and may be served as static assets only after an explicit public classification.
- Private, internal, confidential and secret documents are stored only in MongoDB collections and are never copied to `dist/`, Vercel static output, browser bundles or public search indexes.
- Every private read and write must derive the tenant, workspace, user and permissions from the authenticated server request context. Client-supplied tenant/workspace IDs are selectors only and must be checked against the persisted active membership before any repository call.
- Private search filters must include both `tenantId` and `workspaceId` at the database query stage. Never retrieve a broad result set and filter it in application memory.
- Use dedicated least-privilege MongoDB application credentials, TLS, encryption at rest, replica-set transactions, bounded queries and audited access. Do not reuse Atlas administrator credentials.
- Do not persist secrets, access tokens, raw session cookies or provider credentials in document content, metadata, embeddings, graph attributes or audit metadata.

## MongoDB collections

| Collection | Purpose |
| --- | --- |
| `knowledge_documents` | Current scoped document metadata, content, source provenance, content hash, visibility and optional embedding |
| `knowledge_document_versions` | Immutable version snapshots with source version and content hash |
| `knowledge_ingestion_runs` | Per-tenant/workspace source discovery and ingestion outcomes |
| `knowledge_graph_nodes` | Scoped entities: documents, modules, APIs, workstreams, incidents and decisions |
| `knowledge_graph_edges` | Scoped, typed relationships between graph entities |
| `knowledge_maintenance_findings` | Staleness, missing evidence, contradictions and knowledge-gap findings |

The MongoDB adapter provisions unique compound scope keys and full-text indexes. Atlas Vector Search requires a separately provisioned `knowledge_embedding_v1` vector index whose dimensions match the configured embedding model. The adapter does not pretend a vector index exists merely because the search method is present.

## Ingestion contract

1. Discover allowlisted sources only: repository documentation, approved code-change metadata, module reports, implementation checkpoints and explicitly connected providers.
2. Record source URI, provider/source identity, source revision/version, observed time, content hash, visibility classification and ingestion-run ID.
3. Reject unknown visibility, malformed source identity, oversized content and untrusted paths.
4. Normalize and redact credentials and sensitive payloads before persistence. Do not ingest environment variable values or secret files.
5. Upsert the current document and append an immutable version record in one MongoDB transaction.
6. Generate embeddings asynchronously; update the document only when the embedding model/version is recorded and the content hash still matches.
7. Make ingestion idempotent on tenant, workspace and source identity. Retry transient failures with bounded backoff and a dead-letter record.

## Retrieval and grounded answers

- Hybrid retrieval combines scoped MongoDB full-text search, Atlas Vector Search and metadata filters. Reciprocal-rank fusion or a documented weighted ranker combines results; deduplicate by document ID and version.
- Every answer claim must carry source document ID, version, title, source URI and supporting excerpt/span. The assistant must say when evidence is insufficient, stale or contradictory.
- Confidence is an evidence-quality indicator, not a probability of truth. It must consider source authority, freshness, version match, retrieval agreement and contradiction signals.
- Private retrieval must happen server-side after permission checks. Never send private snippets to a client before authorization.
- Citation resolution must re-check the viewer's current workspace and permission before returning document details.

## Knowledge graph

- Node types: document, module, API, workstream, incident, decision, release, owner and external source.
- Edge types: documents, implements, depends_on, exposes, changed_by, supersedes, contradicts, caused_by, resolved_by and approved_by.
- Nodes and edges are tenant/workspace scoped. Both edge endpoints must exist in the same scope. Cross-workspace relationships require an explicit governed sharing contract and are not implicit.

## Autonomous maintenance

- Scheduled workers inspect source revisions, age, evidence links, ownership, graph connectivity and retrieval conflicts.
- Findings are persisted with evidence, detection time, severity, state and resolution history.
- The system may recommend documentation fixes and create draft changes. It must not silently change approved policy, security, compliance, trading-risk or production-operation documents.
- A contradiction is a review finding, not an instruction to choose one source automatically.

## Governance and audit

Audit ingestion starts, source discovery, accepted/rejected documents, version changes, retrieval access, permission denials, graph mutations, maintenance findings, exports and administrative actions. Audit records must omit secrets and raw private content. Record actor, tenant, workspace, action, outcome, timestamp, source identity and safe metadata.

## Rollout and acceptance gates

| Stage | Acceptance evidence |
| --- | --- |
| A. MongoDB storage foundation | Replica-set integration tests; tenant/workspace isolation tests; immutable version tests; audit tests |
| B. Secure API and identity binding | Authenticated routes; permission checks; cross-tenant negative tests; citation access re-check |
| C. Ingestion workers | Idempotent repository ingestion; source allowlist; provenance and redaction tests; retry/dead-letter evidence |
| D. Hybrid retrieval | Full-text, vector and metadata tests; ranking evaluation; vector index readiness check |
| E. Grounded assistant | Citation completeness; abstention; stale/contradictory evidence handling; prompt-injection isolation |
| F. Graph and maintenance | Graph integrity; source-to-entity lineage; stale/gap/contradiction detection tests; audited findings |
| G. Production rollout | Least-privilege MongoDB principal; configured secrets; monitoring, backups, restore drill and authenticated end-to-end verification |

## Current verified implementation slice

- The existing public static index remains explicitly public-only.
- A MongoDB-native adapter has been added for scoped private documents, immutable versions, ingestion-run records, full-text search, optional Atlas Vector Search, graph nodes/edges and maintenance findings.
- The adapter is composed into the MongoDB runtime and requests index provisioning during runtime initialization.
- This is not yet a complete production knowledge system. Authenticated knowledge HTTP routes, identity-bound repository calls, ingestion/embedding workers, vector-index provisioning and health checks, hybrid ranking, grounded answer generation, graph traversal, scheduled maintenance and browser end-to-end tests remain to be implemented and verified.
