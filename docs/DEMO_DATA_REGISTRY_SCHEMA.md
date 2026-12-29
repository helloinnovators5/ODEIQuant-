# Demo-data registry schema

Migration 027 creates the durable metadata tables consumed by the existing PostgreSQL demo-data adapter:

- demo_data.datasets stores a synthetic dataset identifier, bounded scope, lifecycle state, soft-removal timestamp and creation time. The schema enforces synthetic-only metadata.
- demo_data.operations stores the administrator, dataset, supported state action, idempotency key, operation state and creation time. Actor/idempotency uniqueness prevents duplicate operation records.
- Scope/state and dataset/operation indexes support bounded inventory and history queries.

This migration supplies the missing registry schema; it does not create synthetic business-domain records. Seed/reset remain unavailable until a fixture provider defines the supported domain tables, deterministic fixture data, ownership boundaries, reset strategy and cleanup guarantees. Do not treat a metadata row as proof that fixtures were seeded.
